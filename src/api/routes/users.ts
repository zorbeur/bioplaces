import { Router } from 'express';
import { z } from 'zod';
import { getDb, withDbLock } from '../db';
import { User } from '../../types';
import { authenticate, requireRole, requireApprovedPro, AuthRequest } from '../middleware/auth';

const router = Router();

function sanitizeUser(user: User) {
  const { password: _pw, ...safeUser } = user;
  return safeUser;
}

function toPublicDriver(user: User) {
  return {
    id: user.id,
    name: user.name,
    role: 'driver' as const,
    avatarUrl: user.avatarUrl,
    joinedAt: user.joinedAt,
    score: user.score || 0,
    driverProfile: user.driverProfile
      ? {
          driverId: user.driverProfile.driverId,
          vehicleModel: user.driverProfile.vehicleModel,
          vehicleType: user.driverProfile.vehicleType,
          idVerified: Boolean(user.driverProfile.idVerified),
          vehiclePaperVerified: Boolean(user.driverProfile.vehiclePaperVerified),
          isApproved: Boolean(user.driverProfile.isApproved)
        }
      : undefined
  };
}

// Public non-PII leaderboard of approved, active drivers
router.get('/leaderboard', (_req, res) => {
  const db = getDb();
  const approvedDrivers = db.data.users
    .filter((u) => u.role === 'driver' && !u.isBanned && u.driverProfile?.isApproved)
    .map(toPublicDriver)
    .sort((a, b) => (b.score || 0) - (a.score || 0));
  res.json(approvedDrivers);
});

// Approved sellers / admins can look up an approved driver by their Driver ID
router.get(
  '/drivers/:driverId',
  authenticate,
  requireRole(['seller', 'admin']),
  requireApprovedPro,
  (req: AuthRequest, res) => {
    const db = getDb();
    const targetId = String(req.params.driverId || '').trim().toUpperCase();
    if (!targetId) {
      return res.status(400).json({ message: 'Identifiant livreur requis.' });
    }
    const driver = db.data.users.find(
      (u) =>
        u.role === 'driver' &&
        !u.isBanned &&
        u.driverProfile?.isApproved &&
        u.driverProfile.driverId.toUpperCase() === targetId
    );
    if (!driver) {
      return res.status(404).json({ message: 'Aucun livreur agréé actif trouvé avec cet identifiant.' });
    }
    res.json(toPublicDriver(driver));
  }
);

// Approved sellers can persist their linked partner driver IDs (max 3)
const updateSellerDriversSchema = z.object({
  registeredDriverIds: z.array(z.string().trim().min(3).max(60)).max(3)
});

router.patch(
  '/me/drivers',
  authenticate,
  requireRole(['seller']),
  requireApprovedPro,
  async (req: AuthRequest, res) => {
    try {
      const { registeredDriverIds } = updateSellerDriversSchema.parse(req.body);
      const uniqueIds = Array.from(new Set(registeredDriverIds.map((id) => id.toUpperCase())));

      const result = await withDbLock(async () => {
        const db = getDb();
        const seller = db.data.users.find((u) => u.id === req.user!.id);
        if (!seller) return { notFound: true } as const;

        const canonicalIds: string[] = [];
        for (const drvCode of uniqueIds) {
          const match = db.data.users.find(
            (u) =>
              u.role === 'driver' &&
              !u.isBanned &&
              u.driverProfile?.isApproved &&
              u.driverProfile.driverId.toUpperCase() === drvCode
          );
          if (!match || !match.driverProfile) {
            return { invalidDriver: drvCode } as const;
          }
          canonicalIds.push(match.driverProfile.driverId);
        }

        seller.registeredDriverIds = canonicalIds;
        db.addLog(`PRODUCTEUR [${seller.producerName || seller.name}] : Liste des livreurs partenaires mise à jour (${canonicalIds.length}/3).`);
        await db.write();
        return { user: sanitizeUser(seller) } as const;
      });

      if ('notFound' in result) return res.status(404).json({ message: 'Compte introuvable.' });
      if ('invalidDriver' in result) {
        return res.status(400).json({
          message: `Le livreur "${result.invalidDriver}" est introuvable, suspendu ou non agréé.`
        });
      }

      res.json(result.user);
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: 'Liste de livreurs invalide (maximum 3)', errors: err.issues });
      }
      res.status(500).json({ message: 'Erreur lors de la mise à jour des livreurs partenaires.' });
    }
  }
);

