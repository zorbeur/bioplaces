import { useState, useEffect } from 'react';
import { MapPin, Navigation, Loader2 } from 'lucide-react';

interface OrderMapProps {
  latitude: number | null;
  longitude: number | null;
  address: string;
  isLocating: boolean;
  onShareLocation: () => void;
}

export function OrderMap({
  latitude,
  longitude,
  address,
  isLocating,
  onShareLocation,
}: OrderMapProps) {
  const [mapUrl, setMapUrl] = useState<string>('');

  useEffect(() => {
    if (latitude !== null && longitude !== null) {
      // Create embedding string for Google Maps
      const url = `https://maps.google.com/maps?q=${latitude},${longitude}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
      setMapUrl(url);
    } else {
      // Default to Lyon coordinates if empty
      const url = `https://maps.google.com/maps?q=45.764043,4.835659&t=&z=12&ie=UTF8&iwloc=&output=embed`;
      setMapUrl(url);
    }
  }, [latitude, longitude]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-emerald-600" />
          <span>Géolocalisation de livraison</span>
        </h3>
        
        <button
          type="button"
          onClick={onShareLocation}
          disabled={isLocating}
          className="bg-emerald-50 hover:bg-emerald-100 active:scale-95 text-emerald-700 disabled:bg-slate-100 disabled:text-slate-400 font-bold text-[11px] px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Navigation className="w-3.5 h-3.5" />
          )}
          {isLocating ? 'Détection...' : 'GPS en direct'}
        </button>
      </div>

      <div className="relative rounded-xl overflow-hidden bg-slate-100 border border-slate-200 h-64 mb-3">
        {mapUrl ? (
          <iframe
            id="google-maps-embed"
            title="Saisie livraison carte"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            src={mapUrl}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
            <MapPin className="w-8 h-8 text-slate-300 mb-2 animate-bounce" />
            <p className="text-xs text-slate-400">Cliquez sur &quot;GPS en direct&quot; pour afficher la carte de livraison.</p>
          </div>
        )}
      </div>

      {latitude && longitude ? (
        <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 flex items-start gap-2.5 text-xs">
          <div className="bg-emerald-100 rounded-full p-1 mt-0.5">
            <div className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
          </div>
          <div className="space-y-1">
            <span className="font-bold text-slate-700 block">Position GPS capturée :</span>
            <span className="font-mono text-[10px] text-slate-500 block">Lat : {latitude.toFixed(6)} | Lon : {longitude.toFixed(6)}</span>
            {address && (
              <span className="text-slate-600 block mt-1 italic text-[11px]">&quot;{address}&quot;</span>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50/45 rounded-xl p-3 border border-emerald-100 text-[11px] text-emerald-800 leading-relaxed">
          📍 Partager votre position permet au livreur de trouver précisément votre emplacement en un clin d&apos;œil sans avoir à vous chercher.
        </div>
      )}
    </div>
  );
}
