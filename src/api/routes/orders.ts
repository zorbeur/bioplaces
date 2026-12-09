import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb, withDbLock } from '../db';
import { Order, User, ChatMessage } from '../../types';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth';
import { getWholesaleLinePricing } from '../../utils/pricing';

const router = Router();

export function isOrderBuyer(order: Order, user: User): boolean {
  return Boolean(order.buyerId && order.buyerId === user.id);
}

export function isOrderSeller(order: Order, user: User): boolean {
  if (user.role !== 'seller' || !user.sellerApproved) return false;
  const sellerFarm = user.producerName?.trim().toLowerCase();
  return Boolean(
    order.items?.some(
      (item) =>
        item.product?.sellerId === user.id ||
        (sellerFarm && item.product?.producer?.trim().toLowerCase() === sellerFarm)
    )
  );
}

export function isOrderDriver(order: Order, user: User): boolean {
  if (user.role !== 'driver' || !user.driverProfile?.isApproved) return false;
  const driverCode = user.driverProfile?.driverId;
  return Boolean(
    order.assignedDriverId &&
      (order.assignedDriverId === user.id || (driverCode && order.assignedDriverId === driverCode))
  );
}

export function canAccessOrder(order: Order, user: User): boolean {
  if (user.role === 'admin') return true;
  if (isOrderBuyer(order, user)) return true;
  if (isOrderSeller(order, user)) return true;
  if (isOrderDriver(order, user)) return true;
  return false;
}

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).optional(),
        product: z.object({ id: z.string().trim().min(1) }).optional(),
        quantity: z.number().int().min(1).max(1000)
      })
    )
    .min(1)
    .max(100),
  clientName: z.string().trim().min(2).max(100),
  clientPhone: z.string().trim().min(6).max(30),
  deliveryAddress: z.string().trim().min(4).max(300),
  coordinates: z
    .object({
      latitude: z.number().finite().min(-90).max(90),
      longitude: z.number().finite().min(-180).max(180),
      accuracy: z.number().finite().min(0).optional()
    })
    .optional(),
  notes: z.string().trim().max(1000).optional(),
  referralCode: z.string().trim().max(40).optional()
});

const updateStatusSchema = z.object({
  status: z.enum(['pending', 'preparing', 'delivering', 'delivered', 'cancelled']).optional(),
  assignedDriverId: z.union([z.string().trim().max(80), z.null()]).optional(),
  notes: z.string().trim().max(1000).optional(),
  deliveryCode: z.string().trim().max(60).optional()
});

const ratingSchema = z.object({
  rating: z.number().int().min(1).max(5),
  feedback: z.string().trim().max(500).optional()
});

const messageSchema = z.object({
  text: z.string().trim().min(1).max(5000),
  type: z.enum(['chat', 'instruction', 'quick_preset', 'status_update', 'location']).optional(),
  coordinates: z
    .object({
      latitude: z.number().finite().min(-90).max(90),
      longitude: z.number().finite().min(-180).max(180),
      accuracy: z.number().finite().min(0).optional()
    })
    .optional(),
  encrypted: z.boolean().optional(),
  iv: z.string().max(100).optional()
});

const ALLOWED_TRANSITIONS: Record<Order['status'], Order['status'][]> = {
  pending: ['preparing', 'cancelled'],
  preparing: ['delivering', 'cancelled'],
  delivering: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: []
};

// All order routes strictly require authentication
router.use(authenticate);

// Get orders scoped strictly to caller's role & ownership
router.get('/', (req: AuthRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const allOrders = db.data.orders || [];

  if (user.role === 'admin') {
    return res.json(allOrders);
  }

  if (user.role === 'buyer') {
    return res.json(allOrders.filter((o) => isOrderBuyer(o, user)));
  }

  if (user.role === 'seller') {
    if (!user.sellerApproved) return res.json([]);
    return res.json(allOrders.filter((o) => isOrderSeller(o, user)));
  }

  if (user.role === 'driver') {
    if (!user.driverProfile?.isApproved) return res.json([]);
    return res.json(
      allOrders.filter((o) => isOrderDriver(o, user) || (!o.assignedDriverId && o.status === 'preparing'))
    );
  }

  res.json([]);
});

// Get single order with strict authorization
router.get('/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const order = db.data.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ message: 'Commande introuvable.' });

  const openJobForApprovedDriver =
    user.role === 'driver' &&
    Boolean(user.driverProfile?.isApproved) &&
    !order.assignedDriverId &&
    order.status === 'preparing';

  if (!canAccessOrder(order, user) && !openJobForApprovedDriver) {
    return res.status(403).json({ message: 'Accès refusé à cette commande.' });
  }

  res.json(order);
});

