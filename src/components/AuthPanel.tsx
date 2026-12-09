import React, { useState, useEffect } from 'react';
import {
  User,
  Lock,
  Mail,
  Store,
  ArrowRight,
  Sparkles,
  Check,
  AlertCircle,
  MapPin,
  Bike,
  ShieldCheck,
  KeyRound
} from 'lucide-react';
import { User as UserType } from '../types';
import { AuthService } from '../services/api';
import { DocumentUploader } from './DocumentUploader';

interface AuthPanelProps {
  onLoginSuccess: (user: UserType) => void;
  onClose?: () => void;
  onRegisterUser: (newUser: UserType) => void;
}

export function AuthPanel({
  onLoginSuccess,
  onClose,
  onRegisterUser
}: AuthPanelProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'claim_admin'>('login');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [role, setRole] = useState<'buyer' | 'seller' | 'driver'>('buyer');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Admin bootstrap status
  const [adminClaimed, setAdminClaimed] = useState<boolean>(true);
  const [requiresPasscode, setRequiresPasscode] = useState<boolean>(false);
  const [adminPasscode, setAdminPasscode] = useState<string>('');

  // Real Google OAuth config status
  const [googleConfigured, setGoogleConfigured] = useState<boolean>(false);

  // Seller-specific details
  const [producerName, setProducerName] = useState<string>('');
  const [productionPlace, setProductionPlace] = useState<string>('');

  // Driver-specific details
  const [vehicleModel, setVehicleModel] = useState<string>('');
  const [vehicleType, setVehicleType] = useState<'bike' | 'cargo_bike' | 'scooter' | 'van' | 'electric_car'>('cargo_bike');
  const [vehiclePlate, setVehiclePlate] = useState<string>('');
  const [vehiclePaperName, setVehiclePaperName] = useState<string>('');
  const [vehiclePaperData, setVehiclePaperData] = useState<string>('');
  const [identityDocName, setIdentityDocName] = useState<string>('');
  const [identityDocData, setIdentityDocData] = useState<string>('');

  const [error, setError] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  useEffect(() => {
    let active = true;
    AuthService.getAdminStatus()
      .then((status) => {
        if (!active) return;
        setAdminClaimed(status.adminClaimed);
        setRequiresPasscode(status.requiresPasscode);
      })
      .catch(() => {});

    AuthService.getGoogleConfig()
      .then((cfg) => {
        if (!active) return;
        setGoogleConfigured(Boolean(cfg.isConfigured ?? cfg.configured));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleInitiateGoogleAuth = async () => {
    setError('');
    setIsLoading(true);
    try {
      const data = await AuthService.getGoogleUrl();
      if (data?.url) {
        const authWindow = window.open(
          data.url,
          'google_oauth_popup',
          'width=550,height=650,left=150,top=100'
        );
        if (!authWindow) {
          setError('Votre navigateur a bloqué la fenêtre Google. Veuillez autoriser les pop-ups pour ce site.');
        }
      }
    } catch (e: any) {
      setError(e?.message || 'Connexion Google indisponible pour le moment.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!email || !password) {
      setError('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    setIsLoading(true);

    try {
      if (authMode === 'claim_admin') {
        if (!name.trim()) {
          setError('Veuillez indiquer le nom de l’administrateur.');
          setIsLoading(false);
          return;
        }
        if (password.length < 8) {
          setError('Le mot de passe administrateur doit contenir au moins 8 caractères.');
          setIsLoading(false);
          return;
        }
        const adminUser = await AuthService.claimAdmin({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          passcode: adminPasscode || undefined
        });
        setAdminClaimed(true);
        onRegisterUser(adminUser);
        setSuccessMsg('Compte administrateur initial créé et sécurisé !');
        setTimeout(() => {
          onLoginSuccess(adminUser);
          if (onClose) onClose();
        }, 600);
      } else if (authMode === 'register') {
        if (!name.trim()) {
          setError('Veuillez indiquer votre nom complet.');
          setIsLoading(false);
          return;
        }
        if (password.length < 8) {
          setError('Le mot de passe doit contenir au moins 8 caractères.');
          setIsLoading(false);
          return;
        }

        if (role === 'seller' && (!producerName.trim() || !productionPlace.trim())) {
          setError('Les producteurs doivent spécifier le nom de leur exploitation et leur localisation.');
          setIsLoading(false);
          return;
        }

        if (role === 'driver') {
          if (!vehicleModel.trim()) {
            setError('Veuillez renseigner le modèle de votre véhicule de service.');
            setIsLoading(false);
            return;
          }
          if (!vehiclePaperName.trim()) {
            setError('Veuillez importer les papiers du véhicule.');
            setIsLoading(false);
            return;
          }
          if (!identityDocName.trim()) {
            setError("Veuillez importer un justificatif d'identité officiel.");
            setIsLoading(false);
            return;
          }
        }

        const newUser = await AuthService.register({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
          producerName: role === 'seller' ? producerName.trim() : undefined,
          productionPlace: role === 'seller' ? productionPlace.trim() : undefined,
          driverProfile: role === 'driver' ? {
            vehicleModel: vehicleModel.trim(),
            vehicleType,
            vehiclePlate: vehiclePlate.trim() || undefined,
            vehiclePaperName: vehiclePaperName.trim(),
            vehiclePaperData: vehiclePaperData || undefined,
            identityDocName: identityDocName.trim(),
            identityDocData: identityDocData || undefined
          } : undefined
        });

        onRegisterUser(newUser);
        setSuccessMsg(
          role === 'buyer'
            ? 'Compte créé avec succès ! Connexion en cours...'
            : "Compte créé ! Un administrateur doit approuver votre dossier avant activation complète."
        );
        setTimeout(() => {
          onLoginSuccess(newUser);
          if (onClose) onClose();
        }, 700);
      } else {
        const user = await AuthService.login({
          email: email.trim().toLowerCase(),
          password
        });

        setSuccessMsg(`Ravi de vous revoir, ${user.name} !`);
        setTimeout(() => {
          onLoginSuccess(user);
          if (onClose) onClose();
        }, 500);
      }
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la tentative de connexion.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden max-w-4xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 animate-slide-up">
      {/* LEFT SIDE */}
      <div className="hidden md:flex md:col-span-5 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 p-6 md:p-8 text-white flex-col justify-between relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Plateforme Terroir d&apos;Afrique</span>
          </div>

          <div>
            <h2 className="text-xl md:text-2xl font-black tracking-tight leading-snug">
              {authMode === 'claim_admin'
                ? 'Configuration initiale du superviseur'
                : authMode === 'register'
                  ? "Rejoignez le réseau Terroir d'Afrique"
                  : 'Connectez-vous à votre espace'}
            </h2>
            <p className="text-xs text-slate-400 font-medium mt-2 leading-relaxed">
              {authMode === 'claim_admin'
                ? "Aucun administrateur n'existe encore. Créez le premier compte superviseur sécurisé de votre plateforme."
                : 'Accédez aux producteurs locaux, suivez vos paniers frais ou gérez vos tournées de livraison en direct.'}
            </p>
          </div>

          {!adminClaimed && authMode !== 'claim_admin' && (
            <div className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 space-y-2">
              <p className="text-[11px] font-bold text-indigo-200 leading-snug">
                Première installation détectée : vous pouvez initialiser le premier compte Administrateur.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('claim_admin');
                  setError('');
                  setSuccessMsg('');
                }}
                className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black cursor-pointer transition-all"
              >
                Initialiser le compte Admin
              </button>
            </div>
          )}
        </div>

        <div className="space-y-4 pt-6 border-t border-slate-800/80 relative z-10">
          <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
            {authMode === 'register' ? 'Déjà membre ?' : 'Nouveau sur le marché ?'}
          </span>
          <button
            type="button"
            onClick={() => {
              setAuthMode(authMode === 'register' ? 'login' : 'register');
              setError('');
              setSuccessMsg('');
            }}
            className="w-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-extrabold text-xs py-3 px-4 rounded-xl transition-all cursor-pointer text-center"
          >
            {authMode === 'register' ? 'Se connecter à un compte existant' : 'Créer un compte (Livreur, Producteur, Acheteur)'}
          </button>
        </div>
      </div>

      {/* RIGHT SIDE */}
      <div className="col-span-1 md:col-span-7 p-4 sm:p-6 md:p-8 flex flex-col justify-between space-y-4 sm:space-y-5 w-full">
        <div className="space-y-4 sm:space-y-5">
          {/* Segmented Mode Switcher Tabs */}
          <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200/80 gap-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setError('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center text-center leading-tight ${
                authMode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-900/5'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setError('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center text-center leading-tight ${
                authMode === 'register'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Créer un compte
            </button>
            {!adminClaimed && (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('claim_admin');
                  setError('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 px-1.5 sm:px-2 text-[11px] sm:text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center text-center leading-tight ${
                  authMode === 'claim_admin'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-indigo-600 hover:text-indigo-800'
                }`}
              >
                Admin 1er accès
              </button>
            )}
          </div>

          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
              {authMode === 'claim_admin'
                ? 'Initialisation du Premier Administrateur'
                : authMode === 'register'
                  ? 'Création de compte'
                  : 'Connexion'}
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              {authMode === 'claim_admin'
                ? 'Réservé à la première installation de la plateforme.'
                : authMode === 'register'
                  ? 'Renseignez vos coordonnées pour débuter (8 caractères minimum pour le mot de passe).'
                  : 'Identifiez-vous pour passer commande, discuter et suivre vos livraisons.'}
            </p>
          </div>

          {/* Real Google OAuth (only active when backend confirms GOOGLE_CLIENT_ID & SECRET are configured) */}
          {authMode !== 'claim_admin' && (
            <>
              {googleConfigured ? (
                <button
                  type="button"
                  onClick={handleInitiateGoogleAuth}
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 border border-slate-300 hover:border-slate-400 text-slate-800 text-xs font-black py-2.5 sm:py-3 rounded-xl transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98]"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#EA4335" d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.336 0 3.336 2.69 1.436 6.609l3.83 3.156z" />
                    <path fill="#34A853" d="M16.04 15.34c-1.07.727-2.455 1.16-4.04 1.16a7.077 7.077 0 0 1-6.734-4.855l-3.83 3.155C3.336 21.31 7.336 24 12 24c3.1 0 5.927-1.1 8.04-3l-4-3.66z" />
                    <path fill="#4285F4" d="M24 12c0-.773-.09-1.564-.25-2.31H12v4.62h6.736A5.85 5.85 0 0 1 16.04 18l4 3.66C22.464 19.345 24 15.936 24 12z" />
                    <path fill="#FBBC05" d="M5.266 14.235A7.012 7.012 0 0 1 4.909 12c0-.79.127-1.545.357-2.235L1.436 6.609c-.918 1.636-1.436 3.51-1.436 5.39 0 1.882.518 3.755 1.436 5.391l3.83-3.155z" />
                  </svg>
                  <span>Continuer avec Google</span>
                </button>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-[11px] text-slate-500 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Connexion Google OAuth disponible après configuration serveur (`GOOGLE_CLIENT_ID`).</span>
                </div>
              )}

              <div className="flex items-center gap-3">
                <div className="h-px bg-slate-200 flex-1" />
                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest leading-none">par e-mail</span>
                <div className="h-px bg-slate-200 flex-1" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {(authMode === 'register' || authMode === 'claim_admin') && (
              <div className="space-y-1">
                <label className="text-slate-800 text-xs font-bold block" htmlFor="auth-name">Nom complet</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    id="auth-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Aminata Koné"
                    className="w-full bg-slate-50 border border-slate-200 px-10 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-slate-800 text-xs font-bold block" htmlFor="auth-email">Adresse e-mail</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  id="auth-email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ex: contact@exemple.fr"
                  className="w-full bg-slate-50 border border-slate-200 px-10 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-800 text-xs font-bold block" htmlFor="auth-password">Mot de passe</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  id="auth-password"
                  required
                  minLength={authMode === 'login' ? 1 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-50 border border-slate-200 px-10 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            {authMode === 'claim_admin' && requiresPasscode && (
              <div className="space-y-1">
                <label className="text-slate-800 text-xs font-bold block" htmlFor="auth-admin-passcode">Code d&apos;initialisation Admin (serveur)</label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-500" />
                  <input
                    type="password"
                    id="auth-admin-passcode"
                    required
                    value={adminPasscode}
                    onChange={(e) => setAdminPasscode(e.target.value)}
                    placeholder="Saisir ADMIN_PASSCODE"
                    className="w-full bg-indigo-50/50 border border-indigo-200 px-10 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                  />
                </div>
              </div>
            )}

            {authMode === 'register' && (
              <div className="pt-1 space-y-2.5">
                <label className="text-slate-800 text-xs font-bold block">Type de compte à créer</label>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('buyer')}
                    className={`p-2 sm:p-2.5 rounded-xl border text-center sm:text-left transition-all cursor-pointer flex flex-col items-center sm:items-start gap-1 ${role === 'buyer' ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500/30' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}
                  >
                    <User className={`w-4 h-4 ${role === 'buyer' ? 'text-emerald-600' : 'text-slate-500'}`} />
                    <div>
                      <span className="block text-[11px] font-bold text-slate-800 leading-tight">Acheteur</span>
                      <span className="block text-[8.5px] text-slate-400 leading-tight hidden sm:block">Actif de suite</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('seller')}
                    className={`p-2 sm:p-2.5 rounded-xl border text-center sm:text-left transition-all cursor-pointer flex flex-col items-center sm:items-start gap-1 ${role === 'seller' ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500/30' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}
                  >
                    <Store className={`w-4 h-4 ${role === 'seller' ? 'text-emerald-600' : 'text-slate-500'}`} />
                    <div>
                      <span className="block text-[11px] font-bold text-slate-800 leading-tight">Producteur</span>
                      <span className="block text-[8.5px] text-amber-600 leading-tight hidden sm:block">Validation admin</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('driver')}
                    className={`p-2 sm:p-2.5 rounded-xl border text-center sm:text-left transition-all cursor-pointer flex flex-col items-center sm:items-start gap-1 ${role === 'driver' ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500/30' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}
                  >
                    <Bike className={`w-4 h-4 ${role === 'driver' ? 'text-emerald-600' : 'text-slate-500'}`} />
                    <div>
                      <span className="block text-[11px] font-bold text-slate-800 leading-tight">Livreur</span>
                      <span className="block text-[8.5px] text-amber-600 leading-tight hidden sm:block">Validation admin</span>
                    </div>
                  </button>
                </div>

                {role === 'seller' && (
                  <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-2xl space-y-3.5 mt-2">
                    <span className="block font-bold text-xs text-emerald-800">Détails de l&apos;exploitation agricole (soumis à validation admin)</span>

                    <div className="space-y-1">
                      <label className="text-emerald-900 text-[11px] font-bold block" htmlFor="auth-producer">Nom de la Ferme / Marque</label>
                      <input
                        type="text"
                        id="auth-producer"
                        required
                        value={producerName}
                        onChange={(e) => setProducerName(e.target.value)}
                        placeholder="Ex: Vergers Bio du Sud"
                        className="w-full bg-white border border-emerald-200/20 px-3 py-2 rounded-lg text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-emerald-900 text-[11px] font-bold block" htmlFor="auth-place">Localisation et rayon</label>
                      <div className="relative">
                        <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-emerald-600" />
                        <input
                          type="text"
                          id="auth-place"
                          required
                          value={productionPlace}
                          onChange={(e) => setProductionPlace(e.target.value)}
                          placeholder="Ex: Bingerville (à 12km)"
                          className="w-full bg-white border border-emerald-200/20 pl-8 pr-3 py-2 rounded-lg text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {role === 'driver' && (
                  <div className="p-4 bg-emerald-50/40 border border-emerald-200/60 rounded-2xl space-y-3.5 mt-2 text-left">
                    <div className="flex items-center gap-2 border-b border-emerald-100 pb-2">
                      <Bike className="w-4 h-4 text-emerald-700" />
                      <span className="font-bold text-xs text-emerald-900">Dossier de candidature Livreur (validation admin requise)</span>
                    </div>

                    <div className="space-y-1">
                      <label className="text-slate-800 text-[11px] font-bold block">Type de Véhicule de service</label>
                      <select
                        value={vehicleType}
                        onChange={(e) => setVehicleType(e.target.value as any)}
                        className="w-full bg-white border border-slate-200 p-2.5 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="cargo_bike">🚲 Vélo Cargo (Recommandé)</option>
                        <option value="bike">🚴 Vélo Classique</option>
                        <option value="scooter">🛵 Scooter Électrique</option>
                        <option value="van">🚐 Fourgonnette de livraison</option>
                        <option value="electric_car">🚗 Voiture Électrique</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-slate-800 text-[11px] font-bold block">Modèle du Véhicule</label>
                        <input
                          type="text"
                          required
                          value={vehicleModel}
                          onChange={(e) => setVehicleModel(e.target.value)}
                          placeholder="Ex: Bullitt, Omnium"
                          className="w-full bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-800 text-[11px] font-bold block">Immatriculation (Optionnel)</label>
                        <input
                          type="text"
                          value={vehiclePlate}
                          onChange={(e) => setVehiclePlate(e.target.value)}
                          placeholder="Ex: SANS / 45-AB-99"
                          className="w-full bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <DocumentUploader
                      label="Papiers du véhicule"
                      sublabel="Assurance, carte grise ou certificat"
                      docType="vehicle_paper"
                      currentFileName={vehiclePaperName}
                      onFileSelected={(fileName, fileData) => {
                        setVehiclePaperName(fileName);
                        setVehiclePaperData(fileData && fileData.startsWith('data:') ? fileData : '');
                      }}
                    />

                    <DocumentUploader
                      label="Justificatif d'identité officiel"
                      sublabel="CNI, Passeport ou Permis de conduire"
                      docType="identity_card"
                      currentFileName={identityDocName}
                      onFileSelected={(fileName, fileData) => {
                        setIdentityDocName(fileName);
                        setIdentityDocData(fileData && fileData.startsWith('data:') ? fileData : '');
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-100 p-3 rounded-xl flex gap-2 items-start text-xs text-red-700 leading-relaxed font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-xl flex gap-1.5 items-center text-xs text-emerald-700 font-semibold">
                <Check className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white text-xs font-black py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <span>
                {authMode === 'claim_admin'
                  ? 'Créer le compte Administrateur'
                  : authMode === 'register'
                    ? 'Créer mon compte & Accéder'
                    : 'Se connecter'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {onClose && (
          <div className="text-center pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-slate-400 hover:text-slate-600 font-semibold cursor-pointer py-1"
            >
              Fermer et parcourir le catalogue
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
