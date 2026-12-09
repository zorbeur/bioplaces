import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Award, Leaf, Share2, Sparkles, Trophy, Check, ArrowRight, Zap } from 'lucide-react';
import { User } from '../types';

interface FideliteBadgeWidgetProps {
  currentUser: User | null;
  ordersPlacedCount: number;
  totalAmountsSpent: number;
  onTriggerAuth?: () => void;
  referralRewardAmount: number;
}

export function FideliteBadgeWidget({
  currentUser,
  ordersPlacedCount,
  totalAmountsSpent,
  onTriggerAuth,
  referralRewardAmount
}: FideliteBadgeWidgetProps) {
  const [copied, setCopied] = useState<boolean>(false);

  // 1. Points réels enregistrés sur le compte (attribués par le serveur : +10 livraison, +15 avis, +25 parrainage)
  const loyaltyPoints = currentUser?.score || 0;

  // 2. Estimation indicative CO2 : ~420g (0.42 kg) évités en moyenne par livraison vélo cargo vs véhicule thermique
  const co2SavedKg = Number((ordersPlacedCount * 0.42).toFixed(2));

  // 3. Paliers honorifiques coopératifs (remises de gros gérées directement dans le catalogue)
  const getFidelityTier = (points: number) => {
    if (points >= 1500) {
      return {
        name: "Souverain de l'Écosystème",
        badge: "👑",
        description: "Ambassadeur historique de la coopérative locale et parrain actif du réseau.",
        color: "from-amber-500 via-orange-500 to-red-500 text-amber-900 border-amber-300",
        bgLight: "bg-amber-50 border-amber-100",
        next: null,
        targetPoints: 1500
      };
    } else if (points >= 600) {
      return {
        name: "Baobab d'Honneur",
        badge: "🌳",
        description: "Membre fidèle soutenant régulièrement les exploitations et livreurs de proximité.",
        color: "from-teal-500 to-emerald-600 text-teal-950 border-emerald-300",
        bgLight: "bg-teal-50 border-teal-100",
        next: { name: "Souverain de l'Écosystème", points: 1500 },
        targetPoints: 1500
      };
    } else if (points >= 150) {
      return {
        name: "Gombo Royal",
        badge: "🌿",
        description: "Client engagé en circuit court. Cumulez des points à chaque livraison et évaluation.",
        color: "from-emerald-400 to-teal-500 text-emerald-950 border-emerald-200",
        bgLight: "bg-emerald-50/50 border-emerald-100/60",
        next: { name: "Baobab d'Honneur", points: 600 },
        targetPoints: 600
      };
    } else {
      return {
        name: "Manioc de Bronze",
        badge: "🌱",
        description: "Statut initial. Gagnez +10 pts par livraison confirmée, +15 pts par avis et +25 pts par parrainage.",
        color: "from-slate-400 to-slate-500 text-slate-800 border-slate-200",
        bgLight: "bg-slate-50 border-slate-100",
        next: { name: "Gombo Royal", points: 150 },
        targetPoints: 150
      };
    }
  };

  const tier = getFidelityTier(loyaltyPoints);

  // Generate Referral code
  const referralCode = currentUser 
    ? `TERROIR-${currentUser.id.slice(-5).toUpperCase()}` 
    : 'TERROIR-PARTAGE';

  const referralLink = `${window.location.origin}/?ref=${referralCode}`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-6 font-sans overflow-hidden relative" id="fidelite-eco-widget">
      {/* Background glow lines */}
      <div className="absolute -top-12 -right-12 w-32 h-32 bg-emerald-100/40 rounded-full blur-3xl pointer-events-none" />

      {/* Header section with Leaf */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 shadow-sm flex items-center justify-center text-white">
            <Leaf className="w-4 h-4 text-emerald-50" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-1">
              Fidélité & Impact Éco 
            </h3>
            <p className="text-[10px] text-slate-400 font-bold tracking-wide uppercase font-mono">
              Coopérative Sans Intermédiaires
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[9.5px]/none font-black tracking-widest text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-md shrink-0 uppercase font-mono">
            {loyaltyPoints} pts
          </span>
        </div>
      </div>

      {/* Active Membership Badge */}
      <div className={`p-4 rounded-2xl border ${tier.bgLight} flex items-start gap-4 transition-all duration-300 relative overflow-hidden`}>
        {/* Large emoji floating background */}
        <span className="absolute -bottom-1 -right-2 text-6xl opacity-10 pointer-events-none">{tier.badge}</span>
        
        <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-2xl shrink-0">
          {tier.badge}
        </div>
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-black text-slate-800 leading-none">{tier.name}</span>
            <span className="bg-slate-200/60 dark:bg-slate-100 text-[8.5px] font-bold text-slate-600 px-1.5 py-0.5 rounded uppercase">
              Échelon Actif
            </span>
          </div>
          <p className="text-[10px] text-slate-500 font-semibold leading-relaxed">
            {tier.description}
          </p>
        </div>
      </div>

      {/* Stats carbon Avoided vs Loyalty points progress */}
      <div className="grid grid-cols-2 gap-4">
        {/* Card A: Carbon Saved */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1 relative">
          <Leaf className="w-4 h-4 text-emerald-500 absolute top-3.5 right-3.5" />
          <h4 className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 font-mono">CO₂ Évité</h4>
          <div className="flex items-baseline gap-1">
            <span className="text-xl font-black text-slate-800 tracking-tight">{co2SavedKg}</span>
            <span className="text-[9.5px] font-bold text-slate-500">kg</span>
          </div>
          <p className="text-[9px] text-slate-500 font-semibold leading-tight pt-1 border-t border-slate-200/50">
            Grâce aux coursiers locaux à pédalage cargo.
          </p>
        </div>

        {/* Card B: Next tier calculator */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1.5 flex flex-col justify-between">
          <div className="space-y-0.5">
            <h4 className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 font-mono">Prochain Palier</h4>
            {tier.next ? (
              <p className="text-[10px] font-extrabold text-slate-700">
                {tier.next.name}
              </p>
            ) : (
              <p className="text-[10px] font-extrabold text-emerald-600 flex items-center gap-0.5">
                Niveau maximal atteint ! 👑
              </p>
            )}
          </div>
          
          {tier.next ? (
            <div className="space-y-1">
              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-emerald-500 h-full rounded-full" 
                  style={{ width: `${Math.min(100, Math.max(8, (loyaltyPoints / tier.next.points) * 100))}%` }}
                />
              </div>
              <p className="text-[8.5px] text-slate-500 font-bold text-right">
                {loyaltyPoints} / {tier.next.points} pts
              </p>
            </div>
          ) : (
            <div className="text-[9px] text-slate-500 font-semibold leading-tight">
              Vous faites partie de l'élite de la transition verte !
            </div>
          )}
        </div>
      </div>

      {/* Sustainable eco activity reminder */}
      <div className="bg-gradient-to-r from-emerald-950 to-teal-900 rounded-2xl p-4 text-white relative overflow-hidden shadow-md">
        <Zap className="opacity-10 absolute -bottom-3 -right-3 w-20 h-20 text-emerald-300 pointer-events-none" />
        
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-white">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-[10px] font-bold tracking-wider uppercase font-mono">Programme Points Coopératifs</span>
          </div>
          <p className="text-[11px] text-emerald-100 font-medium leading-relaxed">
            Recevez <strong className="text-amber-400">+10 points</strong> par livraison confirmée, <strong className="text-amber-400">+15 points</strong> par évaluation et <strong className="text-amber-400">+25 points</strong> lors d&apos;un parrainage livré (dépenses cumulées : {totalAmountsSpent.toLocaleString('fr-FR')} FCFA).
          </p>
        </div>
      </div>

      {/* Client referral code sharing */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h4 className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
            <Award className="w-4 h-4 text-emerald-600" /> Parrainage Solidaire
          </h4>
          <span className="text-[9px] font-bold text-slate-400">Gagnez {referralRewardAmount.toLocaleString('fr-FR')} FCFA</span>
        </div>

        {currentUser ? (
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-700 select-all truncate">
              {referralCode}
            </div>
            <button
              onClick={handleCopyCode}
              className={`py-2 px-3.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                copied 
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                  : 'bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-md'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copié
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  Partager
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-4 text-center space-y-2.5">
            <p className="text-[10.5px] text-slate-500 font-semibold leading-normal">
              Inscrivez-vous ou connectez-vous pour générer votre lien de parrainage et cumuler des points éco-fédérateurs.
            </p>
            <button
              onClick={onTriggerAuth}
              className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-[10px] uppercase tracking-wider rounded-lg transition-colors cursor-pointer"
            >
              Se Connecter
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
