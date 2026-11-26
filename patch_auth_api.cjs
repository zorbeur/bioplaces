const fs = require('fs');
let code = fs.readFileSync('src/api/routes/auth.ts', 'utf8');

const newRoutes = `
// Google OAuth URL endpoint
router.get('/google/url', (req, res) => {
  const redirectUri = \`\${req.protocol}://\${req.get('host')}/api/auth/google/callback\`;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.status(500).json({ message: 'GOOGLE_CLIENT_ID is not configured' });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'consent'
  });

  const url = \`https://accounts.google.com/o/oauth2/v2/auth?\${params.toString()}\`;
  res.json({ url });
});

// Google OAuth Callback endpoint
router.get('/google/callback', async (req, res) => {
  const { code } = req.query;
  const redirectUri = \`\${req.protocol}://\${req.get('host')}/api/auth/google/callback\`;
  
  if (!code) {
    return res.status(400).send('No code provided');
  }

  try {
    // 1. Exchange code for tokens
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        code: code.toString(),
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      })
    });

    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok) {
      throw new Error(tokenData.error_description || 'Failed to fetch Google token');
    }

    // 2. Fetch user info
    const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: \`Bearer \${tokenData.access_token}\` }
    });
    const googleUser = await userResponse.json();

    if (!userResponse.ok) {
      throw new Error('Failed to fetch user info');
    }

    // 3. Find or create user
    const db = getDb();
    let user = db.data.users.find((u: any) => u.email === googleUser.email);
    
    if (!user) {
      // Auto-register with 'buyer' role as default
      user = {
        id: crypto.randomUUID(),
        name: googleUser.name,
        email: googleUser.email,
        password: await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10),
        role: 'buyer',
        createdAt: new Date().toISOString(),
        joinedAt: new Date().toISOString(),
        avatarUrl: googleUser.picture || \`https://api.dicebear.com/7.x/adventurer/svg?seed=\${googleUser.name.replace(/\s+/g, '')}\`
      };
      db.data.users.push(user);
      await db.write();
    }

    if (user.isBanned) {
      return res.status(403).send('Ce compte a été suspendu.');
    }

    // 4. Generate JWT & Set Cookie
    const token = jwt.sign({ id: user.id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    
    res.cookie('token', token, { 
      httpOnly: true, 
      secure: true, 
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    const { password: _, ...userWithoutPassword } = user;

    // 5. Send success to popup opener
    res.send(\`
      <html>
        <body>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', user: \`\${JSON.stringify(userWithoutPassword)}\` }, '*');
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
          <p>Authentification réussie. Vous pouvez fermer cette fenêtre.</p>
        </body>
      </html>
    \`);
  } catch (error: any) {
    console.error('Google OAuth error:', error);
    res.status(500).send(\`Erreur: \${error.message}\`);
  }
});

export default router;`;

code = code.replace('export default router;', newRoutes);

fs.writeFileSync('src/api/routes/auth.ts', code);
