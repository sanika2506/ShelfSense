import { healthRules } from './decisionRules.js';

/**
 * @param {{products: unknown[]}|null} shop
 * @param {{qty: number, atRisk: number}[]} risks
 * @param {{base: number, qty: number}[]} reorders
 * @returns {number|null} A score out of 100, or null for an empty catalog.
 */
export function shopHealth(shop, risks, reorders) {
  if (!shop?.products.length) return null;

  const units = risks.reduce((total, lot) => total + lot.qty, 0);
  const atRisk = risks.reduce((total, lot) => total + lot.atRisk, 0);
  const measured = reorders.filter((item) => item.base > 0);
  const short = measured.filter((item) => item.qty > 0).length;
  const wastePenalty = units ? (healthRules.wasteWeight * atRisk) / units : 0;
  // A product needs recorded demand before a stockout can contribute to the score.
  const stockoutPenalty = measured.length ? (healthRules.stockoutWeight * short) / measured.length : 0;
  return Math.round(healthRules.maxScore - wastePenalty - stockoutPenalty);
}
