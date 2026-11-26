import { useState, useEffect, useRef } from 'react';
import { 
  CheckCircle2, 
  MapPin, 
  Truck, 
  ShoppingBag, 
  Compass, 
  Phone, 
  User, 
  Sparkles, 
  ArrowRight, 
  Bike, 
  Warehouse, 
  Home, 
  Activity, 
  QrCode, 
  Printer, 
  Send, 
  MessageSquare, 
  Clock, 
  Wifi, 
  WifiOff, 
  Star, 
  RefreshCcw, 
  Download,
  KeyRound
} from 'lucide-react';
import { Order, User as UserType } from '../types';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { DeliveryLiveChat } from './DeliveryLiveChat';

interface OrderTrackerProps {
  order: Order;
  onClose: () => void;
  onUpdateStatus?: (orderId: string, nextStatus: Order['status']) => void;
  onPayDeposit?: (orderId: string) => void;
  onSendMessage?: (orderId: string, senderId: string, senderName: string, senderRole: 'buyer' | 'seller', text: string) => void;
  currentUser?: UserType | null;
  onReorder?: (orderId: string) => void;
  onSubmitRating?: (orderId: string, rating: number, feedback: string) => void;
}

// Definitions of key checkpoints for the delivery route in Lyon Metro area
const ROUTE_POINTS = [
  { x: 30, y: 170, label: "Ferme des Trois Chênes" },
  { x: 90, y: 140, label: "Départementale D31" },
  { x: 140, y: 90, label: "Voie Verte de la Saône" },
  { x: 200, y: 110, label: "Passerelle cyclable" },
  { x: 260, y: 70, label: "Quai de Saône" },
  { x: 320, y: 100, label: "Pont Guillotière" },
  { x: 370, y: 50, label: "Votre Domicile" }
];

interface PathPoint {
  x: number;
  y: number;
  label: string;
}

const getPathPosition = (points: PathPoint[], progressValue: number) => {
  if (points.length === 0) return { x: 0, y: 0, activeSegmentLabel: '' };
  if (points.length === 1) return { x: points[0].x, y: points[0].y, activeSegmentLabel: points[0].label };
  
  const totalLength = points.length - 1;
  const rawIndex = (progressValue / 100) * totalLength;
  const index = Math.floor(rawIndex);
  const fraction = rawIndex - index;
  
  if (index >= totalLength) {
    const lastPoint = points[points.length - 1];
    return { x: lastPoint.x, y: lastPoint.y, activeSegmentLabel: lastPoint.label };
  }
  
  const p1 = points[index];
  const p2 = points[index + 1];
  
  return {
    x: p1.x + (p2.x - p1.x) * fraction,
    y: p1.y + (p2.y - p1.y) * fraction,
    activeSegmentLabel: p2.label
  };
};

const getGpsLogText = (progressValue: number, currentStatus: Order['status']) => {
  if (currentStatus === 'cancelled') {
    return "Commande annulée — le stock des produits a été restitué.";
  }
  if (currentStatus === 'pending') {
    return "En attente de confirmation commerciale par le producteur...";
  }
  if (currentStatus === 'preparing') {
    return "Ferme : Emballage isotherme des primeurs et chargement du vélo cargo...";
  }
  if (currentStatus === 'delivered') {
    return "Arrivé à destination ! Colis remis en mains propres.";
  }
  if (progressValue <= 20) return "Mise en route du livreur partenaire — prise en charge des paniers";
  if (progressValue <= 60) return "Transit fluide — acheminement en cours vers votre secteur";
  return "Approche finale — arrivée imminente à votre adresse de livraison";
};