// Admin-only full user listing
router.get('/', authenticate, requireRole(['admin']), (_req: AuthRequest, res) => {
  const db = getDb();
  res.json(db.data.users.map(sanitizeUser));
});

// User can get their own profile
router.get('/me', authenticate, (req: AuthRequest, res) => {
  res.json(sanitizeUser(req.user!));
});

const adminUpdateUserSchema = z.object({
  role: z.enum(['buyer', 'seller', 'driver', 'admin']).optional(),
  sellerApproved: z.boolean().optional(),
  producerName: z.string().trim().min(2).max(100).optional(),
  productionPlace: z.string().trim().min(2).max(120).optional(),
  isBanned: z.boolean().optional(),
  driverProfile: z
    .object({
      vehicleModel: z.string().trim().min(2).max(100).optional(),
      vehicleType: z.enum(['bike', 'cargo_bike', 'scooter', 'van', 'electric_car']).optional(),
      vehiclePlate: z.string().trim().max(30).optional(),
      vehiclePaperName: z.string().trim().max(150).optional(),
      vehiclePaperData: z.string().max(550_000).optional(),
      identityDocName: z.string().trim().max(150).optional(),
      identityDocData: z.string().max(550_000).optional(),
      idVerified: z.boolean().optional(),
      vehiclePaperVerified: z.boolean().optional(),
      idRejectionReason: z.string().trim().max(300).optional(),
      vehiclePaperRejectionReason: z.string().trim().max(300).optional(),
      isApproved: z.boolean().optional(),
      driverId: z.string().trim().min(3).max(60).optional()
    })
    .optional()
});

// Admin can update roles, pro approvals, and ban status
router.patch('/:id/role', authenticate, requireRole(['admin']), async (req: AuthRequest, res) => {
  try {
    const parsed = adminUpdateUserSchema.parse(req.body);

    const result = await withDbLock(async () => {
      const db = getDb();
      const user = db.data.users.find((u) => u.id === req.params.id);
      if (!user) return { notFound: true } as const;

      // Self-protection checks
      if (user.id === req.user!.id) {
        if (parsed.isBanned === true) {
          return { forbidden: 'Vous ne pouvez pas suspendre votre propre compte administrateur.' } as const;
        }
        if (parsed.role && parsed.role !== 'admin') {
          return { forbidden: 'Vous ne pouvez pas rétrograder votre propre rôle administrateur.' } as const;
        }
      }

      // Last-admin protection
      const isDemotingOrBanningAdmin =
        user.role === 'admin' &&
        ((parsed.role && parsed.role !== 'admin') || parsed.isBanned === true);
      if (isDemotingOrBanningAdmin) {
        const remainingAdmins = db.data.users.filter(
          (u) => u.id !== user.id && u.role === 'admin' && !u.isBanned
        );
        if (remainingAdmins.length === 0) {
          return {
            forbidden: 'Impossible de retirer ou suspendre le dernier administrateur actif.'
          } as const;
        }
      }

      if (parsed.role !== undefined) user.role = parsed.role;
      if (parsed.sellerApproved !== undefined) user.sellerApproved = parsed.sellerApproved;
      if (parsed.producerName !== undefined) user.producerName = parsed.producerName;
      if (parsed.productionPlace !== undefined) user.productionPlace = parsed.productionPlace;
      if (parsed.isBanned !== undefined) user.isBanned = parsed.isBanned;
      if (parsed.driverProfile !== undefined) {
        user.driverProfile = {
          ...(user.driverProfile || {
            vehicleModel: 'Véhicule',
            vehicleType: 'cargo_bike',
            idVerified: false,
            isApproved: false,
            driverId: `DRV-${user.id.slice(0, 6).toUpperCase()}`
          }),
          ...parsed.driverProfile
        };
      }

      db.addLog(`ADMINISTRATION : Compte [${user.name}] mis à jour par ${req.user!.name}.`);
      await db.write();
      return { user: sanitizeUser(user) } as const;
    });

    if ('notFound' in result) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    if ('forbidden' in result) return res.status(400).json({ message: result.forbidden });

    res.json(result.user);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Données utilisateur invalides', errors: err.issues });
    }
    res.status(500).json({ message: "Erreur lors de la modification de l'utilisateur." });
  }
});

export default router;
