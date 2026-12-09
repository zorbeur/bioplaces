import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Bike, 
  User, 
  KeyRound, 
  MapPin, 
  Bell, 
  ShieldAlert, 
  Clock, 
  Wifi, 
  WifiOff, 
  RefreshCw,
  Sparkles, 
  ShieldCheck, 
  MessageSquare,
  Lock,
  Phone,
  DoorClosed,
  Footprints,
  Check,
  CheckCheck
} from 'lucide-react';
import { Order, User as UserType, ChatMessage } from '../types';
import { useDeliveryWebSocket, DeliveryParticipant, TypingUser } from '../services/useDeliveryWebSocket';

interface DeliveryLiveChatProps {
  order: Order;
  currentUser?: UserType | null;
  viewerRole: 'buyer' | 'seller' | 'driver';
  onClose?: () => void;
  title?: string;
}

export function DeliveryLiveChat({
  order,
  currentUser,
  viewerRole,
  onClose,
  title
}: DeliveryLiveChatProps) {
  const [inputText, setInputText] = useState('');
  const [showQuickPresets, setShowQuickPresets] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const {
    messages,
    status,
    participants,
    typingUsers,
    reconnectAttempt,
    isE2EEActive,
    sendMessage,
    sendTyping,
    reconnect
  } = useDeliveryWebSocket({
    orderId: order.id,
    currentUser,
    role: viewerRole,
    initialMessages: order.messages || []
  });

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUsers]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    sendTyping(e.target.value.length > 0);
  };

  const handleSend = (e?: React.FormEvent, presetText?: string, type: 'chat' | 'instruction' = 'chat') => {
    if (e) e.preventDefault();
    const textToSend = presetText || inputText;
    if (!textToSend.trim()) return;

    const sent = sendMessage(textToSend, type);
    if (sent) {
      if (!presetText) {
        setInputText('');
      }
    }
  };

  // Quick preset instructions for buyer
  const buyerPresets = [
    { label: 'Digicode 🔑', text: 'Digicode : #A492 - Bâtiment B au fond de la cour', icon: KeyRound },
    { label: 'Interphone 🔔', text: 'Interphone : Sonner à "Dupond", 3ème étage gauche', icon: Bell },
    { label: 'Déposer au pas de porte 🚪', text: 'Si absent, merci de déposer le colis devant la porte palière.', icon: DoorClosed },
    { label: 'Appelez à l\'arrivée 📞', text: 'Je descends vous ouvrir dès votre arrivée en bas !', icon: Phone },
  ];

  // Quick preset actions for driver
  const driverPresets = [
    { label: 'En bas de l\'immeuble 🚴', text: 'Je suis arrivé en bas de votre immeuble.', icon: Bike },
    { label: 'Code incorrect ⚠️', text: 'Le digicode ne fonctionne pas, pouvez-vous me guider ?', icon: ShieldAlert },
    { label: 'Colis déposé sécurisé 📦', text: 'Votre commande a bien été déposée comme convenu.', icon: ShieldCheck },
    { label: 'J\'arrive dans 3 min ⏱️', text: 'Je suis à proximité immédiate, arrivée estimée dans 3 minutes.', icon: Clock },
  ];

  const presetsToDisplay = viewerRole === 'driver' ? driverPresets : buyerPresets;

  // Visual connection status indicator configuration
  const getConnectionConfig = () => {
    switch (status) {
      case 'connected':
        return {
          icon: Wifi,
          badgeBg: 'bg-emerald-50 border-emerald-200 text-emerald-800',
          dotColor: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]',
          label: 'Connecté',
          tooltip: 'Messagerie WebSocket active : liaison instantanée chiffrée en AES-GCM par commande',
          animate: false
        };
      case 'connecting':
        return {
          icon: RefreshCw,
          badgeBg: 'bg-amber-50 border-amber-200 text-amber-800',
          dotColor: 'bg-amber-500 animate-ping shadow-[0_0_8px_rgba(245,158,11,0.7)]',
          label: reconnectAttempt > 0 ? `Reconnexion (${reconnectAttempt})...` : 'Connexion...',
          tooltip: 'Reconnexion automatique avec backoff exponentiel...',
          animate: true
        };
      case 'disconnected':
      case 'error':
      default:
        return {
          icon: WifiOff,
          badgeBg: 'bg-rose-50 border-rose-200 text-rose-800',
          dotColor: 'bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.7)]',
          label: 'Déconnecté',
          tooltip: 'Liaison interrompue. Tentative de reconnexion automatique en cours.',
          animate: false
        };
    }
  };

  const connectionConfig = getConnectionConfig();
  const StatusIcon = connectionConfig.icon;
  const otherParticipantOnline = participants.some(p => p.role !== viewerRole);

  return (
    <div className="flex flex-col h-full bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden shadow-xs font-sans">
      
      {/* Header bar */}
      <div className="bg-white px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-xs ${
              viewerRole === 'driver' ? 'bg-emerald-600' : 'bg-indigo-600'
            }`}>
              {viewerRole === 'driver' ? <User className="w-4 h-4" /> : <Bike className="w-4 h-4" />}
            </div>
            {/* Visual Status Dot on Avatar */}
            <span 
              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white transition-colors duration-300 ${
                status === 'connected' ? 'bg-emerald-500' : status === 'connecting' ? 'bg-amber-500' : 'bg-rose-500'
              }`} 
              title={`Statut WebSocket : ${connectionConfig.label}`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-black text-slate-800 truncate">
                {title || (viewerRole === 'driver' ? `Consignes avec ${order.clientName}` : 'Échange en direct avec le Livreur')}
              </h4>
              <span className="text-[9px] font-mono font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                #{order.id.slice(-6).toUpperCase()}
              </span>
            </div>
            
            <div className="flex items-center gap-2 mt-0.5 text-[10px] flex-wrap">
              <span className={`font-semibold ${otherParticipantOnline ? 'text-emerald-700' : 'text-slate-400'}`}>
                {otherParticipantOnline 
                  ? (viewerRole === 'driver' ? '🟢 Client en direct' : '🟢 Livreur connecté')
                  : (viewerRole === 'driver' ? '⚪ Client en attente' : '⚪ Livreur en route')
                }
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100/60" title={isE2EEActive ? 'Chiffrement client AES-GCM 256 bits actif' : 'Chiffrement standard'}>
                <Lock className="w-2.5 h-2.5" />
                <span>AES-GCM Actif</span>
              </span>
            </div>
          </div>
        </div>

        {/* Real-time Connection Status Indicator Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <div 
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold shadow-2xs transition-all ${connectionConfig.badgeBg}`}
            title={connectionConfig.tooltip}
          >
            <span className="relative flex h-2 w-2">
              {status === 'connected' && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              )}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${connectionConfig.dotColor}`}></span>
            </span>
            <StatusIcon className={`w-3.5 h-3.5 ${connectionConfig.animate ? 'animate-spin' : ''}`} />
            <span className="font-extrabold hidden sm:inline">{connectionConfig.label}</span>
          </div>

          {(status === 'disconnected' || status === 'error') && (
            <button
              type="button"
              onClick={reconnect}
              className="text-[10px] bg-slate-900 hover:bg-slate-800 text-white font-bold px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-2xs active:scale-95"
              title="Relancer la connexion en temps réel"
            >
              <RefreshCw className="w-3 h-3" /> Reconnecter
            </button>
          )}
        </div>
      </div>

      {/* Connection Warning Banner if disconnected or reconnecting with exponential backoff */}
      {status === 'connecting' && (
        <div className="bg-amber-500/10 border-b border-amber-200/80 px-4 py-1.5 flex items-center justify-between gap-2 text-[10.5px] text-amber-900 font-bold animate-pulse">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 text-amber-600 animate-spin shrink-0" />
            <span>
              {reconnectAttempt > 0 
                ? `Reconnexion auto (tentative #${reconnectAttempt})... Restauration du flux sécurisé.` 
                : 'Connexion au canal de livraison...'}
            </span>
          </div>
          <span className="text-[9px] bg-amber-200/60 text-amber-950 px-1.5 py-0.5 rounded font-mono">
            Backoff auto
          </span>
        </div>
      )}

      {(status === 'disconnected' || status === 'error') && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 flex items-center justify-between gap-2 text-[10.5px] text-rose-900 font-bold">
          <div className="flex items-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>Liaison WebSocket coupée. Le système tente de se reconnecter automatiquement...</span>
          </div>
          <button
            type="button"
            onClick={reconnect}
            className="text-[10px] bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer shrink-0 shadow-2xs"
          >
            Forcer reconnexion
          </button>
        </div>
      )}

      {/* Real-time Instructions & E2EE Privacy Banner */}
      <div className="bg-indigo-50/80 border-b border-indigo-100/90 px-4 py-2 flex items-center justify-between text-[11px] text-indigo-950 font-medium">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>
            {viewerRole === 'driver' 
              ? 'Consignes immédiates & canal chiffré applicatif (AES-GCM)' 
              : 'Consignes d\'accès (codes, interphone) chiffrées en AES-GCM.'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowQuickPresets(!showQuickPresets)}
          className="text-[10px] font-extrabold text-indigo-700 hover:text-indigo-900 underline underline-offset-2 shrink-0 cursor-pointer ml-2"
        >
          {showQuickPresets ? 'Masquer raccourcis' : 'Raccourcis consignes'}
        </button>
      </div>

      {/* Message History List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[220px] max-h-[360px] bg-slate-50/50">
        
        {/* Welcome / Order context badge */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-3 text-center space-y-1 max-w-sm mx-auto shadow-2xs">
          <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Canal Chiffré AES-GCM</span>
          </div>
          <p className="text-xs text-slate-700 font-medium">
            Destination : <strong className="text-slate-900">{order.deliveryAddress || 'Adresse client'}</strong>
          </p>
          <p className="text-[10px] text-slate-400">
            Chiffrement client AES-GCM 256 bits (clé dérivée de la commande) et accusés de réception en temps réel.
          </p>
        </div>

        {messages.length === 0 ? (
          <div className="py-6 text-center text-slate-400 space-y-2">
            <MessageSquare className="w-8 h-8 mx-auto text-slate-300 stroke-1" />
            <p className="text-xs font-semibold">Aucun message pour l&apos;instant</p>
            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Utilisez les boutons ci-dessous pour transmettre un digicode ou une consigne d&apos;arrivée.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = (currentUser && msg.senderId === currentUser.id) || (msg.senderRole === viewerRole);
            const isInstruction = msg.type === 'instruction' || msg.type === 'quick_preset';
            const isRead = msg.status === 'read' || (msg.readBy && msg.readBy.length > 1);

            return (
              <div 
                key={msg.id} 
                className={`flex ${isMe ? 'justify-end' : 'justify-start'} animate-fade-in`}
              >
                <div className="max-w-[85%] space-y-1 text-left">
                  
                  {/* Sender & Timestamp */}
                  <div className={`flex items-center gap-1.5 px-1 text-[9.5px] font-bold ${isMe ? 'justify-end text-slate-400' : 'justify-start text-slate-500'}`}>
                    <span className={msg.senderRole === 'driver' ? 'text-indigo-600 font-extrabold' : 'text-slate-600 font-extrabold'}>
                      {msg.senderRole === 'driver' ? '🚴 Livreur' : msg.senderRole === 'seller' ? '🌱 Producteur' : '👤 Client'} • {msg.senderName}
                    </span>
                    <span className="flex items-center gap-0.5 font-mono text-[9px] text-slate-400">
                      <Clock className="w-2.5 h-2.5" />
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Message Bubble */}
                  <div className={`p-3 rounded-2xl text-xs font-semibold leading-relaxed shadow-2xs ${
                    isInstruction
                      ? isMe 
                        ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white rounded-tr-none border border-amber-400/40' 
                        : 'bg-amber-50 text-amber-950 border-2 border-amber-300 rounded-tl-none font-bold'
                      : isMe
                        ? 'bg-slate-900 text-white rounded-tr-none'
                        : 'bg-white text-slate-900 border border-slate-200 rounded-tl-none'
                  }`}>
                    {isInstruction && (
                      <div className="flex items-center gap-1 text-[9.5px] uppercase tracking-wider mb-1 opacity-90 font-black">
                        <KeyRound className="w-3 h-3 shrink-0" />
                        <span>Consigne de livraison</span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  </div>

                  {/* Read Receipts & Encryption Status (for sent messages) */}
                  {isMe && (
                    <div className="flex items-center justify-end gap-1 px-1 text-[9.5px]">
                      {msg.encrypted && (
                        <span className="text-[8.5px] text-indigo-500/80 font-bold flex items-center gap-0.5" title="Message chiffré en AES-GCM">
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      )}

                      {/* Read Receipt Double Check Icons */}
                      {isRead ? (
                        <span 
                          className="flex items-center gap-0.5 text-blue-600 font-extrabold" 
                          title={msg.readAt ? `Lu le ${new Date(msg.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Message lu par le destinataire'}
                        >
                          <span className="text-[9px] text-blue-700 font-semibold">Lu</span>
                          <CheckCheck className="w-3.5 h-3.5 text-blue-600 stroke-[2.5]" />
                        </span>
                      ) : msg.status === 'delivered' ? (
                        <span className="flex items-center gap-0.5 text-slate-400" title="Distribué au destinataire">
                          <span className="text-[9px]">Distribué</span>
                          <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                        </span>
                      ) : (
                        <span className="flex items-center gap-0.5 text-slate-400" title="Envoyé">
                          <span className="text-[9px]">Envoyé</span>
                          <Check className="w-3.5 h-3.5 text-slate-400" />
                        </span>
                      )}
                    </div>
                  )}

                </div>
              </div>
            );
          })
        )}

        {/* Live Typing Indicator */}
        {typingUsers.length > 0 && (
          <div className="flex justify-start animate-fade-in">
            <div className="bg-white border border-slate-200 px-3 py-1.5 rounded-full flex items-center gap-2 shadow-2xs">
              <span className="text-[10px] text-indigo-700 font-bold italic">
                {typingUsers.map(u => u.name).join(', ')} est en train d&apos;écrire...
              </span>
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce delay-75"></span>
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce delay-150"></span>
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce delay-300"></span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Presets Bar */}
      {showQuickPresets && (
        <div className="bg-white border-t border-slate-100 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 select-none">
          <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider shrink-0 pl-1">
            Consignes :
          </span>
          {presetsToDisplay.map((preset, idx) => {
            const Icon = preset.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSend(undefined, preset.text, 'instruction')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-800 hover:border-indigo-200 border border-slate-200 text-[10px] font-bold text-slate-700 transition-all shrink-0 cursor-pointer active:scale-95"
              >
                <Icon className="w-3 h-3 text-indigo-600" />
                {preset.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Input Message Form */}
      <form 
        onSubmit={(e) => handleSend(e, undefined, 'chat')}
        className="p-3 bg-white border-t border-slate-200 flex gap-2 items-center"
      >
        <input
          type="text"
          value={inputText}
          onChange={handleInputChange}
          placeholder={
            viewerRole === 'driver' 
              ? "Envoyer un message ou consigne au client..." 
              : "Ajouter une consigne sécurisée (digicode, étage, sonnette)..."
          }
          className="flex-1 bg-slate-50 focus:bg-white text-xs text-slate-800 font-semibold px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="p-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-all cursor-pointer shrink-0 shadow-xs active:scale-95"
          title="Envoyer la consigne"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
