const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldRole = `  const handleUpdateUserRole = (
    userId: string, 
    newRole: UserType['role'], 
    producerName?: string, 
    productionPlace?: string,
    driverProfile?: any
  ) => {
    const updated = users.map(u => {
      if (u.id === userId) {
        let profile = driverProfile || u.driverProfile;
        if (newRole === 'driver' && !profile) {
          profile = {
            vehicleModel: 'Vélo Classique',
            vehicleType: 'bike',
            vehiclePaperName: 'documents_livraison.pdf',
            identityDocName: 'piece_identite.jpg',
            idVerified: true,
            isApproved: true,
            driverId: \`DRV-\${Math.random().toString(36).substring(3, 7).toUpperCase()}-\${Math.random().toString(36).substring(2, 4).toUpperCase()}\`
          };
        }
        return {
          ...u,
          role: newRole,
          producerName,
          productionPlace,
          driverProfile: profile
        };
      }
      return u;
    });
    
    setUsers(updated);
    addLog(\`SÉCURITÉ SYSTÈME : Le niveau d'accès de \${updated.find(u => u.id === userId)?.name} a été élevé vers \${newRole.toUpperCase()}\`);
  };`;

const newRole = `  const handleUpdateUserRole = async (
    userId: string, 
    newRole: UserType['role'], 
    producerName?: string, 
    productionPlace?: string,
    driverProfile?: any
  ) => {
    try {
      let profile = driverProfile;
      if (newRole === 'driver' && !profile) {
        profile = {
          vehicleModel: 'Vélo Classique',
          vehicleType: 'bike',
          vehiclePaperName: 'documents_livraison.pdf',
          identityDocName: 'piece_identite.jpg',
          idVerified: true,
          isApproved: true,
          driverId: \`DRV-\${Math.random().toString(36).substring(3, 7).toUpperCase()}-\${Math.random().toString(36).substring(2, 4).toUpperCase()}\`
        };
      }
      
      const savedUser = await UserService.updateRole(userId, {
        role: newRole,
        producerName,
        productionPlace,
        driverProfile: profile
      });

      const updated = users.map(u => u.id === userId ? savedUser : u);
      setUsers(updated);
      addLog(\`SÉCURITÉ SYSTÈME : Le niveau d'accès de \${savedUser.name} a été élevé vers \${newRole.toUpperCase()}\`);
    } catch(e) {
      console.error(e);
      showToast("Erreur", "Impossible de mettre à jour le rôle", "alert");
    }
  };`;

const oldBan = `  const handleToggleUserBan = (userId: string) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;

    const nextBanState = !target.isBanned;
    const updated = users.map(u => u.id === userId ? { ...u, isBanned: nextBanState } : u);
    setUsers(updated);
    
    addLog(\`SÉCURITÉ MODERATION : "\${target.name}" (\${target.email}) a été \${nextBanState ? "BANNI" : "RÉTABLI"} par l'admin.\`);

    if (currentUser?.id === userId && nextBanState) {
      handleSignOut();
    }
  };`;

const newBan = `  const handleToggleUserBan = async (userId: string) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;

    const nextBanState = !target.isBanned;
    try {
      const savedUser = await UserService.updateRole(userId, { isBanned: nextBanState });
      const updated = users.map(u => u.id === userId ? savedUser : u);
      setUsers(updated);
      
      addLog(\`SÉCURITÉ MODERATION : "\${target.name}" (\${target.email}) a été \${nextBanState ? "BANNI" : "RÉTABLI"} par l'admin.\`);

      if (currentUser?.id === userId && nextBanState) {
        handleSignOut();
      }
    } catch(e) {
      console.error(e);
      showToast("Erreur", "Impossible de bannir/rétablir l'utilisateur", "alert");
    }
  };`;

code = code.replace(oldRole, newRole);
code = code.replace(oldBan, newBan);

fs.writeFileSync('src/App.tsx', code);
