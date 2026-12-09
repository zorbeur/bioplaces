import { Product } from '../types';

export interface WholesaleLinePricing {
  baseUnitPrice: number;
  discountPercent: number;
  discountedUnitPrice: number;
  rawTotal: number;
  lineTotal: number;
  savedAmount: number;
}

/**
 * Computes deterministic wholesale tier pricing matching ProductWholesaleWidget:
 * - 1..9 units: 0% discount
 * - 10..29 units: 12% discount (Semi-gros)
 * - 30+ units: 22% discount (Gros)
 */
export function getWholesaleDiscountPercent(quantity: number): number {
  if (quantity >= 30) return 22;
  if (quantity >= 10) return 12;
  return 0;
}

export function getWholesaleLinePricing(
  product: Pick<Product, 'price'>,
  quantity: number
): WholesaleLinePricing {
  const safeQty = Math.max(0, Math.floor(Number(quantity) || 0));
  const baseUnitPrice = Math.max(0, Number(product.price) || 0);
  const discountPercent = getWholesaleDiscountPercent(safeQty);
  const discountedUnitPrice = Math.round(baseUnitPrice * (1 - discountPercent / 100));
  const rawTotal = baseUnitPrice * safeQty;
  const lineTotal = discountedUnitPrice * safeQty;
  const savedAmount = Math.max(0, rawTotal - lineTotal);

  return {
    baseUnitPrice,
    discountPercent,
    discountedUnitPrice,
    rawTotal,
    lineTotal,
    savedAmount
  };
}
