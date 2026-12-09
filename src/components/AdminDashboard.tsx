import React, { useState, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend
} from 'recharts';
import { 
  ShieldAlert, 
  Users, 
  Package, 
  Coins, 
  FileText, 
  Trash2, 
  AlertTriangle,
  UserCheck, 
  Ban, 
  Unlock,
  Settings,
  Terminal,
  Activity,
  UserPlus,
  RefreshCw,
  PlusCircle,
  Megaphone,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Product, Order, User as UserType, PlatformSettings } from '../types';

interface AdminDashboardProps {
  currentUser: UserType;
  users: UserType[];
  products: Product[];
  orders: Order[];
  onUpdateUserRole: (
    userId: string,
    newRole: UserType['role'],
    producerName?: string,
    productionPlace?: string,
    driverProfile?: any,
    sellerApproved?: boolean
  ) => void;
  onToggleUserBan: (userId: string) => void;
  onClearDatabase: () => void;
  onDeleteProductGlobal: (productId: string) => void;
  onSystemLogAdd: (message: string) => void;
  systemLogs: string[];
  settings: PlatformSettings;
  onUpdateSettings: (newSettings: PlatformSettings) => void;
  onNotify?: (title: string, description: string, type?: 'success' | 'alert' | 'info') => void;
}

export function AdminDashboard({
  currentUser,
  users,
  products,
  orders,
  onUpdateUserRole,
  onToggleUserBan,
  onClearDatabase,
  onDeleteProductGlobal,
  onSystemLogAdd,
  systemLogs,
  settings,
  onUpdateSettings,
  onNotify
}: AdminDashboardProps) {
  const [adminTab, setAdminTab] = useState<'users' | 'catalog' | 'console' | 'settings'>('users');
  const [docPreviewModal, setDocPreviewModal] = useState<{ title: string; filename: string; dataUrl?: string } | null>(null);
  const [rejectionModal, setRejectionModal] = useState<{ user: UserType; docType: 'id' | 'vehicle'; reason: string } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{ title: string; message: string; confirmLabel: string; onConfirm: () => void } | null>(null);
  const [settingsSavedBanner, setSettingsSavedBanner] = useState<string>('');
  const [healthMetrics, setHealthMetrics] = useState<{
    status: string;
    dbEngine?: string;
    dbConnected?: boolean;
    uptimeSeconds?: number;
    latencyMs?: number;
    error?: boolean;
  } | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(false);

  const fetchServerHealth = async () => {
    setHealthLoading(true);
    const t0 = performance.now();
    try {
      const res = await fetch('/api/health');
      const latencyMs = Math.round(performance.now() - t0);
      if (!res.ok) throw new Error('Healthcheck failed');
      const data = await res.json();
      setHealthMetrics({
        status: data.status || 'ok',
        dbEngine: data.dbEngine,
        dbConnected: Boolean(data.dbConnected),
        uptimeSeconds: Number(data.uptimeSeconds || 0),
        latencyMs
      });
    } catch {
      setHealthMetrics({ status: 'unreachable', error: true });
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    if (adminTab === 'console') {
      fetchServerHealth();
    }
  }, [adminTab]);

  // Local categories management
  const [localCategories, setLocalCategories] = useState<string[]>(() => {
    return settings.categories || [
      'Maraîchage & Légumes',
      'Fruits Tropicaux',
      'Épicerie & Céréales',
      'Épices & Infusions',
      'Artisanat & Terroir'
    ];
  });
  const [newCatInput, setNewCatInput] = useState<string>('');

  useEffect(() => {
    if (settings.categories) {
      setLocalCategories(settings.categories);
    }
  }, [settings.categories]);

  // Custom announcement box
  const [announcementText, setAnnouncementText] = useState<string>('');
  const [announcementSuccess, setAnnouncementSuccess] = useState<boolean>(false);

  // Stats (exclude cancelled orders from revenue)
  const totalSales = orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
  const totalOrdersCount = orders.length;
  const totalProductsCount = products.length;
  const totalUsersCount = users.length;

  const pendingOrdersCount = orders.filter(o => o.status === 'pending').length;
  const activeUsersCount = users.filter(u => u.role === 'buyer' || u.role === 'seller' || u.role === 'driver').length;

  const revenueData = [
    { name: "Chiffre d'Affaires", total: totalSales }
  ];

  const engagementData = [
    { name: 'Cmds Attente', count: pendingOrdersCount },
    { name: 'Utilisateurs Actifs', count: activeUsersCount }
  ];

  const handleBroadcastAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementText.trim()) return;

    onSystemLogAdd(`DIFFUSION GENERALE : "${announcementText.trim()}" (Envoyé par l'Administrateur ${currentUser.name})`);
    setAnnouncementSuccess(true);
    setAnnouncementText('');
    setTimeout(() => setAnnouncementSuccess(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      {/* Admin header */}
      <div className="bg-slate-900 rounded-3xl p-6 text-white border border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="bg-indigo-600 text-white text-[9px] font-black px-2 py-0.5 rounded-sm uppercase tracking-widest">
              SUPERVISEUR SYSTEME
            </span>
            <span className="text-slate-400 text-xs font-semibold">Portail d&apos;Administration Générale</span>
          </div>
          <h1 className="text-xl font-black text-white flex items-center gap-2 tracking-tight">
            <ShieldAlert className="w-5 h-5 text-indigo-400 shrink-0" />
            Console Maître {settings.marketName}
          </h1>
          <p className="text-xs text-slate-400 font-semibold leading-none">
            Connecté en tant que <strong>{currentUser.name}</strong> • Droits d&apos;administration sur la base SQLite
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setConfirmModal({
                title: 'Purger toutes les commandes ?',
                message: 'Toutes les commandes de la base SQLite seront définitivement supprimées. Les comptes utilisateurs et le catalogue produits seront conservés.',
                confirmLabel: 'Purger les commandes',
                onConfirm: () => onClearDatabase()
              })
            }
            className="bg-red-950 hover:bg-red-900 border border-red-500/20 text-red-100 hover:text-white font-extrabold text-[11px] px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" /> Purger les Commandes
          </button>
        </div>
      </div>

      {/* Admin metrics dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200/80 p-4 rounded-2xl shadow-xs flex flex-col justify-between min-w-0">
          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest">Ventes cumulées</span>
          <span className="text-lg sm:text-xl font-black text-slate-900 block mt-1.5 truncate">{totalSales.toLocaleString('fr-FR')} FCFA</span>
          <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">Livraisons incluses</span>
        </div>

        <div className="bg-white border border-slate-200/80 p-4 rounded-2xl shadow-xs flex flex-col justify-between min-w-0">
          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest">Bons d&apos;achat émis</span>
          <span className="text-lg sm:text-xl font-black text-slate-900 block mt-1.5">{totalOrdersCount} commandes</span>
          <span className="text-[10px] text-indigo-600 font-bold block mt-0.5">Clients locaux</span>
        </div>

        <div className="bg-white border border-slate-200/80 p-4 rounded-2xl shadow-xs flex flex-col justify-between min-w-0">
          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest">Variétés d&apos;étals</span>
          <span className="text-lg sm:text-xl font-black text-slate-900 block mt-1.5">{totalProductsCount} produits</span>
          <span className="text-[10px] text-pink-600 font-bold block mt-0.5">En vente active</span>
        </div>

        <div className="bg-white border border-slate-200/80 p-4 rounded-2xl shadow-xs flex flex-col justify-between min-w-0">
          <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest">Comptes Utilisateurs</span>
          <span className="text-lg sm:text-xl font-black text-slate-900 block mt-1.5">{totalUsersCount} profils</span>
          <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">En base SQLite</span>
        </div>
      </div>

      {/* Statistiques Rapides - Graphiques */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chiffre d'Affaires Chart */}
        <div className="bg-white border border-slate-200/80 p-4 sm:p-5 rounded-2xl shadow-xs min-w-0">
          <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4">Chiffre d'Affaires Total</h3>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
                <RechartsTooltip 
                  cursor={{ fill: '#f8fafc' }} 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px', fontWeight: 'bold' }} 
                  formatter={(value: number) => [`${value.toLocaleString('fr-FR')} FCFA`, 'Total']}
                />
                <Bar dataKey="total" fill="#4f46e5" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Engagement Chart */}
        <div className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-xs">
          <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4">Engagement Plateforme</h3>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={engagementData} margin={{ top: 10, right: 10, left: -30, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <RechartsTooltip 
                  cursor={{ fill: '#f8fafc' }} 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '11px', fontWeight: 'bold' }}
                />
                <Bar dataKey="count" fill="#0ea5e9" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Admin internal navigation */}
      <div className="flex border-b border-slate-200 gap-1 pb-px overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setAdminTab('users')}
          className={`px-4 py-3 text-xs font-black tracking-wider uppercase transition-all border-b-2 cursor-pointer shrink-0 ${adminTab === 'users' ? 'border-indigo-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-950'}`}
        >
          Gestion des Profils & Rôles ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('catalog')}
          className={`px-4 py-3 text-xs font-black tracking-wider uppercase transition-all border-b-2 cursor-pointer shrink-0 ${adminTab === 'catalog' ? 'border-indigo-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-950'}`}
        >
          Curation du Catalogue ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('console')}
          className={`px-4 py-3 text-xs font-black tracking-wider uppercase transition-all border-b-2 cursor-pointer flex items-center gap-1.5 shrink-0 ${adminTab === 'console' ? 'border-indigo-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-950'}`}
        >
          <Terminal className="w-3.5 h-3.5" /> Diffusions & Logs ({systemLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setAdminTab('settings')}
          className={`px-4 py-3 text-xs font-black tracking-wider uppercase transition-all border-b-2 cursor-pointer flex items-center gap-1.5 shrink-0 ${adminTab === 'settings' ? 'border-indigo-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-950'}`}
        >
          <Settings className="w-3.5 h-3.5" /> Paramètres de la Plateforme
        </button>
      </div>

      {/* SUBTAB 1: USER PROFILES & ROLES */}
      {adminTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
            <h3 className="font-extrabold text-slate-900 text-sm">Gestionnaire d&apos;identités (RBAC)</h3>
            <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Surveillez les comptes, changez leurs privilèges d&apos;écriture ou bloquez des fraudeurs à l&apos;approvisionnement.</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] text-slate-400 font-black uppercase tracking-wider">
                  <tr>
                    <th className="p-4">Utilisateur</th>
                    <th className="p-4">Rôle Système</th>
                    <th className="p-4">Détails d&apos;Exploitation</th>
                    <th className="p-4">Statut</th>
                    <th className="p-4 text-right">Actions de Modération</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;

                    return (
                      <tr key={u.id} className={`hover:bg-slate-50/50 transition-colors ${u.isBanned ? 'bg-red-50/20 opacity-75' : ''}`}>
                        
                        {/* User identity & email info */}
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <img 
                              src={u.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${u.name}`} 
                              alt={u.name} 
                              className="w-8 h-8 rounded-full bg-slate-100 object-cover shrink-0" 
                            />
                            <div>
                              <span className="font-extrabold text-slate-800 block text-xs">{u.name} {isSelf && <span className="text-[9px] text-indigo-500 font-bold hover:underline">(Vous)</span>}</span>
                              <span className="text-slate-400 font-mono text-[10px] leading-none block mt-0.5">{u.email}</span>
                              {(u.role === 'driver' || u.role === 'buyer') && (
                                <div className="mt-1">
                                  <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200/70 text-amber-800 text-[9px] font-black uppercase px-2 py-0.5 rounded-full shadow-2xs" title="Score de fidélité et d'activité">
                                    ⭐ {u.score || 0} pts d&apos;activité
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Current Role mapping */}
                        <td className="p-4 font-semibold">
                          <select
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) => {
                              const nextRole = e.target.value as UserType['role'];
                              
                              if (nextRole === 'seller') {
                                // Default farm name
                                onUpdateUserRole(
                                  u.id, 
                                  nextRole, 
                                  `Exploitation de ${u.name}`, 
                                  'Zone locale (à définir)'
                                );
                              } else {
                                onUpdateUserRole(u.id, nextRole);
                              }
                            }}
                            className="bg-slate-100 border border-slate-200 px-2 py-1.5 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                            <option value="buyer">Acheteur Gourmet</option>
                            <option value="seller">Vendeur Producteur</option>
                            <option value="driver">Livreur Indépendant</option>
                            <option value="admin">Administrateur</option>
                          </select>
                        </td>

                        {/* Associated farm / carrier information */}
                        <td className="p-4">
                          {u.role === 'seller' ? (
                            <div className="space-y-1.5 font-semibold">
                              <span className="text-slate-800 text-[11px] block">🌾 Ferme : <strong>{u.producerName || 'Non renseignée'}</strong></span>
                              <span className="text-[10px] text-slate-400 flex items-center gap-0.5 leading-none">📍 Lieu : {u.productionPlace || 'Non renseigné'}</span>
                              <div className="pt-1 flex items-center gap-2 flex-wrap">
                                <span className={`px-1.5 py-0.5 text-[8.5px] font-black uppercase rounded-xs border ${u.sellerApproved ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                                  {u.sellerApproved ? 'Producteur Agréé ✓' : 'Attente Validation'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextApproved = !u.sellerApproved;
                                    onUpdateUserRole(u.id, u.role, u.producerName, u.productionPlace, undefined, nextApproved);
                                    onSystemLogAdd(`ADMIN : Agrément producteur pour ${u.name} basculé à [${nextApproved ? 'APPROUVÉ' : 'SUSPENDU'}].`);
                                  }}
                                  className={`font-extrabold text-[8.5px] uppercase px-2 py-1 rounded transition-all cursor-pointer shadow-2xs ${u.sellerApproved ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}`}
                                >
                                  {u.sellerApproved ? 'Révoquer' : 'Approuver Producteur'}
                                </button>
                              </div>
                            </div>
                          ) : u.role === 'driver' ? (
                            <div className="space-y-2.5 font-semibold text-[10px] text-slate-800 leading-normal">
                              <div>ID UNIQUE: <strong className="text-emerald-700 font-extrabold font-mono">{u.driverProfile?.driverId || 'DRV-NON-GENERE'}</strong></div>
                              <div className="text-slate-500 font-medium">Véhicule: {u.driverProfile?.vehicleModel || 'N/A'} ({u.driverProfile?.vehicleType || 'N/A'})</div>
                              
                              {/* Advanced granular document verification card */}
                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2.5 max-w-sm mt-1.5 shadow-xs">
                                <span className="block text-[8px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200/60 pb-1">
                                  📁 Pièces jointes soumises
                                </span>

                                {/* 1. PIECE D'IDENTITE */}
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[9px]">
                                    <span className="text-slate-600 block">🪪 Pièce d&apos;Identité :</span>
                                    {u.driverProfile?.idVerified ? (
                                      <span className="text-emerald-700 font-black uppercase text-[8px] bg-emerald-50 border border-emerald-200 px-1 py-0.5 rounded-sm">
                                        Validée ✓
                                      </span>
                                    ) : u.driverProfile?.idRejectionReason ? (
                                      <span className="text-red-700 font-black uppercase text-[8px] bg-red-50 border border-red-200 px-1 py-0.5 rounded-sm" title={u.driverProfile.idRejectionReason}>
                                        Rejetée ✗
                                      </span>
                                    ) : (
                                      <span className="text-amber-700 font-black uppercase text-[8px] bg-amber-50 border border-amber-200 px-1 py-0.5 rounded-sm animate-pulse">
                                        À vérifier 🟡
                                      </span>
                                    )}
                                  </div>
                                  <div className="bg-white px-2 py-1 rounded border border-slate-200 text-[9px] font-mono select-all flex items-center justify-between gap-1">
                                    <span className="truncate max-w-[120px]" title={u.driverProfile?.identityDocName}>{u.driverProfile?.identityDocName || 'cni_coursier.jpg'}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDocPreviewModal({
                                          title: "Pièce d'identité soumise",
                                          filename: u.driverProfile?.identityDocName || 'non_fournie',
                                          dataUrl: u.driverProfile?.identityDocData
                                        })
                                      }
                                      className="text-indigo-600 hover:text-indigo-800 hover:underline font-extrabold text-[8px] tracking-wide shrink-0 cursor-pointer"
                                    >
                                      Détails
                                    </button>
                                  </div>
                                  
                                  {u.driverProfile?.idRejectionReason && (
                                    <div className="text-[8.5px] text-red-600 bg-red-50/50 p-1 rounded font-medium leading-tight">
                                      <strong>Motif du rejet :</strong> {u.driverProfile.idRejectionReason}
                                    </div>
                                  )}

                                  <div className="flex gap-1.5 pt-0.5">
                                    <button
                                      type="button"
                                      disabled={u.driverProfile?.idVerified}
                                      onClick={() => {
                                        const dp = u.driverProfile || {
                                          vehicleModel: 'Vélo Classique',
                                          vehicleType: 'bike',
                                          isApproved: false,
                                          idVerified: false,
                                          driverId: `DRV-${Math.random().toString(36).substring(3, 7).toUpperCase()}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`
                                        };
                                        const updatedDp = {
                                          ...dp,
                                          idVerified: true,
                                          idRejectionReason: undefined
                                        };
                                        updatedDp.isApproved = (updatedDp.idVerified && (updatedDp.vehiclePaperVerified ?? false));
                                        onUpdateUserRole(u.id, u.role, undefined, undefined, updatedDp);
                                        onSystemLogAdd(`CONTROLE ETABLISSEMENT : Pièce d'identité validée avec succès pour ${u.name}.`);
                                      }}
                                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-[8.5px] py-1 px-1.5 rounded-md transition-all cursor-pointer shadow-2xs"
                                    >
                                      Valider ID
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRejectionModal({
                                          user: u,
                                          docType: 'id',
                                          reason: 'Document flou ou illisible'
                                        })
                                      }
                                      className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[8.5px] py-1 px-1.5 rounded-md transition-all cursor-pointer shadow-2xs"
                                    >
                                      Rejeter ID
                                    </button>
                                  </div>
                                </div>

                                {/* 2. VEHICLE PAPERS / ASSURANCE */}
                                <div className="space-y-1 pt-1.5 border-t border-slate-200">
                                  <div className="flex items-center justify-between text-[9px]">
                                    <span className="text-slate-600 block">📄 Papiers du Véhicule (Assurance) :</span>
                                    {u.driverProfile?.vehiclePaperVerified ? (
                                      <span className="text-emerald-700 font-black uppercase text-[8px] bg-emerald-50 border border-emerald-200 px-1 py-0.5 rounded-sm">
                                        Validés ✓
                                      </span>
                                    ) : u.driverProfile?.vehiclePaperRejectionReason ? (
                                      <span className="text-red-700 font-black uppercase text-[8px] bg-red-50 border border-red-200 px-1 py-0.5 rounded-sm" title={u.driverProfile.vehiclePaperRejectionReason}>
                                        Rejetés ✗
                                      </span>
                                    ) : (
                                      <span className="text-amber-700 font-black uppercase text-[8px] bg-amber-50 border border-amber-200 px-1 py-0.5 rounded-sm animate-pulse">
                                        À vérifier 🟡
                                      </span>
                                    )}
                                  </div>
                                  <div className="bg-white px-2 py-1 rounded border border-slate-200 text-[9px] font-mono select-all flex items-center justify-between gap-1">
                                    <span className="truncate max-w-[120px]" title={u.driverProfile?.vehiclePaperName}>{u.driverProfile?.vehiclePaperName || 'documents_assurance.pdf'}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDocPreviewModal({
                                          title: 'Papiers du véhicule soumis',
                                          filename: u.driverProfile?.vehiclePaperName || 'non_fournis',
                                          dataUrl: u.driverProfile?.vehiclePaperData
                                        })
                                      }
                                      className="text-indigo-600 hover:text-indigo-800 hover:underline font-extrabold text-[8px] tracking-wide shrink-0 cursor-pointer"
                                    >
                                      Détails
                                    </button>
                                  </div>

                                  {u.driverProfile?.vehiclePaperRejectionReason && (
                                    <div className="text-[8.5px] text-red-600 bg-red-50/50 p-1 rounded font-medium leading-tight">
                                      <strong>Motif du rejet :</strong> {u.driverProfile.vehiclePaperRejectionReason}
                                    </div>
                                  )}

                                  <div className="flex gap-1.5 pt-0.5">
                                    <button
                                      type="button"
                                      disabled={u.driverProfile?.vehiclePaperVerified}
                                      onClick={() => {
                                        const dp = u.driverProfile || {
                                          vehicleModel: 'Vélo Classique',
                                          vehicleType: 'bike',
                                          isApproved: false,
                                          idVerified: false,
                                          driverId: `DRV-${Math.random().toString(36).substring(3, 7).toUpperCase()}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`
                                        };
                                        const updatedDp = {
                                          ...dp,
                                          vehiclePaperVerified: true,
                                          vehiclePaperRejectionReason: undefined
                                        };
                                        updatedDp.isApproved = (updatedDp.idVerified && updatedDp.vehiclePaperVerified);
                                        onUpdateUserRole(u.id, u.role, undefined, undefined, updatedDp);
                                        onSystemLogAdd(`CONTROLE ETABLISSEMENT : Certification de véhicule validée pour ${u.name}.`);
                                      }}
                                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-[8.5px] py-1 px-1.5 rounded-md transition-all cursor-pointer shadow-2xs"
                                    >
                                      Valider Docs
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRejectionModal({
                                          user: u,
                                          docType: 'vehicle',
                                          reason: 'Date de validité dépassée ou plaque erronée'
                                        })
                                      }
                                      className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[8.5px] py-1 px-1.5 rounded-md transition-all cursor-pointer shadow-2xs"
                                    >
                                      Rejeter Docs
                                    </button>
                                  </div>
                                </div>

                                {/* 3. OVERALL STATUS & COHERENCE LOGIC */}
                                <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2.5 text-[9px] font-semibold leading-none">
                                  <div>
                                    <span className="text-slate-500 block text-[8px] uppercase tracking-wider mb-0.5">Agrément Global</span>
                                    <span className={`px-1.5 py-0.5 text-[8.5px] font-black uppercase rounded-xs ${u.driverProfile?.isApproved ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                                      {u.driverProfile?.isApproved ? 'Agréé ✓' : 'Non validé'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const defaultProfile = u.driverProfile || {
                                        vehicleModel: 'Vélo Classique',
                                        vehicleType: 'bike',
                                        vehiclePaperName: 'docs.pdf',
                                        identityDocName: 'cni.jpg',
                                        idVerified: false,
                                        vehiclePaperVerified: false,
                                        isApproved: false,
                                        driverId: `DRV-${Math.random().toString(36).substring(3, 7).toUpperCase()}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`
                                      };
                                      
                                      const nextApproved = !defaultProfile.isApproved;
                                      const updatedProfile = { 
                                        ...defaultProfile, 
                                        isApproved: nextApproved,
                                        // Auto-verify both if toggling straight to active
                                        idVerified: nextApproved ? true : defaultProfile.idVerified,
                                        vehiclePaperVerified: nextApproved ? true : (defaultProfile.vehiclePaperVerified || false),
                                        idRejectionReason: nextApproved ? undefined : defaultProfile.idRejectionReason,
                                        vehiclePaperRejectionReason: nextApproved ? undefined : defaultProfile.vehiclePaperRejectionReason
                                      };
                                      onUpdateUserRole(u.id, u.role, undefined, undefined, updatedProfile);
                                      onSystemLogAdd(`ADMIN : Changement direct d'agrégation global pour ${u.name} vers [${nextApproved ? 'VALIDE' : 'DESACTIVÉ'}].`);
                                    }}
                                    className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-[8px] uppercase px-2 py-1 rounded transition-all cursor-pointer shadow-2xs"
                                  >
                                    {u.driverProfile?.isApproved ? 'Désactiver' : 'Activer'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[10px] italic">Non applicable</span>
                          )}
                        </td>

                        {/* Banned status indicator badge */}
                        <td className="p-4">
                          {u.isBanned ? (
                            <span className="inline-flex items-center gap-1 bg-red-200 border border-red-200 px-2 py-0.5 rounded-sm text-[9px] text-red-900 font-bold uppercase tracking-wider">
                              <Ban className="w-2.5 h-2.5" /> Banni / Bloqué
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-sm text-[9px] text-emerald-800 font-bold uppercase">
                              ✓ Compte Actif
                            </span>
                          )}
                        </td>

                        {/* Quick moderating tools */}
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (isSelf) {
                                  if (onNotify) onNotify('Action bloquée', 'Vous ne pouvez pas verrouiller votre propre compte.', 'alert');
                                  return;
                                }
                                onToggleUserBan(u.id);
                              }}
                              disabled={isSelf}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 ${u.isBanned ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200' : 'bg-red-50 text-red-600 hover:bg-red-100/80 border border-red-200 disabled:opacity-50'}`}
                            >
                              {u.isBanned ? (
                                <>
                                  <Unlock className="w-3 h-3" /> Réactiver l&apos;accès
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3 h-3 text-red-500" /> Verrouiller le profil
                                </>
                              )}
                            </button>
                          </div>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: GLOBAL CATALOG */}
      {adminTab === 'catalog' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-xs">
            <h3 className="font-extrabold text-slate-900 text-sm">Curation d&apos;étal général de Terroir</h3>
            <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Contrôlez les produits mis en ligne par tous vos vendeurs d&apos;ici. Modifiez, modérez ou supprimez les fiches défectueuses.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5">
            {products.map((prod) => (
              <div key={prod.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-all">
                <div>
                  <div className="flex items-start gap-3">
                    <img src={prod.imageUrl} alt={prod.name} className="w-14 h-14 object-cover rounded-xl shrink-0 bg-slate-100 border border-slate-200" />
                    
                    <div className="space-y-1">
                      <span className="text-[8px] bg-slate-900 text-white font-black uppercase px-2 py-0.5 rounded-sm">
                        {prod.category}
                      </span>
                      <h4 className="font-extrabold text-slate-800 text-xs leading-snug line-clamp-2">{prod.name}</h4>
                      <p className="text-[10px] text-emerald-700 leading-none block font-semibold">Récolté par : {prod.producer}</p>
                    </div>
                  </div>

                  <p className="text-slate-500 text-[11px] leading-relaxed line-clamp-2 mt-3 font-semibold">
                    {prod.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-slate-400 font-bold uppercase leading-none block">Tarification</span>
                    <span className="text-xs font-black text-slate-900 block">{prod.price.toLocaleString('fr-FR')} FCFA / {prod.unit}</span>
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[10px] text-slate-400 font-bold uppercase leading-none block">États</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-lg ${prod.stock > 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800 font-extrabold'}`}>
                      {prod.stock > 0 ? `${prod.stock} en stock` : 'Rupture'}
                    </span>
                  </div>

                  <button
                    onClick={() =>
                      setConfirmModal({
                        title: 'Supprimer ce produit du catalogue ?',
                        message: `Voulez-vous supprimer définitivement "${prod.name}" du marché global ?`,
                        confirmLabel: 'Supprimer',
                        onConfirm: () => onDeleteProductGlobal(prod.id)
                      })
                    }
                    type="button"
                    className="bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 hover:text-red-700 font-extrabold text-[10px] p-2 rounded-lg cursor-pointer transition-all shrink-0"
                    title="Supprimer définitivement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: SYSTEM CONSOLE LOGS & ANNOUNCEMENT BROADCASTER */}
      {adminTab === 'console' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Broadcaster form (5 Columns) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 p-5 rounded-3xl space-y-4 shadow-xs">
              <div className="flex items-center gap-1 text-slate-800 font-extrabold text-xs">
                <Megaphone className="w-4 h-4 text-slate-500 fill-slate-100 shrink-0" />
                <span>Annonces Générales & Alerte Météo</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
                Rédigez une annonce d&apos;exploitation agricole à diffuser instantanément dans les consoles et les flux système.
              </p>

              <form onSubmit={handleBroadcastAnnouncement} className="space-y-3">
                <textarea
                  required
                  rows={3}
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  placeholder="Ex : Gelé printanière ce matin à Grigny. Livraison de pommes possiblement décalée de 1h !"
                  className="w-full bg-slate-50 border border-slate-200 p-3 rounded-2xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white resize-none"
                />

                {announcementSuccess && (
                  <div className="bg-emerald-50 border border-emerald-100 p-2.5 rounded-xl text-[10px] text-emerald-800 font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Diffusion envoyée avec succès !
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs py-2.5 rounded-xl transition-all cursor-pointer shadow-xs flex items-center justify-center gap-2"
                >
                  <Megaphone className="w-4 h-4 shrink-0" /> Publier dans le journal système
                </button>
              </form>
            </div>

            {/* Real Server Health Indicators */}
            <div className="bg-white border border-slate-200 p-5 rounded-3xl shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-800 font-extrabold text-xs">
                  <Activity className="w-4 h-4 text-emerald-500 shrink-0" /> État du serveur
                </div>
                <button
                  type="button"
                  onClick={fetchServerHealth}
                  disabled={healthLoading}
                  className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${healthLoading ? 'animate-spin' : ''}`} /> Tester
                </button>
              </div>
              
              <div className="space-y-3 font-semibold">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-500">API Express (/api/health)</span>
                  {healthMetrics?.error ? (
                    <span className="text-rose-600 font-extrabold">🔴 Hors ligne</span>
                  ) : healthMetrics ? (
                    <span className="text-emerald-600 font-extrabold">🟢 En ligne ({healthMetrics.latencyMs} ms)</span>
                  ) : (
                    <span className="text-slate-400 font-bold">Vérification...</span>
                  )}
                </div>
                
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-500">Base de données</span>
                  <span className="text-slate-800 font-bold">
                    {healthMetrics?.dbEngine || 'SQLite (libSQL)'}{' '}
                    {healthMetrics && (healthMetrics.dbConnected ? '✓' : '✗')}
                  </span>
                </div>

                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-500">Disponibilité processus</span>
                  <span className="text-slate-800 font-mono font-bold">
                    {healthMetrics?.uptimeSeconds !== undefined ? `${healthMetrics.uptimeSeconds} s` : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* DevConsole and System Logs Output (7 Columns) */}
          <div className="lg:col-span-7 bg-slate-950 text-slate-100 border border-slate-800 rounded-3xl p-5 shadow-lg flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-900 pb-3">
                <div className="flex items-center gap-2">
                  <Terminal className="text-indigo-400 w-4 h-4" />
                  <span className="font-mono text-xs font-black text-indigo-400">JOURNAL SYSTÈME / AUDIT</span>
                </div>
                <span className="font-mono text-[9px] text-slate-400 font-bold">
                  {systemLogs.length} entrée(s)
                </span>
              </div>

              {/* Logs display container */}
              <div className="font-mono text-[11px] h-96 overflow-y-auto space-y-2.5 pr-2 custom-scrollbar">
                {systemLogs.map((log, index) => (
                  <div key={index} className="flex gap-2 items-start border-b border-slate-900 pb-1.5 last:border-0">
                    <span className="text-indigo-500 font-black tracking-tighter shrink-0 select-none">[SYS-{index + 100}]</span>
                    <span className="text-slate-300 leading-relaxed font-semibold break-all">{log}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-900 pt-3 text-[9px] text-slate-500 flex items-center justify-between font-mono font-bold mt-4">
              <span>ROOT CONSOLE ENABLED APPROVED BY DEV</span>
              <span>BUFFER DE LOG COMPLET</span>
            </div>
          </div>

        </div>
      )}

      {/* SUBTAB 4: PLATFORM PARAMETERS */}
      {adminTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs">
            <h3 className="font-extrabold text-slate-900 text-sm">Paramètres de la Plateforme</h3>
            <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Modifiez les règles financières, les seuils de gratuité, les bonus de parrainage et le statut global du marché local.</p>
          </div>

          <form 
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const marketName = formData.get('marketName') as string || 'Terroir d\'Afrique';
              const freeDeliveryThreshold = Number(formData.get('freeDeliveryThreshold')) || 0;
              const baseDeliveryFee = Number(formData.get('baseDeliveryFee')) || 0;
              const referralRewardAmount = Number(formData.get('referralRewardAmount')) || 0;
              const minOrderAmount = Number(formData.get('minOrderAmount')) || 0;
              const defaultDepositPercentage = Number(formData.get('defaultDepositPercentage')) || 0;
              const isOrderingEnabled = formData.get('isOrderingEnabled') === 'true';

              onUpdateSettings({
                marketName,
                freeDeliveryThreshold,
                baseDeliveryFee,
                referralRewardAmount,
                minOrderAmount,
                defaultDepositPercentage,
                isOrderingEnabled,
                categories: localCategories
              });

              onSystemLogAdd(`PARAMÈTRES SYSTEME MIS À JOUR : "${marketName}", seuil gratuit: ${freeDeliveryThreshold.toLocaleString('fr-FR')} FCFA, frais: ${baseDeliveryFee.toLocaleString('fr-FR')} FCFA.`);
              setSettingsSavedBanner('Paramètres enregistrés en base SQLite.');
              setTimeout(() => setSettingsSavedBanner(''), 3000);
            }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {/* Left side parameters */}
            <div className="bg-white border border-slate-200 p-6 rounded-3xl space-y-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-slate-800 font-extrabold text-xs">
                <Coins className="w-4 h-4 text-slate-500 fill-slate-100 shrink-0" />
                <span>Régulations Financières (FCFA)</span>
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-1">
                  <label htmlFor="setting-marketName" className="text-slate-600 text-[10.5px] font-bold block">Nom Commercial de la Plateforme (En-tête)</label>
                  <input
                    type="text"
                    id="setting-marketName"
                    name="marketName"
                    defaultValue={settings.marketName || 'Terroir d\'Afrique'}
                    required
                    className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-freeDeliveryThreshold" className="text-slate-600 text-[10.5px] font-bold block">Seuil d&apos;Expédition Gratuite (FCFA)</label>
                  <input
                    type="number"
                    id="setting-freeDeliveryThreshold"
                    name="freeDeliveryThreshold"
                    defaultValue={settings.freeDeliveryThreshold}
                    min="0"
                    required
                    className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                  />
                  <span className="text-[10px] text-slate-400 font-semibold block leading-tight">Le panier du client doit dépasser ce montant pour annuler les frais de port.</span>
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-baseDeliveryFee" className="text-slate-600 text-[10.5px] font-bold block">Frais de Livraison Standard (FCFA)</label>
                  <input
                    type="number"
                    id="setting-baseDeliveryFee"
                    name="baseDeliveryFee"
                    defaultValue={settings.baseDeliveryFee}
                    min="0"
                    required
                    className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                  />
                  <span className="text-[10px] text-slate-400 font-semibold block leading-tight">Frais facturés pour toute commande sous le seuil d&apos;expédition gratuite.</span>
                </div>
              </div>
            </div>

            {/* Right side parameters */}
            <div className="bg-white border border-slate-200 p-6 rounded-3xl space-y-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-slate-800 font-extrabold text-xs">
                <Settings className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Règles Métier & Parrainage</span>
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-1">
                  <label htmlFor="setting-referralRewardAmount" className="text-slate-600 text-[10.5px] font-bold block">Crédit de Parrainage Offert (FCFA)</label>
                  <input
                    type="number"
                    id="setting-referralRewardAmount"
                    name="referralRewardAmount"
                    defaultValue={settings.referralRewardAmount}
                    min="0"
                    required
                    className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                  />
                  <span className="text-[10px] text-slate-400 font-semibold block leading-tight">Montant versé au parrain et au filleul lors de l&apos;activation d&apos;un code.</span>
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-minOrderAmount" className="text-slate-600 text-[10.5px] font-bold block">Panier Minimum de Commande (FCFA)</label>
                  <input
                    type="number"
                    id="setting-minOrderAmount"
                    name="minOrderAmount"
                    defaultValue={settings.minOrderAmount}
                    min="0"
                    required
                    className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                  />
                  <span className="text-[10px] text-slate-400 font-semibold block leading-tight">La valeur brute des produits requis pour autoriser le bouton Commander (0 pour aucun).</span>
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-defaultDepositPercentage" className="text-slate-600 text-[10.5px] font-bold block">Acompte d&apos;Anti-annulation par Défaut (%)</label>
                  <input
                    type="number"
                    id="setting-defaultDepositPercentage"
                    name="defaultDepositPercentage"
                    defaultValue={settings.defaultDepositPercentage}
                    min="0"
                    max="100"
                    required
                    className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white"
                  />
                  <span className="text-[10px] text-slate-400 font-semibold block leading-tight">Taux d&apos;acompte obligatoire appliqué aux produits pour lesquels aucun acompte spécifique n&apos;est défini (0 à 100).</span>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <span className="text-slate-600 text-[10.5px] font-bold block">Statut du Système de Commande</span>
                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 text-xs">
                      <input
                        type="radio"
                        name="isOrderingEnabled"
                        value="true"
                        defaultChecked={settings.isOrderingEnabled === true}
                        className="text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5 bg-slate-50"
                      />
                      Active (Prise en charge des paniers)
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 text-xs">
                      <input
                        type="radio"
                        name="isOrderingEnabled"
                        value="false"
                        defaultChecked={settings.isOrderingEnabled === false}
                        className="text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5 bg-slate-50"
                      />
                      Suspendu (Fermeture temporaire)
                    </label>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 hover:scale-[1.01] text-white font-extrabold text-xs px-6 py-3 rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" /> Appliquer à la Plateforme
                </button>
              </div>
            </div>

            {/* Category Management Block (Spans 2 columns) */}
            <div className="bg-white border border-slate-200 p-6 rounded-3xl space-y-4 shadow-xs md:col-span-2">
              <div className="flex items-center gap-1.5 text-slate-800 font-extrabold text-xs">
                <Package className="w-4 h-4 text-emerald-600 shrink-0 animate-bounce" />
                <span className="text-slate-900 font-extrabold text-sm">Gestion des Catégories de Produits</span>
              </div>
              <p className="text-[11px] text-slate-400 font-semibold leading-relaxed">
                Ajoutez de nouvelles catégories personnalisées pour structurer le marché. Les vendeurs verront ces catégories s&apos;ajouter instantanément lors de la modification ou de l&apos;ajout d&apos;articles.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                {/* Add Category Form Inside */}
                <div className="space-y-2 md:col-span-1">
                  <label htmlFor="setting-new-category-name" className="text-slate-600 text-[10.5px] font-bold block">Créer une Catégorie</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      id="setting-new-category-name"
                      placeholder="Ex: Produits Laitiers"
                      value={newCatInput}
                      onChange={(e) => setNewCatInput(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = newCatInput.trim();
                        if (!trimmed) return;
                        if (trimmed.toLowerCase() === 'tous') {
                          if (onNotify) onNotify('Nom réservé', "Le mot 'Tous' est réservé au système.", 'alert');
                          return;
                        }
                        if (localCategories.includes(trimmed)) {
                          if (onNotify) onNotify('Doublon', 'Cette catégorie existe déjà.', 'alert');
                          return;
                        }
                        setLocalCategories(prev => [...prev, trimmed]);
                        setNewCatInput('');
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-4 py-2 rounded-xl transition-all cursor-pointer"
                    >
                      Ajouter
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400 block font-medium">Saisissez l&apos;intitulé puis cliquez sur Ajouter. N&apos;oubliez pas d&apos;enregistrer la plateforme ci-dessous ensuite.</span>
                  {settingsSavedBanner && (
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-[11px] font-bold">
                      ✓ {settingsSavedBanner}
                    </div>
                  )}
                </div>

                {/* List Categories with Delete option */}
                <div className="md:col-span-2 space-y-2">
                  <span className="text-slate-600 text-[10.5px] font-bold block">Catégories Actuellement Disponibles ({localCategories.length})</span>
                  <div className="flex flex-wrap gap-2 p-3 bg-slate-50 border border-slate-200/60 rounded-2xl">
                    {localCategories.map((cat, idx) => (
                      <div 
                        key={idx} 
                        className="bg-white border border-slate-200 rounded-xl pl-3 pr-2 py-1.5 flex items-center gap-2 shadow-2xs text-xs font-bold text-slate-700"
                      >
                        <span>{cat}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (localCategories.length <= 1) {
                              if (onNotify) onNotify('Action impossible', 'Vous devez conserver au moins 1 catégorie active.', 'alert');
                              return;
                            }
                            setConfirmModal({
                              title: `Supprimer la catégorie "${cat}" ?`,
                              message: 'Les produits associés ne seront pas détruits mais ne figureront plus dans cette catégorie.',
                              confirmLabel: 'Supprimer',
                              onConfirm: () => setLocalCategories(prev => prev.filter(x => x !== cat))
                            });
                          }}
                          className="text-slate-400 hover:text-red-500 rounded-full hover:bg-slate-100 p-0.5 transition-colors cursor-pointer"
                          title="Supprimer la catégorie"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* IN-APP MODALS (replacing browser alert/confirm/prompt) */}
      {docPreviewModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-[60] flex items-center justify-center p-4" onClick={() => setDocPreviewModal(null)}>
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 text-left" onClick={(e) => e.stopPropagation()}>
            <h4 className="font-black text-sm text-slate-900">{docPreviewModal.title}</h4>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono text-xs text-slate-700 break-all">
              {docPreviewModal.filename}
            </div>
            {docPreviewModal.dataUrl ? (
              docPreviewModal.dataUrl.startsWith('data:application/pdf') ? (
                <iframe
                  src={docPreviewModal.dataUrl}
                  title={docPreviewModal.title}
                  className="w-full h-64 rounded-xl border border-slate-200 bg-slate-50"
                />
              ) : (
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 flex items-center justify-center max-h-64">
                  <img
                    src={docPreviewModal.dataUrl}
                    alt={docPreviewModal.title}
                    className="max-h-64 w-auto object-contain"
                  />
                </div>
              )
            ) : (
              <p className="text-[11px] text-slate-500 font-medium">
                Nom du justificatif déclaré lors de l&apos;inscription (aucun aperçu binaire enregistré pour ce fichier).
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDocPreviewModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-black text-xs cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectionModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-[60] flex items-center justify-center p-4" onClick={() => setRejectionModal(null)}>
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 text-left" onClick={(e) => e.stopPropagation()}>
            <h4 className="font-black text-sm text-slate-900">
              Motif de rejet ({rejectionModal.docType === 'id' ? "Pièce d'identité" : 'Papiers véhicule'})
            </h4>
            <input
              type="text"
              value={rejectionModal.reason}
              onChange={(e) => setRejectionModal({ ...rejectionModal, reason: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
              placeholder="Saisissez le motif..."
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectionModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  const u = rejectionModal.user;
                  const reason = rejectionModal.reason.trim() || 'Document non conforme';
                  const dp = u.driverProfile || {
                    vehicleModel: 'Vélo Classique',
                    vehicleType: 'bike',
                    isApproved: false,
                    idVerified: false,
                    driverId: `DRV-${Math.random().toString(36).substring(3, 7).toUpperCase()}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`
                  };
                  const updatedDp = rejectionModal.docType === 'id'
                    ? { ...dp, idVerified: false, idRejectionReason: reason, isApproved: false }
                    : { ...dp, vehiclePaperVerified: false, vehiclePaperRejectionReason: reason, isApproved: false };
                  onUpdateUserRole(u.id, u.role, undefined, undefined, updatedDp);
                  onSystemLogAdd(`REJET REGLEMENTAIRE : ${rejectionModal.docType === 'id' ? 'Identité' : 'Papiers véhicule'} rejetés pour ${u.name}. Motif : "${reason}"`);
                  setRejectionModal(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer"
              >
                Confirmer le rejet
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-[60] flex items-center justify-center p-4" onClick={() => setConfirmModal(null)}>
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 space-y-4 text-left" onClick={(e) => e.stopPropagation()}>
            <h4 className="font-black text-sm text-slate-900">{confirmModal.title}</h4>
            <p className="text-xs text-slate-600 font-semibold leading-relaxed">{confirmModal.message}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmModal.onConfirm;
                  setConfirmModal(null);
                  fn();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer"
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
