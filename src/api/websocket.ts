import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import crypto from 'crypto';
import { getDb, withDbLock } from './db';
import { ChatMessage, User } from '../types';
import { verifyAuthToken } from './utils/jwt';
import { canAccessOrder } from './routes/orders';

interface ClientConnection {
  ws: WebSocket;
  orderId: string;
  userId: string;
  userName: string;
  role: User['role'];
  isAlive: boolean;
  messageTimestamps: number[];
}

const orderRooms = new Map<string, Set<ClientConnection>>();
const latestDriverLocations = new Map<
  string,
  { coordinates: { latitude: number; longitude: number; accuracy?: number }; statusText?: string; timestamp: string }
>();

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function checkRateLimit(client: ClientConnection): boolean {
  const now = Date.now();
  client.messageTimestamps = client.messageTimestamps.filter((t) => now - t < 10_000);
  if (client.messageTimestamps.length >= 30) {
    return false;
  }
  client.messageTimestamps.push(now);
  return true;
}

function normalizeCoordinates(coords: any): { latitude: number; longitude: number; accuracy?: number } | null {
  if (!coords || typeof coords !== 'object') return null;
  const lat = typeof coords.latitude === 'number' ? coords.latitude : coords.lat;
  const lng = typeof coords.longitude === 'number' ? coords.longitude : coords.lng;
  if (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  ) {
    return {
      latitude: lat,
      longitude: lng,
      ...(typeof coords.accuracy === 'number' && Number.isFinite(coords.accuracy) && coords.accuracy >= 0
        ? { accuracy: coords.accuracy }
        : {})
    };
  }
  return null;
}

