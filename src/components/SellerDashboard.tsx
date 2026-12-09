import React, { useState, useEffect } from 'react';
import { 
  Store, 
  TrendingUp, 
  Coins, 
  Package, 
  Clock, 
  Plus, 
  Edit, 
  Trash2, 
  CheckCircle2, 
  MapPin, 
  Sparkles, 
  Star, 
  User, 
  Phone,
  AlertCircle,
  AlertTriangle,
  X,
  FileText,
  Utensils,
  RefreshCw,
  Bike,
  UserCheck,
  ShieldCheck,
  Trash,
  MessageSquare,
  Send
} from 'lucide-react';
import { Product, Order, User as UserType, ChatMessage } from '../types';
import { UserService } from '../services/api';
import { decryptText } from '../utils/crypto';
import { DeliveryHeatmap } from './DeliveryHeatmap';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell
} from 'recharts';

interface SellerDashboardProps {
  currentUser: UserType;
  products: Product[];
  orders: Order[];
  onAddProduct: (prod: Product) => void;
  onUpdateProduct: (prod: Product) => void;
  onDeleteProduct: (id: string) => void;
  onUpdateOrderStatus: (orderId: string, status: Order['status'], deliveryCode?: string) => void;
  onUpdateUser: (updatedUser: UserType) => void;
  onAssignDriverToOrder: (orderId: string, driverId: string | undefined) => void;
  onSendMessage?: (orderId: string, senderId: string, senderName: string, senderRole: 'buyer' | 'seller', text: string) => void;
  categories?: string[];
}

