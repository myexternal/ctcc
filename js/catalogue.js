// What the club sells and charges: kit items, sizes, prices, membership fees, other fees.
// Admins edit these in the committee panel (Settings) and the website follows.
// Demo: the panel saves its settings in this browser, so the kit and join pages here
// show the changes straight away. Live: the same data comes from the database.
import { CONFIG } from './config.js';

export const CATALOGUE_KEY = 'ctcc-catalogue-demo';
export const defaultCatalogue = () => JSON.parse(JSON.stringify({
  items: CONFIG.kit.items,
  tiers: CONFIG.membership.tiers,
  fees: CONFIG.membership.otherFees || [],
}));
export function catalogue() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(CATALOGUE_KEY)); } catch { /* storage blocked: use the defaults */ }
  const d = defaultCatalogue();
  const ok = (a) => Array.isArray(a) && a.length;
  return {
    items: (ok(c?.items) ? c.items : d.items).filter((i) => !i.archived),
    tiers: (ok(c?.tiers) ? c.tiers : d.tiers).filter((t) => !t.archived),
    fees: (Array.isArray(c?.fees) ? c.fees : d.fees).filter((f) => !f.archived),
  };
}
