const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldCheckout = `    // Save
    const updatedOrders = [newOrder, ...orders];
    saveOrdersToStorage(updatedOrders);
    
    // Clear cart
    saveCartToStorage([]);
    
    // Standard triggers for the beautiful success screen + floating confetti particles
    setLastPlacedOrder(newOrder);`;

const newCheckout = `    // Save
    OrderService.create(newOrder).then((savedOrder) => {
      const updatedOrders = [savedOrder, ...orders];
      setOrders(updatedOrders);
    }).catch(console.error);
    
    // Clear cart
    saveCartToStorage([]);
    
    // Standard triggers for the beautiful success screen + floating confetti particles
    setLastPlacedOrder(newOrder);`;

code = code.replace(oldCheckout, newCheckout);

fs.writeFileSync('src/App.tsx', code);
