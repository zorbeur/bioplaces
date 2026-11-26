const fs = require('fs');
let code = fs.readFileSync('src/components/AuthPanel.tsx', 'utf8');

// The new handleGoogleAuth function
const newHandleGoogle = `
  const handleGoogleAuth = async () => {
    try {
      const response = await fetch('/api/auth/google/url');
      if (!response.ok) {
        throw new Error('Failed to get auth URL');
      }
      const { url } = await response.json();
      
      const authWindow = window.open(
        url,
        'oauth_popup',
        'width=600,height=700'
      );

      if (!authWindow) {
        setError('Veuillez autoriser les fenêtres contextuelles (popups) pour vous connecter avec Google.');
      }
    } catch (e: any) {
      console.error(e);
      setError(e.message || 'Erreur lors de la connexion Google');
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        const user = JSON.parse(event.data.user);
        onLoginSuccess(user);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onLoginSuccess]);
`;

// Insert the new logic before the first handleLogin
code = code.replace(/const handleLogin = /, newHandleGoogle + '\n  const handleLogin = ');

// Replace the Google button onClick with handleGoogleAuth
code = code.replace(/onClick=\{\(\) => \{[\s\S]*?setShowGoogleModal\(true\);\s*\}\}/, 'onClick={handleGoogleAuth}');

// Rip out the whole Google Modal rendering `{showGoogleModal && (...)}`
code = code.replace(/\{showGoogleModal && \([\s\S]*?\n\s*\/\* LEFT SIDE:/, '{/* LEFT SIDE:');

fs.writeFileSync('src/components/AuthPanel.tsx', code);
