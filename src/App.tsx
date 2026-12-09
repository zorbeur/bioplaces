import React, { useState, useEffect, FormEvent } from 'react';
import { motion } from 'motion/react';
import { 
  ShoppingBag, 
  Search, 
  MapPin, 
  ChevronRight, 
  Compass, 
  Calendar, 
  AlertCircle, 
  Heart, 
  Sparkles, 
  Store, 
  Send,
  CheckCircle2,
  Trash2,
  ArrowLeft,
  Navigation,
  User,
  ShieldCheck,
  QrCode,
  LogOut,
  Lock,
  Plus,
  Phone,
  Settings,
  Activity,
  Terminal,
  HelpCircle,
  Megaphone,
  Bike,
  Wifi,
  WifiOff,
  Trophy,
  Loader2,
  Share,
  Smartphone,
  Download,
  X,
  Moon,
  Sun,
  Menu
} from 'lucide-react';
import { AuthService, UserService, ProductService, OrderService, SettingsService, LogsService, setAuthToken } from './services/api';
import { CartItem, Order, User as UserType, Product, PlatformSettings } from './types';
import { ProductCard } from './components/ProductCard';
import { OrderMap } from './components/OrderMap';
import { OrderTracker } from './components/OrderTracker';
import { AuthPanel } from './components/AuthPanel';
import { SellerDashboard } from './components/SellerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { DriverDashboard } from './components/DriverDashboard';
import { Confetti } from './components/Confetti';
import { ProductWholesaleWidget } from './components/ProductWholesaleWidget';
import { LeaderboardSection } from './components/LeaderboardSection';
import { InAppToast, ToastMessage } from './components/InAppToast';
import { FideliteBadgeWidget } from './components/FideliteBadgeWidget';
import { getWholesaleLinePricing } from './utils/pricing';

// Default initial users seed for easy testing