export function SellerDashboard({
  currentUser,
  products,
  orders,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onUpdateUser,
  onAssignDriverToOrder,
  onSendMessage,
  categories
}: SellerDashboardProps) {
  const sellerFarm = currentUser.producerName || 'Ferme locale';
  const sellerLoc = currentUser.productionPlace || 'Région locale';
  const isSellerApproved = Boolean(currentUser.sellerApproved);

  // Sub tabs
  const [panelTab, setPanelTab] = useState<'overview' | 'catalog' | 'orders' | 'drivers'>('overview');
  const [selectedChatOrder, setSelectedChatOrder] = useState<Order | null>(null);
  const [decryptedSellerMsgs, setDecryptedSellerMsgs] = useState<ChatMessage[]>([]);
  const [sellerMsgText, setSellerMsgText] = useState('');
  const [driverIdInput, setDriverIdInput] = useState<string>('');
  const [driverError, setDriverError] = useState<string>('');
  const [driverSuccess, setDriverSuccess] = useState<string>('');
  const [driverSaving, setDriverSaving] = useState<boolean>(false);
  const [linkedDrivers, setLinkedDrivers] = useState<UserType[]>([]);
  const [productPendingDelete, setProductPendingDelete] = useState<Product | null>(null);

  // Product creation/editing modals
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Product Form States
  const [formName, setFormName] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>('Maraîchage & Légumes');
  const [formPrice, setFormPrice] = useState<number>(1500);
  const [formUnit, setFormUnit] = useState<string>('kg');
  const [formImageUrl, setFormImageUrl] = useState<string>('');
  const [formImages, setFormImages] = useState<string[]>([]);
  const [formDescription, setFormDescription] = useState<string>('');
  const [formStock, setFormStock] = useState<number>(20);
  const [formDepositPercentage, setFormDepositPercentage] = useState<number>(0);
  const [formError, setFormError] = useState<string>('');

  // Seller specific products
  const sellerProducts = products.filter(
    p => p.sellerId === currentUser.id || p.producer.toLowerCase() === sellerFarm.toLowerCase()
  );

  // Hydrate linked drivers safely via API lookup (no full users list needed)
  const registeredDriverIds = currentUser.registeredDriverIds || [];
  useEffect(() => {
    let active = true;
    async function hydrateDrivers() {
      if (!registeredDriverIds.length || !isSellerApproved) {
        if (active) setLinkedDrivers([]);
        return;
      }
      const results = await Promise.all(
        registeredDriverIds.map((drvId) => UserService.lookupDriver(drvId).catch(() => null))
      );
      if (active) {
        setLinkedDrivers(results.filter((d): d is UserType => Boolean(d && d.driverProfile)));
      }
    }
    hydrateDrivers();
    return () => {
      active = false;
    };
  }, [JSON.stringify(registeredDriverIds), isSellerApproved]);

  const registeredDrivers = linkedDrivers;

  // Filter orders containing at least one item from this seller
  const sellerOrders = orders.filter(order =>
    order.items.some(
      item =>
        item.product.sellerId === currentUser.id ||
        item.product.producer.toLowerCase() === sellerFarm.toLowerCase()
    )
  );

  // Decrypt encrypted order chat messages for seller modal view
  const liveSelectedChatOrder = selectedChatOrder
    ? orders.find((o) => o.id === selectedChatOrder.id) || selectedChatOrder
    : null;

  useEffect(() => {
    let active = true;
    async function hydrateChatMessages() {
      if (!liveSelectedChatOrder) {
        if (active) setDecryptedSellerMsgs([]);
        return;
      }
      const rawMsgs = liveSelectedChatOrder.messages || [];
      const resolved = await Promise.all(
        rawMsgs.map(async (m) => {
          if (m.encrypted && m.iv) {
            const plain = await decryptText(m.text, m.iv, liveSelectedChatOrder.id);
            return { ...m, text: plain };
          }
          return m;
        })
      );
      if (active) setDecryptedSellerMsgs(resolved);
    }
    hydrateChatMessages();
    return () => {
      active = false;
    };
  }, [liveSelectedChatOrder]);

  // Calculate Seller financial statistics excluding cancelled orders
  const sellerRevenue = sellerOrders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, order) => {
      const orderSellerTotal = order.items
        .filter(
          item =>
            item.product.sellerId === currentUser.id ||
            item.product.producer.toLowerCase() === sellerFarm.toLowerCase()
        )
        .reduce((sub, item) => sub + (item.lineTotal ?? item.product.price * item.quantity), 0);
      return sum + orderSellerTotal;
    }, 0);

  const activeSellerOrdersCount = sellerOrders.filter(
    o => o.status !== 'delivered' && o.status !== 'cancelled'
  ).length;

  const averageRating = sellerProducts.length > 0
    ? (sellerProducts.reduce((acc, p) => acc + p.rating, 0) / sellerProducts.length).toFixed(1)
    : '5.0';

  // --- STATS SYSTEM CODE (REAL ORDERS ONLY) ---
  const [chartType, setChartType] = useState<'trend' | 'breakdown'>('trend');
  const [statsMetric, setStatsMetric] = useState<'volume' | 'revenue'>('revenue');

  const nonCancelledSellerOrders = sellerOrders.filter((o) => o.status !== 'cancelled');
  const sellerCategoriesFromOrders = Array.from(
    new Set(
      nonCancelledSellerOrders.flatMap((o) =>
        o.items
          .filter(
            (item) =>
              item.product.sellerId === currentUser.id ||
              item.product.producer.toLowerCase() === sellerFarm.toLowerCase()
          )
          .map((item) => item.product.category)
      )
    )
  );
  const sellerCategoriesFromCatalog = Array.from(new Set(sellerProducts.map(p => p.category)));
  const activeCategories = Array.from(
    new Set([
      ...sellerCategoriesFromOrders,
      ...(sellerCategoriesFromCatalog.length > 0 ? sellerCategoriesFromCatalog : ['Maraîchage & Légumes'])
    ])
  );

  const getDaysAgo = (dateStr: string) => {
    try {
      const ordDate = new Date(dateStr);
      if (isNaN(ordDate.getTime())) return -1;
      const dMs = Date.now() - ordDate.getTime();
      return Math.floor(dMs / (1000 * 60 * 60 * 24));
    } catch {
      return -1;
    }
  };

  const weeksConfig = [
    { id: 'w5', label: 'Semaine -5', minDays: 35, maxDays: 41 },
    { id: 'w4', label: 'Semaine -4', minDays: 28, maxDays: 34 },
    { id: 'w3', label: 'Semaine -3', minDays: 21, maxDays: 27 },
    { id: 'w2', label: 'Semaine -2', minDays: 14, maxDays: 20 },
    { id: 'w1', label: 'Semaine -1', minDays: 7, maxDays: 13 },
    { id: 'w0', label: 'Semaine en cours', minDays: 0, maxDays: 6 }
  ];

  const weeklyCategoryStats = weeksConfig.map((wk) => {
    const statsObj: Record<string, any> = {
      weekLabel: wk.label,
      totalVolume: 0,
      totalRevenue: 0,
    };

    activeCategories.forEach((cat) => {
      statsObj[`${cat}_volume`] = 0;
      statsObj[`${cat}_revenue`] = 0;
    });

    nonCancelledSellerOrders.forEach((order) => {
      const daysAgo = getDaysAgo(order.createdAt);
      if (daysAgo >= wk.minDays && daysAgo <= wk.maxDays) {
        order.items.forEach((item) => {
          if (
            item.product.sellerId === currentUser.id ||
            item.product.producer.toLowerCase() === sellerFarm.toLowerCase()
          ) {
            const cat = item.product.category;
            const volumeKey = `${cat}_volume`;
            const revenueKey = `${cat}_revenue`;

            if (statsObj[volumeKey] === undefined) {
              statsObj[volumeKey] = 0;
              statsObj[revenueKey] = 0;
            }

            const itemAmount = item.lineTotal ?? item.product.price * item.quantity;
            statsObj[volumeKey] += item.quantity;
            statsObj[revenueKey] += itemAmount;
            statsObj.totalVolume += item.quantity;
            statsObj.totalRevenue += itemAmount;
          }
        });
      }
    });

    return statsObj;
  });

  const categoryBreakdown = activeCategories.map((cat) => {
    let volume = 0;
    let revenue = 0;
    weeklyCategoryStats.forEach((wk) => {
      volume += (wk[`${cat}_volume`] || 0);
      revenue += (wk[`${cat}_revenue`] || 0);
    });
    return {
      name: cat,
      volume,
      revenue
    };
  }).filter((entry) => entry.volume > 0 || entry.revenue > 0);

  const CATEGORY_COLORS: Record<string, string> = {
    'Maraîchage & Légumes': '#10b981',
    'Fruits Tropicaux': '#f59e0b',
    'Épicerie & Céréales': '#a855f7',
    'Épices & Infusions': '#ec4899',
    'Artisanat & Terroir': '#06b6d4',
  };
  const FALLBACK_COLORS = ['#10b981', '#f59e0b', '#6366f1', '#ec4899', '#06b6d4', '#84cc16'];

  const getColorForCategory = (cat: string) => {
    if (CATEGORY_COLORS[cat]) return CATEGORY_COLORS[cat];
    let hash = 0;
    for (let i = 0; i < cat.length; i++) hash = cat.charCodeAt(i) + ((hash << 5) - hash);
    return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
  };

  // Categories available for selection (exclude 'Tous')
  const FORM_CATEGORIES = categories && categories.length > 0 
    ? categories.filter(c => c !== 'Tous')
    : [
        'Maraîchage & Légumes',
        'Fruits Tropicaux',
        'Épicerie & Céréales',
        'Épices & Infusions',
        'Artisanat & Terroir'
      ];

  const handleOpenAddModal = () => {
    setFormName('');
    setFormCategory(FORM_CATEGORIES[0] || '');
    setFormPrice(1500);
    setFormUnit('kg');
    setFormImageUrl('https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=450');
    setFormImages([]);
    setFormDescription('');
    setFormStock(20);
    setFormDepositPercentage(0);
    setFormError('');
    setEditingProduct(null);
    setShowAddModal(true);
  };

  const handleOpenEditModal = (prod: Product) => {
    setEditingProduct(prod);
    setFormName(prod.name);
    setFormCategory(prod.category);
    setFormPrice(prod.price);
    setFormUnit(prod.unit);
    setFormImageUrl(prod.imageUrl);
    setFormImages(prod.images || (prod.imageUrl ? [prod.imageUrl] : []));
    setFormDescription(prod.description);
    setFormStock(prod.stock);
    setFormDepositPercentage(prod.depositPercentage || 0);
    setFormError('');
    setShowAddModal(true);
  };

  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formName.trim() || !formDescription.trim()) {
      setFormError('Le nom du produit et sa description sont requis.');
      return;
    }

    if (formPrice <= 0 || formStock < 0) {
      setFormError('Le prix doit être positif et le stock ne peut pas être inférieur à zéro.');
      return;
    }

    if (formDepositPercentage < 0 || formDepositPercentage > 100) {
      setFormError('Le pourcentage de l\'acompte doit être compris entre 0% et 100%.');
      return;
    }

    const finalImage = formImageUrl.trim() || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=450';
    let finalImages = formImages.map(img => img.trim()).filter(Boolean);
    if (!finalImages.includes(finalImage)) {
      finalImages.unshift(finalImage);
    }

    if (editingProduct) {
      // Edit mode
      const updated: Product = {
        ...editingProduct,
        name: formName.trim(),
        category: formCategory,
        price: Number(formPrice),
        unit: formUnit.trim(),
        imageUrl: finalImage,
        images: finalImages,
        description: formDescription.trim(),
        stock: Number(formStock),
        depositPercentage: Number(formDepositPercentage)
      };
      onUpdateProduct(updated);
    } else {
      // Create mode
      const newProd: Product = {
        id: `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        name: formName.trim(),
        category: formCategory,
        price: Number(formPrice),
        unit: formUnit.trim(),
        producer: sellerFarm,
        productionPlace: sellerLoc,
        imageUrl: finalImage,
        images: finalImages,
        description: formDescription.trim(),
        stock: Number(formStock),
        rating: 5.0, // initial rating
        sellerId: currentUser.id,
        depositPercentage: Number(formDepositPercentage)
      };
      onAddProduct(newProd);
    }

    setShowAddModal(false);
    setEditingProduct(null);
  };

  const handleQuickStockUpdate = (prod: Product, newStock: number) => {
    if (newStock < 0) return;
    onUpdateProduct({
      ...prod,
      stock: newStock
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      
      {/* Banner / Identification */}
      <div className="bg-linear-to-r from-emerald-900 to-slate-900 rounded-3xl p-6 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 border border-emerald-950">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="bg-emerald-500 text-white text-[10px] font-black px-2 py-0.5 rounded-sm uppercase tracking-widest">
              PRODUCTEUR COLLABORATEUR
            </span>
            {isSellerApproved ? (
              <span className="bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-black px-2 py-0.5 rounded-sm uppercase">
                Agréé ✓
              </span>
            ) : (
              <span className="bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-black px-2 py-0.5 rounded-sm uppercase animate-pulse">
                Validation Admin Requise
              </span>
            )}
            <span className="text-slate-300 font-mono text-[11px] font-bold">Ref: {currentUser.id.slice(-6).toUpperCase()}</span>
          </div>
          <h1 className="text-2xl font-black font-display tracking-tight text-white flex items-center gap-2">
            <Store className="w-6 h-6 text-emerald-400 shrink-0" />
            {sellerFarm}
          </h1>
          <p className="text-xs text-slate-300 flex items-center gap-1 font-semibold">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            Parcelles situées à {sellerLoc} • Gérant : <strong>{currentUser.name}</strong>
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={!isSellerApproved}
            onClick={handleOpenAddModal}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-extrabold text-xs px-4.5 py-3 rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Récolter un nouveau produit
          </button>
        </div>
      </div>

      {!isSellerApproved && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-start gap-3 text-left">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-black text-amber-950 uppercase">Compte producteur en attente de validation</h4>
            <p className="text-xs text-amber-800 font-semibold leading-relaxed">
              Un administrateur doit approuver votre exploitation avant que vous puissiez publier de nouveaux produits, modifier les stocks ou expédier des commandes.
            </p>
          </div>
        </div>
      )}

      {/* Internal Navigation Subtabs */}
      <div className="flex border-b border-slate-200 gap-1 pb-px overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setPanelTab('overview')}
          className={`px-3.5 sm:px-4 py-3 text-xs font-black tracking-wider uppercase transition-all border-b-2 cursor-pointer shrink-0 whitespace-nowrap ${panelTab === 'overview' ? 'border-indigo-600 text-slate-900 font-black' : 'border-transparent text-slate-500 hover:text-slate-950'}`}
        >
          Vue d&apos;ensemble &amp; Stats
        </button>
        <button
          type="button"
          onClick={() => setPanelTab('catalog')}
          className={`px-3.5 sm:px-4 py-3 text-xs font-black tracking-wider uppercase transition-all border-b-2 cursor-pointer shrink-0 whitespace-nowrap ${panelTab === 'catalog' ? 'border-indigo-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-950'}`}
        >
          Mon Catalogue d&apos;Étal ({sellerProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setPanelTab('orders')}
          className={`px-3 py-3 text-xs font-black tracking-wider uppercase transition-all border-b-2 relative flex items-center gap-2 cursor-pointer shrink-0 whitespace-nowrap ${panelTab === 'orders' ? 'border-indigo-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-950'}`}
        >
          Commandes Reçues
          {activeSellerOrdersCount > 0 && (
            <span className="bg-indigo-600 text-white text-[9px] font-black h-4.5 px-1.5 rounded-full flex items-center justify-center animate-pulse">
              {activeSellerOrdersCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setPanelTab('drivers')}
          className={`px-3.5 sm:px-4 py-3 text-xs font-black tracking-wider uppercase transition-all border-b-2 cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap ${panelTab === 'drivers' ? 'border-indigo-600 text-slate-900 font-black' : 'border-transparent text-slate-500 hover:text-slate-950'}`}
        >
          <Bike className="w-3.5 h-3.5 text-emerald-600" />
          Nos Livreurs Partenaires ({registeredDrivers.length}/3)
        </button>
      </div>

      {/* SUBTAB 1: OVERVIEW METRICS */}
      {panelTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Sales revenue card */}
            <div className="bg-white rounded-2xl border border-slate-200/60 p-5 shadow-xs flex items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block">Chiffre d&apos;Affaires</span>
                <span className="text-2xl font-black text-slate-900 block">{sellerRevenue.toLocaleString('fr-FR')} FCFA</span>
                <span className="text-[10px] font-medium text-emerald-600 block flex items-center gap-0.5"><TrendingUp className="w-3 h-3" /> Revenus cumulés</span>
              </div>
              <div className="bg-emerald-50 text-emerald-800 p-3 rounded-2xl">
                <Coins className="w-6 h-6" />
              </div>
            </div>

            {/* Total orders card */}
            <div className="bg-white rounded-2xl border border-slate-200/60 p-5 shadow-xs flex items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block">Commandes Éligibles</span>
                <span className="text-2xl font-black text-slate-900 block">{sellerOrders.length}</span>
                <span className="text-[10px] font-medium text-indigo-600 block">{activeSellerOrdersCount} en cours d&apos;expédition</span>
              </div>
              <div className="bg-indigo-50 text-indigo-800 p-3 rounded-2xl">
                <Clock className="w-6 h-6" />
              </div>
            </div>

            {/* Total catalog items card */}
            <div className="bg-white rounded-2xl border border-slate-200/60 p-5 shadow-xs flex items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block">Variétés récoltées</span>
                <span className="text-2xl font-black text-slate-900 block">{sellerProducts.length} produits</span>
                <span className="text-[10px] font-medium text-slate-400 block">Disponibles en étal local</span>
              </div>
              <div className="bg-pink-50 text-pink-800 p-3 rounded-2xl">
                <Package className="w-6 h-6" />
              </div>
            </div>

            {/* Ratings average */}
            <div className="bg-white rounded-2xl border border-slate-200/60 p-5 shadow-xs flex items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block">Moyenne Étoiles</span>
                <span className="text-2xl font-black text-slate-900 block flex items-center gap-1">
                  <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
                  {averageRating}
                </span>
                <span className="text-[10px] font-medium text-amber-600 block">Basé sur vos récoltes lues</span>
              </div>
              <div className="bg-amber-50 text-amber-800 p-3 rounded-2xl">
                <Sparkles className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Delivery Heatmap (Feature B) */}
          <DeliveryHeatmap orders={sellerOrders} />

          {/* STATS VISUALIZATION PANEL */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 leading-none">
                  <TrendingUp className="w-5 h-5 text-indigo-600" />
                  Tableau de Bord & Statistiques de Ventes
                </h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  Analyse hebdomadaire et répartition sectorielle de vos récoltes ({sellerFarm})
                </p>
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Visual view toggler */}
                <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setChartType('trend')}
                    className={`px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wide rounded-lg transition-all cursor-pointer ${chartType === 'trend' ? 'bg-white text-indigo-700 shadow-2xs font-black' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    📈 Évolution Hebdomadaire
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType('breakdown')}
                    className={`px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wide rounded-lg transition-all cursor-pointer ${chartType === 'breakdown' ? 'bg-white text-indigo-700 shadow-2xs font-black' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    🍰 Répartition par Produit
                  </button>
                </div>

                {/* Metric factor toggler */}
                <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setStatsMetric('revenue')}
                    className={`px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wide rounded-lg transition-all cursor-pointer ${statsMetric === 'revenue' ? 'bg-slate-900 text-white shadow-2xs font-black' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    FCFA (Chiffre d&apos;Affaires)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatsMetric('volume')}
                    className={`px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wide rounded-lg transition-all cursor-pointer ${statsMetric === 'volume' ? 'bg-slate-900 text-white shadow-2xs font-black' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    Unités (Volume)
                  </button>
                </div>
              </div>
            </div>

            {/* Content block: Two columns, chart on left, insights card on right */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Chart container */}
              <div className="lg:col-span-8 bg-slate-50/50 p-4 rounded-2xl border border-slate-100 min-h-[300px] flex flex-col justify-center">
                {chartType === 'trend' ? (
                  <div className="w-full h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={weeklyCategoryStats}
                        margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis 
                          dataKey="weekLabel" 
                          stroke="#64748b" 
                          fontSize={10} 
                          fontWeight={700}
                          tickLine={false}
                        />
                        <YAxis 
                          stroke="#64748b" 
                          fontSize={9} 
                          fontWeight={600}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(val) => 
                            statsMetric === 'revenue' 
                              ? `${(val / 1000).toFixed(0)}k FCFA` 
                              : `${val} u.`
                          }
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderRadius: '12px',
                            border: 'none',
                            color: '#fff',
                            fontSize: '11px',
                            fontWeight: '600',
                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
                          }}
                          formatter={(value: any, name: any) => {
                            // Extract clean category name (comes in categoryName_volume or categoryName_revenue)
                            const cleanName = String(name).replace('_volume', '').replace('_revenue', '');
                            const label = statsMetric === 'revenue' 
                              ? `${Number(value).toLocaleString('fr-FR')} FCFA` 
                              : `${value} pièces`;
                            return [label, cleanName];
                          }}
                        />
                        <Legend 
                          verticalAlign="top" 
                          height={36} 
                          iconType="circle"
                          iconSize={8}
                          formatter={(value) => {
                            const clean = String(value).replace('_volume', '').replace('_revenue', '');
                            return <span className="text-[10px] text-slate-600 font-bold">{clean}</span>;
                          }}
                        />
                        {/* Render active categories dynamically */}
                        {activeCategories.map((cat) => {
                          const dataKey = statsMetric === 'revenue' ? `${cat}_revenue` : `${cat}_volume`;
                          return (
                            <Bar 
                              key={cat}
                              dataKey={dataKey} 
                              stackId="a" 
                              fill={getColorForCategory(cat)} 
                              radius={[2, 2, 0, 0]}
                            />
                          );
                        })}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="w-full h-[320px] flex flex-col md:flex-row items-center justify-center gap-6">
                    <div className="w-full md:w-1/2 h-[240px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryBreakdown}
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={80}
                            paddingAngle={3}
                            dataKey={statsMetric === 'revenue' ? 'revenue' : 'volume'}
                          >
                            {categoryBreakdown.map((entry, index) => (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={getColorForCategory(entry.name)} 
                              />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0f172a',
                              borderRadius: '12px',
                              border: 'none',
                              color: '#fff',
                              fontSize: '11px',
                              fontWeight: '600'
                            }}
                            formatter={(value: any) => 
                              statsMetric === 'revenue' 
                                ? `${Number(value).toLocaleString('fr-FR')} FCFA` 
                                : `${value} unités`
                            }
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    {/* Visual custom Legend for Pie chart on side */}
                    <div className="w-full md:w-1/2 space-y-2 mt-4 md:mt-0">
                      <span className="text-[8px] font-black tracking-wider uppercase text-slate-400 block pb-1 border-b border-slate-100">
                        Ratios sectoriels
                      </span>
                      {categoryBreakdown.map((entry) => {
                        const total = categoryBreakdown.reduce((s, e) => s + (statsMetric === 'revenue' ? e.revenue : e.volume), 0) || 1;
                        const amt = statsMetric === 'revenue' ? entry.revenue : entry.volume;
                        const percent = ((amt / total) * 100).toFixed(1);
                        return (
                          <div key={entry.name} className="flex items-center justify-between text-xs leading-none py-1 border-l-2 pl-2" style={{ borderColor: getColorForCategory(entry.name) }}>
                            <div className="space-y-0.5">
                              <span className="font-bold text-slate-800 text-[10px] block">{entry.name}</span>
                              <span className="font-mono text-[9px] text-slate-400">
                                {statsMetric === 'revenue' 
                                  ? `${entry.revenue.toLocaleString('fr-FR')} FCFA` 
                                  : `${entry.volume} u.`
                                }
                              </span>
                            </div>
                            <span className="font-mono text-[10px] font-extrabold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                              {percent}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Insights Side Column */}
              <div className="lg:col-span-4 flex flex-col justify-between gap-4">
                <div className="flex-1 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white rounded-2xl p-4 border border-slate-950/40 shadow-xs space-y-3 flex flex-col justify-between min-h-[220px]">
                  <div className="flex items-center justify-between">
                    <span className="bg-white/10 text-slate-200 border border-white/5 text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-sm">
                      Indicateurs d&apos;Élan
                    </span>
                    <span className="text-[10px] text-emerald-400 font-extrabold flex items-center gap-0.5">🟢 Actif</span>
                  </div>
                  
                  <div className="space-y-3.5 my-auto">
                    {/* Stat 1: Grand Total */}
                    <div>
                      <span className="text-[8.5px] uppercase tracking-widest text-slate-300 block font-semibold leading-none mb-0.5">Total Cumulé (6 Semaines)</span>
                      <p className="text-lg font-black tracking-tight text-white leading-none">
                        {categoryBreakdown.reduce((sum, e) => sum + e.revenue, 0).toLocaleString('fr-FR')} FCFA
                      </p>
                      <span className="text-[10px] text-slate-300 block font-medium leading-normal mt-1 leading-none">
                        📦 <strong>{categoryBreakdown.reduce((sum, e) => sum + e.volume, 0)}</strong> paniers récoltés et vendus
                      </span>
                    </div>

                    {/* Stat 2: Best Seller Category */}
                    <div className="bg-white/5 border border-white/10 p-2.5 rounded-xl space-y-1">
                      <span className="text-[8.5px] uppercase tracking-widest text-slate-300 block font-semibold">Catégorie Majeure</span>
                      {(() => {
                        const majorIndex = categoryBreakdown.reduce((maxI, e, i, arr) => e.revenue > arr[maxI].revenue ? i : maxI, 0);
                        const major = categoryBreakdown[majorIndex];
                        return (
                          <>
                            <div className="flex items-center gap-1.5 leading-none mt-1">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getColorForCategory(major?.name) }} />
                              <span className="text-[11px] font-black text-white">{major?.name || 'N/A'}</span>
                            </div>
                            <span className="text-[9.5px] text-slate-300 block font-semibold leading-tight">
                              Représente <strong>{( ( (major?.revenue || 0) / (categoryBreakdown.reduce((s, e) => s + e.revenue, 0) || 1) ) * 100).toFixed(0)}%</strong> du chiffre d&apos;affaires global
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Stat 3: Weekly Average */}
                  <div className="pt-2 border-t border-slate-700 flex items-center justify-between gap-1 leading-none">
                    <span className="text-[8.5px] uppercase tracking-widest text-slate-400 font-semibold">Moyenne Hebdomadaire</span>
                    <p className="text-xs font-black text-white">
                      {Math.round(categoryBreakdown.reduce((sum, e) => sum + e.revenue, 0) / 6).toLocaleString('fr-FR')} FCFA / sem
                    </p>
                  </div>
                </div>

                {/* Real week-over-week growth indicator */}
                {(() => {
                  const currRev = weeklyCategoryStats[weeklyCategoryStats.length - 1]?.totalRevenue || 0;
                  const prevRev = weeklyCategoryStats[weeklyCategoryStats.length - 2]?.totalRevenue || 0;
                  const total6W = categoryBreakdown.reduce((s, e) => s + e.revenue, 0);
                  let badgeLabel = '0%';
                  let headline = 'Aucune vente récente';
                  let detail = 'Vos statistiques s’actualiseront dès la première commande validée.';

                  if (total6W > 0) {
                    if (prevRev > 0) {
                      const pct = Math.round(((currRev - prevRev) / prevRev) * 100);
                      badgeLabel = `${pct >= 0 ? '▲ +' : '▼ '}${pct}%`;
                      headline = pct >= 0 ? 'Progression hebdomadaire' : 'Repli vs semaine -1';
                      detail = `Cette semaine : ${currRev.toLocaleString('fr-FR')} FCFA vs ${prevRev.toLocaleString('fr-FR')} FCFA la semaine précédente.`;
                    } else if (currRev > 0) {
                      badgeLabel = 'Nouveau';
                      headline = 'Premières ventes de la semaine';
                      detail = `${currRev.toLocaleString('fr-FR')} FCFA enregistrés sur les 7 derniers jours.`;
                    } else {
                      badgeLabel = 'Stable';
                      headline = 'Activité sur 6 semaines';
                      detail = `${total6W.toLocaleString('fr-FR')} FCFA cumulés sur les commandes non annulées.`;
                    }
                  }

                  return (
                    <div className="bg-emerald-50/50 border border-emerald-200/20 rounded-2xl p-3 flex gap-3 text-emerald-950 items-start">
                      <div className="bg-emerald-100 text-emerald-800 px-2 py-1.5 rounded-xl text-[10px] font-black shrink-0 leading-none">
                        {badgeLabel}
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[9px] font-black uppercase tracking-wider text-emerald-800 block">{headline}</span>
                        <p className="text-[10.5px] leading-relaxed text-slate-600 font-semibold">
                          {detail}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Quick tips & Pending alert queue */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-slide-up">
            
            {/* Left side actions queue list */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-500" /> Vos expéditions prioritaires du jour
                </h3>
                <span className="text-[10px] bg-slate-100 px-2 py-1 rounded-sm text-slate-600 font-black">
                  {sellerOrders.filter(o => o.status === 'pending' || o.status === 'preparing').length} EN ATTENTE
                </span>
              </div>

              {sellerOrders.filter(o => o.status === 'pending' || o.status === 'preparing').length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <div className="bg-emerald-50 text-emerald-700 w-12 h-12 rounded-full flex items-center justify-center mx-auto text-lg">
                    ✓
                  </div>
                  <h4 className="font-extrabold text-slate-800 text-xs">Parfaite réactivité !</h4>
                  <p className="text-[11px] text-slate-500 leading-relaxed max-w-sm mx-auto">
                    Toutes vos commandes en cours ont été ramassées et préparées. Les coursiers à vélo cargo ont pris en charge ou livrent vos colis.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {sellerOrders
                    .filter(o => o.status === 'pending' || o.status === 'preparing')
                    .map((order) => {
                      const items = order.items.filter(
                        i => i.product.sellerId === currentUser.id || i.product.producer.toLowerCase() === sellerFarm.toLowerCase()
                      );
                      const itemsValue = items.reduce((sum, item) => sum + (item.lineTotal ?? item.product.price * item.quantity), 0);

                      return (
                        <div key={order.id} className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 first:pt-0 last:pb-0">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold text-indigo-600">#{order.id.slice(-6).toUpperCase()}</span>
                              <span className="text-slate-300">•</span>
                              <span className="text-[10px] px-2 py-0.5 rounded-sm bg-amber-50 border border-amber-200/60 text-amber-900 font-extrabold uppercase">
                                {order.status === 'pending' ? 'Reçu' : 'En Préparation'}
                              </span>
                              {order.depositRequiredAmount && order.depositRequiredAmount > 0 && (
                                <>
                                  <span className="text-slate-300">•</span>
                                  {order.depositPaid ? (
                                    <span className="text-[10px] px-2 py-0.5 rounded-sm bg-emerald-100 border border-emerald-200 text-emerald-800 font-black">
                                      Acompte payé ✓ ({order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA)
                                    </span>
                                  ) : (
                                    <span className="text-[10px] px-2 py-0.5 rounded-sm bg-rose-100 border border-rose-200 text-rose-700 font-black animate-pulse">
                                      Attente acompte ({order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA)
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                            <p className="text-xs text-slate-800 font-extrabold leading-tight">
                              Panier de {items.length} produit(s) • <span className="text-emerald-700">{itemsValue.toLocaleString('fr-FR')} FCFA</span>
                            </p>
                            <p className="text-[11px] text-slate-500 leading-none">
                              Client : <strong>{order.clientName}</strong> ({order.clientPhone})
                            </p>
                          </div>
                          
                          <div className="flex gap-2">
                            {order.status === 'pending' ? (
                              order.depositRequiredAmount && order.depositRequiredAmount > 0 && !order.depositPaid ? (
                                <button
                                  type="button"
                                  disabled
                                  className="bg-slate-200 text-slate-400 border border-slate-200 font-extrabold text-[10px] uppercase tracking-wider px-3.5 py-2.5 rounded-xl cursor-not-allowed whitespace-nowrap flex items-center gap-1"
                                  title="L'acheteur doit d'abord payer l'acompte requis avant que vous ne puissiez commencer."
                                >
                                  🔒 Bloqué (Attente Acompte)
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!isSellerApproved}
                                  onClick={() => onUpdateOrderStatus(order.id, 'preparing')}
                                  className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-extrabold text-[10px] uppercase tracking-wider px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-xs whitespace-nowrap"
                                >
                                  Commencer la cueillette
                                </button>
                              )
                            ) : (
                              <button
                                type="button"
                                disabled={!isSellerApproved}
                                onClick={() => onUpdateOrderStatus(order.id, 'delivering')}
                                className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-extrabold text-[10px] uppercase tracking-wider px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-xs whitespace-nowrap flex items-center gap-1"
                              >
                                Prêt pour Livreur GPS
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Right side coaching / tips block */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-amber-50/50 border border-amber-200/20 rounded-3xl p-5 space-y-3 shadow-xs">
                <span className="bg-amber-100 text-amber-800 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md w-max block">
                  CULTURE DURABLE
                </span>
                <p className="text-xs font-black text-slate-800 leading-snug">Règles d&apos;étiquetage du terroir local</p>
                <div className="space-y-2 text-[11px] text-slate-600 leading-relaxed font-semibold">
                  <p>🍀 <strong>Qualité Bio ou raisonnée :</strong> Vos récoltes livrées doivent être lavées, brossées et calibrées de façon authentique.</p>
                  <p>🚲 <strong>Circuit Court Solidaire :</strong> Terroir d&apos;Afrique garantit des livraisons rapides à vélo et triporteurs dans nos villes partenaires d&apos;Afrique de l&apos;Ouest.</p>
                  <p>📊 <strong>Indicateurs à jour :</strong> Ajustez vos niveaux de stocks dès qu&apos;un produit subit des intempéries de récoltes pour éviter les ruptures au panier.</p>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      )}

      {/* SUBTAB 2: CATALOG MANAGEMENT */}
      {panelTab === 'catalog' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4.5 border border-slate-200 rounded-2xl shadow-xs">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 leading-none">Étalage virtuel de votre ferme</h3>
              <p className="text-[11px] text-slate-400 font-semibold mt-1">Vous pilotez {sellerProducts.length} variétés récoltées et en vente active</p>
            </div>
            
            <button
              type="button"
              disabled={!isSellerApproved}
              onClick={handleOpenAddModal}
              className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed font-extrabold text-xs text-white px-3.5 py-2.5 rounded-xl transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Ajouter un produit
            </button>
          </div>

          {sellerProducts.length === 0 ? (
            <div className="p-12 text-center bg-white border border-slate-200 rounded-3xl space-y-3.5 shadow-xs max-w-md mx-auto">
              <div className="bg-slate-50 w-14 h-14 rounded-full mx-auto flex items-center justify-center text-slate-400">
                <Store className="w-7 h-7 text-emerald-600" />
              </div>
              <div>
                <h4 className="font-extrabold text-slate-800 text-sm">Votre étalage est vide</h4>
                <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                  Ajoutez vos produits de saison pour activer la vente dès validation de votre exploitation !
                </p>
              </div>
              <button
                type="button"
                disabled={!isSellerApproved}
                onClick={handleOpenAddModal}
                className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-bold text-xs py-2 px-4 rounded-lg transition-all cursor-pointer"
              >
                Inscrire mon premier produit
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sellerProducts.map((prod) => (
                <div key={prod.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between hover:border-slate-300 transition-all">
                  
                  {/* Top Thumbnail info */}
                  <div>
                    <div className="aspect-video relative overflow-hidden bg-slate-50">
                      <img src={prod.imageUrl} alt={prod.name} className="w-full h-full object-cover" />
                      <div className="absolute top-2.5 left-2.5 bg-slate-900/85 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-sm">
                        {prod.category}
                      </div>

                      <div className="absolute top-2.5 right-2.5 bg-amber-500 text-white text-[10px] font-sans px-1.5 py-0.5 rounded-md font-bold flex items-center gap-1">
                        <Star className="w-3 h-3 fill-white text-amber-500" /> {prod.rating ? prod.rating.toFixed(1) : '5.0'}
                      </div>
                    </div>

                    <div className="p-4 space-y-1.5">
                      <h4 className="font-extrabold text-slate-800 text-sm leading-tight hover:text-emerald-800 transition-colors">{prod.name}</h4>
                      <p className="text-[11px] text-slate-500 font-semibold line-clamp-2">{prod.description}</p>
                      
                      <div className="pt-2 flex items-baseline gap-1">
                        <span className="text-base font-black text-slate-900">{prod.price.toLocaleString('fr-FR')} FCFA</span>
                        <span className="text-slate-500 text-[11px]">/ {prod.unit}</span>
                      </div>
                    </div>
                  </div>

                  {/* Stock updater & Actions block */}
                  <div className="p-4 bg-slate-50 border-t border-slate-100 space-y-3">
                    
                    {/* Raw stock management */}
                    <div className="flex items-center justify-between gap-2.5 bg-white p-2 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide">Stock disponible</span>
                      
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!isSellerApproved}
                          onClick={() => handleQuickStockUpdate(prod, prod.stock - 1)}
                          className="w-6 h-6 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-xs font-bold rounded-md flex items-center justify-center cursor-pointer active:scale-95 text-slate-700"
                        >
                          -
                        </button>
                        
                        <input
                          type="number"
                          disabled={!isSellerApproved}
                          value={prod.stock}
                          onChange={(e) => handleQuickStockUpdate(prod, parseInt(e.target.value) || 0)}
                          className="w-10 bg-transparent text-center font-extrabold text-xs text-slate-800 focus:outline-none disabled:opacity-50"
                        />
                        
                        <button
                          type="button"
                          disabled={!isSellerApproved}
                          onClick={() => handleQuickStockUpdate(prod, prod.stock + 1)}
                          className="w-6 h-6 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-xs font-bold rounded-md flex items-center justify-center cursor-pointer active:scale-95 text-slate-700"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleOpenEditModal(prod)}
                        disabled={!isSellerApproved}
                        type="button"
                        className="flex-1 bg-white hover:bg-slate-100/80 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-200 text-slate-700 hover:text-slate-900 text-[11px] font-extrabold py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Edit className="w-3.5 h-3.5 text-slate-400" /> Modifier
                      </button>

                      <button
                        onClick={() => setProductPendingDelete(prod)}
                        disabled={!isSellerApproved}
                        type="button"
                        className="bg-white hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed border border-red-200 text-red-600 hover:text-red-700 text-[11px] font-extrabold px-3 py-2 rounded-xl transition-all cursor-pointer"
                        title="Retirer ce produit"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  </div>

                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: ORDERS LISTING */}
      {panelTab === 'orders' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs">
            <h3 className="font-extrabold text-slate-900 text-sm">Carnet d&apos;expéditions</h3>
            <p className="text-[11px] text-slate-400 font-semibold mt-1">Retrouvez les achats des clients renfermant au moins une récolte de {sellerFarm}</p>
          </div>

          {sellerOrders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center max-w-md mx-auto space-y-3.5 shadow-xs">
              <div className="bg-slate-50 w-14 h-14 rounded-full mx-auto flex items-center justify-center text-slate-300">
                <FileText className="w-7 h-7 text-indigo-500" />
              </div>
              <div>
                <h4 className="font-extrabold text-slate-800 text-sm">Aucune commande pour l&apos;instant</h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Dès qu&apos;un acheteur passera commande de vos produits, le bon d&apos;expédition s&apos;affichera ici en direct avec ses coordonnées GPS.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4.5">
              {sellerOrders.map((order) => {
                const sellerItems = order.items.filter(
                  item =>
                    item.product.sellerId === currentUser.id ||
                    item.product.producer.toLowerCase() === sellerFarm.toLowerCase()
                );
                const subtotal = sellerItems.reduce((acc, i) => acc + (i.lineTotal ?? i.product.price * i.quantity), 0);

                const statusLabels = {
                  pending: { label: 'À Traiter / En Attente', bg: 'bg-slate-100 text-slate-800 border-slate-200' },
                  preparing: { label: 'Récolte / Cueillette', bg: 'bg-amber-50 text-amber-900 border-amber-200' },
                  delivering: { label: 'En Route / Vélo Cargo', bg: 'bg-blue-50 text-blue-900 border-blue-200 animate-pulse' },
                  delivered: { label: 'Livré ✓', bg: 'bg-emerald-50 text-emerald-950 border-emerald-200/80' },
                  cancelled: { label: 'Annulée', bg: 'bg-red-50 text-red-700 border-red-200' }
                };

                const currentStatus = statusLabels[order.status] || statusLabels.pending;

                return (
                  <div key={order.id} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs flex flex-col md:flex-row items-stretch">
                    
                    {/* Left pane: Customer & Coordinates */}
                    <div className="p-4 sm:p-5 w-full md:w-80 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between gap-4 shrink-0">
                      <div className="space-y-4">
                        <div className="space-y-1">
                          <span className="font-mono text-[10px] font-black text-slate-400 block uppercase">Bon de commande</span>
                          <span className="font-extrabold text-sm text-slate-900 block font-mono">#{order.id.slice(-6).toUpperCase()}</span>
                          <span className="text-[11px] text-slate-400 block font-semibold">{new Date(order.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-200">
                          <span className="font-mono text-[9px] font-black text-slate-400 block uppercase tracking-wider">Acheteur</span>
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-slate-400" /> {order.clientName}
                            </p>
                            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 font-semibold">
                              <Phone className="w-3.5 h-3.5 text-slate-400" /> {order.clientPhone}
                            </p>
                            <p className="text-[11px] text-slate-500 flex items-start gap-1.5 leading-relaxed font-semibold">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" /> {order.deliveryAddress}
                            </p>
                          </div>
                        </div>

                        {order.notes && (
                          <div className="bg-slate-100 p-2.5 rounded-xl border border-slate-200/50 text-[10px] leading-relaxed text-slate-600 font-semibold">
                            💡 <strong>Notes :</strong> {order.notes}
                          </div>
                        )}
                      </div>

                      {order.coordinates && (
                        <div className="bg-emerald-50 border border-emerald-100/50 p-2.5 rounded-xl text-[10px] leading-none text-emerald-800 font-extrabold uppercase flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> GPS Dépôt Disponible
                        </div>
                      )}
                    </div>

                    {/* Right pane: Products Bought & Status Operations */}
                    <div className="p-4 sm:p-5 flex-1 min-w-0 flex flex-col justify-between gap-6">
                      
                      {/* Products list detail */}
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <h4 className="font-black text-xs text-slate-400 uppercase tracking-wider pl-0.5">Vos produits inclus dans le panier</h4>
                          <span className="text-xs font-extrabold text-slate-800">Sous-total : <strong className="text-emerald-700 text-sm font-black">{subtotal.toLocaleString('fr-FR')} FCFA</strong></span>
                        </div>

                        <div className="space-y-2 bg-slate-50/50 p-2.5 rounded-2xl border border-slate-100">
                          {sellerItems.map((item) => (
                            <div key={item.product.id} className="flex flex-wrap items-center justify-between gap-2 text-xs py-1.5 first:pt-0 last:pb-0 font-semibold">
                              <div className="flex items-center gap-3 min-w-0">
                                <img src={item.product.imageUrl} alt={item.product.name} className="w-8 h-8 rounded-lg object-cover bg-slate-200 shrink-0" />
                                <div className="min-w-0">
                                  <span className="block font-bold text-slate-800 truncate">{item.product.name}</span>
                                  <span className="block text-[10px] text-slate-400 font-medium">Prix unitaire : {item.product.price.toLocaleString('fr-FR')} FCFA / {item.product.unit}</span>
                                </div>
                              </div>
                              <span className="font-extrabold text-slate-800 text-right bg-white px-2.5 py-1 rounded-md border border-slate-200 shrink-0">
                                Qté: {item.quantity} • <strong className="text-slate-900 font-black">{(item.lineTotal ?? item.product.price * item.quantity).toLocaleString('fr-FR')} FCFA</strong>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Driver Dispatch & Assignment Module */}
                      <div className="bg-slate-50 border border-slate-200/80 p-4.5 rounded-2xl space-y-3.5 text-left">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-emerald-200/40 flex items-center justify-center">
                              <Bike className="w-4 h-4 text-emerald-700" />
                            </div>
                            <div>
                              <span className="block text-[11px] font-black text-slate-800 uppercase tracking-wider leading-none">Livreur en charge</span>
                              {order.assignedDriverId ? (
                                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-black text-emerald-950 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                    {registeredDrivers.find(u => u.driverProfile?.driverId === order.assignedDriverId)?.name || order.assignedDriverId}
                                  </span>
                                  <span className="text-[10px] font-bold text-slate-400 font-mono">
                                    ({order.assignedDriverId})
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400 font-semibold italic mt-0.5 block">Aucun livreur associé</span>
                              )}
                            </div>
                          </div>

                          {registeredDrivers.length > 0 ? (
                            <div className="flex items-center gap-2">
                              <label className="text-[10px] uppercase font-black text-slate-400 tracking-wider">Modifier :</label>
                              <select
                                disabled={!isSellerApproved}
                                value={order.assignedDriverId || ''}
                                onChange={(e) => onAssignDriverToOrder(order.id, e.target.value || undefined)}
                                className="bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 focus:outline-none disabled:opacity-50"
                              >
                                <option value="">-- Non Assigné --</option>
                                {registeredDrivers.map(drv => (
                                  <option key={drv.driverProfile?.driverId} value={drv.driverProfile?.driverId}>
                                    {drv.name} ({drv.driverProfile?.vehicleModel})
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <div className="text-[10px] text-amber-800 font-bold bg-amber-50/70 border border-amber-200/40 px-3 py-1.5 rounded-xl max-w-sm">
                              ⚠️ Enregistrez des livreurs partenaires dans l&apos;onglet &quot;Nos Livreurs&quot; pour leur attribuer cette commande.
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Status Management Bar */}
                      <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5 flex-wrap font-sans">
                          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest leading-none">État Livraison</span>
                          <span className={`text-[10px] font-extrabold px-3 py-1 rounded-full border ${currentStatus.bg}`}>
                            {currentStatus.label}
                          </span>
                          
                          {order.depositRequiredAmount && order.depositRequiredAmount > 0 && (
                            <span className={`text-[10px] font-extrabold px-3 py-1 rounded-full border ${
                              order.depositPaid 
                                ? 'bg-emerald-50 text-emerald-950 border-emerald-200/80' 
                                : 'bg-rose-50 text-rose-950 border-rose-200 animate-pulse'
                            }`}>
                              {order.depositPaid 
                                ? `Acompte Payé ✓ (${order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA)` 
                                : `Acompte Attendu ⚠️ (${order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA)`
                              }
                            </span>
                          )}
                        </div>

                        <div className="flex gap-2 flex-wrap">
                          {order.status === 'pending' && (
                            order.depositRequiredAmount && order.depositRequiredAmount > 0 && !order.depositPaid ? (
                              <button
                                type="button"
                                disabled
                                className="bg-slate-200 text-slate-400 border border-slate-200 font-extrabold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-not-allowed"
                                title="En attente du paiement de l'acompte par l'acheteur"
                              >
                                🔒 Bloqué (Attente Acompte)
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!isSellerApproved}
                                onClick={() => onUpdateOrderStatus(order.id, 'preparing')}
                                className="bg-indigo-600 hover:bg-indigo-600 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                              >
                                <Utensils className="w-3.5 h-3.5" /> Commencer la préparation
                              </button>
                            )
                          )}

                          {order.status === 'preparing' && (
                            <button
                              type="button"
                              disabled={!isSellerApproved}
                              onClick={() => onUpdateOrderStatus(order.id, 'delivering')}
                              className="bg-blue-600 hover:bg-blue-600 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Confier au vélo cargo GPS
                            </button>
                          )}

                          {order.status === 'delivering' && (
                            <div className="bg-blue-50 text-blue-900 border border-blue-200 text-[11px] font-extrabold px-3.5 py-2 rounded-xl flex items-center gap-1.5">
                              <Bike className="w-3.5 h-3.5 text-blue-600" /> En livraison (clôture par le livreur agréé)
                            </div>
                          )}

                          {order.status === 'delivered' && (
                            <div className="text-[11px] text-emerald-800 font-extrabold flex items-center gap-1">
                              ✔ Cette transaction s&apos;est terminée avec succès.
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedChatOrder(order)}
                            className="bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 font-extrabold text-xs px-3.5 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-slate-200 select-none"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                            Messagerie
                            {(order.messages || []).length > 0 && (
                              <span className="bg-indigo-600 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-black">
                                {(order.messages || []).length}
                              </span>
                            )}
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: OUR DELIVERY DRIVERS SYSTEM */}
      {panelTab === 'drivers' && (
        <div className="space-y-6 animate-fade-in text-left">
          
          {/* Informational Warning / Overview */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-3xl p-6 text-white shadow-xs">
            <div className="flex items-center gap-4.5">
              <div className="p-3 bg-white/10 rounded-2xl">
                <Bike className="w-8 h-8 text-white" />
              </div>
              <div className="space-y-1">
                <h3 className="font-extrabold text-base tracking-tight">Réseau de Livraison Privé</h3>
                <p className="text-xs text-emerald-100 max-w-2xl font-medium leading-relaxed">
                  Conformément à la réglementation de notre plateforme, vous pouvez enregistrer jusqu&apos;à <strong>3 livreurs maximum</strong> grâce à leur identifiant unique. Vous pourrez ensuite leur confier le transport de vos commandes dans l&apos;onglet de traitement.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            
            {/* Form to Register / Link a new driver */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-4">
              <span className="bg-emerald-100 text-[9px] font-black uppercase text-emerald-800 px-2 py-0.5 rounded-md tracking-wider inline-block">
                Associer un livreur
              </span>
              <h4 className="font-extrabold text-sm text-slate-900 leading-tight">Enregistrer via Identifiant Unique</h4>
              <p className="text-[11px] text-slate-400 font-semibold leading-normal">
                Saisissez l&apos;identifiant de livraison (ex: <code>DRV-TOM-VELO</code> ou sous format <code>DRV-XXXX-YY</code>) fourni par le coursier.
              </p>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setDriverError('');
                  setDriverSuccess('');

                  if (!isSellerApproved) {
                    setDriverError('Votre compte producteur doit être approuvé avant de lier un livreur.');
                    return;
                  }

                  const targetId = driverIdInput.trim().toUpperCase();
                  if (!targetId) {
                    setDriverError('Veuillez saisir un identifiant de livreur.');
                    return;
                  }

                  const currentList = currentUser.registeredDriverIds || [];
                  if (currentList.includes(targetId)) {
                    setDriverError('Ce livreur est déjà ajouté à vos partenaires.');
                    return;
                  }
                  if (currentList.length >= 3) {
                    setDriverError('Limite atteinte ! Un vendeur ne peut pas enregistrer plus de 3 livreurs partenaires.');
                    return;
                  }

                  setDriverSaving(true);
                  try {
                    const foundUser = await UserService.lookupDriver(targetId);
                    const canonicalId = foundUser?.driverProfile?.driverId;
                    if (!foundUser || !canonicalId) {
                      setDriverError("Identifiant introuvable ou livreur non encore approuvé par l'administration.");
                      return;
                    }
                    const nextIds = [...currentList, canonicalId];
                    const savedUser = await UserService.updateMyDrivers(nextIds);
                    onUpdateUser(savedUser);
                    setDriverSuccess(`Le livreur "${foundUser.name}" est maintenant associé à votre commerce.`);
                    setDriverIdInput('');
                  } catch (err: any) {
                    setDriverError(err?.message || 'Impossible de vérifier ou associer ce livreur.');
                  } finally {
                    setDriverSaving(false);
                  }
                }}
                className="space-y-3.5 select-none font-sans"
              >
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Ex: DRV-XXXX-YY"
                    value={driverIdInput}
                    onChange={(e) => setDriverIdInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 pl-3 pr-10 py-2.5 rounded-xl text-xs font-mono font-bold text-slate-800 uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all animate-none"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <UserCheck className="w-4 h-4" />
                  </div>
                </div>

                {driverError && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-[10px] text-red-700 font-extrabold flex gap-1.5 items-start">
                    <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                    <span>{driverError}</span>
                  </div>
                )}

                {driverSuccess && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[10px] text-emerald-800 font-extrabold flex gap-1.5 items-start">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{driverSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={registeredDrivers.length >= 3 || driverSaving || !isSellerApproved}
                  className={`w-full py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    registeredDrivers.length >= 3 || driverSaving || !isSellerApproved
                      ? 'bg-slate-100 border border-slate-200 text-slate-300 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                  }`}
                >
                  <Plus className="w-4 h-4" /> Ajouter ce livreur ({registeredDrivers.length}/3)
                </button>
              </form>

              {/* Guide explaining driver lifecycle */}
              <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-[10px] text-slate-500 space-y-2 leading-relaxed">
                <span className="block font-bold text-slate-700">💡 Comment ça marche ?</span>
                <p>
                  1. Le coursier s&apos;inscrit comme livreur indépendant avec ses justificatifs.<br />
                  2. Son dossier est vérifié et approuvé par l&apos;administration.<br />
                  3. Il obtient son code unique <strong>DRV-...</strong> dans son profil.<br />
                  4. Il vous communique son code pour être associé à votre commerce !
                </p>
              </div>
            </div>

            {/* List of current partner drivers */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white border border-slate-200 p-4.5 rounded-3xl shadow-xs flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900">Vos {registeredDrivers.length} Livreurs Enregistrés</h4>
                  <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Maximum réglementaire : 3 livreurs actifs</p>
                </div>
                <span className="bg-slate-100 text-slate-700 text-xs font-black px-2.5 py-1 rounded-full font-mono">
                  {registeredDrivers.length} / 3
                </span>
              </div>

              {registeredDrivers.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-3.5 shadow-xs">
                  <div className="bg-slate-50 w-14 h-14 rounded-full mx-auto flex items-center justify-center text-slate-300">
                    <Bike className="w-6 h-6 text-slate-400" />
                  </div>
                  <div className="max-w-sm mx-auto">
                    <h5 className="font-extrabold text-slate-800 text-xs">Aucun coursier enregistré pour le moment</h5>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-1">
                      Demandez son identifiant <code>DRV-...</code> à un livreur agréé puis saisissez-le dans le formulaire ci-contre pour l&apos;associer.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {registeredDrivers.map((driver) => {
                    const dp = driver.driverProfile;
                    if (!dp) return null;
                    
                    return (
                      <div key={driver.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between">
                        <div className="p-4 space-y-3.5 text-left">
                          
                          {/* Driver Header */}
                          <div className="flex items-center gap-3">
                            <img
                              src={driver.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${driver.name}`}
                              alt={driver.name}
                              className="w-10 h-10 rounded-full border border-slate-200 bg-slate-50"
                            />
                            <div>
                              <span className="block text-xs font-black text-slate-900 leading-tight">{driver.name}</span>
                              <span className="font-mono text-[9.5px] font-black text-emerald-700 tracking-tight block">
                                {dp.driverId}
                              </span>
                            </div>
                          </div>

                          {/* Vehicle Specifics */}
                          <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1.5 text-xs font-sans">
                            <div className="flex justify-between font-semibold">
                              <span className="text-slate-400 text-[10px]">Véhicule :</span>
                              <span className="text-slate-800 text-[10.5px] capitalize">
                                {dp.vehicleType === 'cargo_bike' ? '🚲 Vélo Cargo' : dp.vehicleType === 'bike' ? '🚴 Vélo Classique' : dp.vehicleType === 'scooter' ? '🛵 Scooter' : '🚐 Livraison'}
                              </span>
                            </div>
                            <div className="flex justify-between font-semibold">
                              <span className="text-slate-400 text-[10px]">Modèle :</span>
                              <span className="text-slate-800 text-[10.5px] truncate max-w-[120px]">{dp.vehicleModel}</span>
                            </div>
                            <div className="flex justify-between font-semibold">
                              <span className="text-slate-400 text-[10px]">Plaque :</span>
                              <span className="text-slate-800 font-mono text-[10.5px]">{dp.vehiclePlate || 'N/A (Sans Plaque)'}</span>
                            </div>
                            <div className="flex justify-between font-semibold pt-1 border-t border-slate-200/50">
                              <span className="text-slate-400 text-[10px]">Papiers :</span>
                              <span className="text-slate-800 text-[9px] font-mono truncate max-w-[120px]">{dp.vehiclePaperName}</span>
                            </div>
                          </div>

                          {/* Approval Badges */}
                          <div className="flex gap-1.5 flex-wrap">
                            {dp.idVerified ? (
                              <span className="text-[8.5px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-0.5 shadow-xs">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" /> Identité Vérifiée
                              </span>
                            ) : (
                              <span className="text-[8.5px] font-black uppercase bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-md shadow-xs">
                                Attente Vérification
                              </span>
                            )}

                            {dp.isApproved ? (
                              <span className="text-[8.5px] font-black uppercase bg-indigo-50 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded-md shadow-xs">
                                Approuvé ✓ Active
                              </span>
                            ) : (
                              <span className="text-[8.5px] font-black uppercase bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1">
                                ⏳ En Attente d&apos;Approbation Admin
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Card bottom buttons */}
                        <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-[10px] text-slate-400 font-bold">Coursier vérifié</span>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const newList = registeredDriverIds.filter(id => id !== dp.driverId);
                                const savedUser = await UserService.updateMyDrivers(newList);
                                onUpdateUser(savedUser);
                              } catch (err: any) {
                                setDriverError(err?.message || 'Impossible de dissocier ce livreur.');
                              }
                            }}
                            className="bg-red-50 hover:bg-red-100 text-red-700 hover:text-red-800 font-extrabold text-[10px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-colors border border-red-200/50"
                          >
                            <Trash className="w-3 h-3" /> Dissocier
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </div>

          </div>

        </div>
      )}

      {/* CREATE / EDIT PRODUCT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl max-w-lg w-full animate-slide-up">
            
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="bg-emerald-500 text-[8px] font-black uppercase text-white px-1.5 py-0.5 rounded-xs tracking-widest pl-1 leading-none">{sellerFarm}</span>
                <h3 className="font-extrabold text-base tracking-tight mt-1">{editingProduct ? 'Modifier la récolte' : 'Inscrire une nouvelle récolte'}</h3>
              </div>
              <button 
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitProduct} className="p-6 space-y-4">
              
              {/* Product name */}
              <div className="space-y-1">
                <label htmlFor="prod-form-name" className="text-slate-700 text-xs font-bold block">Nom d&apos;étalage du produit</label>
                <input
                  type="text"
                  id="prod-form-name"
                  required
                  placeholder="Ex: Panier maraîcher estival / Fraises Gariguette"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:bg-white transition-all"
                />
              </div>

              {/* Category & Unit */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="prod-form-cat" className="text-slate-700 text-xs font-bold block">Catégorie localisée</label>
                  <select
                    id="prod-form-cat"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                  >
                    {FORM_CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="prod-form-unit" className="text-slate-700 text-xs font-bold block">Unité de vente</label>
                  <input
                    type="text"
                    id="prod-form-unit"
                    required
                    placeholder="Ex: kg / panier / pot (250g)"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Price & Stock */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="prod-form-price" className="text-slate-700 text-xs font-bold block">Prix (FCFA TTC)</label>
                  <input
                    type="number"
                    id="prod-form-price"
                    required
                    step="1"
                    min="50"
                    placeholder="Ex: 3000"
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="prod-form-stock" className="text-slate-700 text-xs font-bold block">Stock initial récolté</label>
                  <input
                    type="number"
                    id="prod-form-stock"
                    required
                    min="0"
                    placeholder="Ex: 30"
                    value={formStock}
                    onChange={(e) => setFormStock(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              {/* Prepayment Deposit Percentage */}
              <div className="space-y-1">
                <label htmlFor="prod-form-deposit" className="text-slate-700 text-xs font-bold block">
                  Acompte requis (%) pour réservation
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="prod-form-deposit"
                    min="0"
                    max="100"
                    placeholder="0"
                    value={formDepositPercentage}
                    onChange={(e) => setFormDepositPercentage(Math.min(100, Math.max(0, Number(e.target.value))))}
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 pr-8 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:bg-white transition-all"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">%</span>
                </div>
                <p className="text-[10px] text-slate-400 font-semibold leading-relaxed">
                  L&apos;acheteur devra payer ce pourcentage avant que vous acceptiez la commande, évitant ainsi les clients fantômes.
                </p>
              </div>

              {/* Image URL & Multiple Photos */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="prod-form-img" className="text-slate-700 text-xs font-bold block">Photo principale (URL)</label>
                  <input
                    type="url"
                    id="prod-form-img"
                    placeholder="Laisser vide pour charger une image agricole par défaut..."
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:bg-white transition-all"
                  />
                </div>

                {/* Additional Images list */}
                <div className="space-y-2 p-3 bg-stone-50 rounded-2xl border border-stone-200/60">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-700 text-xs font-bold block">Photos complémentaires</span>
                    <span className="text-[10px] text-stone-400 font-bold">{formImages.length} photo(s)</span>
                  </div>

                  {formImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      {formImages.map((img, index) => (
                        <div key={index} className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white aspect-video flex flex-col justify-between p-2">
                          {img.startsWith('http') ? (
                            <img src={img} alt={`Aperçu ${index}`} className="absolute inset-0 w-full h-full object-cover opacity-80" />
                          ) : (
                            <div className="absolute inset-x-0 top-0 bottom-0 bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-bold">Lien non valide</div>
                          )}
                          <div className="relative z-10 flex justify-between items-start w-full">
                            <span className="bg-slate-900/85 text-white text-[9px] px-1.5 py-0.5 rounded font-mono">#{index + 1}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setFormImages(prev => prev.filter((_, i) => i !== index));
                              }}
                              className="text-white hover:text-red-500 bg-red-600 hover:bg-slate-900 rounded-full p-1 transition-colors shadow-xs cursor-pointer flex items-center justify-center"
                              title="Supprimer cette photo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="relative z-10 mt-auto bg-slate-900/90 text-[8px] text-white px-1.5 py-0.5 rounded font-mono truncate max-w-full">
                            {img}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2 mt-2">
                    <input
                      type="url"
                      id="new-image-url-input"
                      placeholder="Coller l'URL d'une nouvelle photo..."
                      className="flex-1 bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = (e.currentTarget as HTMLInputElement).value.trim();
                          if (val) {
                            setFormImages(prev => [...prev.filter(x => x !== val), val]);
                            (e.currentTarget as HTMLInputElement).value = '';
                          }
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const input = document.getElementById('new-image-url-input') as HTMLInputElement;
                        if (input && input.value.trim()) {
                          const val = input.value.trim();
                          setFormImages(prev => [...prev.filter(x => x !== val), val]);
                          input.value = '';
                        }
                      }}
                      className="px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-black rounded-xl cursor-pointer"
                    >
                      Ajouter
                    </button>
                  </div>
                  <p className="text-[10px] text-stone-400 font-medium italic mt-1 leading-normal">
                    Passez l&apos;URL et appuyez sur Entrée ou cliquez sur Ajouter pour insérer de multiples photos de vos récoltes.
                  </p>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label htmlFor="prod-form-desc" className="text-slate-700 text-xs font-bold block">Description authentique du produit</label>
                <textarea
                  id="prod-form-desc"
                  required
                  rows={3}
                  placeholder="Indiquez l'affinage, l'absence de pesticide, la méthode d'extraction..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:bg-white transition-all resize-none leading-relaxed"
                />
              </div>

              {/* Form errors */}
              {formError && (
                <div className="bg-red-50 border border-red-100 p-3 rounded-xl flex gap-1.5 items-start text-xs text-red-700 font-semibold leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Form Buttons */}
              <div className="pt-3 flex gap-2.5 justify-end">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); setEditingProduct(null); }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 text-xs font-bold transition-all cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
                >
                  {editingProduct ? 'Enregistrer les choix' : 'Mettre en vente'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* SELLER CHAT MODAL OVERLAY */}
      {selectedChatOrder && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 font-sans" onClick={() => setSelectedChatOrder(null)}>
          <div className="bg-white rounded-3xl overflow-hidden max-w-lg w-full border border-slate-200 shadow-2xl flex flex-col h-[520px] animate-fade-in" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center relative">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center font-black border border-emerald-500/30 uppercase text-xs">
                  {selectedChatOrder.clientName?.substring(0, 2) || 'CL'}
                </div>
                <div className="text-left font-sans">
                  <h4 className="font-extrabold text-sm">{selectedChatOrder.clientName || 'Acheteur de Saison'}</h4>
                  <p className="text-[9.5px] text-slate-400 font-bold uppercase font-mono tracking-wider">
                    Commande #{selectedChatOrder.id.slice(-6).toUpperCase()}
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                className="text-slate-400 hover:text-white transition-all text-sm bg-slate-800 hover:bg-slate-700 p-2 rounded-full cursor-pointer w-8 h-8 flex items-center justify-center font-black"
                onClick={() => setSelectedChatOrder(null)}
              >
                ✕
              </button>
            </div>

            {/* Messages body */}
            <div className="flex-grow p-4 overflow-y-auto bg-slate-50 space-y-3.5 flex flex-col">
              <div className="bg-sky-50 border border-sky-100 p-3 rounded-xl text-[11px] text-sky-900 font-bold text-center leading-relaxed">
                📢 Vous discutez avec l&apos;Acheteur au sujet de la disponibilité et fraîcheur des stocks de votre étal.
              </div>

              {decryptedSellerMsgs.length === 0 ? (
                <div className="flex-grow flex flex-col items-center justify-center text-center p-6 space-y-2 opacity-65">
                  <span className="text-2xl">💬</span>
                  <p className="text-xs text-slate-500 font-bold leading-normal">Aucun message échangé pour le moment.</p>
                  <p className="text-[10px] text-slate-400 font-semibold leading-normal max-w-[240px]">Envoyez un message d&apos;accueil pour rassurer l&apos;acheteur sur sa commande !</p>
                </div>
              ) : (
                decryptedSellerMsgs.map((msg) => {
                  const isMe = msg.senderRole === 'seller';
                  return (
                    <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                      <div className="max-w-[85%] space-y-0.5">
                        <div className="flex items-center gap-1 px-1 text-[9px] font-bold text-slate-400 justify-between">
                          <span>{msg.senderName}</span>
                          <span className="font-mono text-[8px] flex items-center gap-0.5"><Clock className="w-2 h-2" />{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div className={`p-2.5 rounded-2xl text-xs font-semibold leading-relaxed ${
                          isMe 
                            ? 'bg-slate-900 text-white rounded-tr-none text-left' 
                            : 'bg-white text-slate-950 border border-slate-200 rounded-tl-none text-left shadow-xs'
                        }`}>
                          {msg.text}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Quick replies for seller */}
            <div className="bg-white border-t border-slate-100 px-4 py-2 flex gap-1.5 overflow-x-auto select-none no-scrollbar">
              <button 
                type="button"
                onClick={() => {
                  if (onSendMessage) {
                    onSendMessage(
                      selectedChatOrder.id,
                      currentUser.id,
                      currentUser.name || currentUser.producerName || 'Producteur Maraîcher',
                      'seller',
                      "Bonjour ! Oui, nos récoltes maraîchères sont garanties ultra-fraîches, cueillies ce matin-même pour votre panier !"
                    );
                  }
                }}
                className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-[10px] font-black text-slate-600 transition-all shrink-0 cursor-pointer border border-slate-200"
              >
                🥬 Cueillette de ce matin ✓
              </button>
              <button 
                type="button"
                onClick={() => {
                  if (onSendMessage) {
                    onSendMessage(
                      selectedChatOrder.id,
                      currentUser.id,
                      currentUser.name || currentUser.producerName || 'Producteur Maraîcher',
                      'seller',
                      "Le vélo cargo a bien été chargé. Il quitte l'exploitation à l'instant, prévoyez environ 15 à 20 minutes de trajet !"
                    );
                  }
                }}
                className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-[10px] font-black text-slate-600 transition-all shrink-0 cursor-pointer border border-slate-200"
              >
                🚴 Vélo en route !
              </button>
              <button 
                type="button"
                onClick={() => {
                  if (onSendMessage) {
                    onSendMessage(
                      selectedChatOrder.id,
                      currentUser.id,
                      currentUser.name || currentUser.producerName || 'Producteur Maraîcher',
                      'seller',
                      "Oui, tous nos produits frais sont emballés sous étui isotherme réfrigéré, aucun risque de rupture sur la fraîcheur de vos articles de terroir !"
                    );
                  }
                }}
                className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-[10px] font-black text-slate-600 transition-all shrink-0 cursor-pointer border border-slate-200"
              >
                ❄️ Fraîcheur sous glace ✓
              </button>
            </div>

            {/* Input form */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                if (!sellerMsgText.trim() || !onSendMessage) return;
                onSendMessage(
                  selectedChatOrder.id,
                  currentUser.id,
                  currentUser.name || currentUser.producerName || 'Producteur Maraîcher',
                  'seller',
                  sellerMsgText.trim()
                );
                setSellerMsgText('');
              }}
              className="p-3 bg-white border-t border-slate-200 flex gap-2 items-center"
            >
              <input 
                type="text"
                placeholder="Répondre à l'acheteur..."
                value={sellerMsgText}
                onChange={(e) => setSellerMsgText(e.target.value)}
                className="flex-grow bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs text-slate-800 font-semibold px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition-all"
              />
              <button
                type="submit"
                disabled={!sellerMsgText.trim()}
                className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-400 text-white p-3 rounded-xl transition-all shadow-xs shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DELETE PRODUCT CONFIRMATION MODAL */}
      {productPendingDelete && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-[60] flex items-center justify-center p-4" onClick={() => setProductPendingDelete(null)}>
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 space-y-4 text-left" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h4 className="font-black text-sm text-slate-900">Supprimer ce produit ?</h4>
            </div>
            <p className="text-xs text-slate-600 font-semibold leading-relaxed">
              Voulez-vous retirer définitivement <strong>{productPendingDelete.name}</strong> de votre catalogue ? Cette action est irréversible.
            </p>
            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setProductPendingDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProduct(productPendingDelete.id);
                  setProductPendingDelete(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