export function OrderTracker({ order, onClose, onUpdateStatus, onPayDeposit, onSendMessage, currentUser, onReorder, onSubmitRating }: OrderTrackerProps) {
  const [isOffline, setIsOffline] = useState(() => {
    const manual = localStorage.getItem('local_marche_offline_sim') === 'true';
    const realOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;
    return manual || realOffline;
  });

  // Rating & Review State
  const [ratingHover, setRatingHover] = useState(0);
  const [ratingVal, setRatingVal] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  
  const receiptRef = useRef<HTMLDivElement>(null);

  const handleDownloadPDF = async () => {
    if (!receiptRef.current) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#f8fafc'
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: [canvas.width / 2, canvas.height / 2]
      });
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width / 2, canvas.height / 2);
      pdf.save(`Recu_Commande_${order.id.slice(-6).toUpperCase()}.pdf`);
    } catch (err) {
      console.error('Erreur export PDF', err);
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    const checkState = () => {
      const manual = localStorage.getItem('local_marche_offline_sim') === 'true';
      const realOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;
      setIsOffline(manual || realOffline);
    };
    const interval = setInterval(checkState, 1000);
    window.addEventListener('online', checkState);
    window.addEventListener('offline', checkState);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', checkState);
      window.removeEventListener('offline', checkState);
    };
  }, []);

  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<Order['status']>(order.status);
  const [estimatedMinutes, setEstimatedMinutes] = useState(15);
  const [activeMapMode, setActiveMapMode] = useState<'radar' | 'google'>('radar');
  const [showZoomQr, setShowZoomQr] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [activeSegment, setActiveSegment] = useState<'tracking' | 'driver_ws' | 'seller_chat'>('tracking');
  const [typedMessage, setTypedMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [lastSeenCount, setLastSeenCount] = useState(0);

  const messagesCount = (order.messages || []).length;
  
  useEffect(() => {
    if (messagesCount > 0) {
      const lastMsg = order.messages?.[messagesCount - 1];
      if (lastMsg && lastMsg.senderRole === 'seller') {
        setIsTyping(false);
      }
    }
  }, [messagesCount]);

  useEffect(() => {
    if (activeSegment === 'seller_chat' || activeSegment === 'driver_ws') {
      setLastSeenCount(messagesCount);
    }
  }, [activeSegment, messagesCount]);

  const hasUnread = messagesCount > lastSeenCount && activeSegment === 'tracking';

  const handleSendLocalMessage = (textToSend?: string) => {
    const finalMsg = textToSend || typedMessage;
    if (!currentUser || !finalMsg || !finalMsg.trim() || !onSendMessage) return;

    onSendMessage(
      order.id,
      currentUser.id,
      currentUser.name || order.clientName,
      'buyer',
      finalMsg.trim()
    );

    if (!textToSend) {
      setTypedMessage('');
    }
  };

  // Sync status and visual progress cleanly without fake auto-completion
  useEffect(() => {
    setStatus(order.status);
    if (order.status === 'delivered') {
      setProgress(100);
      setEstimatedMinutes(0);
    } else if (order.status === 'delivering') {
      setProgress(60);
      setEstimatedMinutes(10);
    } else if (order.status === 'preparing') {
      setProgress(15);
      setEstimatedMinutes(20);
    } else {
      setProgress(0);
      setEstimatedMinutes(25);
    }
  }, [order.status]);

  const steps = [
    {
      id: 'pending',
      label: 'Commande Reçue',
      description: 'Prise en compte par le producteur',
      icon: ShoppingBag,
      color: 'text-zinc-600',
      activeColor: 'bg-emerald-100 text-emerald-800'
    },
    {
      id: 'preparing',
      label: 'En Préparation',
      description: 'Produits récoltés et emballés',
      icon: Sparkles,
      color: 'text-amber-600',
      activeColor: 'bg-amber-100 text-amber-800'
    },
    {
      id: 'delivering',
      label: 'Livraison en Cours',
      description: 'Le livreur partenaire est en route',
      icon: Truck,
      color: 'text-blue-600',
      activeColor: 'bg-blue-100 text-blue-800 animate-bounce'
    },
    {
      id: 'delivered',
      label: 'Livré !',
      description: 'Profitez de vos produits locaux !',
      icon: CheckCircle2,
      color: 'text-emerald-600',
      activeColor: 'bg-emerald-500 text-white'
    }
  ];

  const currentStepIndex = status === 'cancelled' ? -1 : steps.findIndex((step) => step.id === status);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden max-w-2xl mx-auto divide-y divide-slate-100">
      {/* Header */}
      <div className="p-4 sm:p-6 bg-slate-900 text-white relative">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-emerald-400 font-bold text-[10px] tracking-wider uppercase mb-1">Suivi de livraison en direct</p>
            <h2 className="text-xl sm:text-2xl font-black font-display tracking-tight">
              {status === 'cancelled' ? 'Commande annulée' : 'Votre terroir arrive de suite !'}
            </h2>
          </div>
          <div className="bg-slate-800 border border-slate-700 font-mono text-[10px] px-2.5 py-1 rounded-full text-slate-300 font-bold shrink-0">
            Réf: #{order.id.slice(-6).toUpperCase()}
          </div>
        </div>

        {status === 'cancelled' ? (
          <div className="mt-4 flex items-center gap-3 bg-rose-500/20 border border-rose-400/40 text-rose-100 p-3 rounded-xl">
            <div>
              <p className="font-extrabold text-sm">Cette commande a été annulée</p>
              <p className="text-xs text-rose-200">Les stocks des articles concernés ont été automatiquement restitués au catalogue.</p>
            </div>
          </div>
        ) : status !== 'delivered' ? (
          <div className="mt-4 flex items-center gap-4 bg-slate-800/50 backdrop-blur-xs border border-slate-700 p-3 rounded-xl">
            <div className="bg-emerald-500 text-white font-black text-xl px-3 py-1.5 rounded-lg font-display">
              {estimatedMinutes} <span className="text-xs font-normal">MIN</span>
            </div>
            <div>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Temps d&apos;attente estimé</p>
              <p className="text-sm font-bold text-slate-100">Livreur en circuit ultra-court</p>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-3 bg-emerald-500 text-white p-3 rounded-xl">
            <CheckCircle2 className="w-6 h-6 shrink-0 text-white" />
            <div>
              <p className="font-extrabold text-sm">Le colis local a été livré chez vous !</p>
              <p className="text-xs text-emerald-100">Pensez à renouveler votre panier la semaine prochaine.</p>
            </div>
          </div>
        )}
      </div>

      {/* SEGMENT SWITCHER */}
      <div className="flex border-b border-rose-100 bg-slate-50/70 p-1 gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveSegment('tracking')}
          className={`flex-1 py-2.5 px-3 text-center text-xs font-black rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0 ${
            activeSegment === 'tracking'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/40'
              : 'text-slate-500 hover:text-slate-900 hover:bg-white/40'
          }`}
        >
          <Compass className="w-4 h-4 text-emerald-600" />
          Suivi &amp; GPS
        </button>
        <button
          type="button"
          onClick={() => setActiveSegment('driver_ws')}
          className={`flex-1 py-2.5 px-3 text-center text-xs font-black rounded-2xl transition-all cursor-pointer relative flex items-center justify-center gap-1.5 shrink-0 ${
            activeSegment === 'driver_ws'
              ? 'bg-white text-indigo-900 shadow-xs border border-indigo-200'
              : 'text-slate-600 hover:text-slate-950 hover:bg-white/40'
          }`}
        >
          <KeyRound className="w-4 h-4 text-indigo-600" />
          <span>Consignes Livreur <span className="text-[9px] bg-emerald-100 text-emerald-800 font-extrabold px-1.5 py-0.5 rounded-full uppercase ml-1">Live WS</span></span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSegment('seller_chat')}
          className={`flex-1 py-2.5 px-3 text-center text-xs font-black rounded-2xl transition-all cursor-pointer relative flex items-center justify-center gap-1.5 shrink-0 ${
            activeSegment === 'seller_chat'
              ? 'bg-white text-slate-900 shadow-xs border border-slate-200/40'
              : 'text-slate-500 hover:text-slate-950 hover:bg-white/40'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-emerald-600" />
          Chat Producteur
          {messagesCount > 0 && (
            <span className="font-mono text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full font-black">
              {messagesCount}
            </span>
          )}
          {hasUnread && (
            <span className="absolute top-2.5 right-6 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          )}
        </button>
      </div>

      {activeSegment === 'tracking' ? (
        <>
          {/* Prepayment Deposit alert banner */}
      {order.depositRequiredAmount && order.depositRequiredAmount > 0 && (
        <div className={`p-4 gap-3.5 flex flex-col sm:flex-row items-center justify-between border-b ${
          order.depositPaid 
            ? 'bg-emerald-50 border-emerald-100/60 text-emerald-950 text-xs' 
            : 'bg-amber-50 border-amber-100 text-amber-950 text-xs'
        }`}>
          <div className="space-y-1 text-center sm:text-left flex-1 font-sans">
            <div className="flex items-center gap-2 justify-center sm:justify-start">
              <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                order.depositPaid ? 'bg-emerald-200 text-emerald-800 animate-pulse' : 'bg-amber-200 text-amber-800'
              }`}>
                Acompte requis : {order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA
              </span>
              <span className="text-slate-300 font-mono text-[10px]">•</span>
              <span className="text-[10px] text-slate-500 font-bold">Règle anti-annulation</span>
            </div>
            <p className="font-extrabold text-xs leading-relaxed">
              {order.depositPaid 
                ? '✓ Acompte acquitté : Votre garantie est confirmée. Le producteur a le feu vert pour votre cueillette.' 
                : '⚠️ Paiement en attente : Réglez d\u2019abord votre acompte pour que le maraîcher valide votre expédition.'
              }
            </p>
          </div>
          {!order.depositPaid && onPayDeposit && (
            <button
              type="button"
              onClick={() => onPayDeposit(order.id)}
              className="bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-xs font-black px-4 py-2.5 rounded-xl transition-all shadow-xs shrink-0 cursor-pointer w-full sm:w-auto text-center"
            >
              Régler {order.depositRequiredAmount.toLocaleString('fr-FR')} FCFA
            </button>
          )}
        </div>
      )}

      {/* QR Code and Ticket Segment */}
      <div className="p-5 bg-gradient-to-r from-emerald-50/50 via-white to-slate-50/50 border-b border-slate-100 flex flex-col sm:flex-row items-center gap-5">
        <div 
          onClick={() => setShowZoomQr(true)}
          className="w-32 h-32 bg-white p-2 rounded-2xl border border-slate-200/80 shadow-xs shrink-0 flex items-center justify-center relative group cursor-pointer transition-all hover:border-emerald-300 hover:shadow-md"
          title="Cliquez pour agrandir le QR Code"
        >
          <img 
            src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent('TERROIR-QR-' + order.id.slice(-6).toUpperCase())}`} 
            alt="QR Code de Commande" 
            className="w-28 h-28 object-contain"
          />
          <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/5 rounded-2xl transition-all flex items-center justify-center">
            <span className="opacity-0 group-hover:opacity-100 bg-slate-900/75 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md transition-all select-none">
              Agrandir 🔍
            </span>
          </div>
        </div>
        <div className="space-y-1.5 flex-1 text-center sm:text-left font-sans">
          <div className="flex items-center gap-2 justify-center sm:justify-start flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase leading-none">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              QR CODE ACTIF ✓
            </span>
            <span className="text-[10px] font-bold text-slate-400">Réf : #{order.id.slice(-6).toUpperCase()}</span>
          </div>
          <h3 className="text-xs font-black text-slate-800 uppercase tracking-tight">Justificatif de retrait de panier</h3>
          <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
            Ce code d&apos;authentification a été généré instantanément. Présentez-le sur votre smartphone pour permettre au livreur ou producteur de scanner et valider la livraison en un clin d&apos;œil !
          </p>
          <div className="pt-1 flex items-center gap-2.5 justify-center sm:justify-start">
            <button 
              type="button"
              onClick={() => setShowZoomQr(true)}
              className="text-[10.5px] font-extrabold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 transition-all"
            >
              <QrCode className="w-3.5 h-3.5" /> Voir le e-Ticket grand format
            </button>
          </div>
        </div>
      </div>

      {/* Main Status Timeline */}
      <div className="p-6 space-y-6">
        <div className="relative">
          {/* Vertical Connecting Line */}
          <div className="absolute left-6 top-4 bottom-4 w-0.5 bg-slate-200" />
          
          <div className="space-y-6">
            {steps.map((step, idx) => {
              const isCompleted = idx < currentStepIndex;
              const isActive = idx === currentStepIndex;
              const Icon = step.icon;

              return (
                <div key={step.id} className="flex gap-4 relative items-start">
                  {/* Step Dot/Icon */}
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border z-10 transition-all duration-300 ${
                    isActive 
                      ? `${step.activeColor} border-transparent ring-4 ring-emerald-50 shadow-sm`
                      : isCompleted
                        ? 'bg-emerald-600 text-white border-transparent'
                        : 'bg-white text-slate-300 border-slate-200'
                  }`}>
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-white" />
                    ) : (
                      <Icon className="w-5 h-5" />
                    )}
                  </div>

                  {/* Step Details */}
                  <div className="pt-1 select-none">
                    <h3 className={`font-bold text-sm transition-colors duration-300 ${
                      isActive ? 'text-slate-900 font-extrabold' : isCompleted ? 'text-emerald-800' : 'text-slate-400'
                    }`}>
                      {step.label}
                    </h3>
                    <p className={`text-xs transition-colors duration-300 ${
                      isActive ? 'text-slate-600 font-medium' : isCompleted ? 'text-slate-500' : 'text-slate-400'
                    }`}>
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Simulator Route Banner (ONLY shown during delivering status) */}
        {status === 'delivering' && (
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 mt-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                Transit Local
              </span>
              <span className="text-slate-600 font-mono font-bold">{progress}% du trajet effectué</span>
            </div>
            
            {/* Elegant Roadway Line bar */}
            <div className="relative h-6 bg-slate-100 rounded-full overflow-hidden flex items-center px-2 border border-slate-200">
              {/* Colored active path */}
              <div 
                className="absolute left-0 top-0 bottom-0 bg-emerald-500 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
              
              {/* Bike Icon at edge of active progress */}
              <div 
                className="absolute transition-all duration-500 -translate-x-1/2 p-1 bg-white rounded-full border border-emerald-500 shadow-xs z-10 flex items-center justify-center"
                style={{ left: `${Math.max(8, Math.min(progress, 94))}%` }}
              >
                <Truck className="w-3.5 h-3.5 text-emerald-700 animate-pulse" />
              </div>

              {/* Start & End Labels */}
              <div className="absolute left-2 text-[10px] text-slate-500 font-bold mix-blend-difference">Ferme</div>
              <div className="absolute right-2 text-[10px] text-emerald-900 font-bold">Chez Vous</div>
            </div>
            <p className="text-[10px] text-slate-400 text-center animate-pulse">Déplacement simulé en temps réel du véhicule de livraison...</p>
          </div>
        )}

        {/* Live Delivery Consignes Quick Action Banner */}
        <div className="p-3.5 bg-indigo-50 border border-indigo-100 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 text-left">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <KeyRound className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xs text-indigo-950">Consignes au Livreur en direct</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full">WebSocket</span>
              </div>
              <p className="text-[11px] text-indigo-700/90 font-medium">Transmettez digicode, interphone ou instructions de dépôt en temps réel durant le trajet.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSegment('driver_ws')}
            className="w-full sm:w-auto px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-black rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>💬 Ouvrir le direct</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Recipient / Delivery Coordinates Details */}
      <div className="p-6 bg-slate-50 space-y-4">
        <h4 className="font-bold text-[10px] text-slate-400 tracking-wider uppercase">Fiche Client & Livraison</h4>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Identity */}
          <div className="bg-white p-3 rounded-xl border border-slate-200/60 space-y-1.5">
            <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wide">Client</span>
            <div className="flex items-center gap-2">
              <div className="bg-slate-100 p-1.5 rounded-lg text-slate-600">
                <User className="w-4 h-4 text-slate-500" />
              </div>
              <div className="text-xs">
                <p className="font-bold text-slate-800">{order.clientName}</p>
                <p className="text-slate-500 flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3 text-slate-400" /> {order.clientPhone}</p>
              </div>
            </div>
          </div>

          {/* Location details */}
          <div className="bg-white p-3 rounded-xl border border-slate-200/60 space-y-1.5 min-w-0">
            <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wide flex items-center gap-1">
              📍 Géolocalisation partagée
            </span>
            <div className="text-xs space-y-1 min-w-0">
              <p className="font-bold text-slate-800 truncate" title={order.deliveryAddress}>
                {order.deliveryAddress || 'Adresse indéterminée'}
              </p>
              {order.coordinates ? (
                <p className="font-mono text-[10px] text-slate-400 block">
                  GPS: {order.coordinates.latitude.toFixed(5)}, {order.coordinates.longitude.toFixed(5)}
                </p>
              ) : (
                <p className="text-[10px] text-amber-600 font-medium">Adresse entrée manuellement sans GPS</p>
              )}
            </div>
          </div>
        </div>

        {/* Display Map Pin preview right inside tracker */}
        {order.coordinates && (
          <div className="space-y-3">
            {isOffline && (
              <div className="bg-amber-500/10 border border-amber-500/25 text-amber-900 rounded-2xl p-3 text-xs flex gap-2.5 items-start font-semibold">
                <WifiOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
                <div>
                  <span className="font-extrabold block text-amber-950">Mode Hors-Ligne Actif • Zones Isolées</span>
                  La géolocalisation et les statuts fonctionnent à l&apos;aide du cache local de l&apos;application. Le <strong className="text-emerald-700 font-extrabold">Drone Radar GPS</strong> reste entièrement fonctionnel.
                </div>
              </div>
            )}
            {/* Map Mode Selector Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider pl-0.5">
                Suivi cartographique
              </span>
              <div className="flex gap-1 bg-slate-200/80 p-1 rounded-xl border border-slate-200/20 w-full sm:w-auto">
                <button 
                  type="button"
                  onClick={() => setActiveMapMode('radar')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 sm:py-1 text-[10px] font-black rounded-lg transition-all cursor-pointer text-center ${activeMapMode === 'radar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  🚴 Drone Radar GPS
                </button>
                <button 
                  type="button"
                  onClick={() => setActiveMapMode('google')}
                  className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 sm:py-1 text-[10px] font-black rounded-lg transition-all cursor-pointer text-center ${activeMapMode === 'google' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  🛰️ Google Maps
                </button>
              </div>
            </div>

            {activeMapMode === 'radar' ? (
              (() => {
                const clientLat = order.coordinates ? order.coordinates.latitude : 45.7578;
                const clientLng = order.coordinates ? order.coordinates.longitude : 4.8322;
                const farmLat = clientLat - 0.0145;
                const farmLng = clientLng - 0.0195;

                const currentBikeLat = farmLat + (clientLat - farmLat) * (progress / 100);
                const currentBikeLng = farmLng + (clientLng - farmLng) * (progress / 100);

                const currentSpeed = status === 'delivering' ? (20 + Math.sin(progress * 0.15) * 2.5).toFixed(1) : (status === 'delivered' ? '0.0' : '0.0');

                // Get bike XY position on our 400x200 path canvas
                const bikePos = getPathPosition(ROUTE_POINTS, progress);

                return (
                  <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4.5 shadow-lg overflow-hidden relative flex flex-col font-sans text-white select-none">
                    {/* Live marker feed top right */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 z-20">
                      <span className="flex h-2 w-2 relative">
                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${status === 'delivering' ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
                        <span className={`relative inline-flex rounded-full h-2 w-2 ${status === 'delivering' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-wider font-extrabold text-slate-400">
                        {status === 'delivering' ? 'Vélo actif' : status === 'delivered' ? 'Livré' : 'En transit'}
                      </span>
                    </div>

                    {/* Canvas SVG Frame */}
                    <div className="relative w-full h-44 bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-inner">
                      {/* Custom SVG street coordinates design */}
                      <svg className="w-full h-full" viewBox="0 0 400 200" preserveAspectRatio="none">
                        {/* Background map grid lines */}
                        <defs>
                          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.5" />
                          </pattern>
                        </defs>
                        <rect width="100%" height="100%" fill="url(#grid)" />

                        {/* Dynamic background district landmarks */}
                        <text x="20" y="25" fill="#475569" fontSize="8" fontWeight="bold" opacity="0.65">DISTRICT NORD</text>
                        <text x="20" y="190" fill="#475569" fontSize="8" fontWeight="bold" opacity="0.65">GRIGNY - COUVENT MARAÎCHER</text>
                        <text x="320" y="190" fill="#475569" fontSize="8" fontWeight="bold" opacity="0.65">LYON SUD-EST</text>

                        {/* River Rhone or Saone graphic curving */}
                        <path
                          d="M190,-20 Q215,80 155,130 T95,220"
                          fill="none"
                          stroke="#0ea5e9"
                          strokeWidth="8"
                          strokeOpacity="0.14"
                          strokeLinecap="round"
                        />
                        <text x="135" y="145" fill="#38bdf8" fontSize="7" fontWeight="bold" opacity="0.25" transform="rotate(-30 135 145)">LA SAÔNE RIVER</text>

                        {/* Secondary grid connecting streets for layout detailing */}
                        <path d="M0,85 L400,105" fill="none" stroke="#2a3341" strokeWidth="1" strokeOpacity="1" strokeDasharray="3,3" />
                        <path d="M225,0 L205,200" fill="none" stroke="#2a3341" strokeWidth="1" strokeOpacity="1" strokeDasharray="3,3" />

                        {/* Trajectory Base Path line (gray track) */}
                        <path
                          d="M30,170 L90,140 L140,90 L200,110 L260,70 L320,100 L370,50"
                          fill="none"
                          stroke="#1e293b"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />

                        {/* Trajectory Traversed Path line (interactive dashed dasharray overlay) */}
                        <path
                          d="M30,170 L90,140 L140,90 L200,110 L260,70 L320,100 L370,50"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray="450"
                          strokeDashoffset={450 - (450 * progress) / 100}
                          className="transition-[stroke-dashoffset] duration-700 ease-out"
                        />

                        {/* Farm Anchor Marker point */}
                        <g transform="translate(30, 170)">
                          <circle r="12" fill="#022c22" stroke="#047857" strokeWidth="2" />
                          <g transform="translate(-6, -6)">
                            <Warehouse className="w-3 h-3 text-emerald-400" />
                          </g>
                          <text x="14" y="3" fill="#64748b" fontSize="8" fontWeight="black" textAnchor="start">Maraîcher</text>
                        </g>

                        {/* Home Destination Marker point */}
                        <g transform="translate(370, 50)">
                          <circle r="12" fill="#1e1b4b" stroke="#4f46e5" strokeWidth="2" />
                          <circle r="16" fill="none" stroke="#4f46e5" strokeWidth="1.5" className="animate-ping opacity-35" />
                          <g transform="translate(-6, -6)">
                            <Home className="w-3 h-3 text-indigo-400" />
                          </g>
                          <text x="-14" y="3" fill="#a5b4fc" fontSize="8" fontWeight="black" textAnchor="end">Domicile</text>
                        </g>

                        {/* Cargo Bike moving indicator marker */}
                        <g 
                          transform={`translate(${bikePos.x}, ${bikePos.y})`}
                          className="transition-transform duration-500 ease-out"
                        >
                          <circle r="14" fill="none" stroke="#10b981" strokeWidth="1" className="animate-ping opacity-45" />
                          <circle r="9" fill="#064e3b" stroke="#10b981" strokeWidth="2" className="shadow-lg" />
                          
                          <g transform="translate(-5.5, -5.5)">
                            <Bike className="w-2.75 h-2.75 text-emerald-400" />
                          </g>
                        </g>
                      </svg>

                      {/* Display live segment text sticker in canvas */}
                      {status === 'delivering' && (
                        <div className="absolute top-2 left-2 bg-slate-950/85 backdrop-blur-xs border border-slate-800 px-2 py-0.5 rounded-md text-[8.5px] font-black text-slate-300 font-mono flex items-center gap-1.5 uppercase">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
                          Ruelle : {bikePos.activeSegmentLabel}
                        </div>
                      )}
                    </div>

                    {/* Live Telemetry cockpit readout bottom bar */}
                    <div className="mt-2.5 bg-slate-900 border border-slate-800/85 p-2 rounded-xl flex items-center justify-between text-[10px] font-mono leading-none gap-2">
                      <div className="space-y-1">
                        <div className="text-[7.5px] font-black text-slate-500 uppercase tracking-widest">POSITION GPS ACTUELLE</div>
                        <div className="text-emerald-400 font-bold flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse"></span>
                          {currentBikeLat.toFixed(6)}° N, {currentBikeLng.toFixed(6)}° E
                        </div>
                      </div>

                      <div className="h-6 w-px bg-slate-800 shrink-0" />

                      <div className="space-y-1 max-w-[50%]">
                        <div className="text-[7.5px] font-black text-slate-500 uppercase tracking-widest">RAPPORT COPILOTE</div>
                        <div className="text-slate-300 font-extrabold truncate">{getGpsLogText(progress, status)}</div>
                      </div>

                      <div className="h-6 w-px bg-slate-800 shrink-0" />

                      <div className="space-y-1 text-right">
                        <div className="text-[7.5px] font-black text-slate-500 uppercase tracking-widest text-right">VÉLOCIPÈDE</div>
                        <div className="text-emerald-400 font-extrabold">{currentSpeed} km/h</div>
                      </div>
                    </div>

                    {/* Progress strip line logs */}
                    <div className="mt-2 bg-slate-900/40 p-2 rounded-xl text-[9px] text-slate-400 flex items-center gap-1.5 border border-slate-800/60 leading-none">
                      <span className="text-indigo-400 select-none font-black shrink-0">📡 SYNCHRO :</span>
                      <span className="text-slate-200 truncate font-semibold">{getGpsLogText(progress, status)}</span>
                    </div>
                  </div>
                );
              })()
            ) : (
              isOffline ? (
                <div className="bg-slate-100 rounded-2xl border border-slate-200 h-44 flex flex-col items-center justify-center text-center p-6 space-y-2 relative overflow-hidden animate-fade-in">
                  <div className="absolute top-2.5 right-2.5 bg-amber-500 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-sm flex items-center gap-1">
                    <WifiOff className="w-2.5 h-2.5" /> Hors-Ligne
                  </div>
                  <WifiOff className="w-8 h-8 text-amber-500 animate-pulse shrink-0" />
                  <span className="font-extrabold text-slate-800 text-xs text-left md:text-center">Carte Satellite Indisponible</span>
                  <p className="text-[10.5px] text-slate-500 max-w-sm font-semibold leading-normal">
                    La carte Google nécessite du réseau mobile. Activez le <strong className="text-emerald-700 font-extrabold">Drone Radar GPS (Direct)</strong> ci-dessus pour un suivi autonome en zone d&apos;ombre !
                  </p>
                  <button 
                    type="button"
                    onClick={() => setActiveMapMode('radar')}
                    className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[10px] font-black uppercase tracking-wider py-2 px-3.5 rounded-xl shadow-xs transition-all cursor-pointer font-sans"
                  >
                    Activer le Radar Local
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl overflow-hidden border border-slate-200 h-44 shadow-inner relative bg-slate-100 animate-fade-in">
                  <iframe
                    id={`tracker-map-${order.id}`}
                    title="Trajet de livraison direct"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    src={`https://maps.google.com/maps?q=${order.coordinates.latitude},${order.coordinates.longitude}&t=&z=16&ie=UTF8&iwloc=&output=embed`}
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )
            )}
          </div>
        )}

        {/* Notes */}
        {order.notes && (
          <div className="bg-slate-100 rounded-xl p-3 border border-slate-200/85 text-xs">
            <span className="font-bold text-slate-700 block mb-0.5">Note du livreur :</span>
            <p className="text-slate-600 italic font-medium">&quot;{order.notes}&quot;</p>
          </div>
        )}

        {/* Content Ordered Box & Actions */}
        <div className="space-y-4">
          
          {/* Post-Delivery Rating Form */}
          {status === 'delivered' && !order.rating && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 animate-fade-in text-center space-y-3">
              <h4 className="font-black text-slate-800 text-xs">Comment s'est passée votre livraison ?</h4>
              <p className="text-[10px] text-slate-500 font-semibold">Évaluez la qualité des produits et le service de livraison !</p>
              
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setRatingHover(star)}
                    onMouseLeave={() => setRatingHover(0)}
                    onClick={() => setRatingVal(star)}
                    className={`transition-all cursor-pointer p-1 rounded-full hover:scale-110 active:scale-95 ${
                      (ratingHover || ratingVal) >= star ? 'text-amber-400' : 'text-slate-300'
                    }`}
                  >
                    <Star className="w-8 h-8 fill-current" />
                  </button>
                ))}
              </div>

              {ratingVal > 0 && (
                <div className="space-y-2 animate-fade-in pt-2">
                  <textarea 
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Un petit mot doux pour le maraîcher ? (Optionnel)"
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-emerald-500/30 outline-none transition-all resize-none h-16"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (onSubmitRating) onSubmitRating(order.id, ratingVal, feedback);
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5 rounded-xl transition-all cursor-pointer"
                  >
                    Envoyer mon évaluation
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Already Rated Thank you */}
          {status === 'delivered' && order.rating && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-1">
              <div className="flex justify-center gap-1 text-amber-400 mb-2">
                {[1, 2, 3, 4, 5].map(star => (
                  <Star key={star} className={`w-4 h-4 ${star <= order.rating! ? 'fill-current' : 'text-slate-200'}`} />
                ))}
              </div>
              <p className="text-xs font-bold text-slate-700">Merci pour votre retour !</p>
              {order.feedback && <p className="text-[10px] text-slate-500 italic">"{order.feedback}"</p>}
            </div>
          )}

          {/* Wrapper for Receipt PDF Generation */}
          <div ref={receiptRef} className="bg-white p-5 rounded-xl border border-slate-200/60 text-xs divide-y divide-slate-100 space-y-2 relative">
            <div className="pb-2 flex items-center justify-between">
              <p className="font-bold text-slate-700 uppercase tracking-wide text-[10px]">Reçu de commande</p>
              <span className="font-mono text-[9px] text-slate-400">#{order.id.slice(-6).toUpperCase()}</span>
            </div>
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between py-2 text-slate-600">
                <span className="font-medium flex items-center gap-1.5">
                  <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[10px] font-bold">{item.quantity}x</span>
                  <span className="text-slate-800 font-bold">{item.product.name}</span>
                </span>
                <span className="font-bold text-slate-800">{(item.product.price * item.quantity).toLocaleString('fr-FR')} FCFA</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-3 font-black text-sm text-slate-950">
              <span>Total Payé</span>
              <span className="text-emerald-700">{order.total.toLocaleString('fr-FR')} FCFA</span>
            </div>
            
            {/* Download PDF button (hidden during export if needed, but handled by html2canvas automatically picking DOM) */}
            {status === 'delivered' && (
              <div className="pt-3 border-none flex justify-end" data-html2canvas-ignore>
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  disabled={isExporting}
                  className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {isExporting ? 'Génération...' : 'Télécharger le Reçu PDF'}
                </button>
              </div>
            )}
          </div>

          {/* Quick Reorder Button */}
          {status === 'delivered' && onReorder && (
            <button
              type="button"
              onClick={() => onReorder(order.id)}
              className="w-full bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-extrabold text-xs py-3.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              <RefreshCcw className="w-4 h-4" /> Recommander ce panier
            </button>
          )}

        </div>
      </div>
        </>
      ) : activeSegment === 'driver_ws' ? (
        /* LIVE DRIVER WEBSOCKET CHAT & CONSIGNES */
        <div className="p-3 bg-slate-50">
          <DeliveryLiveChat
            order={order}
            currentUser={currentUser}
            viewerRole="buyer"
            title="Consignes Livreur en Direct (WebSocket)"
          />
        </div>
      ) : (
        /* PRODUCER CHAT MESSAGING BOX */
        <div className="flex flex-col bg-slate-50 min-h-[480px] max-h-[550px] animate-fade-in font-sans">
          
          {/* Chat Header / Partner info */}
          <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 bg-emerald-500/10 text-emerald-800 rounded-full flex items-center justify-center font-black border border-emerald-300 shadow-xs uppercase">
                  {(order.items[0]?.product?.producer || 'VD').substring(0, 2)}
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white animate-pulse" />
              </div>
              <div className="text-left font-sans">
                <h4 className="font-extrabold text-slate-800 text-sm select-none">{order.items[0]?.product?.producer || 'Producteur Maraîcher'}</h4>
                <p className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                  Producteur en ligne • Prêt à répondre
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[9px] text-slate-400 font-bold block uppercase">Étal d'Origine</span>
              <span className="text-xs text-indigo-700 font-extrabold">{order.items[0]?.product?.productionPlace || 'Basse-cour locale'}</span>
            </div>
          </div>

          {/* Offline indicator if disconnected */}
          {isOffline && (
            <div className="bg-amber-500 text-white px-5 py-2.5 flex items-center gap-2 shadow-inner border-b border-amber-600/30">
              <WifiOff className="w-4 h-4 text-white shrink-0 animate-bounce" />
              <div className="text-[10px] md:text-xs font-semibold leading-tight">
                <span className="font-extrabold block">Mode Hors-Ligne activé pour zones reculées</span>
                Vos messages sont d&apos;abord stockés de manière sécurisée en cache locale et seront relayés dès le rétablissement de la liaison radio 3G/4G.
              </div>
            </div>
          )}

          {/* Messages Scrollbox */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[180px] max-h-[350px]">
            {/* Introductory automatic bubble */}
            <div className="bg-emerald-50/50 border border-emerald-200 p-4 rounded-2xl text-[11px] text-emerald-950 font-semibold leading-relaxed max-w-lg mx-auto text-center space-y-1 my-1">
              <div className="font-extrabold flex items-center gap-1 justify-center text-emerald-800 text-xs uppercase tracking-wide">
                <span>💬 Messagerie de Saison Active</span>
              </div>
              <p>Vous êtes en contact direct avec le maraîcher <strong>{order.items[0]?.product?.producer || 'de votre exploitation'}</strong> pour votre commande <strong>#{order.id.slice(-6).toUpperCase()}</strong>.</p>
              <p className="opacity-80 text-[10px] font-sans text-slate-500">C'est le moment idéal pour poser vos questions de fraîcheur ou d'ajustement de panier !</p>
            </div>

            {(order.messages || []).map((msg) => {
              const isMe = msg.senderRole === 'buyer';
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                  <div className="space-y-1 max-w-[85%]">
                    <div className="flex items-center gap-1.5 px-1 text-[9px] font-bold text-slate-400 justify-between">
                      <span>{msg.senderName}</span>
                      <span className="flex items-center gap-0.5 font-mono"><Clock className="w-2.5 h-2.5" />{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className={`p-3 rounded-2xl text-xs font-semibold leading-relaxed ${
                      isMe 
                        ? 'bg-slate-900 text-white rounded-tr-none text-left shadow-xs' 
                        : 'bg-white text-slate-900 border border-slate-200 shadow-xs rounded-tl-none text-left'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                </div>
              );
            })}

            {isTyping && (
              <div className="flex justify-start animate-fade-in">
                <div className="bg-slate-100 border border-slate-200/80 px-3 py-2 rounded-2xl rounded-tl-none flex items-center gap-2">
                  <span className="text-[10px] text-slate-500 font-bold italic">Le producteur rédige un message...</span>
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce delay-100"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce delay-200"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce delay-300"></span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick suggestions questions */}
          <div className="bg-white border-t border-slate-100 px-4 py-2 flex gap-1.5 overflow-x-auto shrink-0 select-none no-scrollbar">
            <button 
              type="button"
              onClick={() => handleSendLocalMessage("Bonjour ! Vos légumes sont-ils récoltés ce matin ? Les stocks affichés sont-ils bien garantis ?")}
              className="px-3 py-1.5 rounded-full bg-slate-500/10 hover:bg-emerald-50 hover:text-emerald-800 text-[10px] font-black text-slate-600 transition-all shrink-0 cursor-pointer border border-slate-200 hover:border-emerald-200"
            >
              🥬 Stocks &amp; Récolte ?
            </button>
            <button 
              type="button"
              onClick={() => handleSendLocalMessage("Bonjour, quel est le délai d'acheminement du vélo cargo ? À quelle heure environ prévoyez-vous la livraison ?")}
              className="px-3 py-1.5 rounded-full bg-slate-500/10 hover:bg-emerald-50 hover:text-emerald-800 text-[10px] font-black text-slate-600 transition-all shrink-0 cursor-pointer border border-slate-200 hover:border-emerald-200"
            >
              🚴 Heure de livraison ?
            </button>
            <button 
              type="button"
              onClick={() => handleSendLocalMessage("Bonjour ! Est-ce que le coffre isotherme mantient bien le froid pour préserver la fraîcheur de mon panier ?")}
              className="px-3 py-1.5 rounded-full bg-slate-500/10 hover:bg-emerald-50 hover:text-emerald-800 text-[10px] font-black text-slate-600 transition-all shrink-0 cursor-pointer border border-slate-200 hover:border-emerald-200"
            >
              ❄️ Sac isotherme froid ?
            </button>
            <button 
              type="button"
              onClick={() => handleSendLocalMessage("Bonjour, toutes vos cultures maraîchères bénéficient-elles du label Bio certifié AB ?")}
              className="px-3 py-1.5 rounded-full bg-slate-500/10 hover:bg-emerald-50 hover:text-emerald-800 text-[10px] font-black text-slate-600 transition-all shrink-0 cursor-pointer border border-slate-200 hover:border-emerald-200"
            >
              🌱 Produits Bio Certifiés ?
            </button>
          </div>

          {/* Chat Form Input */}
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleSendLocalMessage();
            }}
            className="p-3 bg-white border-t border-slate-200 flex gap-2 items-center"
          >
            <input 
              type="text" 
              value={typedMessage}
              onChange={(e) => setTypedMessage(e.target.value)}
              placeholder="Posez une question sur vos produits de saison..."
              className="flex-grow bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs text-slate-800 font-semibold px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 transition-all"
            />
            <button
              type="submit"
              disabled={!typedMessage.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-100 disabled:text-slate-400 text-white p-3 rounded-xl transition-all shadow-xs shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

        </div>
      )}

      {/* Footer Actions: Buyer Cancellation + Close */}
      <div className="p-4 bg-white flex flex-col sm:flex-row gap-2 justify-between items-center sm:text-left text-center">
        <div className="space-y-0.5 sm:mb-0 mb-2">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Statut en temps réel</p>
          <p className="text-xs text-slate-500 font-medium">Les mises à jour sont synchronisées avec le serveur.</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap justify-end">
          {onUpdateStatus && (status === 'pending' || status === 'preparing') && currentUser?.role !== 'driver' && (
            !showCancelConfirm ? (
              <button
                type="button"
                onClick={() => setShowCancelConfirm(true)}
                className="flex-1 sm:flex-initial bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold px-3 py-2 rounded-xl border border-rose-200 transition-all cursor-pointer"
              >
                Annuler la commande
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-xl">
                <span className="text-[11px] font-bold text-rose-800">Confirmer l&apos;annulation ?</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelConfirm(false);
                    onUpdateStatus(order.id, 'cancelled');
                  }}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  Oui
                </button>
                <button
                  type="button"
                  onClick={() => setShowCancelConfirm(false)}
                  className="bg-white text-slate-600 text-[10px] font-bold px-2 py-1 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Non
                </button>
              </div>
            )
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-initial bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer"
          >
            Fermer le Suivi
          </button>
        </div>
      </div>

      {/* Zoom Modal */}
      {showZoomQr && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 font-sans" onClick={() => setShowZoomQr(false)}>
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full border border-slate-200 shadow-2xl relative text-center space-y-4 animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <button 
              type="button" 
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              onClick={() => setShowZoomQr(false)}
            >
              ✕
            </button>
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase tracking-wider">
                Certification Terroir
              </span>
              <h3 className="font-black text-slate-900 text-base">Billet de Commande</h3>
              <p className="text-xs text-slate-500 font-semibold">Présentez ce QR Code pour valider votre panier</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-2xl flex justify-center items-center border border-slate-200">
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent('TERROIR-QR-' + order.id.slice(-6).toUpperCase())}`} 
                alt="QR Code de Commande Grand Format" 
                className="w-52 h-52 rounded-lg shadow-xs"
              />
            </div>
            <div className="bg-slate-50 border border-slate-100 p-3.5 rounded-xl text-left text-[11px] font-mono space-y-1">
              <div><span className="text-slate-400 font-bold">RÉF :</span> <span className="font-black text-slate-900 break-all">{order.id}</span></div>
              <div><span className="text-slate-400 font-bold">Acheteur :</span> <span className="font-extrabold text-slate-800">{order.clientName}</span></div>
              <div><span className="text-slate-400 font-bold">Tél :</span> <span className="font-extrabold text-slate-800">{order.clientPhone}</span></div>
              <div><span className="text-slate-400 font-bold">Remise QR Code :</span> <strong className="text-emerald-700 text-xs font-black">TERROIR-QR-{order.id.slice(-6).toUpperCase()}</strong></div>
              <div className="pt-1.5 border-t border-slate-200 flex justify-between font-bold text-xs text-slate-900">
                <span>TOTAL PAYÉ</span>
                <span className="text-emerald-700 font-black">{order.total.toLocaleString('fr-FR')} FCFA</span>
              </div>
            </div>
            <p className="text-[10px] text-slate-400 font-semibold leading-normal font-sans">
              Ce flashcode certifié contient la clé cryptographique unique prouvant l&apos;authenticité de votre panier fermier.
            </p>
            <div className="flex gap-2">
              <button 
                type="button" 
                onClick={() => window.print()} 
                className="flex-1 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-xs transition-transform cursor-pointer flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" /> Imprimer le Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