// Create order: server computes pricing, fees, deposit and atomically reserves product stock
router.post('/', async (req: AuthRequest, res) => {
  try {
    const parsed = createOrderSchema.parse(req.body);
    const user = req.user!;

    const result = await withDbLock(async () => {
      const db = getDb();
      const settings = db.data.settings;

      if (!settings.isOrderingEnabled) {
        return {
          status: 403,
          message: "Les commandes sur la plateforme sont actuellement suspendues par l'administration."
        } as const;
      }

      // Aggregate quantities per productId first to prevent duplicate-line stock bypass
      const qtyByProductId = new Map<string, number>();
      for (const line of parsed.items) {
        const pid = line.productId || line.product?.id;
        if (!pid) {
          return { status: 400, message: 'Identifiant produit manquant dans le panier.' } as const;
        }
        qtyByProductId.set(pid, (qtyByProductId.get(pid) || 0) + line.quantity);
      }

      const canonicalItems: Order['items'] = [];
      for (const [pid, qty] of qtyByProductId.entries()) {
        const product = db.data.products.find((p) => p.id === pid);
        if (!product) {
          return { status: 400, message: `Produit introuvable (${pid}).` } as const;
        }
        if (product.stock < qty) {
          return {
            status: 409,
            message: `Stock insuffisant pour "${product.name}" (disponible : ${product.stock}).`
          } as const;
        }
        const pricing = getWholesaleLinePricing(product, qty);
        canonicalItems.push({
          product: { ...product },
          quantity: qty,
          unitPrice: pricing.discountedUnitPrice,
          discountPercent: pricing.discountPercent,
          lineTotal: pricing.lineTotal
        });
      }

      const subtotal = canonicalItems.reduce((sum, item) => sum + (item.lineTotal ?? item.product.price * item.quantity), 0);
      if (subtotal < settings.minOrderAmount) {
        return {
          status: 400,
          message: `Montant minimum de commande non atteint : ${settings.minOrderAmount.toLocaleString('fr-FR')} FCFA requis.`
        } as const;
      }

      // Optional referral code validation (first valid non-cancelled order only, cannot self-refer)
      let referralDiscount = 0;
      let referralCodeUsed: string | undefined;
      const rawReferral = parsed.referralCode?.trim().toUpperCase();
      if (rawReferral) {
        const hasPriorOrder = db.data.orders.some(
          (o) => o.buyerId === user.id && o.status !== 'cancelled'
        );
        if (hasPriorOrder) {
          return {
            status: 400,
            message: 'Le code de parrainage est réservé à votre première commande.'
          } as const;
        }
        const referrer = db.data.users.find(
          (u) => !u.isBanned && `TERROIR-${u.id.slice(-5).toUpperCase()}` === rawReferral
        );
        if (!referrer) {
          return {
            status: 400,
            message: 'Code de parrainage introuvable ou inactif.'
          } as const;
        }
        if (referrer.id === user.id) {
          return {
            status: 400,
            message: 'Vous ne pouvez pas utiliser votre propre code de parrainage.'
          } as const;
        }
        referralDiscount = Math.min(subtotal, Math.max(0, Number(settings.referralRewardAmount) || 0));
        referralCodeUsed = rawReferral;
      }

      const discountedSubtotal = Math.max(0, subtotal - referralDiscount);
      const deliveryFee =
        discountedSubtotal >= settings.freeDeliveryThreshold ? 0 : settings.baseDeliveryFee;
      const total = discountedSubtotal + deliveryFee;

      const depositRaw = canonicalItems.reduce((sum, item) => {
        const pct =
          item.product.depositPercentage !== undefined
            ? item.product.depositPercentage
            : settings.defaultDepositPercentage;
        if (pct > 0) {
          const lineBase = item.lineTotal ?? item.product.price * item.quantity;
          return sum + lineBase * (pct / 100);
        }
        return sum;
      }, 0);
      const depositRequiredAmount = Math.min(discountedSubtotal, Number(depositRaw.toFixed(2)));

      // Atomically decrement stock
      for (const [pid, qty] of qtyByProductId.entries()) {
        const product = db.data.products.find((p) => p.id === pid)!;
        product.stock = Math.max(0, product.stock - qty);
      }

      const newOrder: Order = {
        id: `ord-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        items: canonicalItems,
        subtotal,
        deliveryFee,
        referralDiscount: referralDiscount > 0 ? referralDiscount : undefined,
        referralCodeUsed,
        total,
        totalAmount: total,
        clientName: parsed.clientName,
        clientPhone: parsed.clientPhone,
        deliveryAddress: parsed.deliveryAddress,
        coordinates: parsed.coordinates,
        notes: parsed.notes,
        status: 'pending',
        createdAt: new Date().toISOString(),
        depositRequiredAmount: depositRequiredAmount > 0 ? depositRequiredAmount : undefined,
        depositPaid: depositRequiredAmount > 0 ? false : undefined,
        buyerId: user.id,
        messages: []
      };

      db.data.orders.unshift(newOrder);
      db.addLog(
        `COMMANDE CRÉÉE : #${newOrder.id.slice(-6).toUpperCase()} par ${user.name} (${total.toLocaleString('fr-FR')} FCFA${referralDiscount > 0 ? `, parrainage -${referralDiscount.toLocaleString('fr-FR')} FCFA` : ''}).`
      );
      await db.write();
      return { order: newOrder } as const;
    });

    if ('status' in result) {
      return res.status(result.status).json({ message: result.message });
    }

    res.status(201).json(result.order);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Données de commande invalides', errors: err.issues });
    }
    res.status(500).json({ message: 'Erreur lors de la création de la commande.' });
  }
});

