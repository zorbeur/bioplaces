import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb, withDbLock } from '../db';
import { Product } from '../../types';
import { authenticate, requireRole, requireApprovedPro, AuthRequest } from '../middleware/auth';

const router = Router();

const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(1000)
  .refine(
    (val) => val.startsWith('https://') || val.startsWith('http://') || val.startsWith('/'),
    'URL d\'image invalide (http://, https:// ou chemin relatif requis).'
  );

const createProductSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80),
  price: z.number().finite().positive().max(10_000_000),
  originalPrice: z.number().finite().positive().max(10_000_000).optional(),
  unit: z.string().trim().min(1).max(30),
  producer: z.string().trim().min(2).max(100).optional(),
  productionPlace: z.string().trim().min(2).max(120).optional(),
  imageUrl: safeImageUrlSchema,
  images: z.array(safeImageUrlSchema).max(6).optional(),
  description: z.string().trim().min(3).max(2000),
  stock: z.number().finite().min(0).max(1_000_000),
  origin: z.string().trim().max(100).optional(),
  isBio: z.boolean().optional(),
  isAntiGaspi: z.boolean().optional(),
  discountPercent: z.number().finite().min(0).max(95).optional(),
  wholesaleTiers: z.any().optional(),
  depositPercentage: z.number().finite().min(0).max(100).optional()
});

const updateProductSchema = createProductSchema.partial();

router.get('/', (_req, res) => {
  const db = getDb();
  res.json(db.data.products);
});

router.post(
  '/',
  authenticate,
  requireRole(['seller', 'admin']),
  requireApprovedPro,
  async (req: AuthRequest, res) => {
    try {
      const parsed = createProductSchema.parse(req.body);
      const user = req.user!;

      const created = await withDbLock(async () => {
        const db = getDb();
        const newProduct: Product = {
          id: `prod-${crypto.randomUUID()}`,
          name: parsed.name,
          category: parsed.category,
          price: parsed.price,
          originalPrice: parsed.originalPrice,
          unit: parsed.unit,
          producer:
            user.role === 'seller'
              ? user.producerName || user.name
              : parsed.producer || user.producerName || user.name,
          productionPlace:
            user.role === 'seller'
              ? user.productionPlace || 'Ferme Locale'
              : parsed.productionPlace || 'Ferme Locale',
          imageUrl: parsed.imageUrl,
          images: parsed.images && parsed.images.length > 0 ? parsed.images : [parsed.imageUrl],
          description: parsed.description,
          stock: Math.floor(parsed.stock),
          origin: parsed.origin,
          isBio: parsed.isBio,
          isAntiGaspi: parsed.isAntiGaspi,
          discountPercent: parsed.discountPercent,
          wholesaleTiers: parsed.wholesaleTiers,
          rating: 5.0,
          reviewCount: 0,
          sellerId: user.id,
          depositPercentage: parsed.depositPercentage ?? 0
        };

        db.data.products.push(newProduct);
        db.addLog(`CATALOGUE : Produit "${newProduct.name}" ajouté par ${user.name}.`);
        await db.write();
        return newProduct;
      });

      res.status(201).json(created);
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: 'Données produit invalides', errors: err.issues });
      }
      res.status(500).json({ message: 'Erreur lors de la création du produit.' });
    }
  }
);

router.put(
  '/:id',
  authenticate,
  requireRole(['seller', 'admin']),
  requireApprovedPro,
  async (req: AuthRequest, res) => {
    try {
      const parsed = updateProductSchema.parse(req.body);
      const user = req.user!;

      const result = await withDbLock(async () => {
        const db = getDb();
        const index = db.data.products.findIndex((p) => p.id === req.params.id);
        if (index === -1) return { notFound: true } as const;

        const existing = db.data.products[index];
        const sellerMatchesProducer =
          user.role === 'seller' &&
          ((existing.sellerId && existing.sellerId === user.id) ||
            (!existing.sellerId &&
              user.producerName &&
              existing.producer.toLowerCase() === user.producerName.toLowerCase()));

        if (user.role === 'seller' && !sellerMatchesProducer) {
          return { forbidden: true } as const;
        }

        const updated: Product = {
          ...existing,
          name: parsed.name ?? existing.name,
          category: parsed.category ?? existing.category,
          price: parsed.price ?? existing.price,
          originalPrice: parsed.originalPrice !== undefined ? parsed.originalPrice : existing.originalPrice,
          unit: parsed.unit ?? existing.unit,
          imageUrl: parsed.imageUrl ?? existing.imageUrl,
          images: parsed.images ?? existing.images,
          description: parsed.description ?? existing.description,
          stock: parsed.stock !== undefined ? Math.floor(parsed.stock) : existing.stock,
          origin: parsed.origin !== undefined ? parsed.origin : existing.origin,
          isBio: parsed.isBio !== undefined ? parsed.isBio : existing.isBio,
          isAntiGaspi: parsed.isAntiGaspi !== undefined ? parsed.isAntiGaspi : existing.isAntiGaspi,
          discountPercent:
            parsed.discountPercent !== undefined ? parsed.discountPercent : existing.discountPercent,
          wholesaleTiers:
            parsed.wholesaleTiers !== undefined ? parsed.wholesaleTiers : existing.wholesaleTiers,
          depositPercentage:
            parsed.depositPercentage !== undefined ? parsed.depositPercentage : existing.depositPercentage
        };

        db.data.products[index] = updated;
        await db.write();
        return { product: updated } as const;
      });

      if ('notFound' in result) return res.status(404).json({ message: 'Produit introuvable.' });
      if ('forbidden' in result) {
        return res.status(403).json({ message: 'Non autorisé à modifier ce produit.' });
      }
      res.json(result.product);
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: 'Données produit invalides', errors: err.issues });
      }
      res.status(500).json({ message: 'Erreur lors de la mise à jour du produit.' });
    }
  }
);

router.delete(
  '/:id',
  authenticate,
  requireRole(['seller', 'admin']),
  requireApprovedPro,
  async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const result = await withDbLock(async () => {
        const db = getDb();
        const index = db.data.products.findIndex((p) => p.id === req.params.id);
        if (index === -1) return { notFound: true } as const;

        const existing = db.data.products[index];
        const sellerMatchesProducer =
          user.role === 'seller' &&
          ((existing.sellerId && existing.sellerId === user.id) ||
            (!existing.sellerId &&
              user.producerName &&
              existing.producer.toLowerCase() === user.producerName.toLowerCase()));

        if (user.role === 'seller' && !sellerMatchesProducer) {
          return { forbidden: true } as const;
        }

        const removed = db.data.products.splice(index, 1)[0];
        db.addLog(`CATALOGUE : Produit "${removed.name}" supprimé par ${user.name}.`);
        await db.write();
        return { deleted: true } as const;
      });

      if ('notFound' in result) return res.status(404).json({ message: 'Produit introuvable.' });
      if ('forbidden' in result) {
        return res.status(403).json({ message: 'Non autorisé à supprimer ce produit.' });
      }
      res.json({ message: 'Produit supprimé' });
    } catch (err: any) {
      res.status(500).json({ message: 'Erreur lors de la suppression du produit.' });
    }
  }
);

export default router;
