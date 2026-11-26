const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldOrders = `  const saveOrdersToStorage = (updatedOrders: Order[]) => {
    setOrders(updatedOrders);
    localStorage.setItem('local_marche_orders', JSON.stringify(updatedOrders));
  };`;

const newOrders = `  const saveOrdersToStorage = (updatedOrders: Order[]) => {
    setOrders(updatedOrders);
  };`;

code = code.replace(oldOrders, newOrders);

// Let's just blindly remove all localStorage.setItem for 'local_marche_products' and 'local_marche_users' and 'local_marche_orders' and 'local_marche_currentUser' everywhere except where we explicitly need it. Actually, `localStorage.setItem('local_marche_currentUser', ...)` is still needed if we want persistence before refresh? No, JWT in httpOnly cookie does it! We just fetch on mount.
// So I can safely remove those localStorage.setItem lines!
code = code.replace(/localStorage\.setItem\('local_marche_products',.*?\);/g, '');
code = code.replace(/localStorage\.setItem\('local_marche_users',.*?\);/g, '');
code = code.replace(/localStorage\.setItem\('local_marche_orders',.*?\);/g, '');
code = code.replace(/localStorage\.setItem\('local_marche_currentUser',.*?\);/g, '');

fs.writeFileSync('src/App.tsx', code);