// Pay required prepayment deposit
router.post('/:id/deposit', async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const result = await withDbLock(async () => {
      const db = getDb();
      const order = db.data.orders.find((o) => o.id === req.params.id);
      if (!order) return { status: 404, message: 'Commande introuvable.' } as const;

      if (user.role !== 'admin' && !isOrderBuyer(order, user)) {
        return { status: 403, message: 'Seul le client acheteur peut régler cet acompte.' } as const;
      }

      if (order.status === 'cancelled' || order.status === 'delivered') {
        return { status: 400, message: 'Impossible de payer un acompte sur une commande clôturée.' } as const;
      }

      order.depositPaid = true;
      db.addLog(`ACOMPTE PAYÉ : Commande #${order.id.slice(-6).toUpperCase()} débloquée.`);
      await db.write();
      return { order } as const;
    });

    if ('status' in result) {
      return res.status(result.status).json({ message: result.message });
    }
    res.json(result.order);
  } catch (err: any) {
    res.status(500).json({ message: "Erreur lors de l'enregistrement de l'acompte." });
  }
});

// Update order status, assign driver, or update delivery notes
router.patch('/:id/status', async (req: AuthRequest, res) => {
  try {
    const parsed = updateStatusSchema.parse(req.body);
    const user = req.user!;

    const result = await withDbLock(async () => {
      const db = getDb();
      const order = db.data.orders.find((o) => o.id === req.params.id);
      if (!order) return { status: 404, message: 'Commande introuvable.' } as const;

      const isAdmin = user.role === 'admin';
      const isBuyer = isOrderBuyer(order, user);
      const isSeller = isOrderSeller(order, user);
      const isDriverAssigned = isOrderDriver(order, user);
      const isApprovedDriver = user.role === 'driver' && Boolean(user.driverProfile?.isApproved);

      // Driver assignment checks
      if (parsed.assignedDriverId !== undefined) {
        if (!isAdmin && !isSeller && !isApprovedDriver) {
          return { status: 403, message: "Vous n'êtes pas autorisé à affecter un livreur." } as const;
        }

        if (parsed.assignedDriverId === null || parsed.assignedDriverId === '') {
          if (!isAdmin && !isSeller) {
            return { status: 403, message: 'Seul un vendeur ou administrateur peut retirer un livreur.' } as const;
          }
          order.assignedDriverId = undefined;
        } else {
          const targetDriverId = parsed.assignedDriverId;
          if (isApprovedDriver && !isAdmin) {
            const selfIds = [user.id, user.driverProfile?.driverId].filter(Boolean);
            if (!selfIds.includes(targetDriverId)) {
              return { status: 403, message: 'Un livreur ne peut prendre en charge que ses propres courses.' } as const;
            }
            if (order.assignedDriverId && !selfIds.includes(order.assignedDriverId)) {
              return { status: 409, message: 'Cette commande est déjà attribuée à un autre livreur.' } as const;
            }
          } else {
            const matchedDriver = db.data.users.find(
              (u) =>
                u.role === 'driver' &&
                !u.isBanned &&
                u.driverProfile?.isApproved &&
                (u.id === targetDriverId || u.driverProfile.driverId === targetDriverId)
            );
            if (!matchedDriver) {
              return { status: 400, message: 'Livreur introuvable ou non agréé.' } as const;
            }
          }
          order.assignedDriverId = targetDriverId;
        }
      }

      // Notes update check
      if (parsed.notes !== undefined) {
        if (!isAdmin && !isBuyer) {
          return { status: 403, message: 'Seul le client ou un admin peut modifier les consignes.' } as const;
        }
        order.notes = parsed.notes;
      }

      // Status transition state machine + RBAC
      if (parsed.status && parsed.status !== order.status) {
        const nextStatus = parsed.status;
        const allowedNext = ALLOWED_TRANSITIONS[order.status] || [];
        if (!allowedNext.includes(nextStatus)) {
          return {
            status: 400,
            message: `Transition de statut interdite : ${order.status} -> ${nextStatus}.`
          } as const;
        }

        if (nextStatus === 'preparing') {
          if (!isAdmin && !isSeller) {
            return {
              status: 403,
              message: 'Seul le producteur validé ou un admin peut démarrer la préparation.'
            } as const;
          }
          if (order.depositRequiredAmount && order.depositRequiredAmount > 0 && !order.depositPaid && !isAdmin) {
            return {
              status: 400,
              message: "L'acompte client doit être réglé avant de démarrer la préparation."
            } as const;
          }
        } else if (nextStatus === 'delivering') {
          const canDriverTake =
            isApprovedDriver && (isDriverAssigned || (!order.assignedDriverId && order.status === 'preparing'));
          if (!isAdmin && !isSeller && !canDriverTake) {
            return {
              status: 403,
              message: 'Permissions insuffisantes pour passer la commande en livraison.'
            } as const;
          }
          if (canDriverTake && !order.assignedDriverId) {
            order.assignedDriverId = user.driverProfile?.driverId || user.id;
          }
        } else if (nextStatus === 'delivered') {
          if (!isAdmin && !isDriverAssigned) {
            return {
              status: 403,
              message: 'Seul le livreur agréé assigné ou un administrateur peut clôturer la livraison.'
            } as const;
          }
          if (!isAdmin) {
            const expectedCode = `TERROIR-QR-${order.id.slice(-6).toUpperCase()}`;
            const submitted = (parsed.deliveryCode || '').trim().toUpperCase();
            if (!submitted || (submitted !== expectedCode && submitted !== order.id.toUpperCase())) {
              return {
                status: 400,
                message: 'Code de confirmation client (TERROIR-QR-...) requis et vérifié pour clôturer la livraison.'
              } as const;
            }
          }
        } else if (nextStatus === 'cancelled') {
          const canCancel =
            isAdmin ||
            (isBuyer && (order.status === 'pending' || order.status === 'preparing')) ||
            (isSeller && (order.status === 'pending' || order.status === 'preparing'));
          if (!canCancel) {
            return {
              status: 403,
              message: 'Annulation non autorisée à ce stade de la livraison.'
            } as const;
          }
        }

        const prevStatus = order.status;
        order.status = nextStatus;

        // Restore product stocks on cancellation
        if (nextStatus === 'cancelled' && prevStatus !== 'cancelled') {
          for (const item of order.items) {
            const product = db.data.products.find((p) => p.id === item.product?.id);
            if (product) {
              product.stock += item.quantity;
            }
          }
          db.addLog(`ANNULATION : Stock restitué pour la commande #${order.id.slice(-6).toUpperCase()}.`);
        }

        // Award fidelity, referral & courier points on delivery completion
        if (nextStatus === 'delivered' && prevStatus !== 'delivered') {
          if (order.assignedDriverId) {
            const drv = db.data.users.find(
              (u) => u.id === order.assignedDriverId || u.driverProfile?.driverId === order.assignedDriverId
            );
            if (drv) {
              drv.score = (drv.score || 0) + 15;
            }
          }
          if (order.buyerId) {
            const buyer = db.data.users.find((u) => u.id === order.buyerId);
            if (buyer) {
              buyer.score = (buyer.score || 0) + 10;
            }
          }
          if (order.referralCodeUsed) {
            const referrer = db.data.users.find(
              (u) => `TERROIR-${u.id.slice(-5).toUpperCase()}` === order.referralCodeUsed
            );
            if (referrer && referrer.id !== order.buyerId) {
              referrer.score = (referrer.score || 0) + 25;
            }
          }
          db.addLog(`LIVRAISON VALIDÉE : Points attribués pour #${order.id.slice(-6).toUpperCase()}.`);
        } else {
          db.addLog(
            `COMMANDE #${order.id.slice(-6).toUpperCase()} : Statut passé à [${nextStatus.toUpperCase()}].`
          );
        }
      }

      await db.write();
      return { order } as const;
    });

    if ('status' in result) {
      return res.status(result.status).json({ message: result.message });
    }
    res.json(result.order);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Requête de mise à jour invalide', errors: err.issues });
    }
    res.status(500).json({ message: 'Erreur lors de la mise à jour de la commande.' });
  }
});

