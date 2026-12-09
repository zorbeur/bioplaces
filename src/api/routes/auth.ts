import { Router, Request } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb, withDbLock } from '../db';
import { User } from '../../types';
import { signAuthToken, setAuthCookie, clearAuthCookie } from '../utils/jwt';
import { authRateLimiter } from '../middleware/auth';

const router = Router();

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUser(user: User) {
  const { password: _pw, ...safe } = user;
  return safe;
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  return `${proto}://${host}`.replace(/\/$/, '');
}

const safeDocDataSchema = z
  .string()
  .max(550_000, 'Fichier justificatif trop volumineux (max ~400 Ko après compression).')
  .refine(
    (val) => /^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(val),
    'Format DataURL invalide pour le justificatif.'
  );

const registerDriverProfileSchema = z.object({
  vehicleModel: z.string().trim().min(2).max(100),
  vehicleType: z.enum(['bike', 'cargo_bike', 'scooter', 'van', 'electric_car']),
  vehiclePlate: z.string().trim().max(30).optional(),
  vehiclePaperName: z.string().trim().min(2).max(150),
  vehiclePaperData: safeDocDataSchema.optional(),
  identityDocName: z.string().trim().min(2).max(150),
  identityDocData: safeDocDataSchema.optional()
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nom trop court (2 caractères minimum)').max(80),
  email: z.string().trim().email('Adresse e-mail invalide').max(150),
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères').max(128),
  role: z.enum(['buyer', 'seller', 'driver']).optional(),
  producerName: z.string().trim().min(2).max(100).optional(),
  productionPlace: z.string().trim().min(2).max(120).optional(),
  driverProfile: registerDriverProfileSchema.optional()
});

const loginSchema = z.object({
  email: z.string().trim().email().max(150),
  password: z.string().min(1).max(128)
});

const claimAdminSchema = z.object({
  name: z.string().trim().min(2, 'Nom trop court').max(80),
  email: z.string().trim().email('Adresse e-mail invalide').max(150),
  password: z.string().min(8, 'Mot de passe de 8 caractères minimum requis').max(128),
  passcode: z.string().max(128).optional()
});

// Check whether initial administrator has already been claimed
router.get('/admin-status', (_req, res) => {
  const db = getDb();
  const hasActiveAdmin = db.data.users.some((u) => u.role === 'admin' && !u.isBanned);
  res.json({
    adminClaimed: db.data.adminClaimed || hasActiveAdmin,
    requiresPasscode: Boolean(process.env.ADMIN_PASSCODE?.trim())
  });
});