export function setupWebSocketServer(httpServer: HttpServer) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname === '/ws/delivery') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      // Leave non-delivery WebSocket upgrades untouched
    }
  });

  console.log('[WebSocket] Secure Delivery WebSocket server registered at /ws/delivery');

  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      const client = findClientByWs(ws);
      if (client) {
        if (!client.isAlive) {
          cleanupClient(client);
          return ws.terminate();
        }
        client.isAlive = false;
        ws.ping();
      }
    });
  }, 30_000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  wss.on('connection', (ws: WebSocket, req) => {
    let currentClient: ClientConnection | null = null;

    // Extract token from query parameter or HTTP cookie header
    let initialToken: string | undefined;
    try {
      const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
      initialToken = url.searchParams.get('token') || undefined;
    } catch {
      // ignore URL parsing errors
    }
    if (!initialToken) {
      const cookies = parseCookieHeader(req.headers.cookie);
      initialToken = cookies.token;
    }

    ws.on('pong', () => {
      if (currentClient) {
        currentClient.isAlive = true;
      }
    });

    ws.on('message', async (data: Buffer | string) => {
      try {
        const rawString = data.toString();
        if (rawString.length > 20_000) {
          ws.send(
            JSON.stringify({
              type: 'error',
              code: 'PAYLOAD_TOO_LARGE',
              message: 'Payload size exceeded.'
            })
          );
          return;
        }

        const payload = JSON.parse(rawString);
        const { type } = payload;

        switch (type) {
          case 'join': {
            const { orderId, authToken } = payload;
            if (!orderId || typeof orderId !== 'string') {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'INVALID_ORDER',
                  message: 'Identifiant de commande invalide.'
                })
              );
              return;
            }

            const tokenToVerify =
              typeof authToken === 'string' && authToken.trim() ? authToken.trim() : initialToken;
            if (!tokenToVerify) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'UNAUTHENTICATED',
                  message: 'Connexion requise pour rejoindre le suivi en direct.'
                })
              );
              return;
            }

            const decoded = verifyAuthToken(tokenToVerify);
            if (!decoded) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'UNAUTHENTICATED',
                  message: 'Session expirée ou jeton invalide.'
                })
              );
              return;
            }

            const db = getDb();
            const liveUser = db.data.users.find((u) => u.id === decoded.id);
            if (!liveUser || liveUser.isBanned) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'FORBIDDEN',
                  message: 'Compte introuvable ou suspendu.'
                })
              );
              return;
            }

            const order = db.data.orders.find((o) => o.id === orderId);
            if (!order) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'ORDER_NOT_FOUND',
                  message: 'Commande introuvable.'
                })
              );
              return;
            }

            if (!canAccessOrder(order, liveUser)) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'FORBIDDEN',
                  message: "Accès refusé : vous n'êtes pas autorisé sur ce canal de livraison."
                })
              );
              return;
            }

            if (currentClient) {
              cleanupClient(currentClient);
            }

            currentClient = {
              ws,
              orderId,
              userId: liveUser.id,
              userName: liveUser.name,
              role: liveUser.role,
              isAlive: true,
              messageTimestamps: []
            };

            if (!orderRooms.has(orderId)) {
              orderRooms.set(orderId, new Set());
            }
            orderRooms.get(orderId)!.add(currentClient);

            const history = order.messages || [];
            const activeParticipants = Array.from(orderRooms.get(orderId)!).map((c) => ({
              userId: c.userId,
              userName: c.userName,
              role: c.role
            }));

            ws.send(
              JSON.stringify({
                type: 'init',
                orderId,
                history,
                participants: activeParticipants,
                driverLocation: latestDriverLocations.get(orderId) || null,
                e2eeEnabled: true
              })
            );

            broadcastToRoom(
              orderId,
              {
                type: 'user:joined',
                user: {
                  userId: currentClient.userId,
                  userName: currentClient.userName,
                  role: currentClient.role
                },
                participants: activeParticipants
              },
              ws
            );
            break;
          }

          case 'message:send': {
            if (!currentClient) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'UNAUTHENTICATED',
                  message: 'Authentification requise avant d’envoyer un message.'
                })
              );
              return;
            }

            if (!checkRateLimit(currentClient)) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'RATE_LIMITED',
                  message: 'Trop de messages envoyés. Veuillez patienter un instant.'
                })
              );
              return;
            }

            const { text, msgType = 'chat', coordinates, encrypted = false, iv = '' } = payload;
            if (!text || typeof text !== 'string' || !text.trim()) return;
            if (text.length > 5000) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  code: 'PAYLOAD_TOO_LARGE',
                  message: 'Message trop long (5000 caractères max).'
                })
              );
              return;
            }

            const sanitizedMsgType = ['chat', 'instruction', 'quick_preset', 'status_update', 'location'].includes(
              msgType
            )
              ? msgType
              : 'chat';

            const sanitizedCoords =
              coordinates &&
              typeof coordinates.latitude === 'number' &&
              typeof coordinates.longitude === 'number' &&
              coordinates.latitude >= -90 &&
              coordinates.latitude <= 90 &&
              coordinates.longitude >= -180 &&
              coordinates.longitude <= 180
                ? { latitude: coordinates.latitude, longitude: coordinates.longitude }
                : undefined;

            const newMsg: ChatMessage = {
              id: `msg-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              senderId: currentClient.userId,
              senderName: currentClient.userName,
              senderRole: currentClient.role,
              text: text.trim(),
              timestamp: new Date().toISOString(),
              type: sanitizedMsgType as ChatMessage['type'],
              coordinates: sanitizedCoords,
              encrypted: Boolean(encrypted),
              iv: typeof iv === 'string' ? iv.slice(0, 100) : undefined,
              status: 'delivered',
              readBy: [currentClient.userId]
            };

            const clientRef = currentClient;
            await withDbLock(async () => {
              const db = getDb();
              const order = db.data.orders.find((o) => o.id === clientRef.orderId);
              if (order) {
                if (!order.messages) order.messages = [];
                if (!order.messages.some((m) => m.id === newMsg.id)) {
                  order.messages.push(newMsg);
                  await db.write();
                }
              }
            });

            broadcastToRoom(currentClient.orderId, {
              type: 'message:new',
              orderId: currentClient.orderId,
              message: newMsg
            });
            break;
          }

          case 'message:read': {
            if (!currentClient) return;
            const { messageIds } = payload;
            if (!Array.isArray(messageIds) || messageIds.length === 0) return;

            const validIds = messageIds.filter((id) => typeof id === 'string').slice(0, 50);
            if (validIds.length === 0) return;

            const readAt = new Date().toISOString();
            const clientRef = currentClient;

            const updatedIds = await withDbLock(async () => {
              const db = getDb();
              const order = db.data.orders.find((o) => o.id === clientRef.orderId);
              const changed: string[] = [];
              if (order && order.messages) {
                order.messages.forEach((msg: ChatMessage) => {
                  if (validIds.includes(msg.id) && msg.senderId !== clientRef.userId) {
                    msg.status = 'read';
                    msg.readAt = readAt;
                    if (!msg.readBy) msg.readBy = [];
                    if (!msg.readBy.includes(clientRef.userId)) {
                      msg.readBy.push(clientRef.userId);
                    }
                    changed.push(msg.id);
                  }
                });
                if (changed.length > 0) {
                  await db.write();
                }
              }
              return changed;
            });

            if (updatedIds.length > 0) {
              broadcastToRoom(currentClient.orderId, {
                type: 'message:read_ack',
                orderId: currentClient.orderId,
                messageIds: updatedIds,
                readerId: currentClient.userId,
                readerRole: currentClient.role,
                readAt
              });
            }
            break;
          }

          case 'typing': {
            if (!currentClient) return;
            broadcastToRoom(
              currentClient.orderId,
              {
                type: 'user:typing',
                orderId: currentClient.orderId,
                senderId: currentClient.userId,
                senderName: currentClient.userName,
                senderRole: currentClient.role,
                isTyping: Boolean(payload.isTyping)
              },
              ws
            );
            break;
          }

          case 'driver:location': {
            if (!currentClient || (currentClient.role !== 'driver' && currentClient.role !== 'admin')) return;
            const { coordinates, statusText } = payload;
            const normalized = normalizeCoordinates(coordinates);
            if (!normalized) return;

            const locationPayload = {
              coordinates: normalized,
              statusText: typeof statusText === 'string' ? statusText.slice(0, 100) : undefined,
              timestamp: new Date().toISOString()
            };
            latestDriverLocations.set(currentClient.orderId, locationPayload);

            broadcastToRoom(
              currentClient.orderId,
              {
                type: 'driver:location_update',
                orderId: currentClient.orderId,
                ...locationPayload
              },
              ws
            );
            break;
          }

          default:
            break;
        }
      } catch (err) {
        console.error('[WebSocket] Error processing message:', err);
      }
    });

    ws.on('close', () => {
      if (currentClient) {
        cleanupClient(currentClient);
      }
    });

    ws.on('error', (err) => {
      console.error('[WebSocket] Socket error:', err);
      if (currentClient) {
        cleanupClient(currentClient);
      }
    });
  });

  return wss;
}

function findClientByWs(ws: WebSocket): ClientConnection | undefined {
  for (const room of orderRooms.values()) {
    for (const client of room) {
      if (client.ws === ws) return client;
    }
  }
  return undefined;
}

function cleanupClient(client: ClientConnection) {
  const room = orderRooms.get(client.orderId);
  if (room) {
    room.delete(client);
    const remaining = Array.from(room).map((c) => ({
      userId: c.userId,
      userName: c.userName,
      role: c.role
    }));

    broadcastToRoom(client.orderId, {
      type: 'user:left',
      user: {
        userId: client.userId,
        userName: client.userName,
        role: client.role
      },
      participants: remaining
    });

    if (room.size === 0) {
      orderRooms.delete(client.orderId);
    }
  }
}

function broadcastToRoom(orderId: string, payload: any, senderWs?: WebSocket) {
  const room = orderRooms.get(orderId);
  if (!room) return;

  const data = JSON.stringify(payload);
  room.forEach((client) => {
    if (client.ws.readyState === WebSocket.OPEN) {
      if (!senderWs || client.ws !== senderWs) {
        client.ws.send(data);
      }
    }
  });
}
