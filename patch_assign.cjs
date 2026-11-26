const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldAssign = `  const handleAssignDriverToOrder = (orderId: string, driverId?: string) => {
    const updated = orders.map(o => o.id === orderId ? { ...o, assignedDriverId: driverId } : o);
    saveOrdersToStorage(updated);
    if (activeOrder && activeOrder.id === orderId) {
      setActiveOrder({ ...activeOrder, assignedDriverId: driverId });
    }
    const drName = users.find(u => u.driverProfile?.driverId === driverId)?.name || driverId || 'Non Assigné';
    addLog(\`AFFECTATION TRANSMISSION : Commande #\${orderId.slice(-6).toUpperCase()} confiée au livreur [\${drName.toUpperCase()}]\`);
  };`;

const newAssign = `  const handleAssignDriverToOrder = async (orderId: string, driverId?: string) => {
    try {
      const savedOrder = await OrderService.updateStatus(orderId, { assignedDriverId: driverId });
      const updated = orders.map(o => o.id === orderId ? savedOrder : o);
      setOrders(updated);
      if (activeOrder && activeOrder.id === orderId) {
        setActiveOrder(savedOrder);
      }
      const drName = users.find(u => u.id === driverId)?.name || driverId || 'Non Assigné';
      addLog(\`AFFECTATION TRANSMISSION : Commande #\${orderId.slice(-6).toUpperCase()} confiée au livreur [\${drName.toUpperCase()}]\`);
    } catch(e) {
      console.error(e);
      showToast("Erreur", "Impossible d'assigner le livreur", "alert");
    }
  };`;

const oldUpdateUser = `  const handleUpdateUser = (updatedUser: UserType) => {
    const updated = users.map(u => u.id === updatedUser.id ? updatedUser : u);
    setUsers(updated);
    localStorage.setItem('local_marche_users', JSON.stringify(updated));
    if (currentUser && currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
      localStorage.setItem('local_marche_currentUser', JSON.stringify(updatedUser));
    }
    addLog(\`MISE À JOUR PROFIL : Le profil de "\${updatedUser.name}" a été modifié.\`);
  };`;

const newUpdateUser = `  const handleUpdateUser = async (updatedUser: UserType) => {
    try {
      const savedUser = await UserService.updateRole(updatedUser.id, updatedUser);
      const updated = users.map(u => u.id === savedUser.id ? savedUser : u);
      setUsers(updated);
      if (currentUser && currentUser.id === savedUser.id) {
        setCurrentUser(savedUser);
        localStorage.setItem('local_marche_currentUser', JSON.stringify(savedUser));
      }
      addLog(\`MISE À JOUR PROFIL : Le profil de "\${savedUser.name}" a été modifié.\`);
    } catch(e) {
      console.error(e);
      showToast("Erreur", "Impossible de mettre à jour l'utilisateur", "alert");
    }
  };`;

code = code.replace(oldAssign, newAssign);
code = code.replace(oldUpdateUser, newUpdateUser);

fs.writeFileSync('src/App.tsx', code);