// Secure one-time bootstrap endpoint to claim the first administrator account
router.post('/claim-admin', authRateLimiter(15, 60_000), async (req, res) => {
  try {
    const parsed = claimAdminSchema.parse(req.body);
    const configuredPasscode = process.env.ADMIN_PASSCODE?.trim();

    if (configuredPasscode) {
      if (!parsed.passcode || !safeEqualStrings(parsed.passcode.trim(), configuredPasscode)) {
        return res.status(403).json({
          message: "Code d'initialisation administrateur (ADMIN_PASSCODE) invalide ou manquant."
        });
      }
    }

    const normalizedEmail = parsed.email.toLowerCase();

    const result = await withDbLock(async () => {
      const db = getDb();
      const hasActiveAdmin = db.data.users.some((u) => u.role === 'admin' && !u.isBanned);
      if (db.data.adminClaimed || hasActiveAdmin) {
        return { conflict: 'Un compte administrateur a déjà été initialisé sur cette plateforme.' } as const;
      }

      const existingEmail = db.data.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (existingEmail) {
        return { emailConflict: 'Cette adresse e-mail est déjà utilisée.' } as const;
      }

      const hashedPassword = await bcrypt.hash(parsed.password, 12);
      const adminUser: User = {
        id: crypto.randomUUID(),
        name: parsed.name,
        email: normalizedEmail,
        password: hashedPassword,
        role: 'admin',
        sellerApproved: false,
        registeredDriverIds: [],
        score: 0,
        createdAt: new Date().toISOString(),
        joinedAt: new Date().toISOString(),
        avatarUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(parsed.name.replace(/\s+/g, ''))}`
      };

      db.data.users.push(adminUser);
      db.data.adminClaimed = true;
      db.addLog(`SÉCURITÉ : Premier compte Administrateur initialisé (${adminUser.email}).`);
      await db.write();
      return { user: adminUser } as const;
    });

    if ('conflict' in result) {
      return res.status(409).json({ message: result.conflict });
    }
    if ('emailConflict' in result) {
      return res.status(409).json({ message: result.emailConflict });
    }

    const token = signAuthToken(result.user);
    setAuthCookie(res, token);
    res.status(201).json({ user: sanitizeUser(result.user), token });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation échouée', errors: err.issues });
    }
    res.status(500).json({ message: "Erreur lors de l'initialisation administrateur." });
  }
});

router.post('/register', authRateLimiter(25, 60_000), async (req, res) => {
  try {
    const validatedData = registerSchema.parse(req.body);
    const { name, email, password, producerName, productionPlace, driverProfile } = validatedData;
    const role = validatedData.role || 'buyer';
    const normalizedEmail = email.toLowerCase();

    if (role === 'seller' && (!producerName || !productionPlace)) {
      return res.status(400).json({
        message: "Les producteurs doivent renseigner le nom de leur ferme et leur localisation."
      });
    }

    if (role === 'driver' && !driverProfile) {
      return res.status(400).json({
        message: 'Les livreurs doivent fournir les informations véhicule et les pièces justificatives.'
      });
    }

    const result = await withDbLock(async () => {
      const db = getDb();
      const existingUser = db.data.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (existingUser) {
        return { conflict: true } as const;
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const randHex = crypto.randomBytes(2).toString('hex').toUpperCase();
      const randHex2 = crypto.randomBytes(1).toString('hex').toUpperCase();

      const newUser: User = {
        id: crypto.randomUUID(),
        name,
        email: normalizedEmail,
        password: hashedPassword,
        role,
        // Admin approval is strictly required for sellers and drivers before full pro access
        sellerApproved: false,
        producerName: role === 'seller' ? producerName : undefined,
        productionPlace: role === 'seller' ? productionPlace : undefined,
        driverProfile:
          role === 'driver' && driverProfile
            ? {
                vehicleModel: driverProfile.vehicleModel,
                vehicleType: driverProfile.vehicleType,
                vehiclePlate: driverProfile.vehiclePlate || undefined,
                vehiclePaperName: driverProfile.vehiclePaperName,
                vehiclePaperData: driverProfile.vehiclePaperData,
                identityDocName: driverProfile.identityDocName,
                identityDocData: driverProfile.identityDocData,
                idVerified: false,
                vehiclePaperVerified: false,
                isApproved: false,
                driverId: `DRV-${randHex}-${randHex2}`
              }
            : undefined,
        registeredDriverIds: [],
        score: 0,
        createdAt: new Date().toISOString(),
        joinedAt: new Date().toISOString(),
        avatarUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name.replace(/\s+/g, ''))}`
      };

      db.data.users.push(newUser);
      db.addLog(
        `INSCRIPTION : Nouveau compte [${role.toUpperCase()}] (${newUser.name})${
          role !== 'buyer' ? ' — En attente de validation admin' : ''
        }.`
      );
      await db.write();
      return { user: newUser } as const;
    });

    if ('conflict' in result) {
      return res.status(409).json({ message: 'Cette adresse e-mail est déjà enregistrée.' });
    }

    const token = signAuthToken(result.user);
    setAuthCookie(res, token);
    res.status(201).json({ user: sanitizeUser(result.user), token });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation échouée', errors: err.issues });
    }
    res.status(500).json({ message: 'Erreur lors de la création du compte.' });
  }
});

router.post('/login', authRateLimiter(25, 60_000), async (req, res) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const normalizedEmail = parsed.email.toLowerCase();

    const db = getDb();
    const user = db.data.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !user.password) {
      return res.status(401).json({ message: 'Identifiants invalides.' });
    }

    const isValid = await bcrypt.compare(parsed.password, user.password);
    if (!isValid) {
      return res.status(401).json({ message: 'Identifiants invalides.' });
    }

    if (user.isBanned) {
      return res.status(403).json({ message: "Ce compte a été suspendu par l'administration." });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    res.json({ user: sanitizeUser(user), token });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ message: 'Format des identifiants invalide.' });
    }
    res.status(500).json({ message: 'Erreur lors de la connexion.' });
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
});

// Google OAuth config status endpoint (read-only capability flag)
router.get('/google/config', (req, res) => {
  const baseUrl = getBaseUrl(req);
  const redirectUri = `${baseUrl}/api/auth/google/callback`;
  const isConfigured = Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
  res.json({
    isConfigured,
    configured: isConfigured,
    redirectUri
  });
});

