import React, { useState } from 'react';
import { Plus, Minus, Star, MapPin, Search, FileText } from 'lucide-react';
import { Product } from '../types';
import confetti from 'canvas-confetti';

interface ProductCardProps {
  key?: string;
  product: Product;
  quantityInCart: number;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onSelectProduct?: (product: Product) => void;
  isSelected?: boolean;
}

export function ProductCard({
  product,
  quantityInCart,
  onUpdateQuantity,
  onSelectProduct,
  isSelected = false,
}: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const handleAddWithAnimation = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Flying particles towards the cart icon (top right)
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;

    confetti({
      particleCount: 8,
      spread: 40,
      startVelocity: 20,
      origin: { x, y },
      colors: ['#10b981', '#059669', '#34d399', '#fcd34d'],
      disableForReducedMotion: true,
      zIndex: 100,
      gravity: 0.8,
      scalar: 0.8,
      ticks: 80,
    });

    onUpdateQuantity(product.id, quantityInCart + 1);
  };

  return (
    <div
      id={`product-card-${product.id}`}
      onClick={() => onSelectProduct?.(product)}
      className={`rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 flex flex-col h-full group cursor-pointer ${
        isSelected
          ? 'bg-amber-50/10 border-2 border-amber-600 ring-2 ring-amber-500/20 translate-y-[-2px]'
          : 'bg-white border border-slate-200 hover:border-slate-300'
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Product Image */}
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-50">
        <img
          src={product.imageUrl}
          alt={product.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        
        {/* Category Tag */}
        <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs text-slate-800 text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-xs">
          {product.category}
        </span>

        {/* Rating Tag */}
        <span className="absolute top-3 right-3 bg-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-lg shadow-xs flex items-center gap-1">
          <Star className="w-3 h-3 fill-white text-amber-500" />
          {product.rating}
        </span>

        {/* Top Floating Wholesale Quick Indicator */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectProduct?.(product);
          }}
          className={`absolute bottom-3 left-3 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider shadow-sm transition-all duration-300 flex items-center gap-1 ${
            isSelected 
              ? 'bg-amber-600 text-white animate-pulse' 
              : 'bg-slate-900/85 text-amber-400 group-hover:bg-amber-900 group-hover:bg-opacity-100 group-hover:text-white'
          }`}
        >
          <FileText className="w-3 h-3" />
          <span>Fiche active</span>
        </button>
      </div>

      {/* Product Metadata & Content */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div className="space-y-1.5">
          {/* Farm/Producer Info */}
          <div className="text-slate-400 text-[10.5px] flex items-center flex-wrap gap-x-1.5 gap-y-0.5 font-semibold min-w-0">
            <span className="text-amber-700 font-extrabold truncate">{product.producer}</span>
            <span className="text-slate-200">•</span>
            <span className="flex items-center gap-0.5 text-slate-500 min-w-0">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> <span className="truncate">{product.productionPlace}</span>
            </span>
          </div>

          {/* Product Title */}
          <h3 className="font-extrabold text-slate-800 text-sm leading-snug group-hover:text-amber-800 transition-colors">
            {product.name}
          </h3>

          {/* Description */}
          <p className="text-slate-500 text-[11px] leading-normal line-clamp-2">
            {product.description}
          </p>
        </div>

        {/* Action Button/Quantity Selector */}
        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
          {/* Fiche de Gros Button trigger */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectProduct?.(product);
            }}
            className={`w-full py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-all flex items-center justify-center gap-1.5 ${
              isSelected 
                ? 'bg-amber-500/15 border-amber-300 text-amber-800 font-black' 
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Consulter & simuler en gros</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Price & Unit */}
            <div className="space-y-0.5">
              <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider">Tarif Unitaire</span>
              <div className="flex items-baseline gap-0.5">
                <span className="text-sm font-black text-slate-900">{product.price.toLocaleString('fr-FR')} FCFA</span>
                <span className="text-slate-500 text-[10px] font-semibold">/{product.unit}</span>
              </div>
            </div>

            <div>
              {quantityInCart > 0 ? (
                <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl p-1 gap-2 transition-all">
                  <button
                    type="button"
                    id={`btn-decrease-${product.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateQuantity(product.id, quantityInCart - 1);
                    }}
                    className="w-7 h-7 bg-white hover:bg-slate-200 active:scale-95 text-slate-700 rounded-lg flex items-center justify-center shadow-xs transition-all cursor-pointer"
                    title="Diminuer"
                  >
                    <Minus className="w-3 h-3 text-slate-600" />
                  </button>
                  <span className="font-black text-slate-800 text-xs w-4 text-center">
                    {quantityInCart}
                  </span>
                  <button
                    type="button"
                    id={`btn-increase-${product.id}`}
                    onClick={handleAddWithAnimation}
                    className="w-7 h-7 bg-white hover:bg-slate-200 active:scale-95 text-slate-700 rounded-lg flex items-center justify-center shadow-xs transition-all cursor-pointer"
                    title="Augmenter"
                  >
                    <Plus className="w-3 h-3 text-slate-600" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  id={`btn-add-to-cart-${product.id}`}
                  onClick={handleAddWithAnimation}
                  className="bg-amber-950 hover:bg-amber-900 hover:shadow-amber-100 active:scale-95 text-white font-black text-[11px] px-3.5 py-2 rounded-xl transition-all flex items-center gap-1 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter au Panier
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
