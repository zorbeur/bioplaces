import React, { useState, useEffect } from 'react';
import { 
  Boxes, 
  TrendingDown, 
  Scale, 
  Truck, 
  ShieldCheck, 
  Info, 
  ShoppingBag, 
  Award,
  Sparkles,
  MapPin,
  ClipboardList
} from 'lucide-react';
import { Product } from '../types';
import { motion } from 'motion/react';

interface ProductWholesaleWidgetProps {
  product: Product | null;
  onAddBulkToCart: (product: Product, quantity: number) => void;
}

export function ProductWholesaleWidget({
  product,
  onAddBulkToCart,
}: ProductWholesaleWidgetProps) {
  // Quantitative state for lot calculation
  const [wholesaleQty, setWholesaleQty] = useState<number>(10);
  const [justAddedNotify, setJustAddedNotify] = useState<boolean>(false);
  const [activeImgIndex, setActiveImgIndex] = useState<number>(0);

  // Reset quantity when selected product changes
  useEffect(() => {
    setWholesaleQty(10); // Standard minimum bulk seed
    setJustAddedNotify(false);
    setActiveImgIndex(0);
  }, [product]);

  if (!product) {
    return (
      <div className="bg-[#FAF8F5] rounded-3xl border border-dashed border-amber-200/75 p-6 text-center space-y-4 select-none flex flex-col justify-center items-center py-12 transition-all">
        <div className="bg-amber-100/40 p-4 rounded-2xl text-amber-700">
          <Boxes className="w-8 h-8" />
        </div>
        <div className="space-y-2 max-w-[290px]">
          <h4 className="font-extrabold text-amber-950 text-xs uppercase tracking-wider">📐 Fiche de Gros & Logistique Coopérative</h4>
          <p className="text-[11px] text-stone-500 leading-relaxed font-semibold">
            Cliquez sur n&apos;importe quelle récolte du marché pour examiner instantanément ses conditionnements de gros authentiques, simuler un plan logistique et bénéficier des tarifs dégressifs d&apos;Afrique de l&apos;Ouest.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[9px] font-black uppercase text-amber-800 tracking-wider bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
          <Sparkles className="w-3.5 h-3.5 fill-amber-500 text-amber-600 animate-pulse" />
          <span>Accès Direct Grossistes & Revendeurs</span>
        </div>
      </div>
    );
  }

  // Calculate dynamic volume pricing
  const basePrice = product.price;
  
  // Custom discounts schedules based on product unit count simulation
  // 1-9 units: normal price
  // 10-29 units: 12% discount (Semi-gros)
  // 30+ units: 22% discount (Gros professionnel)
  let discountPercent = 0;
  if (wholesaleQty >= 30) {
    discountPercent = 22;
  } else if (wholesaleQty >= 10) {
    discountPercent = 12;
  }

  const unitDiscountedPrice = Math.round(basePrice * (1 - discountPercent / 100));
  const lotTotalPrice = unitDiscountedPrice * wholesaleQty;
  const savedAmount = Math.round((basePrice - unitDiscountedPrice) * wholesaleQty);

  // Generate deterministic West African bulk packing descriptions
  const getPackagingDetails = () => {
    const nameLower = product.name.toLowerCase();
    
    if (nameLower.includes('attiéké') || nameLower.includes('manioc')) {
      return {
        unitLabel: 'Panier traditionnel tressé',
        capacity: 'Grand panier en bambou aéré (~20 kg net)',
        weight: `${wholesaleQty * 2} kg de semoule fraîche`,
        palletInfo: 'Chargement direct pour triporteurs et motos de livraison',
        handling: 'À distribuer sous 48h ou conserver au frais sous bâche humide'
      };
    } else if (nameLower.includes('gombo') || nameLower.includes('plantain')) {
      return {
        unitLabel: 'Sac en toile de jute',
        capacity: 'Sac tissé agricole standard (~25 kg)',
        weight: `~ ${(wholesaleQty * 1.2).toFixed(0)} kg`,
        palletInfo: 'Empilage à même le sol sur palettes palettes en bois de teck',
        handling: 'Exige une circulation d\'air optimale pour éviter la chauffe'
      };
    } else if (nameLower.includes('karité') || nameLower.includes('miel')) {
      return {
        unitLabel: 'Caisse/Seau logistique',
        capacity: 'Jarres ou seaux plastiques scellés de 10L',
        weight: `~ ${(wholesaleQty * 0.5).toFixed(1)} kg`,
        palletInfo: 'Caisses gerbables empilables, attaches de sécurité',
        handling: 'Garantie étanche. Conserver à l\'abri du soleil direct du Sahel'
      };
    } else {
      return {
        unitLabel: 'Colis de gros',
        capacity: 'Carton recyclé renforcé de groupement',
        weight: `~ ${(wholesaleQty * 0.3).toFixed(1)} kg`,
        palletInfo: 'Poids optimisé pour cyclistes d\'Afrique rurale',
        handling: 'Stockage au sec impératif'
      };
    }
  };

  const pack = getPackagingDetails();

  const handleApplyBulk = () => {
    onAddBulkToCart(product, wholesaleQty);
    setJustAddedNotify(true);
    setTimeout(() => {
      setJustAddedNotify(false);
    }, 2500);
  };

  // Extract all photos of this product
  const allImages = product
    ? (product.images && product.images.length > 0 ? product.images : [product.imageUrl])
    : [];

  return (
    <div className="bg-[#FCFAF7] border border-amber-200/80 text-stone-900 rounded-3xl p-5 shadow-sm space-y-4 font-sans relative overflow-hidden animate-slide-up">
      {/* Soft warm sun-glow background accent */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-100/30 rounded-full blur-3xl pointer-events-none" />
      
      {/* Widget Header status */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/50 pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="bg-amber-100 border border-amber-200 p-2 rounded-xl text-amber-800 shrink-0">
            <Boxes className="w-4 h-4 shrink-0" />
          </div>
          <div className="min-w-0">
            <span className="block text-[8.5px] font-black uppercase text-amber-700 tracking-widest leading-none">Circuit de Gros Terroir</span>
            <span className="block text-xs font-black text-stone-800 uppercase tracking-wide mt-0.5 truncate">Calculateur &amp; Logistique</span>
          </div>
        </div>

        <span className="text-[9px] bg-amber-50 text-amber-800 border border-amber-200/60 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider select-none flex items-center gap-1.5 shrink-0">
          <div className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
          Tarif Grossiste
        </span>
      </div>

      {/* Selected Product Summary & Multiphoto Carousel */}
      <div className="bg-white rounded-2xl border border-stone-200/50 shadow-xs overflow-hidden flex flex-col">
        {/* Main Active Image with Prev/Next overlays */}
        <div className="aspect-video relative overflow-hidden bg-stone-100 group">
          <img 
            src={allImages[activeImgIndex]} 
            alt={product.name} 
            className="w-full h-full object-cover transition-all duration-300 transform scale-102"
            referrerPolicy="no-referrer"
          />
          
          {/* Top category pill */}
          <div className="absolute top-2.5 left-2.5 bg-slate-900/85 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-sm">
            {product.category}
          </div>

          {allImages.length > 1 && (
            <>
              {/* Prev Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImgIndex(prev => (prev === 0 ? allImages.length - 1 : prev - 1));
                }}
                className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-stone-900 w-6.5 h-6.5 rounded-full flex items-center justify-center shadow-xs transition-all pointer-events-auto cursor-pointer font-bold border border-slate-200/55"
              >
                ‹
              </button>
              {/* Next Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImgIndex(prev => (prev === allImages.length - 1 ? 0 : prev + 1));
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-stone-900 w-6.5 h-6.5 rounded-full flex items-center justify-center shadow-xs transition-all pointer-events-auto cursor-pointer font-bold border border-slate-200/55"
              >
                ›
              </button>

              {/* Bottom active count pill */}
              <div className="absolute bottom-2.5 right-2.5 bg-slate-900/80 text-white text-[9px] font-mono font-bold px-2 py-0.5 rounded-full">
                {activeImgIndex + 1} / {allImages.length}
              </div>
            </>
          )}
        </div>

        {/* Clickable Small Thumbnails */}
        {allImages.length > 1 && (
          <div className="flex gap-1.5 p-2 bg-stone-50 border-b border-stone-100 overflow-x-auto select-none">
            {allImages.map((img, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveImgIndex(i)}
                className={`w-11 h-11 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                  i === activeImgIndex ? 'border-amber-500 ring-1 ring-amber-500/20' : 'border-transparent opacity-60 hover:opacity-100'
                }`}
              >
                <img src={img} alt="" className="w-full h-full object-cover text-[8px]" referrerPolicy="no-referrer" />
              </button>
            ))}
          </div>
        )}

        {/* Text info section below images */}
        <div className="p-3 space-y-1.5">
          <span className="block text-[9.5px] text-amber-800 font-extrabold flex items-center gap-0.5 truncate leading-none">
            <MapPin className="w-2.5 h-2.5 shrink-0 text-amber-600" /> {product.producer} • {product.productionPlace}
          </span>
          <span className="block font-black text-sm text-stone-800 leading-snug">{product.name}</span>
          <p className="text-[11px] text-stone-500 font-semibold leading-relaxed">
            {product.description}
          </p>
          <div className="pt-1 flex items-center gap-1.5 border-t border-stone-100 mt-1">
            <span className="text-[10px] text-stone-500 font-medium font-sans">Prix d&apos;origine unitaire : <strong className="text-stone-950 font-black">{product.price.toLocaleString('fr-FR')} FCFA</strong> / {product.unit}</span>
          </div>
        </div>
      </div>

      {/* Dynamic Price Tier Cards */}
      <div className="space-y-1.5">
        <span className="block text-[8.5px] font-black uppercase text-stone-500 tracking-wider pl-1 font-sans">Barème Dégressif de la Coopérative</span>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          
          <div className={`px-1.5 py-2 sm:p-2.5 rounded-xl border leading-none transition-all min-w-0 ${wholesaleQty < 10 ? 'bg-amber-100/45 border-amber-300 text-stone-900 shadow-3xs' : 'bg-white border-stone-200 text-stone-400'}`}>
            <span className="block text-[8px] sm:text-[8.5px] font-extrabold uppercase tracking-tight">Détail (1-9)</span>
            <span className="block font-black text-[11px] sm:text-xs text-stone-800 mt-1 truncate">{product.price.toLocaleString('fr-FR')} F</span>
            <span className="block text-[7.5px] font-bold text-stone-400 mt-0.5">Plein Tarif</span>
          </div>

          <div className={`px-1.5 py-2 sm:p-2.5 rounded-xl border leading-none transition-all min-w-0 ${wholesaleQty >= 10 && wholesaleQty < 30 ? 'bg-amber-100/45 border-amber-300 text-stone-900 shadow-3xs' : 'bg-white border-stone-200 text-stone-400'}`}>
            <span className="block text-[8px] sm:text-[8.5px] font-extrabold uppercase tracking-tight text-amber-800">Semi-Gros</span>
            <span className="block font-black text-[11px] sm:text-xs text-amber-900 mt-1 truncate">{Math.round(product.price * 0.88).toLocaleString('fr-FR')} F</span>
            <span className="block text-[7.5px] font-black uppercase text-amber-600 mt-0.5">-12% (10-29)</span>
          </div>

          <div className={`px-1.5 py-2 sm:p-2.5 rounded-xl border leading-none transition-all min-w-0 ${wholesaleQty >= 30 ? 'bg-amber-600/10 border-amber-400 text-amber-950 shadow-3xs' : 'bg-white border-stone-200 text-stone-400'}`}>
            <span className="block text-[8px] sm:text-[8.5px] font-extrabold uppercase tracking-tight text-amber-800">Gros (30+)</span>
            <span className="block font-black text-[11px] sm:text-xs text-amber-950 mt-1 truncate">{Math.round(product.price * 0.78).toLocaleString('fr-FR')} F</span>
            <span className="block text-[7.5px] font-black uppercase text-amber-700 mt-0.5">-22% direct</span>
          </div>

        </div>
      </div>

      {/* Lot Simulator */}
      <div className="bg-white rounded-2xl p-4 border border-amber-100 space-y-3 shadow-3xs">
        <div className="flex items-center justify-between">
          <span className="text-stone-600 text-[10px] font-extrabold uppercase tracking-wider pl-0.5 flex items-center gap-1">
            <ClipboardList className="w-3.5 h-3.5 text-stone-400" /> Simulateur de Volume
          </span>
          <div className="flex items-center gap-1.5 bg-stone-100 rounded-lg p-0.5 border border-stone-200">
            <button
              onClick={() => setWholesaleQty(Math.max(2, wholesaleQty - 5))}
              className="w-5 h-5 flex items-center justify-center bg-white hover:bg-stone-50 rounded text-stone-700 active:scale-90 select-none font-bold text-xs shadow-3xs"
              title="Retirer 5"
            >
              -
            </button>
            <span className="text-xs font-black px-2 text-stone-800 min-w-[20px] text-center">{wholesaleQty}</span>
            <button
              onClick={() => setWholesaleQty(wholesaleQty + 5)}
              className="w-5 h-5 flex items-center justify-center bg-white hover:bg-stone-50 rounded text-stone-700 active:scale-90 select-none font-bold text-xs shadow-3xs"
              title="Ajouter 5"
            >
              +
            </button>
          </div>
        </div>

        {/* Input slider */}
        <div className="space-y-1">
          <input 
            type="range"
            min="2"
            max="100"
            step="1"
            value={wholesaleQty}
            onChange={(e) => setWholesaleQty(parseInt(e.target.value) || 10)}
            className="w-full h-1.5 bg-stone-100 rounded-lg appearance-none cursor-pointer accent-amber-600"
          />
          <div className="flex justify-between text-[8px] text-stone-400 font-bold uppercase px-0.5 select-none">
            <span>Minimum (2 cont.)</span>
            <span>Semi-Gros (10)</span>
            <span>Grossiste (30)</span>
            <span>Grand Lot (100)</span>
          </div>
        </div>

        {/* Price Calculations */}
        <div className="pt-2.5 border-t border-stone-100 space-y-2 text-xs text-stone-600 font-sans">
          <div className="flex justify-between">
            <span>Prix d&apos;origine brut :</span>
            <span className="line-through text-stone-400">{(basePrice * wholesaleQty).toLocaleString('fr-FR')} FCFA</span>
          </div>

          <div className="flex justify-between items-center text-stone-800">
            <span className="flex items-center gap-1">
              Prix unitaire remisé :
              {discountPercent > 0 && (
                <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded text-[8px] font-black uppercase leading-none">
                  -{discountPercent}%
                </span>
              )}
            </span>
            <span className="font-extrabold text-stone-900">{unitDiscountedPrice.toLocaleString('fr-FR')} FCFA / {product.unit}</span>
          </div>

          <div className="flex justify-between text-stone-500">
            <span>Gain réalisé :</span>
            <span className="text-emerald-700 font-bold">-{savedAmount.toLocaleString('fr-FR')} FCFA</span>
          </div>

          <div className="flex justify-between items-end pt-2 border-t border-stone-100">
            <span className="text-[10px] text-stone-500 font-black uppercase tracking-wider">Montant Final du Lot :</span>
            <span className="text-lg font-black text-amber-900">{lotTotalPrice.toLocaleString('fr-FR')} FCFA</span>
          </div>
        </div>
      </div>

      {/* Logistical Specs Detail Sheet */}
      <div className="bg-[#FAF6F0] p-3.5 rounded-2xl border border-amber-200/50 space-y-2 text-[10px] text-stone-700">
        <div className="flex items-center gap-1.5 text-amber-900 font-bold border-b border-amber-200/30 pb-1.5 mb-1.5 leading-none">
          <TrendingDown className="w-3.5 h-3.5 text-amber-700" />
          <span className="uppercase tracking-wider text-[8.5px] font-black">Spécification Logistique & Colisage d&apos;Afrique</span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 leading-normal font-medium">
          <div className="space-y-0.5">
            <span className="text-stone-400 block text-[8px] uppercase tracking-wide font-bold">Unité de transport</span>
            <span className="text-stone-800 font-bold block truncate">{pack.unitLabel}</span>
          </div>
          <div className="space-y-0.5">
            <span className="text-stone-400 block text-[8px] uppercase tracking-wide font-bold">Volume total estimé</span>
            <span className="text-stone-800 font-bold block truncate">{pack.weight}</span>
          </div>
          <div className="space-y-1 col-span-2 border-t border-amber-200/20 pt-1.5">
            <span className="text-stone-400 block text-[8px] uppercase tracking-wide font-bold">Palettisation & Manutention</span>
            <span className="text-stone-800 font-semibold block">{pack.palletInfo}</span>
          </div>
          <div className="space-y-1 col-span-2 border-t border-amber-200/20 pt-1.5">
            <span className="text-stone-400 block text-[8px] uppercase tracking-wide font-bold">Conseils de stockage local</span>
            <span className="text-amber-800 font-black block">{pack.handling}</span>
          </div>
          <div className="space-y-1 col-span-2 border-t border-amber-200/20 pt-1.5">
            <span className="text-stone-400 block text-[8px] uppercase tracking-wide font-bold">Garantie & Charte Coopérative</span>
            <span className="text-emerald-700 font-bold flex items-center gap-1 text-[9px] uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              Agrément de circuit court d&apos;Afrique certifié sain
            </span>
          </div>
        </div>
      </div>

      {/* Add Bulk Action */}
      <div className="space-y-2">
        <button
          onClick={handleApplyBulk}
          className={`w-full py-3.5 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.98] ${
            justAddedNotify 
              ? 'bg-emerald-600 text-white' 
              : 'bg-amber-950 hover:bg-amber-900 hover:shadow-xs text-white'
          }`}
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span>
            {justAddedNotify 
              ? '✓ Lot réservé & ajouté au panier avec rabais !' 
              : `Acheter ce Lot de Gros (${wholesaleQty} Contenants)`}
          </span>
        </button>

        <p className="text-[9px] text-stone-500 text-center leading-normal">
          * Les prix dégressifs de gros s&apos;appliquent d&apos;office dans votre panier logistique. La coopérative confirme la disponibilité en stock réel sous 2 heures.
        </p>
      </div>
    </div>
  );
}
