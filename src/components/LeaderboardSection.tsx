import React, { useState } from 'react';
import {
  Trophy,
  Search,
  Bike,
  SearchCode,
  Award,
  Zap,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Heart,
  CircleDot
} from 'lucide-react';
import { User as UserType } from '../types';

interface LeaderboardSectionProps {
  users: UserType[];
  currentUser: UserType | null;
  onSelectTab?: (tab: 'shop' | 'orders' | 'seller_portal' | 'admin_portal' | 'driver_portal' | 'leaderboard') => void;
}

export function LeaderboardSection({ users, currentUser, onSelectTab }: LeaderboardSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVehicleFilter, setSelectedVehicleFilter] = useState<string>('all');
  const [selectedDriver, setSelectedDriver] = useState<UserType | null>(null);

  // Only approved, active drivers returned by the public leaderboard API
  const allLivreurs = users
    .filter(u => u.role === 'driver' && !u.isBanned && u.driverProfile?.isApproved !== false)
    .sort((a, b) => (b.score || 0) - (a.score || 0));

  const filteredLivreurs = allLivreurs.filter(drv => {
    const matchesSearch =
      drv.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (drv.driverProfile?.driverId || '').toLowerCase().includes(searchQuery.toLowerCase());

    const vType = drv.driverProfile?.vehicleType || 'cargo_bike';
    const matchesVehicle = selectedVehicleFilter === 'all' || vType === selectedVehicleFilter;

    return matchesSearch && matchesVehicle;
  });

  const top1 = allLivreurs[0] || null;
  const top2 = allLivreurs[1] || null;
  const top3 = allLivreurs[2] || null;

  const renderVehicleIcon = (type?: string, className = 'w-4 h-4 text-slate-500') => {
    switch (type) {
      case 'scooter':
        return <CircleDot className={`${className} animate-pulse text-amber-500`} />;
      case 'bike':
        return <Bike className={`${className} text-emerald-500`} />;
      case 'cargo_bike':
      default:
        return <Bike className={`${className} text-indigo-500`} />;
    }
  };

  const getVehicleLabel = (type?: string) => {
    switch (type) {
      case 'scooter':
        return 'Scooter / Moto Élec';
      case 'bike':
        return 'Vélo mécanique';
      case 'van':
        return 'Fourgonnette';
      case 'electric_car':
        return 'Voiture Électrique';
      case 'cargo_bike':
      default:
        return 'Triporteur / Vélo Cargo';
    }
  };

  const getStatusLabelColor = (score = 0) => {
    if (score >= 200) return { bg: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-white', label: 'Grand Maître Champion 👑' };
    if (score >= 150) return { bg: 'bg-indigo-600 text-white', label: 'Élite Ambassadeur ⭐' };
    if (score >= 100) return { bg: 'bg-emerald-600 text-white', label: 'Livreur Vedette 🚀' };
    if (score >= 50) return { bg: 'bg-amber-100 text-amber-800 border border-amber-300', label: 'Livreur Certifié ✔️' };
    return { bg: 'bg-slate-100 text-slate-600 border border-slate-200', label: 'Coursier Partenaire 🌱' };
  };

  return (
    <div className="space-y-8 animate-fade-in py-2">
      {/* Jumbotron Header */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 text-white rounded-4xl p-6 sm:p-10 relative overflow-hidden shadow-xl border border-indigo-900/40">
        <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none transform translate-x-12 translate-y-12">
          <Trophy className="w-96 h-96 text-indigo-400 stroke-[0.5]" />
        </div>

        <div className="max-w-3xl space-y-4 relative z-10 text-left">
          <span className="inline-flex items-center gap-1.5 bg-indigo-500/20 border border-indigo-500/30 text-indigo-200 text-[10px] font-black uppercase px-3 py-1 rounded-full shadow-2xs">
            ⚡ Programme d&apos;Émulation Collective
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white font-sans max-w-2xl leading-tight">
            🎖️ Classement Officiel des Livreurs Partenaires
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl font-semibold">
            Consultez les performances vérifiées de nos coursiers agréés. Chaque livraison validée en circuit court cumule des points de fidélité !
          </p>

          <div className="flex flex-wrap gap-4 pt-3 text-[11px] font-bold text-slate-200">
            <div className="bg-slate-800/60 backdrop-blur-xs px-3.5 py-2.5 rounded-2xl border border-slate-700/50 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Livreur gagnant : <strong className="text-white">+15 pts</strong> par livraison validée</span>
            </div>
            <div className="bg-slate-800/60 backdrop-blur-xs px-3.5 py-2.5 rounded-2xl border border-slate-700/50 flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-400" />
              <span>Acheteur fidèle : <strong className="text-white">+10 pts</strong> par commande reçue</span>
            </div>
          </div>
        </div>
      </div>

      {/* TOP 3 PODIUM DISPLAY */}
      {allLivreurs.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end pt-4">
          {top2 && (
            <div
              onClick={() => setSelectedDriver(top2)}
              className="bg-white hover:bg-slate-50 border border-slate-200 rounded-3xl p-6.5 text-center flex flex-col justify-between items-center shadow-xs cursor-pointer transition-all duration-300 hover:scale-103 order-2 md:order-1 relative group"
              id={`podium-2nd-${top2.id}`}
            >
              <div className="absolute top-4 right-4 bg-slate-100 text-slate-700 w-8 h-8 rounded-full flex items-center justify-center font-black text-xs border border-slate-200">
                2
              </div>

              <div className="space-y-3 flex flex-col items-center">
                <div className="relative">
                  <div className="w-18 h-18 rounded-2xl overflow-hidden bg-slate-50 border-3 border-slate-300 p-0.5 shadow-md">
                    <img
                      src={top2.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${top2.name}`}
                      alt={top2.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-2 -right-1 bg-slate-300 text-slate-800 font-extrabold text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                    🥈
                  </div>
                </div>

                <div className="space-y-1 block">
                  <h3 className="font-extrabold text-slate-900 text-sm leading-tight block">{top2.name}</h3>
                  <span className="text-slate-400 font-mono text-[9.5px] font-extrabold bg-slate-100 px-2 py-0.5 rounded-md">
                    {top2.driverProfile?.driverId || 'DRV-PARTENAIRE'}
                  </span>
                  <span className="text-[10px] block text-indigo-600 font-extrabold uppercase pt-1">
                    {getVehicleLabel(top2.driverProfile?.vehicleType)}
                  </span>
                </div>
              </div>

              <div className="w-full border-t border-slate-100 mt-5 pt-4 text-center">
                <div className="text-slate-400 text-[10px] font-extrabold uppercase tracking-widest leading-none">Score cumulé</div>
                <div className="text-slate-800 font-black text-lg pt-1 flex items-center justify-center gap-1 leading-none font-mono">
                  ⭐ {top2.score || 0} <span className="text-xs text-slate-500 font-bold uppercase font-sans">pts</span>
                </div>
                <div className="text-[10px] text-slate-500 font-semibold block mt-1.5 bg-slate-50 py-1.5 rounded-xl border border-zinc-200">
                  🚀 Approx. {Math.floor((top2.score || 0) / 15)} livraisons
                </div>
              </div>
            </div>
          )}

          {top1 && (
            <div
              onClick={() => setSelectedDriver(top1)}
              className="bg-white hover:bg-indigo-50/20 border-3 border-amber-400 rounded-4xl p-8.5 text-center flex flex-col justify-between items-center shadow-lg cursor-pointer transition-all duration-300 hover:scale-104 order-1 md:order-2 relative group -translate-y-2"
              id={`podium-1st-${top1.id}`}
            >
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-widest py-1.5 px-4 rounded-full shadow-md flex items-center gap-1 border-2 border-white">
                <Trophy className="w-3.5 h-3.5" /> N°1 DU MARCHÉ
              </div>

              <div className="absolute top-4 right-4 bg-amber-400 text-amber-950 w-9 h-9 rounded-full flex items-center justify-center font-black text-sm border-2 border-white shadow-xs">
                1
              </div>

              <div className="space-y-3.5 flex flex-col items-center">
                <div className="relative">
                  <div className="w-22 h-22 rounded-3xl overflow-hidden bg-slate-50 border-4 border-amber-400 p-0.5 shadow-lg group-hover:rotate-3 transition-transform">
                    <img
                      src={top1.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${top1.name}`}
                      alt={top1.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-1 right-0 bg-amber-400 text-slate-900 font-extrabold text-xs w-6 h-6 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                    👑
                  </div>
                </div>

                <div className="space-y-1 block">
                  <h3 className="font-extrabold text-slate-900 text-base leading-tight block">{top1.name}</h3>
                  <span className="text-amber-900 font-mono text-[10px] font-black bg-amber-100 px-2.5 py-0.5 rounded-lg border border-amber-300">
                    {top1.driverProfile?.driverId || 'DRV-LEADER'}
                  </span>
                  <span className="text-[10px] block text-emerald-700 font-bold uppercase pt-1 tracking-wider">
                    ⚡ {getVehicleLabel(top1.driverProfile?.vehicleType)}
                  </span>
                </div>
              </div>

              <div className="w-full border-t border-slate-200/80 mt-6 pt-5 text-center">
                <div className="text-amber-800 text-[10.5px] font-black uppercase tracking-widest leading-none">Meilleur Livreur</div>
                <div className="text-slate-900 font-black text-2xl pt-1.5 flex items-center justify-center gap-1.5 leading-none font-mono">
                  ⭐ {top1.score || 0} <span className="text-xs text-slate-500 font-bold uppercase font-sans">points</span>
                </div>
                <p className="text-[10px] text-emerald-800 font-bold block mt-2 bg-emerald-50 px-2 py-1.5 rounded-xl border border-emerald-200">
                  🎯 {Math.floor((top1.score || 0) / 15)} livraisons effectuées
                </p>
              </div>
            </div>
          )}

          {top3 && (
            <div
              onClick={() => setSelectedDriver(top3)}
              className="bg-white hover:bg-slate-50 border border-slate-200 rounded-3xl p-6.5 text-center flex flex-col justify-between items-center shadow-xs cursor-pointer transition-all duration-300 hover:scale-103 order-3 md:order-3 relative group"
              id={`podium-3rd-${top3.id}`}
            >
              <div className="absolute top-4 right-4 bg-slate-100 text-slate-700 w-8 h-8 rounded-full flex items-center justify-center font-black text-xs border border-slate-200">
                3
              </div>

              <div className="space-y-3 flex flex-col items-center">
                <div className="relative">
                  <div className="w-18 h-18 rounded-2xl overflow-hidden bg-slate-50 border-3 border-amber-600/50 p-0.5 shadow-md">
                    <img
                      src={top3.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${top3.name}`}
                      alt={top3.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -bottom-2 -right-1 bg-amber-700 text-white font-extrabold text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                    🥉
                  </div>
                </div>

                <div className="space-y-1 block">
                  <h3 className="font-extrabold text-slate-900 text-sm leading-tight block">{top3.name}</h3>
                  <span className="text-slate-400 font-mono text-[9.5px] font-extrabold bg-slate-100 px-2 py-0.5 rounded-md">
                    {top3.driverProfile?.driverId || 'DRV-PARTENAIRE'}
                  </span>
                  <span className="text-[10px] block text-indigo-600 font-extrabold uppercase pt-1">
                    {getVehicleLabel(top3.driverProfile?.vehicleType)}
                  </span>
                </div>
              </div>

              <div className="w-full border-t border-slate-100 mt-5 pt-4 text-center">
                <div className="text-slate-400 text-[10px] font-extrabold uppercase tracking-widest leading-none">Score cumulé</div>
                <div className="text-slate-800 font-black text-lg pt-1 flex items-center justify-center gap-1 leading-none font-mono">
                  ⭐ {top3.score || 0} <span className="text-xs text-slate-500 font-bold uppercase font-sans">pts</span>
                </div>
                <div className="text-[10px] text-slate-500 font-semibold block mt-1.5 bg-slate-50 py-1.5 rounded-xl border border-zinc-200">
                  🚀 Approx. {Math.floor((top3.score || 0) / 15)} livraisons
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SEARCH AND VEHICLE FILTERS BAR */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row gap-4 items-center justify-between">
        <div className="relative w-full lg:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            id="lbd-search-input"
            placeholder="Rechercher un coursier par son nom ou son identifiant..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-full py-2.5 pl-10 pr-4 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all font-sans"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto">
          <span className="text-[10.5px] text-slate-400 font-bold block pr-1.5 uppercase tracking-wide">Véhicule :</span>
          <button
            type="button"
            onClick={() => setSelectedVehicleFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              selectedVehicleFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Tous
          </button>
          <button
            type="button"
            onClick={() => setSelectedVehicleFilter('cargo_bike')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedVehicleFilter === 'cargo_bike'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Bike className="w-3.5 h-3.5" /> Vélo Cargo
          </button>
          <button
            type="button"
            onClick={() => setSelectedVehicleFilter('scooter')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedVehicleFilter === 'scooter'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <CircleDot className="w-3.5 h-3.5" /> Moto Élec
          </button>
          <button
            type="button"
            onClick={() => setSelectedVehicleFilter('bike')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedVehicleFilter === 'bike'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Bike className="w-3.5 h-3.5" /> Vélo
          </button>
        </div>
      </div>

      {/* MAIN RANKINGS LIST */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
          <h2 className="font-extrabold text-slate-800 text-sm tracking-tight flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>Coursiers Agréés Actifs ({filteredLivreurs.length})</span>
          </h2>
          <span className="text-[10px] text-slate-400 font-semibold block">Données vérifiées</span>
        </div>

        {filteredLivreurs.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-4">
            <SearchCode className="w-12 h-12 mx-auto text-slate-300" />
            <p className="text-xs font-bold text-slate-500">
              {allLivreurs.length === 0
                ? 'Aucun livreur agréé inscrit pour le moment.'
                : "Aucun coursier n'est trouvé avec les filtres actuels."}
            </p>
            {(searchQuery || selectedVehicleFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedVehicleFilter('all');
                }}
                className="text-xs font-black text-indigo-600 hover:underline hover:text-indigo-700 cursor-pointer"
              >
                Réinitialiser la recherche
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[10.5px] font-bold text-slate-400 bg-slate-50/20 uppercase tracking-wider">
                  <th className="py-4.5 px-6 shrink-0 w-16 text-center">Rang</th>
                  <th className="py-4.5 px-4 font-bold">Livreur</th>
                  <th className="py-4.5 px-4">Véhicule & ID</th>
                  <th className="py-4.5 px-4">Statut & Badge</th>
                  <th className="py-4.5 px-4 text-center">Score Fidélité</th>
                  <th className="py-4.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/75 select-none">
                {filteredLivreurs.map((drv) => {
                  const rank = allLivreurs.findIndex(x => x.id === drv.id) + 1;
                  const dp = drv.driverProfile;
                  const badgeInfo = getStatusLabelColor(drv.score);
                  const isCurrent = currentUser?.id === drv.id;

                  return (
                    <tr
                      key={drv.id}
                      onClick={() => setSelectedDriver(drv)}
                      className={`hover:bg-slate-50/80 transition-all cursor-pointer ${
                        isCurrent ? 'bg-indigo-50/15' : ''
                      }`}
                    >
                      <td className="py-4 px-6 text-center shrink-0">
                        {rank === 1 ? (
                          <span className="text-lg" title="1er Rang">👑</span>
                        ) : rank === 2 ? (
                          <span className="text-base" title="2ème Rang">🥈</span>
                        ) : rank === 3 ? (
                          <span className="text-base" title="3ème Rang">🥉</span>
                        ) : (
                          <span className="font-mono text-xs font-bold text-slate-400">#{rank}</span>
                        )}
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={drv.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${drv.name}`}
                            alt={drv.name}
                            className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200/60 p-0.5 shadow-3xs shrink-0"
                          />
                          <div>
                            <span className="font-extrabold text-slate-800 block text-xs leading-none">
                              {drv.name}
                              {isCurrent && (
                                <span className="text-[8.5px] bg-indigo-100 text-indigo-700 font-extrabold tracking-wide uppercase px-1.5 py-0.5 rounded-md ml-1.5">
                                  Vous
                                </span>
                              )}
                            </span>
                            <span className="text-slate-400 font-semibold text-[10px] block mt-1">
                              Membre depuis {new Date(drv.joinedAt).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' })}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          {renderVehicleIcon(dp?.vehicleType, 'w-4 h-4 shrink-0')}
                          <div>
                            <span className="font-bold text-xs text-slate-700 block leading-tight">
                              {dp?.vehicleModel || getVehicleLabel(dp?.vehicleType)}
                            </span>
                            <span className="text-[9.5px] text-slate-400 font-mono font-bold block mt-0.5">
                              ID : {dp?.driverId || 'DRV-PARTENAIRE'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <span className={`inline-flex items-center text-[9px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full shadow-3xs ${badgeInfo.bg}`}>
                          {badgeInfo.label}
                        </span>
                      </td>

                      <td className="py-4 px-4 text-center">
                        <span className="font-mono text-xs font-black text-slate-800">
                          ⭐ {drv.score || 0} pts
                        </span>
                        <span className="block text-[9px] text-slate-400 font-semibold mt-0.5">
                          {Math.floor((drv.score || 0) / 15)} livraisons
                        </span>
                      </td>

                      <td className="py-4 px-6 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDriver(drv);
                          }}
                          className="text-indigo-600 hover:text-indigo-900 font-black text-xs hover:underline cursor-pointer py-1.5 px-3 rounded-lg hover:bg-slate-100"
                        >
                          Fiche Profil
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* EDUCATION BANNER */}
      <div className="bg-emerald-50 border border-emerald-200/50 rounded-3xl p-6 flex flex-col md:flex-row gap-6 items-center select-none text-left">
        <div className="bg-white rounded-2xl w-14 h-14 flex items-center justify-center shrink-0 border border-emerald-100 shadow-xs self-start md:self-auto">
          <Award className="w-8 h-8 text-emerald-600" />
        </div>
        <div className="space-y-1 flex-1">
          <h4 className="font-extrabold text-emerald-950 text-sm">Comment fonctionne le Programme d&apos;Émulation ?</h4>
          <p className="text-xs text-emerald-800 leading-relaxed font-semibold">
            Chaque fois qu&apos;une commande locale est livrée avec succès par l&apos;un de nos livreurs agréés, le livreur gagne <strong className="text-emerald-950 font-black">+15 points</strong> et l&apos;acheteur reçoit <strong className="text-emerald-950 font-black">+10 points</strong> de fidélité !
          </p>
        </div>
        {onSelectTab && (
          <button
            type="button"
            onClick={() => onSelectTab('shop')}
            className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs px-4 py-2 rounded-xl shrink-0 transition-all flex items-center gap-1 cursor-pointer w-full md:w-auto justify-center"
          >
            <span>Retourner au marché</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* DRIVER PROFILE MODAL (PUBLIC NON-PII FIELDS ONLY) */}
      {selectedDriver && (
        <div
          onClick={() => setSelectedDriver(null)}
          className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          id="driver-profile-modal-overlay"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-4xl border border-slate-200/90 shadow-2xl overflow-hidden max-w-lg w-full divide-y divide-slate-100 animate-slide-up text-left"
            id={`driver-detailed-${selectedDriver.id}`}
          >
            <div className="p-6 relative bg-gradient-to-br from-slate-900 to-indigo-950 text-white flex gap-4 items-center">
              <button
                type="button"
                onClick={() => setSelectedDriver(null)}
                className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 text-white w-7.5 h-7.5 rounded-full flex items-center justify-center font-black text-xs cursor-pointer"
                title="Fermer"
              >
                ✕
              </button>

              <div className="relative shrink-0">
                <img
                  src={selectedDriver.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${selectedDriver.name}`}
                  alt={selectedDriver.name}
                  className="w-16 h-16 rounded-2xl bg-white border border-white/20 p-0.5 shadow-md"
                />
                <span className="absolute -bottom-1 -right-1 bg-amber-400 text-slate-900 border-2 border-slate-900 font-black text-[9px] w-5 h-5 rounded-full flex items-center justify-center shadow-xs">
                  ★
                </span>
              </div>

              <div className="space-y-1 block">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[8.5px] uppercase font-black bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 px-2 py-0.5 rounded-md tracking-wider">
                    Livreur Agréé
                  </span>
                  <span className="bg-amber-500 text-slate-950 text-[8.5px] font-black uppercase px-2 py-0.5 rounded-md tracking-wider flex items-center gap-0.5">
                    {selectedDriver.score || 0} Points
                  </span>
                </div>
                <h3 className="font-extrabold text-white text-base leading-tight block">{selectedDriver.name}</h3>
                <span className="text-slate-300 font-mono text-[10px] block font-semibold">
                  ID Partenaire : {selectedDriver.driverProfile?.driverId || 'DRV-PARTENAIRE'}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl text-left">
                  <span className="text-slate-400 text-[9.5px] font-extrabold uppercase tracking-wider block">Niveau d&apos;émulation</span>
                  <span className="text-indigo-900 font-extrabold text-xs block mt-1">
                    {getStatusLabelColor(selectedDriver.score).label}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl text-left">
                  <span className="text-slate-400 text-[9.5px] font-extrabold uppercase tracking-wider block">Courses validées</span>
                  <span className="text-slate-800 font-black text-xs block mt-1">
                    {Math.floor((selectedDriver.score || 0) / 15)} livraisons
                  </span>
                </div>
              </div>

              <div className="space-y-3 pt-1 text-left">
                <span className="text-slate-400 text-[10px] font-extrabold uppercase tracking-wide block">Contrôles réglementaires de sécurité</span>
                <div className="space-y-1.5 p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                    <span className="text-slate-500">Modèle de transport :</span>
                    <strong className="text-slate-900">{selectedDriver.driverProfile?.vehicleModel || getVehicleLabel(selectedDriver.driverProfile?.vehicleType)}</strong>
                  </div>

                  <div className="h-px bg-slate-200/70 my-1" />

                  <div className="flex items-center gap-2 text-[10px] text-emerald-800 font-semibold leading-none pt-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Identité vérifiée par l&apos;administration</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-emerald-800 font-semibold leading-none">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Justificatifs de transport validés par la plateforme</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedDriver(null)}
                className="bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-black text-xs px-5 py-2.5 rounded-xl cursor-pointer"
              >
                Fermer la fiche
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