export default function App() {
  // Authentication & Users State
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);
  const [users, setUsers] = useState<UserType[]>([]);
  const [leaderboardDrivers, setLeaderboardDrivers] = useState<UserType[]>([]);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [systemLogs, setSystemLogs] = useState<string[]>([]);

  // Platform Catalog & Order Persistence States
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  // Platform admin configuration settings synced with backend SQLite
  const [settings, setSettings] = useState<PlatformSettings>({
    marketName: "Terroir d'Afrique",
    freeDeliveryThreshold: 15000,
    baseDeliveryFee: 1500,
    referralRewardAmount: 2500,
    minOrderAmount: 2000,
    defaultDepositPercentage: 20,
    isOrderingEnabled: true,
    categories: [
      'Maraîchage & Légumes',
      'Fruits Tropicaux',
      'Épicerie & Céréales',
      'Épices & Infusions',
      'Artisanat & Terroir'
    ]
  });

  const handleUpdateSettings = async (newSettings: PlatformSettings) => {
    try {
      const saved = await SettingsService.update(newSettings);
      setSettings(saved);
      showToast('Paramètres enregistrés', 'La configuration de la plateforme a été sauvegardée.', 'success');
      addLog('ADMINISTRATION : Paramètres de la plateforme mis à jour.');
    } catch (err: any) {
      showToast('Erreur', err?.message || 'Impossible de sauvegarder les paramètres.', 'alert');
    }
  };
  
  const activeCategories = ['Tous', ...(settings.categories || [
    'Maraîchage & Légumes',
    'Fruits Tropicaux',
    'Épicerie & Céréales',
    'Épices & Infusions',
    'Artisanat & Terroir'
  ])];
  
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'shop' | 'orders' | 'seller_portal' | 'admin_portal' | 'driver_portal' | 'leaderboard'>('shop');
  const [isLeaderboardLoading, setIsLeaderboardLoading] = useState<boolean>(false);
  
  // Offline State Management & Caching
  
  // Dark Mode Management
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  
    
  // Searching & Category Filters inside Shop View
  const [selectedCategory, setSelectedCategory] = useState<string>('Tous');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc'>('popular');
  const [showReferralPopup, setShowReferralPopup] = useState<boolean>(false);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  
  // Shopping Cart state which is local per browser session
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartAnimKey, setCartAnimKey] = useState<number>(0);
  
  // Geolocation & Delivery details form fields
  const [clientName, setClientName] = useState<string>('');
  const [clientPhone, setClientPhone] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [referralCodeInput, setReferralCodeInput] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Track active order tracker detail screen
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);

  // Section loading transition state
  const [isSectionLoading, setIsSectionLoading] = useState<boolean>(false);

  useEffect(() => {
    setIsSectionLoading(true);
    const timer = setTimeout(() => {
      setIsSectionLoading(false);
    }, 450); // extremely smooth 450ms animation transition
    return () => clearTimeout(timer);
  }, [activeTab, activeOrder?.id]);

  // Added states for Wholesale product details and order success confetti view
  const [selectedProductForDetails, setSelectedProductForDetails] = useState<Product | null>(null);
  const [showOrderSuccessModal, setShowOrderSuccessModal] = useState<boolean>(false);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);

  // Integrated toast systems (Feature b)
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const showToast = (title: string, description: string, type: 'success' | 'alert' | 'offline' | 'info' = 'info') => {
    const newToast: ToastMessage = {
      id: `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      title,
      description,
      type,
      timestamp: new Date()
    };
    setToasts((prev) => [newToast, ...prev]);

    // Native notification via Service Worker (Feature b)
    if ('Notification' in window && Notification.permission === 'granted') {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((registration) => {
          (registration.showNotification as any)(title, {
            body: description,
            icon: '/favicon.ico',
            vibrate: [200, 100, 200],
            tag: `marche-update-${Date.now()}`,
            requireInteraction: type === 'alert'
          });
        }).catch((e) => {
          console.error('Failed to trigger SW notification:', e);
          try {
            new Notification(title, { body: description, icon: '/favicon.ico' });
          } catch(err) {}
        });
      } else {
        try {
          new Notification(title, {
            body: description,
            icon: '/favicon.ico'
          });
        } catch (e) {
          console.error('Failed to trigger native notification:', e);
        }
      }
    }

    // Auto dismiss after 5s
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
    }, 5000);
  };

  const handleDismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // PWA and Mobile Install triggers state
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPwaInstallPrompt, setShowPwaInstallPrompt] = useState<boolean>(false);
  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);
  const [pwaInstallType, setPwaInstallType] = useState<'android' | 'ios' | 'other'>('other');

  useEffect(() => {
    // 1. Detect if already running in standalone PWA app mode
    const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || 
                             (navigator as any).standalone === true;
    setIsStandalone(isStandaloneMode);

    // 2. Detect if mobile device
    const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;
    const isMobileMatch = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent) || window.innerWidth < 1024;
    setIsMobileDevice(isMobileMatch);

    // Determine iOS vs Android for tailored instructions
    const isIOS = /iPhone|iPad|iPod/i.test(userAgent);
    const isAndroid = /Android/i.test(userAgent);
    if (isIOS) {
      setPwaInstallType('ios');
    } else if (isAndroid) {
      setPwaInstallType('android');
    } else {
      setPwaInstallType('other');
    }

    // 3. Capture beforeinstallprompt event for Chromium browsers
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      
      // Auto open prompt on mobile only, if not dismissed previously in this session
      const promptDismissed = sessionStorage.getItem('pwa_prompt_dismissed') === 'true';
      if (isMobileMatch && !isStandaloneMode && !promptDismissed) {
        const timer = setTimeout(() => {
          setShowPwaInstallPrompt(true);
        }, 1500);
        return () => clearTimeout(timer);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // 4. Force check: If it's iOS and not standalone, and not dismissed, show custom iOS install banner
    const promptDismissed = sessionStorage.getItem('pwa_prompt_dismissed') === 'true';
    if (isMobileMatch && isIOS && !isStandaloneMode && !promptDismissed) {
      const timer = setTimeout(() => {
        setShowPwaInstallPrompt(true);
      }, 1500);
      return () => clearTimeout(timer);
    }

    // 5. If it's standard mobile and we want to offer the fallback option (since iframe might prevent event firing)
    if (isMobileMatch && !isStandaloneMode && !promptDismissed && !isIOS) {
      const timer = setTimeout(() => {
        setShowPwaInstallPrompt(true);
      }, 2000);
      return () => clearTimeout(timer);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallPWA = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log(`User response to install prompt: ${outcome}`);
      setDeferredPrompt(null);
      setShowPwaInstallPrompt(false);
    } else {
      // Keep state open so they read instruction breakdown
    }
  };

  const dismissPwaPrompt = () => {
    sessionStorage.setItem('pwa_prompt_dismissed', 'true');
    setShowPwaInstallPrompt(false);
  };

  // Helper code to inject logs instantly
  const addLog = (message: string) => {
    const time = new Date().toLocaleTimeString('fr-FR');
    const enriched = `[${time}] ${message}`;
    setSystemLogs(prev => [enriched, ...prev]);
  };

  const loadAuthenticatedContext = async (user: UserType) => {
    try {
      const [fetchedOrders, fetchedProducts, fetchedLeaderboard] = await Promise.all([
        OrderService.getAll().catch(() => [] as Order[]),
        ProductService.getAll().catch(() => products),
        UserService.getLeaderboard().catch(() => leaderboardDrivers)
      ]);
      setOrders(fetchedOrders);
      setProducts(fetchedProducts);
      setLeaderboardDrivers(fetchedLeaderboard);

      if (user.role === 'admin') {
        const [allUsers, logs] = await Promise.all([
          UserService.getAll().catch(() => [] as UserType[]),
          LogsService.get().catch(() => [] as string[])
        ]);
        setUsers(allUsers);
        if (logs.length > 0) setSystemLogs(logs);
      } else {
        setUsers([]);
      }
    } catch (err) {
      console.error('Failed to load authenticated context:', err);
    }
  };

  // Load API data on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(err => console.error(err));
    }

    const initAPI = async () => {
      try {
        const [fetchedSettings, fetchedProducts, fetchedLeaderboard] = await Promise.all([
          SettingsService.get().catch(() => null),
          ProductService.getAll().catch(() => [] as Product[]),
          UserService.getLeaderboard().catch(() => [] as UserType[])
        ]);

        if (fetchedSettings) setSettings(fetchedSettings);
        setProducts(fetchedProducts);
        if (fetchedProducts.length > 0) setSelectedProductForDetails(fetchedProducts[0]);
        setLeaderboardDrivers(fetchedLeaderboard);

        try {
          const user = await UserService.getMe();
          setCurrentUser(user);
          await loadAuthenticatedContext(user);
        } catch (e) {
          setCurrentUser(null);
        }
      } catch (err) {
        console.error('API Init failed', err);
      }
    };
    initAPI();
  }, []);

  // Sync helpers
  const saveCartToStorage = (updatedCart: CartItem[]) => {
    setCart(updatedCart);
    localStorage.setItem('local_marche_cart', JSON.stringify(updatedCart));
  };

  const saveOrdersToStorage = (updatedOrders: Order[]) => {
    setOrders(updatedOrders);
  };

  // Login session lifecycle methods
  const handleLoginSuccess = (user: UserType) => {
    setCurrentUser(user);
    addLog(`CONFIRMATION D'ACCÈS : Le profil [${user.role.toUpperCase()}] "${user.name}" s'est connecté.`);
    void loadAuthenticatedContext(user);

    if (user.role === 'seller') {
      setActiveTab('seller_portal');
    } else if (user.role === 'admin') {
      setActiveTab('admin_portal');
    } else if (user.role === 'driver') {
      setActiveTab('driver_portal');
    } else {
      setActiveTab('shop');
    }
  };

  // Single validated Google OAuth postMessage listener
  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.user) {
        const userObj = typeof event.data.user === 'string' ? JSON.parse(event.data.user) : event.data.user;
        if (typeof event.data.token === 'string' && event.data.token.length > 0) {
          setAuthToken(event.data.token);
        }
        handleLoginSuccess(userObj);
        setShowAuthModal(false);
        showToast('Connexion Google réussie', `Bienvenue, ${userObj.name} !`, 'success');
      }
    };
    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, []);

  const handleSignOut = async () => {
    try {
      await AuthService.logout();
    } catch (e) {}
    if (currentUser) {
      addLog(`FERMETURE DE SESSION : Déconnexion de "${currentUser.name}".`);
    }
    setAuthToken(null);
    setCurrentUser(null);
    setUsers([]);
    setOrders([]);
    setSystemLogs([]);
    localStorage.removeItem('local_marche_currentUser');
    setActiveTab('shop');
    setActiveOrder(null);
  };

  const handleRegisterUser = (newUser: UserType) => {
    if (currentUser?.role === 'admin') {
      setUsers((prev) => [...prev, newUser]);
    }
    addLog(`NOUVEL ENREGISTREMENT COMPTE : Création du profil "${newUser.name}" en tant que ${newUser.role.toUpperCase()}.`);
  };

  // Prefill checker
  useEffect(() => {
    if (currentUser) {
      setClientName(currentUser.name);
    } else {
      setClientName('');
    }
  }, [currentUser]);

  // Role constraints effect to force only allowed tabs for active role
  useEffect(() => {
    const role = currentUser?.role;
    if (!role || role === 'buyer') {
      if (activeTab !== 'shop' && activeTab !== 'orders' && activeTab !== 'leaderboard') {
        setActiveTab('shop');
      }
    } else if (role === 'seller') {
      if (activeTab !== 'seller_portal' && activeTab !== 'leaderboard') {
        setActiveTab('seller_portal');
      }
    } else if (role === 'admin') {
      if (activeTab !== 'admin_portal' && activeTab !== 'leaderboard') {
        setActiveTab('admin_portal');
      }
    } else if (role === 'driver') {
      if (activeTab !== 'driver_portal' && activeTab !== 'leaderboard') {
        setActiveTab('driver_portal');
      }
    }
  }, [currentUser, activeTab]);

  // Cart operations
  const handleUpdateQuantity = (productId: string, quantity: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    let safeQuantity = quantity;
    if (safeQuantity > product.stock) {
      safeQuantity = product.stock;
      showToast('Stock limité', `Quantité ajustée au stock disponible (${product.stock}) pour ${product.name}.`, 'alert');
    }

    const existing = cart.find((item) => item.product.id === productId);
    const isAdding = (!existing && safeQuantity > 0) || (existing && safeQuantity > existing.quantity);

    if (safeQuantity <= 0) {
      const filtered = cart.filter((item) => item.product.id !== productId);
      saveCartToStorage(filtered);
    } else {
      if (existing) {
        const updated = cart.map((item) =>
          item.product.id === productId ? { ...item, quantity: safeQuantity } : item
        );
        saveCartToStorage(updated);
      } else {
        const updated = [...cart, { product, quantity: safeQuantity }];
        saveCartToStorage(updated);
      }
    }

    if (isAdding) {
      setCartAnimKey((prev) => prev + 1);
    }
  };

  const handleClearCart = () => {
    saveCartToStorage([]);
  };

  const handleAddBulkToCart = (product: Product, quantity: number) => {
    const existing = cart.find((item) => item.product.id === product.id);
    const newQty = (existing ? existing.quantity : 0) + quantity;
    handleUpdateQuantity(product.id, newQty);
    
    // Enrich with console tracker logs
    addLog(`VENTE EN GROS : Lot de gros (${quantity} x ${product.unit}) de [${product.name}] de chez "${product.producer}" ajouté au panier.`);
  };

  // Geolocation handling
  const handleShareLocation = () => {
    setIsLocating(true);
    setFormError('');
    
    if (!navigator.geolocation) {
      setFormError('La géolocalisation n’est pas gérée par votre navigateur.');
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`
          );
          if (response.ok) {
            const data = await response.json();
            if (data && data.display_name) {
              setDeliveryAddress(data.display_name);
            } else {
              setDeliveryAddress(`Coordonnées GPS capturées : ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
            }
          } else {
            setDeliveryAddress(`Coordonnées GPS capturées : ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
          }
        } catch (err) {
          console.error('Nominatim reverse fetching error:', err);
          setDeliveryAddress(`Coordonnées GPS capturées : ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        } finally {
          setIsLocating(false);
          addLog("GEOLOCALISATION : Coordonnées GPS reçues avec précision de l'utilisateur.");
        }
      },
      (error) => {
        console.warn('Geolocation failure:', error.message);
        setIsLocating(false);
        setFormError("Impossible d'obtenir votre position GPS. Veuillez saisir votre adresse manuellement.");
        addLog('GEOLOCALISATION : Signal GPS indisponible ou refusé par le navigateur.');
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }
    );
  };

  // Cart Metrics Calculations (using shared wholesale pricing tiers)
  const cartSubtotal = cart.reduce(
    (sum, item) => sum + getWholesaleLinePricing(item.product, item.quantity).lineTotal,
    0
  );
  const deliveryFee = cartSubtotal >= settings.freeDeliveryThreshold ? 0 : settings.baseDeliveryFee;
  const cartTotal = cartSubtotal + deliveryFee;

  // Checkout submission (requires authenticated user, server computes prices & decrements stock)
  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!currentUser) {
      setFormError('Veuillez vous connecter ou créer un compte pour passer commande.');
      setShowAuthModal(true);
      return;
    }

    if (!settings.isOrderingEnabled) {
      setFormError("Les commandes sur la plateforme sont actuellement suspendues par l'administration.");
      return;
    }

    if (cart.length === 0) {
      setFormError('Votre panier est actuellement vide.');
      return;
    }

    if (cartSubtotal < settings.minOrderAmount) {
      setFormError(`Montant minimum de commande non atteint : ${settings.minOrderAmount.toLocaleString('fr-FR')} FCFA requis.`);
      return;
    }

    if (!clientName.trim()) {
      setFormError('Veuillez renseigner votre Nom complet pour la livraison.');
      return;
    }

    if (!clientPhone.trim()) {
      setFormError('Veuillez renseigner un numéro de téléphone valide.');
      return;
    }

    if (!deliveryAddress.trim()) {
      setFormError('Veuillez introduire une adresse ou utiliser le bouton GPS.');
      return;
    }

    try {
      const savedOrder = await OrderService.create({
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity
        })),
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        coordinates: latitude && longitude ? { latitude, longitude } : undefined,
        notes: notes.trim() || undefined,
        referralCode: referralCodeInput.trim() ? referralCodeInput.trim().toUpperCase() : undefined
      });

      setOrders((prev) => [savedOrder, ...prev]);
      saveCartToStorage([]);
      setLastPlacedOrder(savedOrder);
      setShowOrderSuccessModal(true);
      setNotes('');
      setReferralCodeInput('');

      // Refresh catalog so decremented stock reflects immediately
      ProductService.getAll().then(setProducts).catch(() => {});

      showToast(
        'Commande transmise',
        `Votre commande #COLIS-${savedOrder.id.slice(-6).toUpperCase()} d'une valeur de ${savedOrder.total.toLocaleString('fr-FR')} FCFA a été enregistrée.`,
        'success'
      );

      if (savedOrder.depositRequiredAmount && savedOrder.depositRequiredAmount > 0) {
        addLog(`COMMANDE CRÉÉE : Nouveau panier de ${savedOrder.clientName} (Total: ${savedOrder.total.toLocaleString('fr-FR')} FCFA, Acompte: ${savedOrder.depositRequiredAmount.toLocaleString('fr-FR')} FCFA).`);
      } else {
        addLog(`COMMANDE CRÉÉE : Nouveau panier de ${savedOrder.clientName} (${savedOrder.total.toLocaleString('fr-FR')} FCFA).`);
      }
    } catch (err: any) {
      const message = err?.message || "Impossible d'enregistrer votre commande pour le moment.";
      setFormError(message);
      showToast('Commande impossible', message, 'alert');
    }
  };

  // Search filter & premium sorting implementation based on active product state list
  const sortedAndFilteredProducts = products.filter((product) => {
    const matchesCategory = selectedCategory === 'Tous' || product.category === selectedCategory;
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          product.producer.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          product.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  }).sort((a, b) => {
    if (sortBy === 'price_asc') {
      return a.price - b.price;
    }
    return b.rating - a.rating;
  });

  // Order lifecycle status transitions persisted on backend
  const handleUpdateStatus = async (orderId: string, nextStatus: Order['status'], deliveryCode?: string) => {
    try {
      const savedOrder = await OrderService.updateStatus(orderId, {
        status: nextStatus,
        ...(deliveryCode ? { deliveryCode } : {})
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? savedOrder : o)));
      if (activeOrder && activeOrder.id === orderId) {
        setActiveOrder(savedOrder);
      }

      addLog(`LIEN COMMANDE ACTUALISÉ : L'état d'expédition de #${orderId.slice(-6).toUpperCase()} passe à [${nextStatus.toUpperCase()}]`);

      const formattedId = orderId.slice(-6).toUpperCase();
      if (nextStatus === 'preparing') {
        showToast(`Préparation en cours — Colis #${formattedId}`, 'Le producteur a commencé la préparation de la commande.', 'info');
      } else if (nextStatus === 'delivering') {
        showToast(`En route — Colis #${formattedId}`, 'Le livreur vélo-cargo démarre la tournée de livraison.', 'alert');
      } else if (nextStatus === 'delivered') {
        showToast(`Colis Livré — Colis #${formattedId}`, 'La livraison a été confirmée. Les points de fidélité ont été attribués.', 'success');
        UserService.getMe().then(setCurrentUser).catch(() => {});
        UserService.getLeaderboard().then(setLeaderboardDrivers).catch(() => {});
        if (currentUser?.role === 'admin') {
          UserService.getAll().then(setUsers).catch(() => {});
        }
      } else if (nextStatus === 'cancelled') {
        showToast(`Commande Annulée — Colis #${formattedId}`, 'La commande a été annulée et les stocks ont été restitués.', 'info');
        ProductService.getAll().then(setProducts).catch(() => {});
      }
    } catch (err: any) {
      showToast('Mise à jour refusée', err?.message || 'Impossible de modifier le statut de cette commande.', 'alert');
    }
  };

  const handleAssignDriverToOrder = async (orderId: string, driverId?: string) => {
    try {
      const savedOrder = await OrderService.updateStatus(orderId, { assignedDriverId: driverId ?? null });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? savedOrder : o)));
      if (activeOrder && activeOrder.id === orderId) {
        setActiveOrder(savedOrder);
      }
      const drName = leaderboardDrivers.find((u) => u.id === driverId || u.driverProfile?.driverId === driverId)?.name || driverId || 'Non Assigné';
      addLog(`AFFECTATION TRANSMISSION : Commande #${orderId.slice(-6).toUpperCase()} confiée au livreur [${drName.toUpperCase()}]`);
    } catch (e: any) {
      console.error(e);
      showToast('Erreur', e?.message || "Impossible d'assigner le livreur", 'alert');
    }
  };

  const handleUpdateUser = (updatedUser: UserType) => {
    setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    if (currentUser && currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
    }
  };

  const handlePayOrderDeposit = async (orderId: string) => {
    try {
      const savedOrder = await OrderService.payDeposit(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? savedOrder : o)));
      if (activeOrder && activeOrder.id === orderId) {
        setActiveOrder(savedOrder);
      }
      showToast('Acompte réglé', `L'acompte pour la commande #${orderId.slice(-6).toUpperCase()} est confirmé.`, 'success');
      addLog(`PAIEMENT ACOMPTE RÉUSSI : Acompte payé pour #${orderId.slice(-6).toUpperCase()}. Production débloquée.`);
    } catch (err: any) {
      showToast('Erreur de paiement', err?.message || "Impossible d'enregistrer l'acompte.", 'alert');
    }
  };

  // PERSISTENT CHAT MESSAGING VIA API (sender resolved strictly from server JWT)
  const handleSendMessage = async (
    orderId: string,
    _senderId: string,
    _senderName: string,
    _senderRole: 'buyer' | 'seller',
    text: string
  ) => {
    if (!currentUser) {
      setShowAuthModal(true);
      return;
    }
    if (!text.trim()) return;

    try {
      const newMessage = await OrderService.sendMessage(orderId, { text: text.trim() });
      setOrders((prevOrders) =>
        prevOrders.map((o) =>
          o.id === orderId ? { ...o, messages: [...(o.messages || []), newMessage] } : o
        )
      );
      if (activeOrder && activeOrder.id === orderId) {
        setActiveOrder((prev) =>
          prev ? { ...prev, messages: [...(prev.messages || []), newMessage] } : null
        );
      }
      addLog(`MESSAGE ENVOYÉ : ${newMessage.senderName} [${newMessage.senderRole.toUpperCase()}] sur commande #${orderId.slice(-6).toUpperCase()}`);
    } catch (err: any) {
      showToast('Message non envoyé', err?.message || "Impossible d'envoyer le message.", 'alert');
    }
  };

  // SELLER CATALOG COMMAND CONTRACTS
  const handleAddProduct = async (newProd: Product) => {
    try {
      const created = await ProductService.create(newProd);
      const updated = [created, ...products];
      setProducts(updated);
      showToast("Produit Publié", `"${newProd.name}" a été mis en vente au catalogue.`, "success");
      addLog(`CULTURE AJOUTÉE : Le producteur "${newProd.producer}" a mis en vente "${newProd.name}" (${newProd.price.toLocaleString('fr-FR')} FCFA).`);
    } catch (err: any) {
      console.error(err);
      showToast("Erreur", "Impossible de créer le produit sur le serveur", "alert");
    }
  };

  const handleUpdateProduct = async (updatedProd: Product) => {
    try {
      const saved = await ProductService.update(updatedProd.id, updatedProd);
      const updated = products.map(p => p.id === updatedProd.id ? (saved || updatedProd) : p);
      setProducts(updated);
      showToast("Produit Mis à Jour", `"${updatedProd.name}" a été actualisé.`, "info");
    } catch (err: any) {
      console.error(err);
      showToast("Erreur", "Impossible de mettre à jour le produit", "alert");
    }
  };

  const handleDeleteProduct = async (prodId: string) => {
    const found = products.find(p => p.id === prodId);
    if (!found) return;
    try {
      await ProductService.delete(prodId);
      const updated = products.filter(p => p.id !== prodId);
      setProducts(updated);
      showToast("Produit Supprimé", `"${found.name}" a été retiré du catalogue.`, "info");
      addLog(`RELICT CATALOGUE RETIRÉ : "${found.name}" n'est plus à vendre sur le marché.`);
    } catch (err: any) {
      console.error(err);
      showToast("Erreur", "Impossible de supprimer le produit", "alert");
    }
  };

  // ADMIN ROLES & BANS MODERATION COMMAND CONTRACTS
  const handleUpdateUserRole = async (
    userId: string,
    newRole: UserType['role'],
    producerName?: string,
    productionPlace?: string,
    driverProfile?: any,
    sellerApproved?: boolean
  ) => {
    let profile = driverProfile;
    if (newRole === 'driver' && !profile) {
      profile = {
        vehicleModel: 'Vélo Cargo Électrique Pro',
        vehicleType: 'cargo_bike',
        vehiclePaperName: 'documents_livraison.pdf',
        identityDocName: 'piece_identite.jpg',
        idVerified: true,
        isApproved: true,
        driverId: `DRV-${Math.random().toString(36).substring(3, 7).toUpperCase()}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`
      };
    }

    try {
      const savedUser = await UserService.updateRole(userId, {
        role: newRole,
        producerName: newRole === 'seller' ? producerName : undefined,
        productionPlace: newRole === 'seller' ? productionPlace : undefined,
        driverProfile: newRole === 'driver' ? profile : undefined,
        sellerApproved: newRole === 'seller' ? sellerApproved : undefined
      });

      const updated = users.map((u) => (u.id === userId ? savedUser : u));
      setUsers(updated);

      if (savedUser) {
        addLog(`ROLES SYSTEM REALLOCATION : "${savedUser.name}" est assigné au rang [${newRole.toUpperCase()}]`);
        if (currentUser && currentUser.id === savedUser.id) {
          setCurrentUser(savedUser);
        }
      }
      UserService.getLeaderboard().then(setLeaderboardDrivers).catch(() => {});
      showToast('Compte mis à jour', `Le profil de ${savedUser.name} a été enregistré.`, 'success');
    } catch (err: any) {
      console.error(err);
      showToast('Erreur', err?.message || 'Impossible de mettre à jour le compte sur le serveur', 'alert');
    }
  };

  const handleToggleUserBan = async (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return;

    const nextBanState = !target.isBanned;
    try {
      const savedUser = await UserService.updateRole(userId, { isBanned: nextBanState });
      setUsers((prev) => prev.map((u) => (u.id === userId ? savedUser : u)));
      UserService.getLeaderboard().then(setLeaderboardDrivers).catch(() => {});
      addLog(`SÉCURITÉ MODERATION : "${target.name}" (${target.email}) a été ${nextBanState ? 'BANNI' : 'RÉTABLI'} par l'admin.`);

      if (currentUser?.id === userId && nextBanState) {
        handleSignOut();
      }
    } catch (e: any) {
      console.error(e);
      showToast('Erreur', e?.message || "Impossible de bannir/rétablir l'utilisateur", 'alert');
    }
  };

  const handleClearDatabase = async () => {
    try {
      await OrderService.purgeAll();
      setOrders([]);
      setActiveOrder(null);
      showToast('Base de données vidée', 'Toutes les commandes ont été purgées sur le serveur.', 'info');
      addLog("BASE DE DONNÉES : Purge totale des commandes effectuée par l'administrateur.");
    } catch (err: any) {
      showToast('Erreur', err?.message || 'Impossible de purger les commandes.', 'alert');
    }
  };

  const handleReorder = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    saveCartToStorage([...target.items]);
    setActiveTab('shop');
    setActiveOrder(null);
    showToast('Panier Rechargé', 'Les articles de cette commande ont été replacés dans votre panier.', 'success');
  };

  const handleSubmitRating = async (orderId: string, rating: number, feedback: string) => {
    try {
      const savedOrder = await OrderService.submitRating(orderId, { rating, feedback });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? savedOrder : o)));
      if (activeOrder && activeOrder.id === orderId) {
        setActiveOrder(savedOrder);
      }
      ProductService.getAll().then(setProducts).catch(() => {});
      UserService.getLeaderboard().then(setLeaderboardDrivers).catch(() => {});
      showToast('Avis Enregistré', `Merci pour votre note de ${rating} étoiles !`, 'success');
      addLog(`ÉVALUATION CLIENT : Commande #${orderId.slice(-6).toUpperCase()} notée ${rating}/5 étoiles.`);
    } catch (err: any) {
      showToast('Erreur', err?.message || "Impossible d'enregistrer votre avis.", 'alert');
    }
  };

  return (
    <div className="min-h-screen bg-[#FCFAF7] text-stone-900 font-sans flex flex-col antialiased pb-20 md:pb-0 overflow-x-hidden">
      
      {/* Floating In-App Toast alerts (Feature b) */}
      <InAppToast toasts={toasts} onDismiss={handleDismissToast} />
      
      {/* Sleek Platform Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20 gap-2 sm:gap-4 min-w-0">
            
            {/* Left side brand logo (optimized for mobile size) */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 md:flex-initial">
              <div className="bg-emerald-600 text-white w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center font-black text-base sm:text-xl shadow-xs shadow-emerald-200 shrink-0">
                {settings.marketName.charAt(0).toUpperCase() || 'T'}
              </div>
              <div className="space-y-0.5 min-w-0">
                <span className="font-extrabold text-sm sm:text-lg text-slate-900 tracking-tight flex items-center gap-1 sm:gap-1.5 leading-none min-w-0">
                  <span className="truncate">{settings.marketName}</span>
                  <span className="hidden sm:inline-block bg-slate-900 text-white text-[9px] font-black px-1.5 py-0.5 rounded-sm uppercase tracking-wider shrink-0">LOCAL</span>
                </span>
                <span className="text-slate-400 text-[10px] sm:text-[11px] font-semibold hidden sm:block">Circuit ultra-court &amp; Livraison GPS</span>
              </div>
            </div>

            {/* Mid Section: search bar (only visible during marketplace 'shop' view) */}
            {activeTab === 'shop' && !activeOrder && (
              <div className="hidden md:block relative w-80 max-w-xs xl:w-96 animate-fade-in">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  id="header-search-input"
                  placeholder="Rechercher Attiéké, Gombo, Bissap, Karité..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-100 border-none rounded-full py-2.5 pl-10 pr-4 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition-all font-sans"
                />
              </div>
            )}

            {/* Middle/Right section containing Nav tabs & Profile in split form for high responsiveness */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 my-auto">
              
              {/* Dark Mode Toggle */}
              <button
                type="button"
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="h-9 w-9 sm:h-10 sm:w-10 p-2 rounded-xl text-slate-500 hover:text-emerald-600 hover:bg-slate-100 transition-all cursor-pointer flex items-center justify-center shrink-0 border border-transparent hover:border-slate-200"
                title="Basculer le thème"
              >
                {isDarkMode ? <Sun className="w-4 h-4 sm:w-5 sm:h-5" /> : <Moon className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>

              {/* Mobile Hamburger Menu Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden h-9 w-9 sm:h-10 sm:w-10 p-2 rounded-xl text-slate-700 hover:text-emerald-600 hover:bg-slate-100 transition-all cursor-pointer flex items-center justify-center border border-slate-200 shrink-0"
                title="Menu principal"
                id="btn-mobile-hamburger"
                aria-label="Menu principal"
              >
                {mobileMenuOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>

              {/* Navigation Tabs based on role constraints (Desktop Only to prevent mobile crowding) */}
              <div className="hidden md:flex items-center gap-2">
                {(!currentUser || currentUser.role === 'buyer') && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('shop');
                        setActiveOrder(null);
                      }}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                        activeTab === 'shop' && !activeOrder
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      Le Marché
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('orders');
                        setActiveOrder(null);
                      }}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all relative flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'orders' && !activeOrder
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      Suivi Commandes
                      {orders.length > 0 && (
                        <span className="bg-emerald-600 text-white text-[9px] font-black h-4.5 px-1.5 rounded-full flex items-center justify-center">
                          {orders.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('shop');
                        setActiveOrder(null);
                        setTimeout(() => {
                          const target = document.getElementById('marketplace-cart-card') || document.getElementById('btn-clear-cart') || document.querySelector('.lg\\:sticky');
                          if (target) {
                            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }
                        }, 100);
                      }}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all relative flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'shop' && cart.length > 0
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/50'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <motion.div
                        key={`header-cart-${cartAnimKey}`}
                        animate={cartAnimKey > 0 ? {
                          y: [0, -10, 2, -6, 1, -3, 0],
                          rotate: [0, -12, 12, -8, 8, -4, 4, 0]
                        } : {}}
                        transition={{ duration: 0.6, ease: "easeInOut" }}
                        className="flex items-center justify-center shrink-0"
                      >
                        <ShoppingBag className={`w-3.5 h-3.5 ${cart.length > 0 ? 'text-emerald-700' : 'text-slate-500'}`} />
                      </motion.div>
                      <span>Mon Panier</span>
                      {cart.reduce((sum, item) => sum + item.quantity, 0) > 0 && (
                        <motion.span
                          key={`header-cart-badge-${cartAnimKey}`}
                          initial={{ scale: 0.6 }}
                          animate={{ scale: [0.6, 1.3, 1] }}
                          className="bg-emerald-600 text-white text-[9px] font-black h-4.5 px-1.5 rounded-full flex items-center justify-center font-mono"
                        >
                          {cart.reduce((sum, item) => sum + item.quantity, 0)}
                        </motion.span>
                      )}
                    </button>
                  </>
                )}

                 {/* Public Leaderboard Access for all roles */}
                <button
                  type="button"
                  id="nav-leaderboard-btn"
                  disabled={isLeaderboardLoading}
                  onClick={() => {
                    setIsLeaderboardLoading(true);
                    setTimeout(() => {
                      setActiveTab('leaderboard');
                      setActiveOrder(null);
                      setIsLeaderboardLoading(false);
                    }, 500);
                  }}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'leaderboard'
                      ? 'bg-amber-500 text-slate-950 shadow-sm font-black border border-amber-400'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  } ${isLeaderboardLoading ? 'opacity-80 cursor-wait' : ''}`}
                >
                  {isLeaderboardLoading ? (
                    <Loader2 className="w-3.5 h-3.5 text-amber-600 animate-spin" />
                  ) : (
                    <Trophy className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  <span>{isLeaderboardLoading ? 'Chargement...' : 'Classement Livreurs'}</span>
                </button>

                {/* Producer portal quick-access (only visible if user is seller) */}
                {currentUser?.role === 'seller' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('seller_portal');
                      setActiveOrder(null);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'seller_portal'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-emerald-700 hover:bg-emerald-50 font-bold'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    Espace Producteur
                  </button>
                )}

                {/* Administrator link (rendered only if role is admin) */}
                {currentUser?.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('admin_portal');
                      setActiveOrder(null);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'admin_portal'
                        ? 'bg-indigo-700 text-white shadow-xs animate-pulse'
                        : 'text-indigo-700 hover:bg-indigo-50 font-bold'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Administration
                  </button>
                )}

                {/* Driver Portal link (rendered if role is driver) */}
                {currentUser?.role === 'driver' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('driver_portal');
                      setActiveOrder(null);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'driver_portal'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-amber-700 hover:bg-amber-50 font-bold'
                    }`}
                  >
                    <Bike className="w-3.5 h-3.5" />
                    Espace Livreur
                  </button>
                )}

              </div>

              {/* User Profile or Login/Signup Button (Always visible on both Mobile and Desktop) */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {currentUser ? (
                  <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-slate-200">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {currentUser.avatarUrl ? (
                        <img
                          src={currentUser.avatarUrl}
                          alt={currentUser.name}
                          className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-slate-200 bg-white shrink-0 object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                          {currentUser.name.charAt(0)}
                        </div>
                      )}
                      <span className="hidden sm:inline text-xs font-bold text-slate-700 max-w-[120px] md:max-w-none truncate">{currentUser.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="text-xs font-bold text-red-600 hover:text-red-700 p-1.5 rounded-xl hover:bg-red-50 transition-all cursor-pointer shrink-0"
                      title="Se déconnecter"
                      aria-label="Se déconnecter"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowAuthModal(true)}
                    type="button"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer animate-fade-in shrink-0 whitespace-nowrap"
                    id="btn-header-auth-mobile"
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <span>Connexion</span>
                  </button>
                )}
              </div>

            </div>
            {/* Top Loading Progress Line */}
            {isSectionLoading && (
              <div className="absolute bottom-0 left-0 right-0 h-[3px] overflow-hidden bg-slate-50/40 pointer-events-none">
                <motion.div
                  initial={{ left: "-35%" }}
                  animate={{ left: "110%" }}
                  transition={{
                    repeat: Infinity,
                    duration: 0.95,
                    ease: "easeInOut",
                  }}
                  className="absolute top-0 bottom-0 w-1/3 bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
                />
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Mobile Navigation Menu Drawer */}
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-slate-200/80 bg-white shadow-xl overflow-hidden animate-fade-in"
          >
            <div className="px-3 sm:px-6 lg:px-8 py-3.5 space-y-3 max-w-7xl mx-auto">
              {/* Search Bar for Mobile */}
              {activeTab === 'shop' && !activeOrder && (
                <div className="relative w-full">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    id="mobile-menu-search-input"
                    placeholder="Rechercher des produits locaux..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 font-sans"
                  />
                </div>
              )}

              {/* Mobile Navigation Buttons Grid */}
              <div className="grid grid-cols-1 gap-2">
                {(!currentUser || currentUser.role === 'buyer') && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('shop');
                        setActiveOrder(null);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-between transition-all cursor-pointer ${
                        activeTab === 'shop' && !activeOrder
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Store className="w-4 h-4 text-emerald-600" />
                        Le Marché
                      </span>
                      <ChevronRight className="w-4 h-4 opacity-60" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('orders');
                        setActiveOrder(null);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-between transition-all cursor-pointer ${
                        activeTab === 'orders' && !activeOrder
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-emerald-600" />
                        Suivi Commandes
                      </span>
                      <div className="flex items-center gap-1.5">
                        {orders.length > 0 && (
                          <span className="bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                            {orders.length}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 opacity-60" />
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('shop');
                        setActiveOrder(null);
                        setMobileMenuOpen(false);
                        setTimeout(() => {
                          const target = document.getElementById('marketplace-cart-card') || document.getElementById('btn-clear-cart') || document.querySelector('.lg\\:sticky');
                          if (target) {
                            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }
                        }, 100);
                      }}
                      className={`w-full px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-between transition-all cursor-pointer ${
                        activeTab === 'shop' && cart.length > 0
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <ShoppingBag className="w-4 h-4 text-emerald-600" />
                        Mon Panier
                      </span>
                      <div className="flex items-center gap-1.5">
                        {cart.reduce((sum, item) => sum + item.quantity, 0) > 0 && (
                          <span className="bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                            {cart.reduce((sum, item) => sum + item.quantity, 0)}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 opacity-60" />
                      </div>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsLeaderboardLoading(true);
                    setMobileMenuOpen(false);
                    setTimeout(() => {
                      setActiveTab('leaderboard');
                      setActiveOrder(null);
                      setIsLeaderboardLoading(false);
                    }, 400);
                  }}
                  className={`w-full px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-between transition-all cursor-pointer ${
                    activeTab === 'leaderboard'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Trophy className="w-4 h-4 text-amber-600" />
                    Classement Livreurs
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-60" />
                </button>

                {currentUser?.role === 'seller' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('seller_portal');
                      setActiveOrder(null);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-between bg-emerald-50 text-emerald-800 border border-emerald-300 transition-all cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Store className="w-4 h-4 text-emerald-600" />
                      Espace Producteur
                    </span>
                    <ChevronRight className="w-4 h-4 text-emerald-600" />
                  </button>
                )}

                {currentUser?.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('admin_portal');
                      setActiveOrder(null);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-between bg-indigo-50 text-indigo-800 border border-indigo-300 transition-all cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      Administration
                    </span>
                    <ChevronRight className="w-4 h-4 text-indigo-600" />
                  </button>
                )}

                {currentUser?.role === 'driver' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('driver_portal');
                      setActiveOrder(null);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full px-4 py-3 rounded-xl text-xs font-extrabold flex items-center justify-between bg-amber-50 text-amber-800 border border-amber-300 transition-all cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Bike className="w-4 h-4 text-amber-600" />
                      Espace Livreur
                    </span>
                    <ChevronRight className="w-4 h-4 text-amber-600" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </header>
      
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 min-w-0">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          {/* ACTIVE ORDER TRACKER MODAL/DETAIL VIEW */}
          {activeOrder && (
            <OrderTracker
              order={activeOrder}
              onClose={() => setActiveOrder(null)}
              onUpdateStatus={handleUpdateStatus}
              onPayDeposit={handlePayOrderDeposit}
              onSendMessage={handleSendMessage}
              currentUser={currentUser}
              onReorder={handleReorder}
              onSubmitRating={handleSubmitRating}
            />
          )}

          {activeTab === 'orders' && !activeOrder && (
        <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight">Historique de vos paniers</h1>
                    <p className="text-xs text-slate-500 font-semibold mt-0.5">Suivez vos récoltes de saison acheminées par vélo cargo et GPS</p>
                  </div>
                </div>

                {/* Persistent API storage guarantee card */}
                <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs leading-none">
                  <div className="flex items-center gap-3">
                    <div className="bg-emerald-50 text-emerald-800 rounded-2xl w-11 h-11 flex items-center justify-center shrink-0 border border-emerald-100">
                      <Wifi className="w-5 h-5 text-emerald-600 animate-pulse" />
                    </div>
                    <div className="text-left space-y-1">
                      <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-tight">Suivi sécurisé en temps réel</h4>
                      <p className="text-[11px] text-slate-500 font-semibold leading-normal">
                        Vos commandes et échanges avec les producteurs sont enregistrés et protégés sur votre compte.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-[10px] font-black text-slate-600 w-max shrink-0 self-start sm:self-auto select-none">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-ping"></span>
                    SYNCHRONISATION ACTIVE
                  </div>
                </div>

                {currentUser && (
                  <FideliteBadgeWidget
                    currentUser={currentUser}
                    ordersPlacedCount={orders.filter((o) => o.status === 'delivered').length}
                    totalAmountsSpent={orders.filter((o) => o.status === 'delivered').reduce((sum, o) => sum + o.total, 0)}
                    onTriggerAuth={() => setShowAuthModal(true)}
                    referralRewardAmount={settings.referralRewardAmount}
                  />
                )}

                {!currentUser ? (
                  <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-md mx-auto space-y-4 shadow-sm">
                    <div className="bg-emerald-50 rounded-full w-14 h-14 mx-auto flex items-center justify-center text-emerald-600">
                      <Lock className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-extrabold text-slate-800 text-sm">Connexion requise</h3>
                      <p className="text-slate-500 text-xs leading-relaxed font-semibold">Connectez-vous pour consulter vos commandes, suivre la livraison GPS et échanger avec les producteurs.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAuthModal(true)}
                      className="bg-emerald-600 hover:bg-emerald-700 font-extrabold text-xs text-white px-5 py-3 rounded-xl transition-all shadow-sm cursor-pointer"
                    >
                      Se connecter / S&apos;inscrire
                    </button>
                  </div>
                ) : orders.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-md mx-auto space-y-4 shadow-sm">
                    <div className="bg-slate-100 rounded-full w-14 h-14 mx-auto flex items-center justify-center text-slate-400">
                      <ShoppingBag className="w-7 h-7 text-slate-500" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-extrabold text-slate-800 text-sm">Aucun colis enregistré pour le moment</h3>
                      <p className="text-slate-500 text-xs leading-relaxed font-semibold">Faites votre choix parmi nos délicieux produits frais d&apos;étalage.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('shop')}
                      className="bg-slate-900 hover:bg-slate-800 font-extrabold text-xs text-white px-5 py-3 rounded-xl transition-all shadow-sm cursor-pointer"
                    >
                      Aller à la boutique
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => {
                      const itemsCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
                      const formattedDate = new Date(order.createdAt).toLocaleDateString('fr-FR', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      });

                      const statusConfig = {
                        pending: { label: 'Reçue', bg: 'bg-slate-100 text-slate-800 border-slate-200/70' },
                        preparing: { label: 'En Préparation', bg: 'bg-amber-50 text-amber-900 border-amber-200' },
                        delivering: { label: 'Coursier GPS Vélo', bg: 'bg-blue-50 text-blue-900 border-blue-200 animate-pulse' },
                        delivered: { label: 'Colis Livré !', bg: 'bg-emerald-50 text-emerald-950 border-emerald-200/80' },
                        cancelled: { label: 'Annulée', bg: 'bg-rose-50 text-rose-800 border-rose-200' }
                      };

                      const currentStatus = statusConfig[order.status] || statusConfig.pending;

                      return (
                        <div 
                          key={order.id}
                          className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 min-w-0"
                        >
                          <div className="space-y-2 flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[11px] font-bold text-slate-400">#{(order.id || '').toUpperCase().slice(-6)}</span>
                              <span className="text-slate-200">•</span>
                              <span className="text-xs text-slate-500 flex items-center gap-1 font-semibold">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                {formattedDate}
                              </span>
                              <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${currentStatus.bg}`}>
                                {currentStatus.label}
                              </span>
                            </div>
                            
                            <p className="text-sm font-bold text-slate-800">
                              {itemsCount} {itemsCount > 1 ? 'articles fermiers' : 'article fermier'} •{' '}
                              <span className="text-emerald-700 font-extrabold">{order.total.toLocaleString('fr-FR')} FCFA</span>
                            </p>
                            
                            <p className="text-xs text-slate-500 flex items-center gap-1 truncate" title={order.deliveryAddress}>
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{order.deliveryAddress}</span>
                            </p>

                            {order.depositRequiredAmount && order.depositRequiredAmount > 0 && (
                              <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                                {order.depositPaid ? (
                                  <span className="text-[10.5px] bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-sans">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Acompte Garanti ({order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA)
                                  </span>
                                ) : (
                                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-[10.5px] text-amber-900 font-bold font-sans w-full">
                                    <span>⚠️ Acompte requis : <strong>{order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA</strong> pour commencer la cueillette.</span>
                                    <button
                                      type="button"
                                      onClick={() => handlePayOrderDeposit(order.id)}
                                      className="bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-black text-[9.5px] uppercase tracking-wider px-3 py-1.5 rounded-lg transition-transform cursor-pointer shrink-0 self-start sm:self-auto"
                                    >
                                      Confirmer l&apos;acompte (Simulation)
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Mini QR badge for quick delivery-staff scan */}
                          <div 
                            onClick={() => setActiveOrder(order)}
                            className="bg-slate-50 border border-slate-200 p-2 rounded-2xl cursor-pointer hover:border-emerald-300 hover:bg-emerald-50/10 transition-all shrink-0 flex items-center gap-2.5 group self-start md:self-auto"
                            title="Cliquez pour agrandir et présenter ce QR Code au livreur"
                          >
                            <img 
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=60x60&data=${encodeURIComponent('TERROIR-QR-' + order.id.slice(-6).toUpperCase())}`} 
                              alt="Mini QR Pass" 
                              className="w-11 h-11 object-contain rounded-lg bg-white border border-slate-200 p-0.5 group-hover:scale-105 transition-transform"
                            />
                            <div className="text-left font-sans">
                              <span className="block text-[8.5px] font-black text-emerald-800 uppercase tracking-widest leading-none">Pass Livraison</span>
                              <span className="block text-[10.5px] text-slate-700 font-extrabold mt-0.5 group-hover:text-emerald-700 flex items-center gap-0.5">
                                <QrCode className="w-3 h-3 text-emerald-600" /> Grand format
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                            {order.depositRequiredAmount && order.depositRequiredAmount > 0 && !order.depositPaid && (
                              <button
                                type="button"
                                onClick={() => handlePayOrderDeposit(order.id)}
                                className="w-full md:w-auto bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                              >
                                Confirmer ({order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA)
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setActiveOrder(order);
                              }}
                              className="w-full md:w-auto bg-slate-50 hover:bg-slate-100 text-slate-800 font-extrabold text-xs px-4 py-2.5 rounded-xl border border-slate-200 shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Compass className="w-4 h-4 text-emerald-600" />
                              Détails &amp; Suivi GPS
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

        {/* PRIMARY MARKETPLACE PAGE */}
        {activeTab === 'shop' && !activeOrder && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fade-in">
            
            {/* COLUMN A: Left categoriser list & promotions */}
            <div className="hidden lg:flex lg:col-span-3 flex-col gap-6">
              
              <div className="bg-white rounded-3xl border border-slate-200/65 p-5 shadow-sm space-y-4">
                <span className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest pl-1">
                  Catégories locales
                </span>
                <nav className="flex flex-col gap-1">
                  {activeCategories.map((category) => {
                    const count = products.filter(p => category === 'Tous' || p.category === category).length;
                    
                    const labelEmojis: Record<string, string> = {
                      'Tous': '🌍 Tout le Marché',
                      'Maraîchage & Légumes': '🥬 Maraîchage & Légumes',
                      'Fruits Tropicaux': '🥭 Fruits Tropicaux',
                      'Épicerie & Céréales': '🌾 Céréales & Épicerie',
                      'Épices & Infusions': '🍵 Épices & Infusions',
                      'Artisanat & Terroir': '🏺 Terroir & Karité'
                    };
                    
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setSelectedCategory(category)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                          selectedCategory === category
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                        }`}
                      >
                        <span className="truncate">{labelEmojis[category] || category}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-extrabold ${selectedCategory === category ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Referral Promotion Card */}
              <div className="p-5 bg-emerald-900 rounded-3xl text-white relative overflow-hidden shadow-sm">
                <div className="relative z-10 space-y-4">
                  <div>
                    <span className="bg-emerald-700/80 text-emerald-300 text-[9px] font-black uppercase px-2 py-0.5 rounded-md tracking-wider">
                      Parrainage
                    </span>
                    <p className="text-base font-extrabold leading-snug mt-2 font-display">Offrez {settings.referralRewardAmount.toLocaleString('fr-FR')} FCFA à un voisin, recevez {settings.referralRewardAmount.toLocaleString('fr-FR')} FCFA</p>
                    <p className="text-[11px] text-emerald-100/80 leading-relaxed mt-1">Soutenez ensemble l&apos;économie locale et l&apos;agriculture de terroir.</p>
                  </div>
                  
                  <button 
                    onClick={() => setShowReferralPopup(true)}
                    className="w-full py-2.5 bg-white hover:bg-emerald-50 text-emerald-900 text-xs font-extrabold rounded-xl transition-all cursor-pointer shadow-xs"
                  >
                    Parrainer mes proches
                  </button>
                </div>
                <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-emerald-700/50 rounded-full opacity-20 pointer-events-none" />
              </div>

            </div>

            {/* COLUMN B (Middle section): Grid Catalog */}
            <div className="lg:col-span-5 xl:col-span-5 space-y-5 sm:space-y-6 min-w-0">
              
              {/* Seasonal Hero Banner */}
              <div className="bg-[#FAF6F0] rounded-3xl p-4 sm:p-6 relative overflow-hidden border border-amber-200/70 shadow-xs">
                <div className="absolute right-0 bottom-0 top-0 w-1/3 opacity-15 pointer-events-none">
                  <div className="w-full h-full bg-[radial-gradient(circle_at_center,rgba(180,83,9,0.15)_0%,transparent_100%)] rotate-12" />
                </div>
                <div className="max-w-md space-y-2 relative z-10">
                  <span className="bg-amber-100 text-amber-900 border border-amber-200 text-[9px] font-black uppercase px-2.5 py-1 rounded-lg tracking-widest inline-flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 fill-amber-500 text-amber-600 shrink-0" /> Circuit Court Terroir d&apos;Afrique
                  </span>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight leading-snug font-display text-stone-800 uppercase">
                    Coopérative d&apos;Afrique de l&apos;Ouest
                  </h2>
                  <p className="text-stone-500 text-xs leading-relaxed font-semibold">
                    Achetez des produits agricoles ultra-frais en direct des femmes de nos coopératives. Du champ à la table, livrés par notre escadre de cyclistes et triporteurs.
                  </p>
                </div>
              </div>

              {/* Mobile Category sliding strip (only visible on mobile/tablet) */}
              <div className="lg:hidden bg-white rounded-2xl border border-slate-200 p-3 sm:p-3.5 shadow-xs space-y-3 min-w-0">
                <div className="relative w-full">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    id="mobile-search-input"
                    placeholder="Chercher Gombo, Attiéké, Kinkeliba..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200/70 py-2.5 pl-10 pr-4 text-xs font-semibold rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
                
                <div className="flex gap-1.5 overflow-x-auto w-full no-scrollbar pb-1">
                  {activeCategories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`px-3 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                        selectedCategory === category
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 border border-slate-200/60'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sorting & Filter status row */}
              {!settings.isOrderingEnabled && (
                <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 text-xs text-amber-900 leading-relaxed font-semibold space-y-1 mb-4 flex items-center gap-3 animate-fade-in shadow-inner">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <span className="block font-extrabold text-amber-950 uppercase tracking-wide">⚠️ RECOUVREMENT DES COMMANDES SUSPENDU</span>
                    <p className="text-[11px] font-medium leading-relaxed">Les commandes sur la plateforme sont suspendues pour maintenance ou inventaire des fermes par l&apos;administrateur de la plateforme.</p>
                  </div>
                </div>
              )}

              {/* Sorting & Filter status row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-xs">
                <div>
                  <h3 className="text-xs font-black text-slate-950 uppercase tracking-widest pl-0.5">
                    {selectedCategory === 'Tous' ? 'Tout le Marché' : selectedCategory}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                    {sortedAndFilteredProducts.length} récoltes saines
                  </p>
                </div>
                
                <div className="flex gap-1 bg-slate-100 border border-slate-200 rounded-xl p-1 w-full sm:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setSortBy('popular')}
                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                      sortBy === 'popular'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Note Étoiles
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy('price_asc')}
                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                      sortBy === 'price_asc'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Moins Chers
                  </button>
                </div>
              </div>

              {/* Products Display Grid */}
              {sortedAndFilteredProducts.length === 0 ? (
                <div className="p-10 text-center bg-white rounded-3xl border border-slate-200 shadow-xs space-y-2.5">
                  <AlertCircle className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="font-bold text-slate-800 text-xs">Aucune récolte ne correspond à vos filtres</p>
                  <p className="text-slate-400 text-[10px] font-semibold leading-relaxed">Les producteurs n&apos;ont pas ce produit sous cette catégorie actuellement.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-4.5">
                  {sortedAndFilteredProducts.map((product) => {
                    const cartItem = cart.find((item) => item.product.id === product.id);
                    const quantity = cartItem ? cartItem.quantity : 0;
                    return (
                      <ProductCard
                        key={product.id}
                        product={product}
                        quantityInCart={quantity}
                        onUpdateQuantity={handleUpdateQuantity}
                        onSelectProduct={(prod) => setSelectedProductForDetails(prod)}
                        isSelected={selectedProductForDetails?.id === product.id}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* COLUMN C: Basket and Checkout panel */}
            <div id="marketplace-cart-card" className="lg:col-span-4 lg:sticky lg:top-25 space-y-6 min-w-0">
              <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col gap-4.5">
                
                {/* Header title */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <motion.div 
                      key={`sidebar-cart-icon-${cartAnimKey}`}
                      animate={cartAnimKey > 0 ? {
                        scale: [1, 1.25, 0.95, 1.1, 1],
                        rotate: [0, -10, 10, -5, 5, 0]
                      } : {}}
                      transition={{ duration: 0.5, ease: "easeOut" }}
                      className="bg-emerald-50 text-emerald-800 p-2 rounded-xl"
                    >
                      <ShoppingBag className="w-4 h-4 text-emerald-700" />
                    </motion.div>
                    <span className="font-extrabold text-slate-950 tracking-tight text-xs uppercase tracking-widest pl-px col-span">Mon Panier Local</span>
                  </div>

                  {cart.length > 0 && (
                    <button
                      type="button"
                      id="btn-clear-cart"
                      onClick={handleClearCart}
                      className="text-[11px] font-bold text-red-600 hover:text-red-700 hover:bg-red-50 px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Vider
                    </button>
                  )}
                </div>

                {/* Free shipment progress bar */}
                {cart.length > 0 && settings.freeDeliveryThreshold > 0 && (
                  <div className="bg-emerald-50/50 rounded-2xl p-3.5 border border-emerald-100/40 space-y-2">
                    <div className="flex justify-between text-[11px] font-bold items-center">
                      {cartSubtotal >= settings.freeDeliveryThreshold ? (
                        <span className="text-emerald-800 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Livraison gratuite activée !</span>
                        </span>
                      ) : (
                        <span className="text-slate-600 leading-none font-semibold">
                          Plus que <strong className="text-emerald-800 font-black">{(settings.freeDeliveryThreshold - cartSubtotal).toLocaleString('fr-FR')} FCFA</strong> pour l&apos;expédition offerte
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-slate-500 font-bold">
                        {Math.min(100, Math.round((cartSubtotal / (settings.freeDeliveryThreshold || 1)) * 100))}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, (cartSubtotal / (settings.freeDeliveryThreshold || 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Cart list layout */}
                {cart.length === 0 ? (
                  <div className="py-8 text-center space-y-3.5">
                    <div className="w-12 h-12 rounded-full bg-slate-50 mx-auto flex items-center justify-center text-slate-400">
                      <ShoppingBag className="w-5 h-5 text-slate-300" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-bold text-slate-800 text-xs">Votre panier est encore vide</p>
                      <p className="text-slate-400 text-[10px] leading-relaxed max-w-[200px] mx-auto font-medium">Glissez de savoureux produits locaux de saison pour pouvoir commander.</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[14rem] overflow-y-auto pr-1">
                    {cart.map((item) => {
                      const linePricing = getWholesaleLinePricing(item.product, item.quantity);
                      return (
                        <div 
                          key={item.product.id}
                          className="flex items-center justify-between gap-3 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100/50 transition-colors"
                        >
                          <img 
                            src={item.product.imageUrl} 
                            alt={item.product.name} 
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 object-cover rounded-lg bg-slate-200 shrink-0" 
                          />
                          
                          <div className="flex-1 min-w-0 space-y-0.5 font-semibold">
                            <p className="font-bold text-slate-800 truncate">{item.product.name}</p>
                            <p className="text-slate-500 text-[11px]">👤 {item.product.producer}</p>
                            <div className="flex items-center gap-1.5 flex-wrap text-slate-500">
                              <span>{item.quantity} × {linePricing.discountedUnitPrice.toLocaleString('fr-FR')} FCFA</span>
                              {linePricing.discountPercent > 0 && (
                                <span className="bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded text-[9px] font-black">
                                  -{linePricing.discountPercent}% gros
                                </span>
                              )}
                            </div>
                          </div>
                          
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className="font-extrabold text-slate-800 text-right">
                              {linePricing.lineTotal.toLocaleString('fr-FR')} FCFA
                            </span>
                            {linePricing.discountPercent > 0 && (
                              <span className="text-[9.5px] line-through text-slate-400">
                                {linePricing.rawTotal.toLocaleString('fr-FR')} FCFA
                              </span>
                            )}
                            
                            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-xs">
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(item.product.id, item.quantity - 1)}
                                className="w-4 h-4 hover:bg-slate-100 text-slate-600 rounded-md flex items-center justify-center font-bold text-[10px] cursor-pointer"
                                title="Soustraire"
                              >
                                -
                              </button>
                              <span className="font-bold text-[10px] text-slate-950 w-3 text-center">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(item.product.id, item.quantity + 1)}
                                className="w-4 h-4 hover:bg-slate-100 text-slate-600 rounded-md flex items-center justify-center font-bold text-[10px] cursor-pointer"
                                title="Additionner"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Subsidized bill section if cart isn't empty */}
                {cart.length > 0 && (
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-xs space-y-2.5 shadow-inner">
                    <div className="flex justify-between text-slate-600 font-semibold">
                      <span>Sous-total articles</span>
                      <span className="font-bold text-slate-800">{cartSubtotal.toLocaleString('fr-FR')} FCFA</span>
                    </div>
                    
                    <div className="flex justify-between text-slate-600 font-semibold items-center">
                      <span className="flex items-center gap-1">
                        Frais de livraison
                        {cartSubtotal >= settings.freeDeliveryThreshold && (
                          <span className="bg-emerald-100 text-emerald-800 font-extrabold text-[9px] px-1.5 py-0.5 rounded-md">Offerts</span>
                        )}
                      </span>
                      <span className="font-bold text-slate-800">
                        {deliveryFee === 0 ? 'Offerts' : `${deliveryFee.toLocaleString('fr-FR')} FCFA`}
                      </span>
                    </div>

                    <div className="border-t border-slate-200 pt-2 flex justify-between items-baseline">
                      <span className="font-bold text-slate-900 text-sm">Total à payer</span>
                      <span className="text-base font-black text-emerald-700">{cartTotal.toLocaleString('fr-FR')} FCFA</span>
                    </div>

                    {/* Prepayment notice if applicable */}
                    {(() => {
                      const potentialDeposit = cart.reduce((sum, item) => {
                        const pct = item.product.depositPercentage !== undefined ? item.product.depositPercentage : settings.defaultDepositPercentage;
                        if (pct > 0) {
                          const lineTotal = getWholesaleLinePricing(item.product, item.quantity).lineTotal;
                          return sum + lineTotal * (pct / 100);
                        }
                        return sum;
                      }, 0);
                      
                      if (potentialDeposit > 0 && cartSubtotal > 0) {
                        return (
                          <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 text-[10.5px] text-amber-900 leading-relaxed font-semibold space-y-1 mt-1 font-sans">
                            <span className="block font-black text-amber-950 uppercase tracking-wide">🔒 Acompte requis par le vendeur</span>
                            <p>Cette commande comporte des produits exigeant la garantie d&apos;un acompte de <strong>{Math.round(potentialDeposit).toLocaleString('fr-FR')} FCFA</strong> ({Math.round((potentialDeposit / cartSubtotal) * 100)}% de l&apos;achat) pour être préparés.</p>
                          </div>
                        );
                      }
                      return null;
                    })()}

                  </div>
                )}

                {/* Delivery and Geo-fallback form */}
                <form onSubmit={handleSubmitOrder} className="space-y-4">
                  <div className="space-y-3">
                    <h3 className="font-bold text-[10px] text-slate-400 uppercase tracking-widest block border-t border-slate-100 pt-3">
                      Informations de livraison
                    </h3>

                    {/* Client Name */}
                    <div className="space-y-1">
                      <label htmlFor="client-name" className="text-slate-600 text-[11px] font-bold block">Votre Nom & Prénom</label>
                      <input
                        type="text"
                        id="client-name"
                        placeholder="Ex: Fatou Diop"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        required
                        className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 transition-all placeholder-slate-400"
                      />
                    </div>

                    {/* Client Phone */}
                    <div className="space-y-1">
                      <label htmlFor="client-phone" className="text-slate-600 text-[11px] font-bold block">Téléphone pour livraison</label>
                      <input
                        type="tel"
                        id="client-phone"
                        placeholder="Ex: +225 07 12 34 56 78"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        required
                        className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 transition-all placeholder-slate-400"
                      />
                    </div>

                    {/* Geolocation Section */}
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label htmlFor="client-address" className="text-slate-600 text-[11px] font-bold block">Adresse de dépôt</label>
                        <textarea
                          id="client-address"
                          rows={2}
                          placeholder="Saisissez ou cliquez sur 'Ma Position GPS' ci-dessous pour localiser instantanément."
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          required
                          className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 transition-all placeholder-slate-400 resize-none leading-relaxed"
                        />
                      </div>

                      {/* Map Picker with fallback triggers */}
                      <OrderMap
                        latitude={latitude}
                        longitude={longitude}
                        address={deliveryAddress}
                        isLocating={isLocating}
                        onShareLocation={handleShareLocation}
                      />

                      {/* Dynamic agricultural info FAQ */}
                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest pl-0.5 flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-slate-400" /> FAQ Livraison & GPS
                        </h4>
                        
                        <div className="space-y-2">
                          <details className="group bg-slate-50 border border-slate-200 rounded-xl transition-all duration-300 [&_summary::-webkit-details-marker]:hidden">
                            <summary className="flex items-center justify-between p-3 cursor-pointer text-xs font-bold text-slate-800 select-none">
                              <span className="flex items-center gap-1.5">⏱️ Délais de livraison ?</span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-open:rotate-90 transition-transform duration-300" />
                            </summary>
                            <div className="px-3 pb-3 pt-0.5 text-[11px] text-slate-600 leading-relaxed font-semibold">
                              Nos livraisons s&apos;effectuent de façon éco-responsable. Les commandes sont récoltées par les producteurs partenaires le matin et livrées à votre domicile sous 2 heures par des coursiers à vélos cargos.
                            </div>
                          </details>

                          <details className="group bg-slate-50 border border-slate-200 rounded-xl transition-all duration-300 [&_summary::-webkit-details-marker]:hidden">
                            <summary className="flex items-center justify-between p-3 cursor-pointer text-xs font-bold text-slate-800 select-none">
                              <span className="flex items-center gap-1.5">📍 Pourquoi localiser mon panier ?</span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-open:rotate-90 transition-transform duration-300" />
                            </summary>
                            <div className="px-3 pb-3 pt-0.5 text-[11px] text-slate-600 leading-relaxed font-semibold">
                              La géolocalisation transmet un marqueur GPS éphémère. Cela permet au cycliste de repérer instantanément votre entrée de maison, bureau, ou parc, vous évitant de chercher le livreur.
                            </div>
                          </details>
                        </div>
                      </div>
                    </div>

                    {/* Consignes */}
                    <div className="space-y-1">
                      <label htmlFor="delivery-notes" className="text-slate-600 text-[11px] font-bold block">Consignes de dépôt (Optionnel)</label>
                      <input
                        type="text"
                        id="delivery-notes"
                        placeholder="Ex: Laisser sous le porche vert si absent"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none placeholder-slate-400"
                      />
                    </div>

                    {/* Referral code */}
                    <div className="space-y-1">
                      <label htmlFor="referral-code-input" className="text-slate-600 text-[11px] font-bold block">Code parrainage (Optionnel — 1re commande)</label>
                      <input
                        type="text"
                        id="referral-code-input"
                        placeholder="Ex: TERROIR-XXXXX"
                        value={referralCodeInput}
                        onChange={(e) => setReferralCodeInput(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold uppercase text-slate-800 focus:outline-none placeholder-slate-400"
                      />
                    </div>
                  </div>

                  {formError && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-start gap-1.5 text-xs text-red-700 leading-relaxed font-semibold">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {cart.length > 0 && (
                    <div className="bg-emerald-50/50 rounded-xl border border-emerald-100/70 p-3 flex items-center justify-between gap-3 text-left animate-fade-in">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-black text-emerald-700 tracking-wide uppercase flex items-center gap-1">
                          🌱 Circuit Court &amp; Fidélité
                        </span>
                        <p className="text-[10.5px] font-semibold text-slate-700 leading-normal">
                          Livraison sans intermédiaire et <strong className="text-emerald-800 font-extrabold">+10 points de fidélité</strong> crédités à la remise confirmée.
                        </p>
                      </div>
                      <span className="text-xl shrink-0">🌍</span>
                    </div>
                  )}

                  {!currentUser && cart.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-2 text-xs text-amber-950 font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        Connexion requise pour commander
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAuthModal(true)}
                        className="bg-amber-600 hover:bg-amber-700 text-white font-black text-[10px] px-2.5 py-1.5 rounded-lg cursor-pointer shrink-0"
                      >
                        Se connecter
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    id="btn-submit-order"
                    disabled={cart.length === 0 || !settings.isOrderingEnabled || cartSubtotal < settings.minOrderAmount}
                    className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-black py-4 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {!settings.isOrderingEnabled
                        ? "Commandes suspendues par l'admin"
                        : cartSubtotal < settings.minOrderAmount
                          ? `Minimum requis non atteint (${settings.minOrderAmount.toLocaleString('fr-FR')} FCFA)`
                          : !currentUser
                            ? 'Se connecter & Commander'
                            : 'Commander & Géolocaliser'}
                    </span>
                  </button>
                </form>

              </div>

              {/* Product Wholesale & Bulk Logistics Widget */}
              <ProductWholesaleWidget 
                product={selectedProductForDetails}
                onAddBulkToCart={handleAddBulkToCart}
              />
            </div>

          </div>
        )}

        {/* SELLER PRODUCER PORTAL */}
        {activeTab === 'seller_portal' && !activeOrder && currentUser?.role === 'seller' && (
          <SellerDashboard
            currentUser={currentUser}
            products={products}
            orders={orders}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onUpdateOrderStatus={handleUpdateStatus}
            onUpdateUser={handleUpdateUser}
            onAssignDriverToOrder={handleAssignDriverToOrder}
            onSendMessage={handleSendMessage}
            categories={settings.categories}
          />
        )}

        {/* ADMIN MANAGEMENT PORTAL */}
        {activeTab === 'admin_portal' && !activeOrder && currentUser?.role === 'admin' && (
          <AdminDashboard
            currentUser={currentUser}
            users={users}
            products={products}
            orders={orders}
            onUpdateUserRole={handleUpdateUserRole}
            onToggleUserBan={handleToggleUserBan}
            onClearDatabase={handleClearDatabase}
            onDeleteProductGlobal={handleDeleteProduct}
            onSystemLogAdd={addLog}
            systemLogs={systemLogs}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onNotify={showToast}
          />
        )}

        {/* DRIVER COURIER PORTAL */}
        {activeTab === 'driver_portal' && !activeOrder && currentUser?.role === 'driver' && (
          <DriverDashboard
            currentUser={currentUser}
            orders={orders}
            onUpdateOrderStatus={handleUpdateStatus}
            onSystemLogAdd={addLog}
          />
        )}

        {/* LEADERBOARD SECTION */}
        {activeTab === 'leaderboard' && !activeOrder && (
          <LeaderboardSection
            users={leaderboardDrivers}
            currentUser={currentUser}
            onSelectTab={setActiveTab}
          />
        )}

        </motion.div>
      </main>

      {/* Modern platform Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 py-12 text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <div className="flex items-center justify-center gap-2">
            <div className="bg-slate-800 w-9 h-9 text-emerald-400 flex items-center justify-center rounded-xl font-bold font-display shadow-inner">
              {settings.marketName.charAt(0).toUpperCase() || 'T'}
            </div>
            <span className="font-extrabold text-sm text-slate-100 tracking-wide font-sans">{settings.marketName}</span>
          </div>
          
          <div className="text-xs space-y-1">
            <p className="font-semibold text-slate-300">Votre panier fermier et maraîcher livré par vélos cargos écologiques.</p>
            <p className="text-slate-500">Géolocalisation confidentielle et directe, récoltes à moins de 50 km de votre quartier.</p>
          </div>

          <div className="text-[10px] text-slate-600 pt-4 border-t border-slate-800 max-w-md mx-auto font-semibold">
            © {new Date().getFullYear()} {settings.marketName}. Tous droits réservés. Récoltes locales et circuit court.
          </div>
        </div>
      </footer>

      {/* AUTHENTICATION OVERLAY DIALOG MODAL */}
      {showAuthModal && (
        <div 
          onClick={() => setShowAuthModal(false)}
          className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl relative my-auto max-h-[95vh] sm:max-h-[90vh] flex flex-col rounded-3xl shadow-2xl bg-white overflow-hidden"
          >
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute right-3 top-3 sm:right-4 sm:top-4 bg-white/90 hover:bg-slate-100 active:scale-95 text-slate-700 w-8 h-8 rounded-full flex items-center justify-center shadow-md z-[60] cursor-pointer transition-all border border-slate-200/80"
              title="Fermer"
            >
              ✕
            </button>
            <div className="overflow-y-auto w-full">
              <AuthPanel
                onLoginSuccess={handleLoginSuccess}
                onClose={() => setShowAuthModal(false)}
                onRegisterUser={handleRegisterUser}
              />
            </div>
          </div>
        </div>
      )}

      {/* Parrainage Modal / Referral Popover */}
      {showReferralPopup && (
        <div 
          onClick={() => setShowReferralPopup(false)}
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6.5 max-w-sm w-full space-y-5 animate-slide-up relative"
          >
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md uppercase tracking-wider">
                Code de Parrainage
              </span>
              <h3 className="font-extrabold text-slate-900 text-sm">Offrez {settings.referralRewardAmount.toLocaleString('fr-FR')} FCFA à vos proches</h3>
              <p className="text-slate-500 text-xs leading-relaxed font-semibold block mt-0.5">
                {currentUser
                  ? `Partagez votre code personnel ci-dessous. Lors de sa première commande, votre filleul bénéficie de ${settings.referralRewardAmount.toLocaleString('fr-FR')} FCFA de remise immédiate et vous gagnez +25 points à la livraison.`
                  : "Connectez-vous ou créez un compte pour obtenir votre code personnel de parrainage."}
              </p>
            </div>

            {currentUser ? (
              <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 rounded-xl p-2.5">
                <span className="font-mono font-bold text-xs text-slate-800 select-all flex-1 pl-1">
                  {`TERROIR-${currentUser.id.slice(-5).toUpperCase()}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`TERROIR-${currentUser.id.slice(-5).toUpperCase()}`);
                    setCopySuccess(true);
                    setTimeout(() => setCopySuccess(false), 2000);
                  }}
                  className={`text-[11px] font-bold px-3 py-1.5 rounded-lg active:scale-95 transition-all text-white cursor-pointer ${
                    copySuccess ? 'bg-emerald-600' : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {copySuccess ? 'Copié !' : 'Copier'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowReferralPopup(false);
                  setShowAuthModal(true);
                }}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 font-bold text-xs text-white rounded-xl transition-all cursor-pointer"
              >
                Se connecter pour obtenir mon code
              </button>
            )}

            <button
              onClick={() => setShowReferralPopup(false)}
              className="w-full py-2 px-4 border border-slate-200 hover:bg-slate-50 font-bold text-xs text-slate-700 rounded-xl transition-all cursor-pointer"
            >
              Fermer la fenêtre
            </button>
          </div>
        </div>
      )}

      {/* IMMERSIVE ORDER SUCCESS CONFETTI OVERLAY */}
      {showOrderSuccessModal && lastPlacedOrder && (
        <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          {/* Falling Confettis */}
          <Confetti />

          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-7 max-w-lg w-full space-y-6 relative overflow-hidden animate-slide-up text-center select-none font-sans">
            {/* Elegant Background Ripple */}
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500" />
            
            <div className="space-y-4">
              {/* Animating Bouncy Checkmark */}
              <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
                <div className="absolute inset-0 bg-emerald-100 rounded-full animate-ping opacity-25" />
                <div className="absolute inset-2 bg-emerald-50 rounded-full" />
                <div className="relative bg-emerald-600 shadow-lg p-3 rounded-full text-white animate-bounce flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-black text-slate-900 text-lg sm:text-xl uppercase tracking-tight">Merci pour votre achat local !</h3>
                <p className="text-slate-500 text-xs leading-relaxed max-w-sm mx-auto font-medium">
                  Votre commande a été transmise aux producteurs locaux. Un livreur cycliste va être assigné pour acheminer vos produits frais.
                </p>
              </div>
            </div>

            {/* Quick Order Ticket Details Panel */}
            <div className="bg-slate-50 rounded-2xl p-4.5 border border-slate-200 text-left space-y-3 text-xs leading-normal">
              <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide">Référence de Commande</span>
                <span className="font-mono font-extrabold text-slate-700 bg-slate-200/55 px-2 py-0.5 rounded text-[10px] select-all">{lastPlacedOrder.id}</span>
              </div>

              <div className="grid grid-cols-2 gap-y-2 gap-x-4">
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase tracking-wide font-bold">Destinataire</span>
                  <span className="text-slate-800 font-bold">{lastPlacedOrder.clientName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase tracking-wide font-bold">Téléphone</span>
                  <span className="text-slate-800 font-bold">{lastPlacedOrder.clientPhone}</span>
                </div>
                <div className="col-span-2 border-t border-slate-200/40 pt-2">
                  <span className="text-slate-400 block text-[9px] uppercase tracking-wide font-bold">Adresse de livraison</span>
                  <span className="text-slate-800 font-mono text-[10.5px] font-semibold break-all flex items-start gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    {lastPlacedOrder.deliveryAddress}
                  </span>
                </div>
                
                {lastPlacedOrder.coordinates && (
                  <div className="col-span-2 text-[9.5px] bg-emerald-50 border border-emerald-100 rounded-lg p-2 font-semibold text-emerald-800 flex items-center gap-1.5 mt-1">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>✓ Marqueur GPS éphémère transmis pour guidage en temps réel libre !</span>
                  </div>
                )}
              </div>

              {/* Total Summary */}
              <div className="border-t border-slate-200/60 pt-2 flex items-baseline justify-between mt-1">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Montant Payé (Livraison incluse) :</span>
                <span className="text-base font-black text-slate-900">{lastPlacedOrder.total.toLocaleString('fr-FR')} FCFA</span>
              </div>
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowOrderSuccessModal(false);
                  setActiveOrder(lastPlacedOrder);
                  setActiveTab('orders');
                }}
                className="flex-grow flex-shrink bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-xs py-3.5 px-4 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-emerald-100 shrink-0" />
                <span>Suivre ma livraison en direct</span>
              </button>
              
              <button
                type="button"
                onClick={() => setShowOrderSuccessModal(false)}
                className="py-3 px-4 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
              >
                Continuer mes achats
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Nav (Visible for all roles on mobile/tablet) */}
      <nav
        aria-label="Navigation mobile"
        className={`md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 z-50 px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] grid items-center shadow-[0_-4px_12px_rgba(0,0,0,0.05)] ${
          !currentUser || currentUser.role === 'buyer' ? 'grid-cols-5' : 'grid-cols-2'
        }`}
      >
        {/* Buyer / visitor view */}
        {(!currentUser || currentUser.role === 'buyer') && (
          <>
            <button
              type="button"
              onClick={() => {
                setActiveTab('shop');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-all cursor-pointer min-w-0 ${
                activeTab === 'shop' && !activeOrder
                  ? 'text-emerald-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Store className="w-5 h-5 shrink-0" />
              <span className="text-[10px] font-bold truncate w-full text-center">Marché</span>
            </button>
            
            <button
              type="button"
              onClick={() => {
                setActiveTab('orders');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-all relative cursor-pointer min-w-0 ${
                activeTab === 'orders' && !activeOrder
                  ? 'text-emerald-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <div className="relative">
                <Compass className="w-5 h-5 shrink-0" />
                {orders.length > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-emerald-600 text-white text-[8px] font-black h-3.5 min-w-3.5 px-1 rounded-full flex items-center justify-center font-mono">
                    {orders.length}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold truncate w-full text-center">Commandes</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('leaderboard');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-all relative cursor-pointer min-w-0 ${
                activeTab === 'leaderboard'
                  ? 'text-emerald-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
              <span className="text-[10px] font-bold truncate w-full text-center">Livreurs</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('shop');
                setActiveOrder(null);
                setTimeout(() => {
                  const target = document.getElementById('marketplace-cart-card') || document.getElementById('btn-clear-cart') || document.querySelector('.lg\\:sticky');
                  if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                }, 100);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-all relative cursor-pointer min-w-0 ${
                activeTab === 'shop' && cart.length > 0
                  ? 'text-emerald-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-950'
              }`}
            >
              <div className="relative">
                <motion.div
                  key={`mobile-cart-${cartAnimKey}`}
                  animate={cartAnimKey > 0 ? {
                    scale: [1, 1.3, 0.9, 1.1, 1],
                    rotate: [0, -10, 10, -5, 5, 0]
                  } : {}}
                  transition={{ duration: 0.5, ease: "easeInOut" }}
                >
                  <ShoppingBag className="w-5 h-5 shrink-0" />
                </motion.div>
                {cart.reduce((sum, item) => sum + item.quantity, 0) > 0 && (
                  <motion.span
                    key={`mobile-cart-badge-${cartAnimKey}`}
                    initial={{ scale: 0.6 }}
                    animate={{ scale: [0.6, 1.3, 1] }}
                    className="absolute -top-1.5 -right-2 bg-emerald-600 text-white text-[8px] font-black h-3.5 min-w-3.5 px-1 rounded-full flex items-center justify-center font-mono"
                  >
                    {cart.reduce((sum, item) => sum + item.quantity, 0)}
                  </motion.span>
                )}
              </div>
              <span className="text-[10px] font-bold truncate w-full text-center">Panier</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAuthModal(true);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-all cursor-pointer min-w-0 ${
                showAuthModal
                  ? 'text-emerald-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-950'
              }`}
              id="mobile-nav-auth-btn"
            >
              <div className="relative">
                {currentUser?.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    className="w-5 h-5 rounded-full border border-slate-300 object-cover"
                  />
                ) : (
                  <User className="w-5 h-5 shrink-0" />
                )}
              </div>
              <span className="text-[10px] font-bold truncate w-full text-center">
                {currentUser ? 'Compte' : 'Connexion'}
              </span>
            </button>
          </>
        )}

        {/* Driver specific bottom nav */}
        {currentUser?.role === 'driver' && (
          <>
            <button
              type="button"
              onClick={() => {
                setActiveTab('driver_portal');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-xl transition-all cursor-pointer ${
                activeTab === 'driver_portal'
                  ? 'text-amber-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Bike className="w-5 h-5 text-amber-500" />
              <span className="text-[10px] font-bold">Mon Espace</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('leaderboard');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-xl transition-all relative cursor-pointer ${
                activeTab === 'leaderboard'
                  ? 'text-amber-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-5 h-5 text-amber-500" />
              <span className="text-[10px] font-bold">Classement</span>
            </button>
          </>
        )}

        {/* Seller specific bottom nav */}
        {currentUser?.role === 'seller' && (
          <>
            <button
              type="button"
              onClick={() => {
                setActiveTab('seller_portal');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-xl transition-all cursor-pointer ${
                activeTab === 'seller_portal'
                  ? 'text-emerald-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Store className="w-5 h-5 text-emerald-600" />
              <span className="text-[10px] font-bold">Espace Producteur</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('leaderboard');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-xl transition-all relative cursor-pointer ${
                activeTab === 'leaderboard'
                  ? 'text-emerald-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-5 h-5 text-amber-500" />
              <span className="text-[10px] font-bold">Livreurs</span>
            </button>
          </>
        )}

        {/* Admin specific bottom nav */}
        {currentUser?.role === 'admin' && (
          <>
            <button
              type="button"
              onClick={() => {
                setActiveTab('admin_portal');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-xl transition-all cursor-pointer ${
                activeTab === 'admin_portal'
                  ? 'text-indigo-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-5 h-5 text-indigo-600" />
              <span className="text-[10px] font-bold">Administration</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('leaderboard');
                setActiveOrder(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-xl transition-all relative cursor-pointer ${
                activeTab === 'leaderboard'
                  ? 'text-indigo-700 font-extrabold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Trophy className="w-5 h-5 text-amber-500" />
              <span className="text-[10px] font-bold">Livreurs</span>
            </button>
          </>
        )}
      </nav>

      {/* PWA MOBILE INSTALLATION DRAWER/MODAL */}
      {showPwaInstallPrompt && isMobileDevice && !isStandalone && (
        <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none font-sans" id="pwa-install-overlay">
          {/* Animated Background Dismiss wrapper */}
          <div className="absolute inset-0" onClick={dismissPwaPrompt} />
          
          <motion.div
            initial={{ y: '100%', opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="relative w-full max-w-lg bg-white rounded-t-[2rem] sm:rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-6 overflow-hidden z-10"
          >
            {/* Ambient Accent Line */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500" />
            
            {/* Close Button */}
            <button
              onClick={dismissPwaPrompt}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all cursor-pointer"
              id="pwa-close-btn"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header / Intro inside PWA modal */}
            <div className="space-y-4 text-center mt-3">
              <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-100 to-teal-100 border border-emerald-200 flex items-center justify-center shadow-inner relative">
                <Smartphone className="w-8 h-8 text-emerald-600" />
                {/* Floating mini badge */}
                <span className="absolute -top-1.5 -right-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full shadow-md animate-pulse">
                  PWA
                </span>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-black text-slate-900 tracking-tight">
                  Installez Terroir & Clic
                </h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-sm mx-auto">
                  Découvrez une expérience fluide et instantanée en installant l'écosystème local sur votre écran d'accueil !
                </p>
              </div>
            </div>

            {/* Quick Benefits list */}
            <div className="grid grid-cols-3 gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-200">
              <div className="text-center space-y-1">
                <div className="w-8 h-8 mx-auto rounded-full bg-emerald-50 border border-emerald-200/50 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                </div>
                <h4 className="text-[10px] font-bold text-slate-800">En 1 Clic</h4>
                <p className="text-[8px] text-slate-400 font-semibold">Accès direct</p>
              </div>
              <div className="text-center space-y-1 border-x border-slate-200/60">
                <div className="w-8 h-8 mx-auto rounded-full bg-teal-50 border border-teal-200/50 flex items-center justify-center">
                  <Activity className="w-4 h-4 text-teal-600" />
                </div>
                <h4 className="text-[10px] font-bold text-slate-800">Intuitif</h4>
                <p className="text-[8px] text-slate-500 font-semibold">Plein écran</p>
              </div>
              <div className="text-center space-y-1">
                <div className="w-8 h-8 mx-auto rounded-full bg-amber-50 border border-amber-200/50 flex items-center justify-center">
                  <Wifi className="w-4 h-4 text-amber-600" />
                </div>
                <h4 className="text-[10px] font-bold text-slate-800">Léger</h4>
                <p className="text-[8px] text-slate-500 font-semibold">Mode Offline</p>
              </div>
            </div>

            {/* Installation Instructions / Dynamic Actions depending on OS */}
            <div className="space-y-4">
              {pwaInstallType === 'ios' ? (
                /* Apple iOS Safari instruction breakdown */
                <div className="space-y-3 bg-amber-50/40 rounded-2xl p-4 border border-amber-200/30 text-xs">
                  <p className="font-extrabold text-slate-800 text-center text-amber-800 flex items-center justify-center gap-1.5 pb-1 border-b border-amber-200/30">
                    <Smartphone className="w-4 h-4 text-amber-600" />
                    Installation sur iPhone & iPad
                  </p>
                  <ol className="space-y-2 text-slate-600 font-medium list-none p-0 m-0 text-left">
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white border border-amber-200 text-amber-700 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">1</span>
                      <span className="leading-normal">
                        Appuyez sur le menu <strong className="text-amber-800 inline-flex items-center gap-1 bg-white px-1.5 py-0.5 rounded border border-amber-200 font-extrabold">Partager <Share className="w-3.5 h-3.5 text-blue-500 inline" /></strong> de votre navigateur iOS (Safari).
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                       <span className="w-5 h-5 rounded-full bg-white border border-amber-200 text-amber-700 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">2</span>
                       <span className="leading-normal">
                        Défilez et sélectionnez <strong className="text-amber-800 bg-white px-1.5 py-0.5 rounded border border-amber-200 font-extrabold inline">Sur l'écran d'accueil ➕</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                       <span className="w-5 h-5 rounded-full bg-white border border-amber-200 text-emerald-700 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">3</span>
                       <span className="leading-normal text-emerald-700 font-bold">
                        Appuyez sur "Ajouter" en haut à droite pour finaliser l'installation mobile !
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                /* Chrome/Android instructions, or direct trigger if deferredPrompt is alive */
                <div className="space-y-3">
                  {deferredPrompt ? (
                    <div className="text-center text-xs text-slate-500 py-1 font-medium">
                      Appuyez sur le bouton vert ci-dessous pour installer instantanément Terroir & Clic sur votre smartphone.
                    </div>
                  ) : (
                    <div className="space-y-3 bg-emerald-50/40 rounded-2xl p-4 border border-emerald-200/30 text-xs">
                      <p className="font-extrabold text-slate-800 text-center text-emerald-800 flex items-center justify-center gap-1.5 pb-1 border-b border-emerald-200/30">
                        <Smartphone className="w-4 h-4 text-emerald-600" />
                        Installation sur Android & Chrome
                      </p>
                      <ol className="space-y-2 text-slate-600 font-medium list-none p-0 m-0 text-left font-sans">
                        <li className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-white border border-emerald-200 text-emerald-700 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">1</span>
                          <span className="leading-normal">
                            Appuyez sur les <strong className="font-bold">3 points verticaux</strong> en haut à droite de votre navigateur Google Chrome.
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-white border border-emerald-200 text-emerald-700 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">2</span>
                          <span className="leading-normal">
                            Appuyez sur <strong className="text-emerald-800 bg-white px-1.5 py-0.5 rounded border border-emerald-200 font-extrabold inline">Ajouter à l'écran d'accueil</strong> ou <strong className="text-emerald-800 bg-white px-1.5 py-0.5 rounded border border-emerald-200 font-extrabold inline">Installer l'application</strong>.
                          </span>
                        </li>
                      </ol>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Actions Footer */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={dismissPwaPrompt}
                className="py-3 px-4 bg-slate-100 hover:bg-slate-200 font-bold text-xs text-slate-600 rounded-xl transition-all cursor-pointer text-center"
              >
                Plus tard
              </button>
              {deferredPrompt ? (
                <button
                  type="button"
                  onClick={handleInstallPWA}
                  className="py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/25 hover:shadow-emerald-600/40 active:scale-95 transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4 animate-bounce" />
                  Installer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={dismissPwaPrompt}
                  className="py-3 px-4 bg-emerald-600 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/25 hover:shadow-emerald-600/40 active:scale-95 transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Compris !
                </button>
              )}
            </div>
            
            {/* Disclaimer for standard container iframe environments */}
            <p className="text-[10px] text-center text-slate-400 font-medium leading-relaxed">
              Note : Si vous êtes dans l'aperçu, ouvrez l'application dans un nouvel onglet pour que l'installation mobile soit pleinement disponible.
            </p>
          </motion.div>
        </div>
      )}

    </div>
  );
}
