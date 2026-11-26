const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldSignOut = `  const handleSignOut = () => {
    if (currentUser) {
      addLog(\`FERMETURE DE SESSION : Déconnexion de "\${currentUser.name}".\`);
    }
    setCurrentUser(null);
    localStorage.removeItem('local_marche_currentUser');
    setActiveTab('shop');
    setActiveOrder(null);
  };`;

const newSignOut = `  const handleSignOut = async () => {
    try {
      await AuthService.logout();
    } catch(e) {}
    if (currentUser) {
      addLog(\`FERMETURE DE SESSION : Déconnexion de "\${currentUser.name}".\`);
    }
    setCurrentUser(null);
    localStorage.removeItem('local_marche_currentUser');
    setActiveTab('shop');
    setActiveOrder(null);
  };`;

code = code.replace(oldSignOut, newSignOut);
fs.writeFileSync('src/App.tsx', code);
