import { Router } from 'express';
import { z } from 'zod';
import { getDb, withDbLock, DEFAULT_PLATFORM_SETTINGS } from '../db';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth';

export const settingsRouter = Router();
export const logsRouter = Router();

const settingsSchema = z.object({
  marketName: z.string().trim().min(2).max(80).optional(),
  freeDeliveryThreshold: z.number().finite().min(0).max(10_000_000).optional(),
  baseDeliveryFee: z.number().finite().min(0).max(1_000_000).optional(),
  referralRewardAmount: z.number().finite().min(0).max(1_000_000).optional(),
  minOrderAmount: z.number().finite().min(0).max(1_000_000).optional(),
  defaultDepositPercentage: z.number().finite().min(0).max(100).optional(),
  isOrderingEnabled: z.boolean().optional(),
  categories: z.array(z.string().trim().min(1).max(60)).min(1).max(30).optional()
});

settingsRouter.get('/', (_req, res) => {
  const db = getDb();
  res.json(db.data.settings || DEFAULT_PLATFORM_SETTINGS);
});

settingsRouter.put('/', authenticate, requireRole(['admin']), async (req: AuthRequest, res) => {
  try {
    const parsed = settingsSchema.parse(req.body);
    const updated = await withDbLock(async () => {
      const db = getDb();
      db.data.settings = {
        ...db.data.settings,
        ...parsed
      };
      db.addLog(`ADMINISTRATION : Paramètres de la plateforme mis à jour par ${req.user!.name}.`);
      await db.write();
      return db.data.settings;
    });
    res.json(updated);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Paramètres invalides', errors: err.issues });
    }
    res.status(500).json({ message: 'Erreur lors de la mise à jour des paramètres.' });
  }
});

logsRouter.get('/', authenticate, requireRole(['admin']), (_req: AuthRequest, res) => {
  const db = getDb();
  res.json({ logs: db.data.logs || [] });
});

const logEntrySchema = z.object({
  message: z.string().trim().min(1).max(300)
});

logsRouter.post('/', authenticate, requireRole(['admin']), async (req: AuthRequest, res) => {
  try {
    const { message } = logEntrySchema.parse(req.body);
    const entry = await withDbLock(async () => {
      const db = getDb();
      const created = db.addLog(message);
      await db.write();
      return created;
    });
    res.status(201).json({ entry });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Message de journal invalide', errors: err.issues });
    }
    res.status(500).json({ message: "Erreur lors de l'enregistrement du journal." });
  }
});