// Submit delivery rating & feedback once delivered
router.post('/:id/rating', async (req: AuthRequest, res) => {
  try {
    const parsed = ratingSchema.parse(req.body);
    const user = req.user!;

    const result = await withDbLock(async () => {
      const db = getDb();
      const order = db.data.orders.find((o) => o.id === req.params.id);
      if (!order) return { status: 404, message: 'Commande introuvable.' } as const;

      if (user.role !== 'admin' && !isOrderBuyer(order, user)) {
        return { status: 403, message: 'Seul le client acheteur peut évaluer cette livraison.' } as const;
      }
      if (order.status !== 'delivered') {
        return { status: 400, message: 'La commande doit être livrée avant d’être évaluée.' } as const;
      }
      if (order.rating !== undefined) {
        return { status: 409, message: 'Cette livraison a déjà été évaluée.' } as const;
      }

      order.rating = parsed.rating;
      order.feedback = parsed.feedback;

      if (parsed.rating >= 4 && order.assignedDriverId) {
        const drv = db.data.users.find(
          (u) => u.id === order.assignedDriverId || u.driverProfile?.driverId === order.assignedDriverId
        );
        if (drv) {
          drv.score = (drv.score || 0) + parsed.rating;
        }
      }

      // Recalculate product ratings in catalog
      const ratedProductIds = new Set<string>();
      for (const item of order.items || []) {
        const pid = item.product?.id;
        if (!pid || ratedProductIds.has(pid)) continue;
        ratedProductIds.add(pid);
        const prod = db.data.products.find((p) => p.id === pid);
        if (prod) {
          const prevCount = prod.reviewCount || 0;
          const baseCount = prevCount > 0 ? prevCount : 1;
          const prevAvg = Number(prod.rating) || 5;
          const nextAvg = ((prevAvg * baseCount) + parsed.rating) / (baseCount + 1);
          prod.rating = Number(nextAvg.toFixed(1));
          prod.reviewCount = prevCount + 1;
        }
      }

      db.addLog(`ÉVALUATION : ${parsed.rating}/5★ enregistrée pour #${order.id.slice(-6).toUpperCase()}.`);
      await db.write();
      return { order } as const;
    });

    if ('status' in result) {
      return res.status(result.status).json({ message: result.message });
    }
    res.json(result.order);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Note invalide (1 à 5)', errors: err.issues });
    }
    res.status(500).json({ message: "Erreur lors de l'enregistrement de l'évaluation." });
  }
});

