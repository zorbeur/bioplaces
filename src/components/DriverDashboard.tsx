import React, { useState } from 'react';
import { 
  Bike, 
  MapPin, 
  CheckCircle2, 
  Phone, 
  User, 
  AlertTriangle, 
  ShieldCheck, 
  Fingerprint, 
  RefreshCw, 
  QrCode, 
  ScanLine, 
  Camera, 
  Compass, 
  FileCheck2, 
  Lock, 
  Mail, 
  Copy, 
  Check,
  MessageSquare,
  KeyRound
} from 'lucide-react';
import { Order, User as UserType } from '../types';
import { DeliveryLiveChat } from './DeliveryLiveChat';

interface DriverDashboardProps {
  currentUser: UserType;
  orders: Order[];
  onUpdateOrderStatus: (orderId: string, status: Order['status']) => void;
  onSystemLogAdd: (message: string) => void;
}

export function DriverDashboard({
  currentUser,
  orders,
  onUpdateOrderStatus,
  onSystemLogAdd
}: DriverDashboardProps) {
  const dp = currentUser.driverProfile;
  const [copied, setCopied] = useState<boolean>(false);
  const [scanModalOrder, setScanModalOrder] = useState<Order | null>(null);
  const [chatModalOrder, setChatModalOrder] = useState<Order | null>(null);
  const [scanInputCode, setScanInputCode] = useState<string>('');
  const [scanError, setScanError] = useState<string>('');
  const [scanSuccess, setScanSuccess] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);

  if (!dp) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto text-red-600">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h3 className="font-extrabold text-slate-800 text-lg">Profil Livreur Invalide</h3>
        <p className="text-sm text-slate-500 font-semibold leading-relaxed">
          Votre compte de membre n&apos;est pas associé à un profil de coursier. Veuillez vous déconnecter et vous réinscrire en optant pour le rôle &quot;Livreur&quot;.
        </p>
      </div>
    );
  }

  // Find all orders assigned to this driver (plus unassigned preparing orders if approved)
  const assignedOrders = orders.filter(
    o => o.assignedDriverId === dp.driverId || (!o.assignedDriverId && o.status === 'preparing' && dp.isApproved)
  );
  const activeDeliveries = assignedOrders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled');
  const completedDeliveries = assignedOrders.filter(o => o.status === 'delivered');

  const handleCopyId = () => {
    navigator.clipboard.writeText(dp.driverId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Run the QR check
  const handleVerifyQRCode = (order: Order, enteredCode: string) => {
    setScanError('');
    setScanSuccess(false);

    const codeToVerify = enteredCode.trim().toUpperCase();
    const correctCode = `TERROIR-QR-${order.id.slice(-6).toUpperCase()}`;

    if (codeToVerify === correctCode || codeToVerify === order.id.toUpperCase() || codeToVerify.includes(order.id.slice(-6).toUpperCase())) {
      setScanSuccess(true);
      onSystemLogAdd(`SCAN QR CODE VALIDÉ : Code lu correct pour la commande #${order.id.slice(-6).toUpperCase()}.`);
      
      setTimeout(() => {
        onUpdateOrderStatus(order.id, 'delivered');
        setScanModalOrder(null);
        setScanInputCode('');
        setScanSuccess(false);
      }, 1500);
    } else {
      setScanError('Code QR invalide ou signature de clé incorrecte pour ce colis.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-4 animate-fade-in text-left">
      
      {/* Driver Identity Card & Approval State Header */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-4">
            <img 
              src={currentUser.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${currentUser.name}`}
              alt={currentUser.name} 
              className="w-14 h-14 rounded-full border-2 border-emerald-500 bg-white"
            />
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-black tracking-tight">{currentUser.name}</h2>
                <span className="bg-emerald-600 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-md tracking-wider">
                  Coursier Partenaire
                </span>
                <span className="bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md tracking-wider flex items-center gap-1 shadow-2xs select-none">
                  ⭐ Score: {currentUser.score || 0} pts
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-none">Inscrit depuis le {new Date(currentUser.joinedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
          </div>

          {/* Unique code box */}
          <div className="bg-white/10 p-3.5 rounded-2xl border border-white/10 flex items-center gap-3 w-full md:w-auto">
            <div className="text-left">
              <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Votre ID unique transmissible</span>
              <span className="block text-sm font-mono font-black text-emerald-400 mt-1">{dp.driverId}</span>
            </div>
            <button
              type="button"
              onClick={handleCopyId}
              className="bg-white/15 hover:bg-white/20 active:scale-95 text-white p-2 rounded-xl border border-white/10 transition-all cursor-pointer font-sans"
              title="Copier l'identifiant pour le communiquer aux vendeurs"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Dashboard Profile details */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 bg-slate-50/50 border-t border-slate-100">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide block">Véhicule Enregistré</span>
            <div className="flex items-center gap-2 mt-1">
              <Bike className="w-4 h-4 text-slate-600" />
              <span className="text-xs font-extrabold text-slate-800 capitalize">
                {dp.vehicleType === 'cargo_bike' ? '🚲 Vélo Cargo Électrique' : dp.vehicleType === 'bike' ? '🚴 Vélo Musculaire' : dp.vehicleType === 'scooter' ? '🛵 Scooter Moderne' : '🚐 Camionnette'}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 block font-semibold pl-6">{dp.vehicleModel} • {dp.vehiclePlate || 'N/A'}</span>
          </div>

          <div className="space-y-2.5">
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wide block">Pièces Jointes Validées</span>
            
            {/* 1. ASSURANCE */}
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-800 leading-none">
                <FileCheck2 className={`w-4 h-4 shrink-0 ${dp.vehiclePaperVerified ? 'text-emerald-600' : dp.vehiclePaperRejectionReason ? 'text-rose-500' : 'text-slate-400'}`} />
                <span className="truncate">Assurance : <code className="text-[10px] text-slate-500 font-mono">{dp.vehiclePaperName}</code></span>
                {dp.vehiclePaperVerified ? (
                  <span className="text-[8px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-black uppercase shrink-0">Valide</span>
                ) : dp.vehiclePaperRejectionReason ? (
                  <span className="text-[8px] text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded font-black uppercase shrink-0">Inconforme</span>
                ) : (
                  <span className="text-[8px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-black uppercase shrink-0 animate-pulse">En cours</span>
                )}
              </div>
              {dp.vehiclePaperRejectionReason && (
                <p className="text-[10px] text-rose-600 italic font-medium pl-5 leading-normal">
                  ⚠️ Motif de rejet : &ldquo;{dp.vehiclePaperRejectionReason}&rdquo;
                </p>
              )}
            </div>

            {/* 2. IDENTITE */}
            <div className="space-y-0.5 pl-5">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-800 leading-none">
                <span className="truncate">Identité : <code className="text-[10px] text-slate-500 font-mono">{dp.identityDocName}</code></span>
                {dp.idVerified ? (
                  <span className="text-[8px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-black uppercase shrink-0">Valide</span>
                ) : dp.idRejectionReason ? (
                  <span className="text-[8px] text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded font-black uppercase shrink-0">Inconforme</span>
                ) : (
                  <span className="text-[8px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-black uppercase shrink-0 animate-pulse">En cours</span>
                )}
              </div>
              {dp.idRejectionReason && (
                <p className="text-[10px] text-rose-600 italic font-medium leading-normal mt-0.5">
                  ⚠️ Motif de rejet : &ldquo;{dp.idRejectionReason}&rdquo;
                </p>
              )}
            </div>
          </div>

          {/* Approval State */}
          <div className="bg-white border rounded-2xl p-4 space-y-3.5 flex flex-col justify-between">
            <div className="flex justify-between items-center text-xs">
              <span className="font-extrabold text-slate-700">Statut Agrément :</span>
              {dp.isApproved ? (
                <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase text-center flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" /> Profil Approuvé ✓
                </span>
              ) : (
                <span className="bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase text-center animate-pulse flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-amber-600" /> Attente d&apos;Instruction
                </span>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-500 font-semibold leading-relaxed">
              {dp.isApproved
                ? 'Votre dossier est validé par l’administration. Vous pouvez prendre en charge des livraisons.'
                : 'Seul un administrateur peut valider votre agrément après vérification de vos justificatifs.'}
            </div>
          </div>
        </div>
      </div>

      {/* Main Delivery Panel views */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Stats sidebar */}
        <div className="space-y-4 min-w-0">
          <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4.5">
            <h4 className="font-extrabold text-sm text-slate-900">Vos Statistiques de Transport</h4>
            
            <div className="grid grid-cols-2 gap-3 font-sans">
              <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl text-center">
                <span className="block text-2xl font-black text-slate-800">{activeDeliveries.length}</span>
                <span className="block text-[9px] text-slate-400 font-extrabold uppercase mt-0.5">En cours</span>
              </div>
              <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl text-center">
                <span className="block text-2xl font-black text-slate-800">{completedDeliveries.length}</span>
                <span className="block text-[9px] text-slate-400 font-extrabold uppercase mt-0.5">Livrées</span>
              </div>
            </div>

            {/* Sandbox details */}
            <div className="bg-emerald-50/40 border border-emerald-200/20 p-4 rounded-2xl space-y-2 text-[11px] text-emerald-900 leading-relaxed font-semibold">
              <span className="block font-black text-emerald-950 uppercase tracking-wider text-[10px]">💡 Guide du Livre d&apos;Or :</span>
              <p>
                Rapprochez-vous d&apos;un vendeur partenaire, communiquez-lui votre identifiant <strong>{dp.driverId}</strong> pour être affecté à une commande locale. Dès que le vendeur la débloque, elle s&apos;affiche ci-contre !
              </p>
            </div>
          </div>
        </div>

        {/* Right Active / Assigned Deliveries workspace */}
        <div className="lg:col-span-2 space-y-4.5 min-w-0">
          <div className="bg-white border border-slate-200 p-4 rounded-3xl shadow-xs flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Compass className="w-5 h-5 text-indigo-500 shrink-0" />
              Feuille de Route &amp; Livraisons Actives ({activeDeliveries.length})
            </h3>
            <span className="text-[10px] font-black uppercase px-2.5 py-1 bg-amber-500/10 text-amber-800 rounded-full shrink-0">
              Livraison Éco-Locale
            </span>
          </div>

          {!dp.isApproved && (
            <div className="bg-amber-50 border border-amber-200/50 p-4.5 rounded-3xl space-y-2">
              <h5 className="font-extrabold text-amber-950 text-xs flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" /> Dossier non approuvé
              </h5>
              <p className="text-[11px] text-amber-800 leading-relaxed font-semibold">
                Votre profil de coursier est actuellement en cours de vérification par TerroirEtClic. Afin d&apos;assurer la sécurité de nos producteurs et de nos acheteurs, vous ne pourrez pas modifier le statut des commandes ou procéder aux remises de colis tant que votre agrément n&apos;aura pas été validé.
              </p>
            </div>
          )}

          {activeDeliveries.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-4 shadow-xs">
              <div className="bg-slate-50 w-16 h-16 rounded-full mx-auto flex items-center justify-center text-slate-300">
                <Compass className="w-8 h-8 text-indigo-400" />
              </div>
              <div className="max-w-md mx-auto space-y-2">
                <h4 className="font-extrabold text-slate-800 text-sm">Aucun colis à livrer actuellement</h4>
                <p className="text-xs text-slate-500 leading-relaxed font-medium">
                  Votre feuille de route est vide. Lorsqu&apos;un producteur maraîcher vous affectera une commande prête pour expédition locale, elle s&apos;affichera en temps réel ici avec toutes les coordonnées géographiques du client !
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4.5">
              {activeDeliveries.map((order) => {
                const statusLabels = {
                  pending: { label: 'En attente du vendeur', bg: 'bg-slate-100 text-slate-700' },
                  preparing: { label: 'Préparation maraîchère...', bg: 'bg-amber-50 text-amber-800 border-amber-200' },
                  delivering: { label: 'En Route !', bg: 'bg-indigo-50 text-indigo-800 border-indigo-200 animate-pulse' },
                  delivered: { label: 'Livré', bg: 'bg-emerald-50 text-emerald-800' }
                };
                const currentSt = statusLabels[order.status] || statusLabels.pending;

                return (
                  <div key={order.id} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between">
                    <div className="p-5 space-y-4.5">
                      
                      {/* Order main reference header */}
                      <div className="flex justify-between items-start gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-black text-slate-800">
                              #COLIS-{order.id.slice(-6).toUpperCase()}
                            </span>
                            <span className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-md border ${currentSt.bg}`}>
                              {currentSt.label}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-semibold block">Créé le {new Date(order.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        
                        <div className="text-right">
                          <span className="block text-[9px] text-slate-400 font-bold uppercase tracking-wider">Panier Total</span>
                          <span className="block text-indigo-700 font-black text-sm pr-0.5 font-mono">{order.total.toLocaleString('fr-FR')} FCFA</span>
                        </div>
                      </div>

                      {/* Buyer Address & Map locator elements */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-3.5 border-t border-slate-100 font-sans">
                        <div className="space-y-2.5">
                          <span className="font-mono text-[9px] font-black text-slate-400 block uppercase tracking-wider">Destinataire</span>
                          <div className="space-y-1.5 font-semibold text-xs text-slate-800">
                            <p className="flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {order.clientName}
                            </p>
                            <p className="flex items-center gap-1.5 text-slate-500">
                              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {order.clientPhone}
                            </p>
                            <p className="flex items-start gap-1.5 text-slate-500 leading-relaxed text-[11.5px]">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" /> {order.deliveryAddress}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5 bg-slate-50 border border-slate-100 p-3.5 rounded-2xl">
                          <span className="font-mono text-[9px] font-black text-slate-400 block uppercase tracking-wider">Instructions client</span>
                          <p className="text-[11px] text-slate-600 font-semibold leading-relaxed">
                            {order.notes || 'Aucune consigne particulière spécifiée par l\'acheteur régulier.'}
                          </p>
                        </div>
                      </div>

                      {/* Financial Checklist (Prepayment or Deposit Verification) */}
                      <div className="p-3 bg-indigo-50/40 border border-indigo-100/50 rounded-xl flex items-center justify-between text-xs font-semibold text-indigo-900">
                        <span className="flex items-center gap-1.5">
                          🎁 Sûreté de réservation locale :
                        </span>
                        <span>
                          {order.depositRequiredAmount && order.depositRequiredAmount > 0 ? (
                            order.depositPaid ? (
                              <strong className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[10px]">Acompte Direct Payé ✓ ({order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA)</strong>
                            ) : (
                              <strong className="text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded text-[10px]">Acompte Suspendu ⚠️</strong>
                            )
                          ) : (
                            <strong className="text-slate-500 font-bold">Inutile (Zéro acompte)</strong>
                          )}
                        </span>
                      </div>

                    </div>

                    {/* Operational Triggers at card bottom */}
                    <div className="px-5 py-3 bg-slate-50 border-t border-slate-100/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-sans">
                      <span className="text-[11px] text-slate-500 font-bold">
                        {order.status === 'preparing' ? 'Prêt à être cueilli/révélé par le producteur !' : order.status === 'delivering' ? 'Colis sous votre garde (transport en cours)' : 'En attente des actions de départ'}
                      </span>

                      <div className="flex flex-wrap gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => setChatModalOrder(order)}
                          className="px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white shadow-xs"
                        >
                          <MessageSquare className="w-4 h-4 text-emerald-400" />
                          <span>Consignes &amp; Chat Live</span>
                          <span className="text-[9px] bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 px-1.5 py-0.5 rounded-full font-mono">
                            WS
                          </span>
                        </button>

                        {order.status === 'preparing' && (
                          <button
                            type="button"
                            disabled={!dp.isApproved}
                            onClick={() => onUpdateOrderStatus(order.id, 'delivering')}
                            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                              !dp.isApproved
                                ? 'bg-slate-200 text-slate-400 border border-slate-200 cursor-not-allowed'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                            }`}
                          >
                            🚴 Commencer la livraison
                          </button>
                        )}

                        {order.status === 'delivering' && (
                          <button
                            type="button"
                            disabled={!dp.isApproved}
                            onClick={() => {
                              setScanModalOrder(order);
                              setScanInputCode('');
                              setScanError('');
                              setScanSuccess(false);
                              setIsScanning(false);
                            }}
                            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                              !dp.isApproved
                                ? 'bg-slate-200 text-slate-400 border border-slate-200 cursor-not-allowed'
                                : 'bg-indigo-600 hover:bg-indigo-600 text-white shadow-xs animate-pulse'
                            }`}
                          >
                            <QrCode className="w-4 h-4" /> Remettre colis avec QR Code
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* QR CODE SCANNER MODAL SIMULATOR */}
      {scanModalOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl max-w-md w-full p-5 text-center space-y-5 animate-slide-up select-none">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div className="text-left">
                <span className="text-[10px] uppercase font-black text-slate-400 font-mono">Simulateur de validation</span>
                <h4 className="font-extrabold text-sm text-slate-900">Commande #COLIS-{scanModalOrder.id.slice(-6).toUpperCase()}</h4>
              </div>
              <button
                type="button"
                onClick={() => setScanModalOrder(null)}
                className="text-slate-400 hover:text-slate-700 transition-colors p-1 rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* QR Viewfinder simulator banner */}
            <div className="relative bg-slate-950 aspect-square rounded-2xl overflow-hidden border-4 border-dashed border-indigo-500/80 p-6 flex flex-col justify-between text-white">
              
              {/* Camera corner indicators */}
              <div className="absolute top-4 left-4 w-6 h-6 border-l-4 border-t-4 border-indigo-400 rounded-tl-sm"></div>
              <div className="absolute top-4 right-4 w-6 h-6 border-r-4 border-t-4 border-indigo-400 rounded-tr-sm"></div>
              <div className="absolute bottom-4 left-4 w-6 h-6 border-l-4 border-b-4 border-indigo-400 rounded-bl-sm"></div>
              <div className="absolute bottom-4 right-4 w-6 h-6 border-r-4 border-b-4 border-indigo-400 rounded-br-sm"></div>

              {/* Laser line effect */}
              {isScanning && !scanSuccess && (
                <div className="absolute left-0 right-0 h-1 bg-red-500 shadow-[0_0_12px_#ef4444] top-1/2 animate-bounce"></div>
              )}

              {/* Video Simulated frame */}
              <div className="flex-1 flex flex-col items-center justify-center space-y-4">
                {scanSuccess ? (
                  <div className="space-y-2 text-center animate-bounce">
                    <div className="w-16 h-16 rounded-full bg-emerald-500 mx-auto flex items-center justify-center">
                      <CheckCircle2 className="w-10 h-10 text-white" />
                    </div>
                    <span className="block font-black uppercase text-emerald-400 text-xs tracking-wider">QR Code Lu ✓</span>
                  </div>
                ) : isScanning ? (
                  <div className="space-y-2 text-center">
                    <Compass className="w-12 h-12 text-slate-300 animate-spin mx-auto" />
                    <span className="block text-xs text-slate-400 font-bold uppercase tracking-widest leading-none">Capture vidéo active...</span>
                  </div>
                ) : (
                  <div className="space-y-3 text-center">
                    <QrCode className="w-16 h-16 text-indigo-400 mx-auto animate-pulse" />
                    <p className="text-xs text-slate-400 font-semibold max-w-xs mx-auto leading-normal">
                      Veuillez scanner le QR Code affiché sur le récapitulatif de commande de l&apos;acheteur régulier.
                    </p>
                  </div>
                )}
              </div>

              {/* Bottom simulator stats */}
              <div className="z-10 text-[9.5px] font-mono text-slate-500 flex justify-between bg-black/60 p-2 rounded-xl border border-white/5 uppercase">
                <span>FPS: 30 • RESOLUTION: SECURE_QR</span>
                <span>STATE: {scanSuccess ? 'VALIDATED' : isScanning ? 'SCANNING' : 'STANDBY'}</span>
              </div>
            </div>

            {/* Manual QR confirmation */}
            <div className="space-y-4 pt-1 font-sans">
              {!scanSuccess && (
                <div className="space-y-1.5 text-left">
                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Saisie du code de remise client :</label>
                  <p className="text-[10px] text-slate-500 font-medium leading-normal">Demandez à l&apos;acheteur le code inscrit sur son e-ticket de commande (format <code>TERROIR-QR-XXXXXX</code>).</p>

                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      placeholder="Saisir TERROIR-QR-XXXXXX"
                      value={scanInputCode}
                      onChange={(e) => setScanInputCode(e.target.value)}
                      className="flex-1 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-mono font-bold uppercase focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleVerifyQRCode(scanModalOrder, scanInputCode)}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
                    >
                      Vérifier
                    </button>
                  </div>
                </div>
              )}

              {scanError && (
                <p className="p-2.5 bg-red-50 border border-red-100 rounded-xl text-[10.5px] font-bold text-red-700 leading-normal">
                  ⚠️ {scanError}
                </p>
              )}

              {scanSuccess && (
                <p className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-black text-emerald-800 leading-normal animate-pulse">
                  ✓ Signature correcte lue ! Enregistrement de la transaction et mise à jour du carnet...
                </p>
              )}
            </div>

          </div>
        </div>
      )}

      {/* WEBSOCKET LIVE CONSIGNES & MESSAGING MODAL */}
      {chatModalOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl max-w-xl w-full p-4 space-y-3 animate-slide-up">
            <div className="flex justify-between items-center px-1">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-700 shadow-xs">
                  <Bike className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <h3 className="font-extrabold text-sm text-slate-900">
                    Consignes en direct avec {chatModalOrder.clientName}
                  </h3>
                  <p className="text-[10px] text-slate-500 font-semibold">
                    Commande #{chatModalOrder.id.slice(-6).toUpperCase()} • {chatModalOrder.deliveryAddress}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatModalOrder(null)}
                className="text-slate-400 hover:text-slate-700 p-2 rounded-xl hover:bg-slate-100 transition-all cursor-pointer font-bold text-xs"
              >
                ✕ Fermer
              </button>
            </div>

            <div className="h-[480px] rounded-2xl overflow-hidden border border-slate-100 bg-slate-50">
              <DeliveryLiveChat
                order={chatModalOrder}
                currentUser={currentUser}
                viewerRole="driver"
                onClose={() => setChatModalOrder(null)}
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
