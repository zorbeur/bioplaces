import { Order } from '../types';
import { MapPin, AlertCircle } from 'lucide-react';

interface DeliveryHeatmapProps {
  orders: Order[];
}

export function DeliveryHeatmap({ orders }: DeliveryHeatmapProps) {
  const pendingOrders = orders.filter(o => o.status === 'pending' || o.status === 'preparing');
  
  if (pendingOrders.length === 0) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-2 h-64 flex flex-col items-center justify-center">
        <AlertCircle className="w-8 h-8 text-slate-300" />
        <h4 className="font-bold text-slate-700">Aucune commande en attente</h4>
        <p className="text-xs text-slate-500">Le radar de demande est actuellement vide.</p>
      </div>
    );
  }

  // We will create a stylized abstract heatmap over a canvas or SVG.
  // Since we don't have a real map, we will project coordinates onto a 400x200 grid.
  // Lyon bounds roughly: Lat 45.72 to 45.80, Lng 4.78 to 4.90
  const latMin = 45.72;
  const latMax = 45.80;
  const lngMin = 4.78;
  const lngMax = 4.90;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg relative flex flex-col h-64 select-none">
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
        <div className="bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 flex items-center gap-1.5 text-xs font-bold text-slate-300 shadow-xl">
          <MapPin className="w-3.5 h-3.5 text-rose-500" />
          Radar de Demande Thermique
        </div>
        <div className="bg-rose-500/20 text-rose-400 font-black text-[10px] px-2 py-0.5 rounded-md uppercase tracking-wide border border-rose-500/30">
          En direct
        </div>
      </div>

      <div className="absolute bottom-4 left-4 z-10 bg-slate-950/80 backdrop-blur-md px-3 py-2 rounded-lg border border-slate-800 text-[10px] text-slate-400 space-y-1">
        <div className="font-bold text-slate-300 uppercase tracking-widest text-[9px] mb-1">Légende Thermique</div>
        <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 blur-[2px]"></span> Forte demande</div>
        <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 blur-[1px]"></span> Demande moyenne</div>
      </div>

      {/* SVG Canvas for abstract Heatmap */}
      <svg className="w-full h-full bg-slate-900" viewBox="0 0 400 200" preserveAspectRatio="none">
        {/* Grid */}
        <defs>
          <pattern id="radar-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#radar-grid)" />
        
        <path
          d="M190,-20 Q215,80 155,130 T95,220"
          fill="none"
          stroke="#0ea5e9"
          strokeWidth="6"
          strokeOpacity="0.1"
          strokeLinecap="round"
        />

        {/* Render orders as heat points */}
        {pendingOrders.map(order => {
          // Defaults if no coords
          let lat = order.coordinates?.latitude || 45.764043;
          let lng = order.coordinates?.longitude || 4.835659;
          
          // Clamp inside bounds
          lat = Math.max(latMin, Math.min(latMax, lat));
          lng = Math.max(lngMin, Math.min(lngMax, lng));

          // Project to 400x200 (Inverted Y for latitude)
          const x = ((lng - lngMin) / (lngMax - lngMin)) * 400;
          const y = ((latMax - lat) / (latMax - latMin)) * 200;

          // Heat intensity based on order value (bigger = hotter)
          const heatRadius = Math.min(50, Math.max(15, order.total / 1000));
          
          return (
            <g key={order.id} transform={`translate(${x}, ${y})`}>
              <circle r={heatRadius} fill="url(#heat-gradient)" opacity="0.6" className="animate-pulse" />
              <circle r={heatRadius / 2} fill="#f43f5e" opacity="0.4" />
              <circle r="2" fill="#fff" />
            </g>
          );
        })}

        <defs>
          <radialGradient id="heat-gradient">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}