// Persist chat message via REST (with server-assigned sender identity)
router.post('/:id/messages', async (req: AuthRequest, res) => {
  try {
    const parsed = messageSchema.parse(req.body);
    const user = req.user!;

    const result = await withDbLock(async () => {
      const db = getDb();
      const order = db.data.orders.find((o) => o.id === req.params.id);
      if (!order) return { status: 404, message: 'Commande introuvable.' } as const;

      if (!canAccessOrder(order, user)) {
        return { status: 403, message: 'Accès non autorisé à la messagerie de cette commande.' } as const;
      }

      const newMessage: ChatMessage = {
        id: `msg-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        senderId: user.id,
        senderName: user.name,
        senderRole: user.role,
        text: parsed.text,
        timestamp: new Date().toISOString(),
        type: parsed.type || 'chat',
        coordinates: parsed.coordinates,
        encrypted: parsed.encrypted,
        iv: parsed.iv,
        status: 'delivered',
        readBy: [user.id]
      };

      if (!order.messages) order.messages = [];
      order.messages.push(newMessage);
      db.addLog(`MESSAGE : ${user.name} [${user.role.toUpperCase()}] sur #${order.id.slice(-6).toUpperCase()}.`);
      await db.write();
      return { message: newMessage } as const;
    });

    if ('status' in result) {
      return res.status(result.status).json({ message: result.message });
    }
    res.status(201).json(result.message);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Message invalide', errors: err.issues });
    }
    res.status(500).json({ message: "Erreur lors de l'envoi du message." });
  }
});

// Admin-only purge of orders
router.delete('/', requireRole(['admin']), async (req: AuthRequest, res) => {
  await withDbLock(async () => {
    const db = getDb();
    db.data.orders = [];
    db.addLog(`ADMINISTRATION : Historique des commandes purgé par ${req.user!.name}.`);
    await db.write();
  });
  res.status(204).send();
});

export default router;
