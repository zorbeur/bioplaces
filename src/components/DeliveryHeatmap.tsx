import { Order } from '../types';
import { MapPin, AlertCircle } from 'lucide-react';

interface DeliveryHeatmapProps {
  orders: Order[];
}

export function DeliveryHeatmap({ orders }: DeliveryHeatmapProps) {
  const pendingOrders = orders.filter(o => o.status === 'pending' || o.status === 'preparing');
  const geolocatedOrders = pendingOrders.filter(
    (o) =>
      o.coordinates &&
      Number.isFinite(o.coordinates.latitude) &&
      Number.isFinite(o.coordinates.longitude)
  );
  
  if (pendingOrders.length === 0) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-2 h-64 flex flex-col items-center justify-center">
        <AlertCircle className="w-8 h-8 text-slate-300" />
        <h4 className="font-bold text-slate-700">Aucune commande en attente</h4>
        <p className="text-xs text-slate-500">Le radar de demande est actuellement vide.</p>
      </div>
    );
  }

  if (geolocatedOrders.length === 0) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-2 h-64 flex flex-col items-center justify-center">
        <MapPin className="w-8 h-8 text-slate-400" />
        <h4 className="font-bold text-slate-700">{pendingOrders.length} commande(s) sans coordonnée GPS</h4>
        <p className="text-xs text-slate-500 max-w-sm">
          Les acheteurs concernés ont saisi une adresse manuelle sans partager de position GPS.
        </p>
      </div>
    );
  }

  const lats = geolocatedOrders.map(o => o.coordinates!.latitude);
  const lngs = geolocatedOrders.map(o => o.coordinates!.longitude);
  const rawLatMin = Math.min(...lats);
  const rawLatMax = Math.max(...lats);
  const rawLngMin = Math.min(...lngs);
  const rawLngMax = Math.max(...lngs);
  const latPad = Math.max((rawLatMax - rawLatMin) * 0.25, 0.01);
  const lngPad = Math.max((rawLngMax - rawLngMin) * 0.25, 0.01);

  const latMin = rawLatMin - latPad;
  const latMax = rawLatMax + latPad;
  const lngMin = rawLngMin - lngPad;
  const lngMax = rawLngMax + lngPad;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg relative flex flex-col h-64 select-none">
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
        <div className="bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 flex items-center gap-1.5 text-xs font-bold text-slate-300 shadow-xl">
          <MapPin className="w-3.5 h-3.5 text-rose-500" />
          Répartition GPS ({geolocatedOrders.length} commande{geolocatedOrders.length > 1 ? 's' : ''})
        </div>
        <div className="bg-rose-500/20 text-rose-400 font-black text-[10px] px-2 py-0.5 rounded-md uppercase tracking-wide border border-rose-500/30">
          Données réelles
        </div>
      </div>

      <div className="absolute bottom-4 left-4 z-10 bg-slate-950/80 backdrop-blur-md px-3 py-2 rounded-lg border border-slate-800 text-[10px] text-slate-400 space-y-1">
        <div className="font-bold text-slate-300 uppercase tracking-widest text-[9px] mb-1">Densité par montant</div>
        <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 blur-[2px]"></span> Panier élevé</div>
        <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 blur-[1px]"></span> Panier standard</div>
      </div>

      {/* SVG Canvas projected on dynamic bounding box of geolocated orders */}
      <svg className="w-full h-full bg-slate-900" viewBox="0 0 400 200" preserveAspectRatio="none">
        <defs>
          <pattern id="radar-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.5" />
          </pattern>
          <radialGradient id="heat-gradient">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#radar-grid)" />

        {geolocatedOrders.map(order => {
          const lat = order.coordinates!.latitude;
          const lng = order.coordinates!.longitude;

          const x = ((lng - lngMin) / (lngMax - lngMin)) * 400;
          const y = ((latMax - lat) / (latMax - latMin)) * 200;
          const heatRadius = Math.min(45, Math.max(14, order.total / 1200));

          return (
            <g key={order.id} transform={`translate(${x}, ${y})`}>
              <title>#{order.id.slice(-6).toUpperCase()} — {order.total.toLocaleString('fr-FR')} FCFA</title>
              <circle r={heatRadius} fill="url(#heat-gradient)" opacity="0.6" className="animate-pulse" />
              <circle r={heatRadius / 2} fill="#f43f5e" opacity="0.4" />
              <circle r="2.5" fill="#fff" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
