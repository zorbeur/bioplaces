const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldStatus = `  const handleUpdateStatus = (orderId: string, nextStatus: Order['status']) => {
    const targetOrder = orders.find(o => o.id === orderId);
    const isTransitioningToDelivered = targetOrder && targetOrder.status !== 'delivered' && nextStatus === 'delivered';

    const updated = orders.map((o) => 
      o.id === orderId ? { ...o, status: nextStatus } : o
    );
    saveOrdersToStorage(updated);
    
    // sync active activeOrder
    if (activeOrder && activeOrder.id === orderId) {
      setActiveOrder({ ...activeOrder, status: nextStatus });
    }

    addLog(\`COLIS #\${orderId.slice(-6).toUpperCase()} : Statut mis à jour -> \${nextStatus.toUpperCase()}\`);`;

const newStatus = `  const handleUpdateStatus = async (orderId: string, nextStatus: Order['status']) => {
    try {
      const savedOrder = await OrderService.updateStatus(orderId, { status: nextStatus });
      const targetOrder = orders.find(o => o.id === orderId);
      const isTransitioningToDelivered = targetOrder && targetOrder.status !== 'delivered' && nextStatus === 'delivered';

      const updated = orders.map((o) => 
        o.id === orderId ? savedOrder : o
      );
      setOrders(updated);
      
      // sync active activeOrder
      if (activeOrder && activeOrder.id === orderId) {
        setActiveOrder(savedOrder);
      }

      addLog(\`COLIS #\${orderId.slice(-6).toUpperCase()} : Statut mis à jour -> \${nextStatus.toUpperCase()}\`);`;

code = code.replace(oldStatus, newStatus);
fs.writeFileSync('src/App.tsx', code);
