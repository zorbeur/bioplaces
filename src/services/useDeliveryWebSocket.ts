import { useState, useEffect, useRef, useCallback } from 'react';
import { ChatMessage, User as UserType, LocationCoordinates } from '../types';
import { encryptText, decryptText } from '../utils/crypto';
import { getAuthToken } from './api';

export interface DeliveryParticipant {
  userId: string;
  userName: string;
  role: 'buyer' | 'seller' | 'driver' | 'admin';
}

export interface TypingUser {
  name: string;
  role: string;
  timestamp: number;
}

interface UseDeliveryWebSocketOptions {
  orderId: string;
  currentUser?: UserType | null;
  role?: 'buyer' | 'seller' | 'driver' | 'admin';
  onNewMessage?: (msg: ChatMessage) => void;
  initialMessages?: ChatMessage[];
}

const BASE_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 25000;
const BACKOFF_FACTOR = 1.8;

export function useDeliveryWebSocket({
  orderId,
  currentUser,
  onNewMessage,
  initialMessages = []
}: UseDeliveryWebSocketOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const [participants, setParticipants] = useState<DeliveryParticipant[]>([]);
  const [typingUsers, setTypingUsers] = useState<{ [key: string]: TypingUser }>({});
  const [driverLocation, setDriverLocation] = useState<{ coordinates: LocationCoordinates; statusText?: string; timestamp: string } | null>(null);
  const [reconnectAttempt, setReconnectAttempt] = useState<number>(0);

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const permanentErrorRef = useRef<boolean>(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);

  // Synchronize and decrypt initial messages
  useEffect(() => {
    let active = true;
    async function processInitialMessages() {
      if (!initialMessages || initialMessages.length === 0) return;
      const decrypted = await Promise.all(
        initialMessages.map(async (im) => {
          if (im.encrypted && im.iv) {
            const clear = await decryptText(im.text, im.iv, orderId);
            return { ...im, text: clear };
          }
          return im;
        })
      );

      if (active) {
        setMessages(prev => {
          const map = new Map<string, ChatMessage>();
          prev.forEach(m => map.set(m.id, m));
          decrypted.forEach(m => map.set(m.id, m));
          return Array.from(map.values());
        });
      }
    }

    processInitialMessages();
    return () => {
      active = false;
    };
  }, [initialMessages, orderId]);

  const scheduleReconnect = useCallback(() => {
    if (!isMountedRef.current || permanentErrorRef.current || !currentUser) return;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    const currentAttempt = reconnectAttemptsRef.current;
    const jitter = 0.8 + Math.random() * 0.4;
    const computedDelay = Math.min(
      BASE_RECONNECT_DELAY_MS * Math.pow(BACKOFF_FACTOR, currentAttempt),
      MAX_RECONNECT_DELAY_MS
    ) * jitter;

    const delayMs = Math.round(computedDelay);
    setStatus('connecting');
    setReconnectAttempt(currentAttempt + 1);

    reconnectTimeoutRef.current = setTimeout(() => {
      reconnectAttemptsRef.current += 1;
      if (isMountedRef.current && !permanentErrorRef.current) {
        connect();
      }
    }, delayMs);
  }, [currentUser]);

  const connect = useCallback(() => {
    if (!orderId || !currentUser || typeof window === 'undefined') {
      setStatus('disconnected');
      return;
    }

    permanentErrorRef.current = false;

    if (socketRef.current) {
      try {
        socketRef.current.close();
      } catch (e) {
        // ignore close error
      }
    }

    setStatus('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/delivery`;

    try {
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        if (!isMountedRef.current) return;
        setStatus('connected');
        reconnectAttemptsRef.current = 0;
        setReconnectAttempt(0);

        const authToken = getAuthToken();
        ws.send(JSON.stringify({
          type: 'join',
          orderId,
          ...(authToken ? { authToken } : {})
        }));
      };

      ws.onmessage = async (event) => {
        if (!isMountedRef.current) return;
        try {
          const data = JSON.parse(event.data);

          switch (data.type) {
            case 'init': {
              if (data.history && Array.isArray(data.history)) {
                const decryptedHistory = await Promise.all(
                  data.history.map(async (msg: ChatMessage) => {
                    if (msg.encrypted && msg.iv) {
                      const clear = await decryptText(msg.text, msg.iv, orderId);
                      return { ...msg, text: clear };
                    }
                    return msg;
                  })
                );
                setMessages(decryptedHistory);

                const unreadFromOthers = decryptedHistory
                  .filter((m: ChatMessage) => m.senderId !== currentUser.id && m.status !== 'read')
                  .map((m: ChatMessage) => m.id);

                if (unreadFromOthers.length > 0 && ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({
                    type: 'message:read',
                    orderId,
                    messageIds: unreadFromOthers
                  }));
                }
              }
              if (data.participants && Array.isArray(data.participants)) {
                setParticipants(data.participants);
              }
              if (data.driverLocation && data.driverLocation.coordinates) {
                setDriverLocation({
                  coordinates: data.driverLocation.coordinates,
                  statusText: data.driverLocation.statusText,
                  timestamp: data.driverLocation.timestamp
                });
              }
              break;
            }

            case 'user:joined':
            case 'user:left': {
              if (data.participants) {
                setParticipants(data.participants);
              }
              break;
            }

            case 'message:new': {
              const rawMsg: ChatMessage = data.message;
              let clearText = rawMsg.text;
              if (rawMsg.encrypted && rawMsg.iv) {
                clearText = await decryptText(rawMsg.text, rawMsg.iv, orderId);
              }
              const processedMsg = { ...rawMsg, text: clearText };

              setMessages(prev => {
                if (prev.some(m => m.id === processedMsg.id)) return prev;
                return [...prev, processedMsg];
              });

              if (onNewMessage) {
                onNewMessage(processedMsg);
              }

              if (rawMsg.senderId !== currentUser.id && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({
                  type: 'message:read',
                  orderId,
                  messageIds: [rawMsg.id]
                }));
              }
              break;
            }

            case 'message:read_ack': {
              const { messageIds, readAt, readerId } = data;
              if (Array.isArray(messageIds)) {
                setMessages(prev =>
                  prev.map(m => {
                    if (messageIds.includes(m.id)) {
                      const updatedReadBy = m.readBy ? [...m.readBy] : [];
                      if (readerId && !updatedReadBy.includes(readerId)) {
                        updatedReadBy.push(readerId);
                      }
                      return {
                        ...m,
                        status: 'read',
                        readAt: readAt || m.readAt || new Date().toISOString(),
                        readBy: updatedReadBy
                      };
                    }
                    return m;
                  })
                );
              }
              break;
            }

            case 'user:typing': {
              const { senderId, senderName, senderRole, isTyping } = data;
              setTypingUsers(prev => {
                const next = { ...prev };
                if (isTyping) {
                  next[senderId] = { name: senderName, role: senderRole, timestamp: Date.now() };
                } else {
                  delete next[senderId];
                }
                return next;
              });
              break;
            }

            case 'error': {
              console.warn('[WS Hook] Server error received:', data.message, data.code);
              if (data.code === 'UNAUTHENTICATED' || data.code === 'FORBIDDEN' || data.code === 'ORDER_NOT_FOUND') {
                permanentErrorRef.current = true;
                setStatus('error');
                if (reconnectTimeoutRef.current) {
                  clearTimeout(reconnectTimeoutRef.current);
                }
              }
              break;
            }

            case 'driver:location_update': {
              setDriverLocation({
                coordinates: data.coordinates,
                statusText: data.statusText,
                timestamp: data.timestamp
              });
              break;
            }

            default:
              break;
          }
        } catch (e) {
          console.error('[WS Hook] Message parse error:', e);
        }
      };

      ws.onclose = () => {
        if (!isMountedRef.current) return;
        if (!permanentErrorRef.current) {
          setStatus('disconnected');
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        if (!permanentErrorRef.current) {
          setStatus('error');
          scheduleReconnect();
        }
      };

    } catch (err) {
      console.error('[WS Hook] Failed to initialize WebSocket:', err);
      setStatus('error');
      scheduleReconnect();
    }
  }, [orderId, currentUser, onNewMessage, scheduleReconnect]);

  useEffect(() => {
    isMountedRef.current = true;
    connect();

    return () => {
      isMountedRef.current = false;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [connect]);

  // Clean up stale typing indicators every 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTypingUsers(prev => {
        let changed = false;
        const next: { [key: string]: TypingUser } = {};
        for (const key of Object.keys(prev)) {
          const user = prev[key];
          if (user && now - user.timestamp < 4500) {
            next[key] = user;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const sendMessage = useCallback(async (
    text: string,
    msgType: 'chat' | 'instruction' | 'quick_preset' = 'chat',
    coordinates?: LocationCoordinates
  ) => {
    if (!currentUser || !text.trim() || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }

    try {
      const { ciphertext, iv } = await encryptText(text.trim(), orderId);

      socketRef.current.send(JSON.stringify({
        type: 'message:send',
        text: ciphertext,
        encrypted: Boolean(iv),
        iv,
        msgType,
        coordinates
      }));

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      socketRef.current.send(JSON.stringify({
        type: 'typing',
        isTyping: false
      }));

      return true;
    } catch (err) {
      console.error('[WS Hook] Failed to encrypt or send message:', err);
      return false;
    }
  }, [currentUser, orderId]);

  const markMessagesAsRead = useCallback((messageIds: string[]) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN || messageIds.length === 0) {
      return;
    }

    socketRef.current.send(JSON.stringify({
      type: 'message:read',
      orderId,
      messageIds
    }));
  }, [orderId]);

  const sendTyping = useCallback((isTyping: boolean) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;

    socketRef.current.send(JSON.stringify({
      type: 'typing',
      isTyping
    }));

    if (isTyping) {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => {
        if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
          socketRef.current.send(JSON.stringify({
            type: 'typing',
            isTyping: false
          }));
        }
      }, 3500);
    }
  }, []);

  const sendDriverLocation = useCallback((coordinates: LocationCoordinates, statusText?: string) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;

    socketRef.current.send(JSON.stringify({
      type: 'driver:location',
      coordinates,
      statusText
    }));
  }, []);

  const manualReconnect = useCallback(() => {
    permanentErrorRef.current = false;
    reconnectAttemptsRef.current = 0;
    setReconnectAttempt(0);
    connect();
  }, [connect]);

  return {
    messages,
    status,
    participants,
    typingUsers: Object.values(typingUsers) as TypingUser[],
    driverLocation,
    reconnectAttempt,
    isE2EEActive: true,
    sendMessage,
    markMessagesAsRead,
    sendTyping,
    sendDriverLocation,
    reconnect: manualReconnect
  };
}
