const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(
  /const INITIAL_USERS: UserType\[\] = \[[\s\S]*?\];/g,
  ''
);

code = code.replace(
  /const INITIAL_LOGS = \[[\s\S]*?\];/g,
  ''
);

const oldInit = `  useEffect(() => {
    // 1. Initialise Products
    const cachedProducts = localStorage.getItem('local_marche_products');
    if (cachedProducts) {
      try {
        const parsed = JSON.parse(cachedProducts);
        setProducts(parsed);
        if (parsed && parsed.length > 0) {
          setSelectedProductForDetails(parsed[0]);
        }
      } catch (e) {
        setProducts(LOCAL_PRODUCTS);
        setSelectedProductForDetails(LOCAL_PRODUCTS[0]);
      }
    } else {
      setProducts(LOCAL_PRODUCTS);
      setSelectedProductForDetails(LOCAL_PRODUCTS[0]);
      localStorage.setItem('local_marche_products', JSON.stringify(LOCAL_PRODUCTS));
    }

    // 2. Initialise Users
    const cachedUsers = localStorage.getItem('local_marche_users');
    if (cachedUsers) {
      try {
        setUsers(JSON.parse(cachedUsers));
      } catch (e) {
        setUsers(INITIAL_USERS);
      }
    } else {
      setUsers(INITIAL_USERS);
      localStorage.setItem('local_marche_users', JSON.stringify(INITIAL_USERS));
    }

    // 3. Initialise Orders
    const cachedOrders = localStorage.getItem('local_marche_orders');
    if (cachedOrders) {
      try {
        const loadedOrders = JSON.parse(cachedOrders);
        if (Array.isArray(loadedOrders)) {
          const uniqueOrders: any[] = [];
          const seenIds = new Set();
          for (const ord of loadedOrders) {
            if (ord && ord.id && !seenIds.has(ord.id)) {
              uniqueOrders.push(ord);
              seenIds.add(ord.id);
            }
          }
          setOrders(uniqueOrders);
        } else {
          setOrders([]);
        }
      } catch (e) {
        console.error(e);
      }
    }

    // 4. Initialise Current User session
    const cachedCurrentUser = localStorage.getItem('local_marche_currentUser');
    if (cachedCurrentUser) {
      try {
        setCurrentUser(JSON.parse(cachedCurrentUser));
      } catch (e) {
        console.error(e);
      }
    }

    // 5. Initialise logs buffer
    setSystemLogs(INITIAL_LOGS);

    // 6. Initialise offline orders queue (Feature a)
    const cachedQueue = localStorage.getItem('local_marche_offline_queue');
    if (cachedQueue) {
      try {
        setOfflineOrdersQueue(JSON.parse(cachedQueue));
      } catch (e) {
        console.error(e);
      }
    }

    // Request browser notification permissions (Feature b)
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    // Register Service Worker for Push Notifications
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('Service Worker registered successfully!', reg.scope))
        .catch(err => console.error('Service Worker registration failed!', err));
    }
  }, []);`;

const newInit = `  useEffect(() => {
    // 1. Load basic local data (Queue, PWA/Notifications)
    const cachedQueue = localStorage.getItem('local_marche_offline_queue');
    if (cachedQueue) {
      try { setOfflineOrdersQueue(JSON.parse(cachedQueue)); } catch (e) {}
    }
    
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(err => console.error(err));
    }

    // 2. Fetch Data from API
    const initAPI = async () => {
      try {
        // Try getting current user
        let user = null;
        try {
          user = await UserService.getMe();
          setCurrentUser(user);
        } catch(e) {
          setCurrentUser(null);
        }

        // Fetch public products
        const products = await ProductService.getAll();
        setProducts(products);
        if (products.length > 0) setSelectedProductForDetails(products[0]);

        // Fetch users (if authenticated, they can see public profiles)
        if (user) {
          try {
            const users = await UserService.getAll();
            setUsers(users);
          } catch(e) {}
          
          try {
            const orders = await OrderService.getAll();
            setOrders(orders);
          } catch(e) {}
        }
      } catch(err) {
        console.error("API Init failed", err);
      }
    };
    initAPI();
  }, []);`;

code = code.replace(oldInit, newInit);

const importAddition = `import { AuthService, UserService, ProductService, OrderService } from './services/api';
import { LOCAL_PRODUCTS`;

code = code.replace(`import { LOCAL_PRODUCTS`, importAddition);

fs.writeFileSync('src/App.tsx', code);