// Google OAuth URL endpoint with CSRF state token
router.get('/google/url', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const baseUrl = getBaseUrl(req);
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    return res.status(503).json({
      message: "OAuth Google n'est pas configuré sur ce serveur.",
      redirectUri
    });
  }

  const state = crypto.randomBytes(24).toString('hex');
  res.cookie('oauth_state', state, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    maxAge: 10 * 60 * 1000,
    ...( { partitioned: true } as any )
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'consent',
    state
  });

  const url = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  res.json({ url, redirectUri });
});

// Google OAuth Callback endpoint (verifies OAuth state + verified_email)
router.get(['/google/callback', '/google/callback/'], async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const storedState = typeof req.cookies?.oauth_state === 'string' ? req.cookies.oauth_state : '';
  const baseUrl = getBaseUrl(req);
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  res.clearCookie('oauth_state', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    ...( { partitioned: true } as any )
  });

  if (!process.env.GOOGLE_CLIENT_ID?.trim() || !process.env.GOOGLE_CLIENT_SECRET?.trim()) {
    return res.status(503).send('OAuth Google non configuré.');
  }

  if (!code) {
    return res.status(400).send("Aucun code d'autorisation fourni par Google.");
  }

  if (!state || !storedState || !safeEqualStrings(state, storedState)) {
    return res.status(403).send('Jeton de sécurité OAuth (state) invalide ou expiré.');
  }

  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri
      })
    });

    const tokenData: any = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || "Échec de l'échange de jeton Google");
    }

    const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const googleUser: any = await userResponse.json();

    if (!userResponse.ok || !googleUser.email) {
      throw new Error("Impossible de récupérer le profil Google de l'utilisateur.");
    }

    if (googleUser.verified_email !== true) {
      return res.status(403).send("Votre adresse e-mail Google doit être vérifiée pour accéder à l'application.");
    }

    const normalizedEmail = String(googleUser.email).toLowerCase();

    const user = await withDbLock(async () => {
      const db = getDb();
      let found = db.data.users.find((u) => u.email.toLowerCase() === normalizedEmail);

      if (!found) {
        const displayName = googleUser.name ? String(googleUser.name).slice(0, 80) : normalizedEmail.split('@')[0];
        found = {
          id: `google-${crypto.randomUUID()}`,
          name: displayName,
          email: normalizedEmail,
          password: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 12),
          role: 'buyer',
          sellerApproved: false,
          registeredDriverIds: [],
          score: 0,
          createdAt: new Date().toISOString(),
          joinedAt: new Date().toISOString(),
          avatarUrl:
            typeof googleUser.picture === 'string' && googleUser.picture.startsWith('https://')
              ? googleUser.picture
              : `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(displayName.replace(/\s+/g, ''))}`
        };
        db.data.users.push(found);
        db.addLog(`OAUTH GOOGLE : Nouvel acheteur inscrit (${found.email}).`);
        await db.write();
      }
      return found;
    });

    if (user.isBanned) {
      return res.status(403).send("Ce compte a été suspendu par l'administration.");
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    const safeUser = sanitizeUser(user);
    const payloadJson = JSON.stringify({ type: 'OAUTH_AUTH_SUCCESS', user: safeUser, token });
    const targetOriginJson = JSON.stringify(baseUrl);

    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Authentification Google Réussie</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #f8fafc; color: #1e293b; text-align: center; }
            .box { background: white; padding: 2.5rem; border-radius: 1.25rem; box-shadow: 0 10px 25px rgba(0,0,0,0.05); max-width: 380px; }
            .check { font-size: 2.5rem; color: #16a34a; margin-bottom: 1rem; }
            h2 { margin: 0 0 0.5rem 0; font-size: 1.25rem; }
            p { color: #64748b; font-size: 0.875rem; margin: 0; }
          </style>
        </head>
        <body>
          <div class="box">
            <div class="check">✓</div>
            <h2>Connexion Google Réussie !</h2>
            <p>Fermeture automatique de la fenêtre en cours...</p>
          </div>
          <script>
            if (window.opener) {
              window.opener.postMessage(${payloadJson}, ${targetOriginJson});
              setTimeout(() => window.close(), 600);
            } else {
              window.location.href = '/';
            }
          </script>
        </body>
      </html>
    `);
  } catch (error: any) {
    console.error('Google OAuth error:', error);
    const safeErrMsg = escapeHtml(error?.message || 'Erreur inconnue');
    res.status(500).send(`
      <!DOCTYPE html>
      <html>
        <body style="font-family: sans-serif; padding: 2rem; text-align: center;">
          <h2 style="color: #dc2626;">Erreur de connexion Google</h2>
          <p>${safeErrMsg}</p>
        </body>
      </html>
    `);
  }
});

export default router;
