// CTCC committee panel, DEMO build.
// Everything here runs on made-up data kept in this browser only.
// The real build swaps the `db` functions below for Supabase calls (same shapes):
// members, payments, kit_orders, numbers, activity_log, with row-level security
// so only invited committee logins can read or change anything.
import { CONFIG } from '../js/config.js';
import { defaultCatalogue, CATALOGUE_KEY } from '../js/catalogue.js';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (n) => '€' + (Math.round(n * 100) / 100).toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: demo still works for this visit */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
const sess = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
  del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
};
const ICON = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  members: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.8.3 5 2.6 5 5.8"/>',
  payments: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M7 15h3"/>',
  kit: '<path d="M8 3l-5 3 2 4 3-1.5V21h8V8.5L19 10l2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>',
  numbers: '<path d="M9 3L7 21M17 3l-2 18M4 8.5h17M3 15.5h17"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  reports: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h7"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  letters: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/>',
  team: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>',
  out: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
  download: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  euro: '<path d="M17 6.5A6.5 6.5 0 1 0 17 17.5"/><path d="M4 10.5h9M4 13.5h9"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
};
const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- season ---------- */
const SEASON = CONFIG.season;
const MONTHS = Array.from({ length: 10 }, (_, i) => ({ key: `${SEASON}-${String(i + 1).padStart(2, '0')}`, short: new Date(SEASON, i, 1).toLocaleString('en-GB', { month: 'short' }) }));
const TODAY = new Date(SEASON, 2, 15);            // demo "today": 15 March 2027
const NOW = 2;                                    // index of March
// Kit items, sizes, prices and fees come from Settings (db.cat), which admins edit.
let TIERS = {}, ITEMS = {};
function applyCat(c) { TIERS = Object.fromEntries(c.tiers.map((t) => [t.id, t])); ITEMS = Object.fromEntries(c.items.map((i) => [i.id, i])); }
applyCat(defaultCatalogue());
// Every size in use, in the order the items list them (for count tables).
const allSizes = () => { const out = []; for (const it of db.cat.items) for (const z of it.sizes || []) if (!out.includes(z)) out.push(z); for (const o of db.orders) for (const l of o.lines) if (l.size && !out.includes(l.size)) out.push(l.size); return out; };
const monthlyFee = (tier) => Math.round((TIERS[tier]?.fee ?? 0) / MONTHS.length * 100) / 100;
const dstr = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const iso = (y, m, d, h = 12, mi = 0) => new Date(y, m, d, h, mi).toISOString();
const METHODS = ['Bank transfer', 'MobilePay', 'Cash', 'Online'];
// Where the kit is. Kits are ordered from the printer in lots: one "kit list" per lot.
// An order not on a list yet is "new". Payment is tracked separately: kits go to print paid or not,
// but are only handed over once paid.
const STATUSES = [['new', 'New, not on a list'], ['listed', 'On an open list'], ['printer', 'At printer'], ['ready', 'Ready to collect'], ['delivered', 'Delivered']];
const stLabel = (k) => STATUSES.find(([x]) => x === k)?.[1] ?? k;

/* ---------- demo data ---------- */
const KEY = 'ctcc-admin-demo-v3';
const NAMES = ['Ruwan Fernando', 'Dinuka Herath', 'Lahiru Wickramasinghe', 'Isuru Bandara', 'Chamod Dissanayake', 'Tharaka Gunawardena', 'Sahan Weerasinghe', 'Kavindu Ekanayake', 'Ashen Liyanage', 'Milan Rathnayake', 'Sanjaya Kumara', 'Dulaj Madushanka', 'Hasitha Ranasinghe', 'Ravindu Kodikara', 'Pasan Abeysekara', 'Matti Virtanen', 'Aleksi Korhonen', 'Ahmed Raza', 'Arjun Menon', 'Imran Qadir', 'Lukas Niemi', 'Nadeesha Silva', 'Chathura Jayalath', 'Dilshan Wijesuriya'];

// The real committee. Officers start as Admins, board members as Viewers; admins change this in Team.
function seedTeam() {
  return [['Sharada Jayaweera', 'Chairman', 'admin'], ['Srimal Shirantha', 'Vice Chairman', 'admin'], ['Yasintha Anuranga', 'Secretary', 'admin'], ['Yohan Perera', 'Treasurer', 'admin'],
    ['Charitha Chandana', 'Board member', 'viewer'], ['Gayan Samarathunga', 'Board member', 'viewer'], ['Moditha Subasinghe', 'Board member', 'viewer'], ['Vikum Jayasekera', 'Board member', 'viewer'], ['Charuka Janith', 'Board member', 'viewer'], ['Mohamed Aashif', 'Board member', 'viewer']]
    .map(([name, title, access], i) => ({ id: 't' + (i + 1), name, title, access, email: '', status: 'active' }));
}
function seed() {
  const members = NAMES.map((name, i) => {
    const tier = i === 20 || i === 21 ? 'supporter' : i % 7 === 3 ? 'student' : 'player';
    const isNew = i >= 21;
    return {
      id: 'm' + String(i + 1).padStart(2, '0'), name,
      email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com',
      phone: '+358 40 ' + String(1000000 + i * 37919).slice(1, 4) + ' ' + String(1000 + i * 271).slice(-4),
      birthYear: 1985 + (i * 7) % 18, tier,
      plan: tier === 'supporter' || i % 3 === 0 ? 'full' : 'monthly',
      status: isNew ? 'new' : 'active',
      joined: isNew ? iso(SEASON, 2, 9 + i - 21, 19, 12) : iso(SEASON - 1, 11, 1 + (i % 24), 18),
      consent: true,
    };
  });
  const payments = {};
  members.forEach((m, i) => {
    if (m.status !== 'active') return;
    const by = 'Treasurer';
    if (m.plan === 'full') {
      if (i % 9 !== 6) payments[m.id + '|full'] = { amount: TIERS[m.tier].fee, method: METHODS[i % 3], date: iso(SEASON, 0, 5 + (i % 20)), by };
    } else {
      for (let k = 0; k <= NOW; k++) {
        const skip = (i % 5 === 1 && k === NOW) || (i % 8 === 2 && k >= 1);
        if (!skip) payments[`${m.id}|${MONTHS[k].key}`] = { amount: monthlyFee(m.tier), method: METHODS[(i + k) % 3], date: iso(SEASON, k, 3 + (i % 9)), by };
      }
    }
  });
  const numPlan = [['7', 0, 'current'], ['0', 1, 'current'], ['18', 2, 'current'], ['45', 4, 'current'], ['1001', 5, 'current'], ['17', 7, 'current'],
    ['23', 8, 'website'], ['99', 10, 'website'], ['3', 11, 'website'], ['10', 13, 'website'], ['27', 15, 'website'], ['64', 17, 'website'], ['333', 19, 'website']];
  const numbers = numPlan.map(([no, mi, src], k) => ({ no, memberId: members[mi].id, source: src, at: iso(SEASON - 1, 11, 2 + k, 20) }));
  const orderPlan = [
    [0, [['shirt', 'L', 1], ['trousers', 'L', 1]], 'delivered', true], [1, [['shirt', 'M', 1], ['cap', '', 1]], 'printer', true],
    [2, [['shirt', 'XL', 1]], 'printer', false], [4, [['shirt', 'M', 1], ['shirt_ls', 'M', 1]], 'ready', true],
    [5, [['shirt', '2XL', 1], ['trousers', '2XL', 1]], 'ready', false], [7, [['shirt', 'S', 1]], 'ordered', false],
    [8, [['shirt', 'L', 1], ['jacket', 'L', 1]], 'ordered', false], [10, [['shirt', 'M', 1], ['trousers', 'M', 1], ['cap', '', 1]], 'ordered', true],
    [11, [['shirt', 'L', 1], ['trousers', 'L', 2], ['jacket', 'L', 1]], 'ordered', false], [13, [['shirt', 'XL', 1], ['shirt_ls', 'XL', 1], ['cap', '', 1]], 'ordered', true],
    [15, [['shirt', 'M', 1], ['jacket', 'M', 1], ['cap', '', 2]], 'ordered', false], [17, [['shirt', 'L', 1], ['trousers', 'L', 1], ['jacket', 'XL', 1]], 'ordered', true],
    [3, [['jacket', 'S', 1], ['cap', '', 1]], 'ordered', true], [9, [['trousers', 'XL', 2], ['cap', '', 1]], 'ordered', false],
  ];
  const orders = orderPlan.map(([mi, lines, status, paid], k) => {
    const m = members[mi]; const num = numbers.find((n) => n.memberId === m.id);
    return { id: 'K-' + (1001 + k), memberId: m.id, nameOnBack: m.name.split(' ').pop().toUpperCase().slice(0, CONFIG.kit.nameMaxLength), number: num?.no ?? '',
      lines: lines.map(([item, size, qty]) => ({ item, size, qty, price: ITEMS[item]?.price ?? 0 })), status, paid, method: paid ? METHODS[k % 4] : '', created: iso(SEASON, 0, 8 + k, 20, 15) };
  });
  // List 1 went to the printer on 13 Jan and has partly arrived; K-1009 was added after it was sent.
  // List 2 is still being collected. The rest are new orders.
  const lists = [{ id: 'L1', no: 1, created: iso(SEASON, 0, 12, 19), sentAt: iso(SEASON, 0, 13, 10) }, { id: 'L2', no: 2, created: iso(SEASON, 0, 20, 19), sentAt: null }];
  const place = { 0: ['L1', 'delivered'], 1: ['L1', 'printer'], 2: ['L1', 'printer'], 3: ['L1', 'ready'], 4: ['L1', 'ready'], 5: ['L2', 'listed'], 6: ['L2', 'listed'], 7: ['L2', 'listed'], 8: ['L1', 'printer', true] };
  orders.forEach((o, k) => { const x = place[k]; o.listId = x?.[0] ?? null; o.status = x?.[1] ?? 'new'; o.extra = !!x?.[2]; });
  const log = [
    { at: iso(SEASON, 2, 14, 21, 4), who: 'Website', text: `New member signed up: ${members[23].name}` },
    { at: iso(SEASON, 2, 13, 18, 40), who: 'Treasurer', text: `Marked ${members[4].name} paid for Mar (MobilePay)` },
    { at: iso(SEASON, 2, 12, 20, 10), who: 'Website', text: `New member signed up: ${members[22].name}` },
    { at: iso(SEASON, 2, 11, 9, 30), who: 'Secretary', text: 'List 1 arrived: 3 orders ready to collect, 2 still at the printer' },
    { at: iso(SEASON, 2, 10, 19, 55), who: 'Website', text: `New member signed up: ${members[21].name}` },
    { at: iso(SEASON, 2, 8, 17, 5), who: 'Treasurer', text: `Changed shirt number of ${members[7].name} from 71 to 17 (player's request)` },
    { at: iso(SEASON, 2, 4, 12, 0), who: 'Online payment', text: `${members[10].name} paid kit order K-1008` },
  ];
  // Custom amounts: one member paid part of March, one paid ahead, one paid a tournament fee.
  const mi = members.find((m, i) => i % 5 === 1 && m.plan === 'monthly' && m.status === 'active');
  if (mi) payments[`${mi.id}|${MONTHS[NOW].key}`] = { amount: 5, method: 'Cash', date: iso(SEASON, 2, 12), by: 'Treasurer' };
  const otherPays = [{ id: 'op1', mid: members[4].id, kind: 'fee', name: 'Tournament entry', amount: 15, method: 'MobilePay', date: iso(SEASON, 2, 9), by: 'Treasurer' }];
  return { members, payments, numbers, orders, lists, log, otherPays, cat: defaultCatalogue(), team: seedTeam() };
}

let db = store.get(KEY) || seed();
if (!db.cat) db.cat = defaultCatalogue();
if (!db.otherPays) db.otherPays = [];
if (!db.team) db.team = seedTeam();
if (!db.lists) {   // older demo data had a status per order and no lists
  db.lists = [];
  const sent = db.orders.filter((o) => ['printer', 'ready', 'delivered'].includes(o.status));
  if (sent.length) db.lists.push({ id: 'L1', no: 1, created: sent[0].created, sentAt: sent[0].created });
  for (const o of db.orders) { const s0 = ['printer', 'ready', 'delivered'].includes(o.status); o.listId = s0 ? 'L1' : null; if (!s0) o.status = 'new'; o.extra = false; }
}
applyCat(db.cat);
// The website's kit and join pages read the catalogue from here (demo: same browser).
const save = () => { store.set(KEY, db); store.set(CATALOGUE_KEY, db.cat); };
save();

/* ---------- derived ---------- */
const mem = (id) => db.members.find((m) => m.id === id);
const active = () => db.members.filter((m) => m.status === 'active');
// A period counts as paid only when the full amount is in. Part payments show as "€5 of €12".
const rec = (mid, period) => db.payments[`${mid}|${period}`];
const paid = (mid, period) => { const r = rec(mid, period); const m = mem(mid); return r && (!m || r.amount >= amountFor(m, period) - 0.004) ? r : null; };
const creditOf = (mid) => db.otherPays.filter((x) => x.mid === mid && x.kind === 'credit').reduce((s, x) => s + x.amount, 0);
const periodsDue = (m) => m.plan === 'full' ? ['full'] : MONTHS.slice(0, NOW + 1).map((x) => x.key);
const amountFor = (m, period) => period === 'full' ? TIERS[m.tier].fee : monthlyFee(m.tier);
function money(m) {
  if (m.status !== 'active') return { due: 0, paid: 0, out: 0, late: [] };
  let due = 0, pd = 0, got = creditOf(m.id); const late = [];
  for (const p of periodsDue(m)) { const a = amountFor(m, p); const r = rec(m.id, p)?.amount || 0; due += a; pd += Math.min(r, a); if (r < a - 0.004) late.push(p); }
  for (const [k, v] of Object.entries(db.payments)) if (k.startsWith(m.id + '|')) got += v.amount;
  // paid = towards what's due so far; got = everything received, including months paid ahead
  return { due, paid: pd, got, out: Math.round((due - pd) * 100) / 100, late };
}
const behind = () => active().filter((m) => money(m).late.length);
const numberOf = (mid) => db.numbers.find((n) => n.memberId === mid)?.no ?? '';
const orderTotal = (o) => o.lines.reduce((s, l) => s + (l.price ?? ITEMS[l.item]?.price ?? 0) * l.qty, 0);   // orders keep the price they were placed at
const periodLabel = (p) => p === 'full' ? 'full year' : MONTHS.find((x) => x.key === p)?.short ?? p;
const numSort = (a, b) => Number(a) - Number(b);
// Shirt numbers ignore leading zeros: 0 = 00, 7 = 07. Returns '' for anything that isn't digits.
const normNo = (v) => /^\d+$/.test(String(v).trim()) ? String(parseInt(String(v).trim(), 10)) : '';

/* ---------- session / role ---------- */
let role = sess.get('ctcc-admin-role');
const isAdmin = () => role === 'admin';
const me = () => isAdmin() ? { name: 'Treasurer', role: 'Admin' } : { name: 'Board member', role: 'Viewer' };
function addLog(text, who = me().name) { db.log.unshift({ at: new Date().toISOString(), who, text }); }

/* ---------- toast ---------- */
let toastT;
function toast(msg, undo) {
  const t = $('#toast'); $('#toastMsg').textContent = msg;
  const u = $('#toastUndo'); u.hidden = !undo; u.onclick = () => { undo(); t.classList.remove('on'); };
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 5000 : 2600);
}

/* ---------- sheet ---------- */
let sheetRefresh = null, lastFocus = null, sheetDirty = false, sheetOpen = '';
// Focus a field only where there's a real keyboard: on phones it would pop the keyboard over the sheet.
const fine = matchMedia('(pointer:fine)');
const focusIf = (el) => { if (el && fine.matches) el.focus({ preventScroll: true }); };
function openSheet(title, render, key = '') {
  if ($('#sheet').hidden) lastFocus = document.activeElement;
  const sh = $('#sheet'), sc = $('#scrim');
  $('#sheetTitle').textContent = title; sheetDirty = false; sheetOpen = key; $('#discard')?.remove();
  sheetRefresh = () => { $('#sheetBody').innerHTML = ''; render($('#sheetBody')); };
  sheetRefresh();
  sh.hidden = false; sc.hidden = false;
  $('#app').inert = true;                                  // keyboard and screen readers stay inside the sheet
  requestAnimationFrame(() => { sh.classList.add('on'); sc.classList.add('on'); });
  setTimeout(() => { if (!sh.contains(document.activeElement)) $('#sheetX').focus({ preventScroll: true }); }, 50);
  writeQuery();
}
function closeSheet() {
  const sh = $('#sheet'), sc = $('#scrim');
  if (sh.hidden) return;
  sh.classList.remove('on'); sc.classList.remove('on'); sheetRefresh = null; sheetDirty = false; sheetOpen = '';
  $('#discard')?.remove(); $('#app').inert = false;
  setTimeout(() => { sh.hidden = true; sc.hidden = true; }, reduce ? 0 : 320);
  lastFocus?.focus?.({ preventScroll: true });
  writeQuery();
}
// X, Esc and tapping outside: ask first if something was typed and not saved.
function requestClose() {
  if (!sheetDirty) { closeSheet(); return; }
  if ($('#discard')) { $('#discardKeep').focus(); return; }
  const bar = document.createElement('div'); bar.id = 'discard'; bar.className = 'discard'; bar.setAttribute('role', 'alertdialog'); bar.setAttribute('aria-label', 'Unsaved changes');
  bar.innerHTML = '<p><b>Discard your changes?</b> What you typed here hasn’t been saved.</p><div><button type="button" class="btn btn-line btn-sm" id="discardKeep">Keep editing</button><button type="button" class="btn btn-bad btn-sm" id="discardYes">Discard</button></div>';
  $('#sheet header').after(bar);
  $('#discardKeep').onclick = () => { bar.remove(); };
  $('#discardYes').onclick = () => closeSheet();
  $('#discardKeep').focus();
}
$('#sheetX').addEventListener('click', requestClose);
$('#scrim').addEventListener('click', requestClose);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) requestClose(); });
$('#sheetBody').addEventListener('input', (e) => { if (e.target.closest('form') && !e.target.matches('[type=search]')) sheetDirty = true; e.target.removeAttribute?.('aria-invalid'); });
addEventListener('beforeunload', (e) => { if (sheetDirty) { e.preventDefault(); e.returnValue = ''; } });

// Form errors: shown right under the field they're about, announced, and the field gets focus.
const ERR_FIELDS = [[/amount|above 0/i, ['amount']], [/price/i, ['price']], [/fee/i, ['fee']], [/email/i, ['email']], [/who paid/i, ['m']], [/what it was for/i, ['note']],
  [/digits|taken|already has|a number/i, ['v', 'no']], [/member/i, ['v', 'm']], [/name/i, ['name']]];
let lastErr = '';
new MutationObserver(() => {
  const err = $('#sheetBody #ferr'); if (!err) { lastErr = ''; return; }
  const msg = err.textContent.trim(); if (msg === lastErr) return; lastErr = msg; if (!msg) return;
  err.setAttribute('role', 'alert');
  const f = err.closest('form'); if (!f) return;
  const names = (ERR_FIELDS.find(([re]) => re.test(msg)) || [, []])[1];
  const field = names.map((n) => f.elements[n]).find((x) => x && x.tagName) || [...f.querySelectorAll('[required]')].find((x) => !x.value);
  if (!field) return;
  field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', 'ferr');
  (field.closest('label') || field).after(err);
  field.focus({ preventScroll: false });
}).observe($('#sheetBody'), { childList: true, subtree: true, characterData: true });

/* ---------- csv / download ---------- */
function download(name, text, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([type.startsWith('text/csv') ? '﻿' + text : text], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const csv = (rows) => rows.map((r) => r.map((c) => { const s = String(c ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\n');
const REPORTS = {
  members: () => ['ctcc-members.csv', 'All members', [['Name', 'Email', 'Phone', 'Born', 'Membership', 'Plan', 'Status', 'Joined', 'No.', 'Paid to date €', 'Outstanding €'],
    ...db.members.map((m) => { const x = money(m); return [m.name, m.email, m.phone, m.birthYear, TIERS[m.tier].name, m.plan === 'full' ? 'Full year' : 'Monthly', m.status, dstr(m.joined), numberOf(m.id), x.got, x.out]; })]],
  payments: () => ['ctcc-payments-' + SEASON + '.csv', `Membership payments ${SEASON}`, [['Name', 'Plan', ...MONTHS.map((x) => x.short), 'Full year', 'Paid €', 'Outstanding €'],
    ...active().map((m) => { const x = money(m); return [m.name, m.plan === 'full' ? 'Full year' : 'Monthly', ...MONTHS.map((mo) => m.plan === 'monthly' ? payCell(m, mo.key) : ''), m.plan === 'full' ? payCell(m, 'full') : '', x.got, x.out]; })]],
  behind: () => ['ctcc-behind-' + MONTHS[NOW].key + '.csv', `Behind on payments, ${MONTHS[NOW].short} ${SEASON}`, [['Name', 'Phone', 'Email', 'Unpaid', 'Outstanding €'], ...behind().map((m) => { const x = money(m); return [m.name, m.phone, m.email, x.late.map(periodLabel).join(', '), x.out]; })]],
  orders: () => ['ctcc-kit-orders.csv', 'Kit orders', [['Order', 'Member', 'Name on back', 'No.', 'Items', 'Total €', 'Paid', 'List', 'Status', 'Ordered'],
    ...db.orders.map((o) => [o.id, mem(o.memberId)?.name ?? '', o.nameOnBack, o.number, o.lines.map((l) => `${l.qty}× ${ITEMS[l.item]?.name}${l.size ? ' ' + l.size : ''}`).join(', '), orderTotal(o), o.paid ? 'yes' : 'no', listOf(o.listId) ? listName(listOf(o.listId)) : '', o.extra ? 'Extra, not sent' : stLabel(o.status), dstr(o.created)])]],
  counts: () => { const c = kitCounts(); return ['ctcc-kit-counts.csv', 'Kit counts by size', [['Item', ...allSizes(), 'One size', 'Total'], ...c.rows.map((r) => [r.name, ...allSizes().map((sz) => r.by[sz] || 0), r.by[''] || 0, r.total])]]; },
  printer: () => ['ctcc-printer-list.csv', 'Printer list: numbered shirts on lists, not yet received', [['No.', 'Name on back', 'Item', 'Size', 'Qty'], ...printerRows().map((r) => [r.number, r.nameOnBack, r.item, r.size, r.qty])]],
  pnl: () => { const P = pnl(); return ['ctcc-profit-and-loss-' + SEASON + '.csv', `Profit and loss ${SEASON}`, [['Type', 'Category', 'Amount €'], ...P.inc.map(([c, v]) => ['Income', c, v]), ['Income', 'Total income', P.ti], ...P.exp.map(([c, v]) => ['Expense', c, v]), ['Expense', 'Total expenses', P.te], ['', P.net >= 0 ? 'Surplus' : 'Deficit', Math.abs(P.net)]]]; },
  ledger: () => ['ctcc-transactions-' + SEASON + '.csv', `All transactions ${SEASON}`, [['Date', 'Type', 'Category', 'Description', 'Event', 'In €', 'Out €', 'Status', 'Slip'], ...allTx().slice().reverse().map((t) => [dstr(t.date), t.type === 'in' ? 'Income' : 'Expense', t.category, t.note, db.events.find((e) => e.id === t.eventId)?.name ?? '', t.type === 'in' ? t.amount : '', t.type === 'out' ? t.amount : '', t.paid ? 'Paid' : `Due ${dstr(t.due || t.date)}`, t.attachment || ''])]],
  sponsors: () => ['ctcc-sponsors-' + SEASON + '.csv', `Sponsors and donors ${SEASON}`, [['Name', 'Contact', 'Email', 'Package', 'Amount €', 'In kind', 'Status'], ...db.sponsors.map((x) => [x.name, x.contact, x.email, x.pkg, x.amount, x.inKind, x.status])]],
};
function kitCounts() {
  const rows = db.cat.items.filter((it) => !it.archived || db.orders.some((o) => o.lines.some((l) => l.item === it.id))).map((it) => ({ id: it.id, name: it.name, sized: !!it.sizes?.length, by: {}, total: 0 }));
  for (const o of db.orders) for (const l of o.lines) { const r = rows.find((x) => x.id === l.item); if (!r) continue; r.by[l.size] = (r.by[l.size] || 0) + l.qty; r.total += l.qty; }
  return { rows, total: rows.reduce((s, r) => s + r.total, 0) };
}
/* ---------- kit lists ---------- */
const listOf = (id) => db.lists.find((l) => l.id === id);
const listName = (l) => `List ${l.no}`;
const listOrders = (l) => db.orders.filter((o) => o.listId === l.id);
const listsNewest = () => db.lists.slice().sort((a, b) => b.no - a.no);
const nextListNo = () => Math.max(0, ...db.lists.map((l) => l.no)) + 1;
const newOrders = () => db.orders.filter((o) => o.status === 'new');
const LSTATE = { open: ['Open', 'gold'], sent: ['At printer', ''], part: ['Partly received', 'warn'], received: ['Received', 'ok'] };
function listState(l) {
  const os = listOrders(l); if (!l.sentAt) return 'open';
  const atP = os.filter((o) => o.status === 'printer' && !o.extra).length; const got = os.filter((o) => o.status === 'ready' || o.status === 'delivered').length;
  return atP ? (got ? 'part' : 'sent') : got ? 'received' : 'sent';
}
function placeChip(o) {
  const L = listOf(o.listId);
  if (o.status === 'new' || !L) return '<span class="chip new">New · not on a list</span>';
  if (o.status === 'delivered') return `<span class="chip">${listName(L)} · delivered</span>`;
  if (o.status === 'ready') return `<span class="chip ok">${listName(L)} · ready</span>`;
  if (o.extra) return `<span class="chip warn">${listName(L)} · extra, not sent</span>`;
  return `<span class="chip">${listName(L)} · ${o.status === 'printer' ? 'at printer' : 'open'}</span>`;
}
// Put orders on a list ('new' starts one). On a list already sent, they become extras to send on their own.
function addToList(orders, listId) {
  const mov = orders.filter((o) => o.status !== 'ready' && o.status !== 'delivered'); if (!mov.length) return null;
  const prev = mov.map((o) => [o, { listId: o.listId, status: o.status, extra: o.extra }]);
  let L = listOf(listId); let made = null;
  if (!L) { L = made = { id: 'L' + Date.now().toString(36), no: nextListNo(), created: new Date().toISOString(), sentAt: null }; db.lists.push(L); }
  mov.forEach((o) => { if (o.listId === L.id && o.status !== 'new') return; o.listId = L.id; o.status = L.sentAt ? 'printer' : 'listed'; o.extra = !!L.sentAt; });
  addLog(`${mov.length === 1 ? `Kit order ${mov[0].id}` : `${mov.length} kit orders`} added to ${made ? 'new ' : ''}${listName(L)}${L.sentAt ? ' after it was sent (extras)' : ''}${mov.length > 1 ? ': ' + mov.map((o) => o.id).join(', ') : ''}`);
  save();
  return { L, n: mov.length, made, undo: () => { prev.forEach(([o, x]) => Object.assign(o, x)); if (made) db.lists = db.lists.filter((l) => l !== made); db.log.shift(); save(); rerender(); } };
}
function takeOffList(orders) {
  const mov = orders.filter((o) => o.status === 'listed' || o.status === 'printer'); if (!mov.length) return null;
  const prev = mov.map((o) => [o, { listId: o.listId, status: o.status, extra: o.extra }]);
  mov.forEach((o) => { o.listId = null; o.status = 'new'; o.extra = false; });
  addLog(`${mov.length === 1 ? `Kit order ${mov[0].id}` : `${mov.length} kit orders`} taken off their list`); save();
  return { n: mov.length, undo: () => { prev.forEach(([o, x]) => Object.assign(o, x)); db.log.shift(); save(); rerender(); } };
}
function sendList(L) {
  const os = listOrders(L).filter((o) => o.status === 'listed'); if (!os.length) { toast(`${listName(L)} is empty. Add orders first.`); return; }
  L.sentAt = new Date().toISOString(); os.forEach((o) => { o.status = 'printer'; o.extra = false; });
  addLog(`${listName(L)} sent to the printer (${os.length} order${os.length === 1 ? '' : 's'})`); save(); rerender();
  openBatch(os, () => { os.forEach((o) => { o.status = 'listed'; }); L.sentAt = null; db.log.shift(); save(); rerender(); }, `${listName(L)} sent to the printer`);
}
function sendExtras(L) {
  const os = listOrders(L).filter((o) => o.extra); if (!os.length) return;
  os.forEach((o) => { o.extra = false; }); addLog(`${listName(L)}: ${os.length} extra order${os.length === 1 ? '' : 's'} sent to the printer (${os.map((o) => o.id).join(', ')})`); save(); rerender();
  openBatch(os, () => { os.forEach((o) => { o.extra = true; }); db.log.shift(); save(); rerender(); }, `${listName(L)}: ${os.length} extra${os.length === 1 ? '' : 's'} sent`);
}
// The lot has arrived: everything ticked becomes Ready to collect. Untick what didn't come.
function openReceive(L) {
  const os = listOrders(L).filter((o) => o.status === 'printer' && !o.extra); const pick = new Set(os.map((o) => o.id));
  openSheet(`${listName(L)} has arrived`, (b) => {
    const draw = () => {
      b.innerHTML = `<p style="margin:0 0 12px;color:var(--ink-2);font-size:14.5px">Untick any order that didn’t come in this lot. Ticked orders become <b>Ready to collect</b>; unticked ones stay at the printer.</p>
        <ul class="list">${os.map((o) => { const on = pick.has(o.id); return `<li class="order pick${on ? ' on' : ''}" data-rpick="${o.id}" role="checkbox" aria-checked="${on}" tabindex="0">
          <div class="h"><span class="box" aria-hidden="true">${on ? icon('check') : ''}</span><b>${esc(mem(o.memberId)?.name ?? 'Deleted member')}</b><span style="font-size:13px;color:var(--ink-3);margin-left:auto">${o.id}</span></div>
          <div class="items">${o.lines.map((l) => `${l.qty}× ${esc(ITEMS[l.item]?.name)}${l.size ? ' <b>' + l.size + '</b>' : ''}`).join(', ')}${o.number ? ` · #${esc(o.number)}` : ''}</div></li>`; }).join('')}</ul>
        <div class="sheet-acts" style="margin-top:14px"><button type="button" class="btn btn-gold" data-rok${pick.size ? '' : ' disabled'}>${icon('check')}Mark ${pick.size} of ${os.length} received</button></div>`;
    };
    draw();
    b.onclick = (e) => {
      const r = e.target.closest('[data-rpick]');
      if (r) { const id = r.dataset.rpick; if (pick.has(id)) pick.delete(id); else pick.add(id); draw(); b.querySelector(`[data-rpick="${id}"]`)?.focus(); return; }
      if (!e.target.closest('[data-rok]') || !pick.size) return;
      const got = os.filter((o) => pick.has(o.id)); const left = os.length - got.length; const was = L.receivedAt;
      got.forEach((o) => { o.status = 'ready'; }); L.receivedAt = new Date().toISOString();
      addLog(`${listName(L)} arrived: ${got.length} order${got.length === 1 ? '' : 's'} ready to collect${left ? `, ${left} still at the printer` : ''}`); save(); closeSheet(); rerender();
      toast(`${got.length} ready to collect${left ? ` · ${left} still at the printer` : ''}`, () => { got.forEach((o) => { o.status = 'printer'; }); L.receivedAt = was; db.log.shift(); save(); rerender(); });
    };
  });
}
// Choose a list for one or more orders.
function openAddList(ids) {
  const os = db.orders.filter((o) => ids.includes(o.id)); const mov = os.filter((o) => o.status !== 'ready' && o.status !== 'delivered'); const fixed = os.length - mov.length;
  if (!mov.length) { toast('Those orders have already arrived, so they stay on their list.'); return; }
  const one = mov.length === 1 ? mov[0] : null; const cur = one ? listOf(one.listId) : null;
  openSheet(one ? `${cur ? 'Move' : 'Add'} ${one.id} ${cur ? 'to another list' : 'to a list'}` : `Add ${mov.length} orders to a list`, (b) => {
    const ls = listsNewest().filter((l) => !(cur && l.id === cur.id));
    const opt = (l) => { const n = listOrders(l).length; return `<li><button type="button" data-lpick="${l.id}">${icon('kit')}<span><b>${listName(l)}</b><small>${l.sentAt ? `Sent ${dstr(l.sentAt)}. These become extras for you to send to the printer separately.` : `Open · ${n} order${n === 1 ? '' : 's'} so far`}</small></span></button></li>`; };
    b.innerHTML = `${one ? `<p style="margin:0 0 8px"><b>${esc(mem(one.memberId)?.name ?? '')}</b> · ${one.lines.map((l) => `${l.qty}× ${esc(ITEMS[l.item]?.name)}${l.size ? ' ' + l.size : ''}`).join(', ')}</p>` : ''}
      ${fixed ? `<p class="hint-s" style="margin:0 0 8px">${fixed} of the selected order${fixed === 1 ? ' has' : 's have'} already arrived and stay${fixed === 1 ? 's' : ''} where ${fixed === 1 ? 'it is' : 'they are'}.</p>` : ''}
      <ul class="list menu-list pick-list">${ls.filter((l) => !l.sentAt).map(opt).join('')}
        <li><button type="button" data-lpick="new">${icon('plus')}<span><b>Start ${listName({ no: nextListNo() })}</b><small>A new list for the next printer order</small></span></button></li>
        ${ls.filter((l) => l.sentAt).map(opt).join('')}
        ${mov.some((o) => o.listId) ? `<li><button type="button" data-lpick="off">${icon('out')}<span><b>Take off the list</b><small>Back to new orders</small></span></button></li>` : ''}</ul>`;
    b.onclick = (e) => {
      const t = e.target.closest('[data-lpick]'); if (!t) return;
      const v = t.dataset.lpick; const r = v === 'off' ? takeOffList(mov) : addToList(mov, v);
      ui.ksel = new Set(); ui.kpick = false; closeSheet(); rerender(); if (!r) return;
      toast(v === 'off' ? `${r.n} order${r.n === 1 ? '' : 's'} back to new` : `${r.n} order${r.n === 1 ? '' : 's'} → ${r.made ? 'new ' : ''}${listName(r.L)}${r.L.sentAt ? ' as extras' : ''}`, r.undo);
    };
  });
}

function printerRows(orders = db.orders.filter((o) => o.status === 'listed' || o.status === 'printer')) {
  const out = [];
  for (const o of orders) for (const l of o.lines) if (ITEMS[l.item]?.numbered) out.push({ nameOnBack: o.nameOnBack, number: o.number, item: ITEMS[l.item].name, size: l.size, qty: l.qty, order: o.id });
  return out.sort((a, b) => numSort(a.number || '9999', b.number || '9999'));
}

/* ---------- payments: one-tap mark ---------- */
let method = sess.get('ctcc-admin-method') || METHODS[0];
// Months are paid in order. You can't mark May paid while March still has money owing,
// and you can only undo the latest payment, so there are never gaps.
const seqPeriods = (m) => m.plan === 'full' ? ['full'] : MONTHS.map((x) => x.key);
const firstOpen = (m) => seqPeriods(m).find((p) => !paid(m.id, p));                       // oldest month not fully paid
const lastTouched = (m) => seqPeriods(m).filter((p) => rec(m.id, p)).pop();              // latest month with any money
const owingTo = (m, period) => { const ps = seqPeriods(m); let sum = 0; for (const p of ps.slice(0, ps.indexOf(period) + 1)) sum += amountFor(m, p) - (rec(m.id, p)?.amount || 0); return Math.round(sum * 100) / 100; };
function togglePay(mid, period) {
  if (!isAdmin()) return;
  const m = mem(mid); const k = `${mid}|${period}`; const prev = db.payments[k];
  if (prev && period !== lastTouched(m)) { toast(`Undo ${periodLabel(lastTouched(m))} first. Payments are undone from the latest month back.`); return; }
  if (!prev && period !== firstOpen(m)) {   // a later month: pay everything up to it, in order
    if (!paid(m.id, period)) openPay(mid, period, owingTo(m, period));
    return;
  }
  if (prev && !paid(mid, period)) { openPay(mid, period); return; }     // part paid: record the rest
  if (prev) {
    delete db.payments[k]; addLog(`Unmarked payment: ${m.name}, ${periodLabel(period)}`); save(); rerender();
    toast(`${m.name}: ${periodLabel(period)} unmarked`, () => { db.payments[k] = prev; db.log.shift(); save(); rerender(); });
  } else {
    db.payments[k] = { amount: amountFor(m, period), method, date: new Date().toISOString(), by: me().name };
    addLog(`Marked ${m.name} paid for ${periodLabel(period)} (${method})`); save(); rerender();
    toast(`${m.name} paid · ${periodLabel(period)} · ${method}`, () => { delete db.payments[k]; db.log.shift(); save(); rerender(); });
  }
}
function payBtnState(m, period) {
  const r = rec(m.id, period); const p = paid(m.id, period);
  if (p) return { cls: 'paid', label: `${icon('check')}Paid`, title: `${eur(p.amount)} · ${p.method} · ${dstr(p.date)} · by ${p.by}` };
  if (r) return { cls: 'part', label: `${eur(r.amount)} of ${eur(amountFor(m, period))}`, title: `Part paid · ${r.method} · ${dstr(r.date)}. Tap to record the rest.` };
  const idx = MONTHS.findIndex((x) => x.key === period);
  const late = period === 'full' ? m.status === 'active' : idx <= NOW;
  return { cls: late ? 'late' : '', label: isAdmin() ? 'Mark paid' : (late ? 'Not paid' : 'Not due'), title: '' };
}
// For reports: ✓ when paid in full, the amount when part paid.
const payCell = (m, period) => paid(m.id, period) ? '✓' : rec(m.id, period) ? eur(rec(m.id, period).amount) : '';

// How a custom membership amount is shared out: oldest unpaid month first (or the full year),
// then months ahead; anything over the whole season is kept as credit for next season.
function planPay(m, amount) {
  const periods = m.plan === 'full' ? ['full'] : MONTHS.map((x) => x.key);
  let left = Math.round(amount * 100) / 100; const parts = [];
  for (const p of periods) {
    if (left <= 0) break;
    const need = Math.round((amountFor(m, p) - (rec(m.id, p)?.amount || 0)) * 100) / 100; if (need <= 0) continue;
    const add = Math.min(need, left); parts.push({ p, add, full: add >= need - 0.004 }); left = Math.round((left - add) * 100) / 100;
  }
  return { parts, credit: left };
}
function planText(m, amount) {
  if (!(amount > 0)) return '';
  const { parts, credit } = planPay(m, amount);
  const full = parts.filter((x) => x.full).map((x) => periodLabel(x.p)); const part = parts.find((x) => !x.full);
  const bits = [];
  if (full.length) bits.push(`Pays ${full.length > 2 ? `${full[0]} to ${full[full.length - 1]}` : full.join(' and ')} in full`);
  if (part) bits.push(`${eur(part.add)} towards ${periodLabel(part.p)}`);
  if (credit > 0) bits.push(`${eur(credit)} kept as credit for next season`);
  return bits.join(', ') + '.';
}
function openPay(mid = '', period = '', preset = null) {
  const m0 = mid ? mem(mid) : null;
  const remaining = preset != null ? preset : m0 && period ? Math.round((amountFor(m0, period) - (rec(m0.id, period)?.amount || 0)) * 100) / 100 : '';
  let what = 'fee', how = method;
  openSheet(m0 ? `Payment from ${m0.name.split(' ')[0]}` : 'Record a payment', (b) => {
    const fees = db.cat.fees.filter((f) => !f.archived);
    const act = active().slice().sort((x, y) => x.name.localeCompare(y.name));
    b.innerHTML = `<form class="form" novalidate>
      ${m0 ? '' : `<label><span>Who paid</span><select name="m" required><option value="">Choose a member</option>${act.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>`}
      <div><span class="flabel">What for</span><div class="filters" role="group" aria-label="What for">
        <button type="button" data-what="fee" aria-pressed="${what === 'fee'}">Membership</button>${fees.map((f) => `<button type="button" data-what="${f.id}" aria-pressed="${what === f.id}">${esc(f.name)}</button>`).join('')}<button type="button" data-what="other" aria-pressed="${what === 'other'}">Something else</button></div></div>
      ${what === 'other' ? '<label><span>Description</span><input name="note" maxlength="80" placeholder="e.g. Extra for the new nets…"></label>' : ''}
      <label><span>Amount (€)</span><input name="amount" inputmode="decimal" autocomplete="off" required value="${what === 'fee' ? esc(remaining) : esc(fees.find((f) => f.id === what)?.amount ?? '')}" placeholder="Any amount, e.g. 50…"></label>
      ${preset != null && m0 ? `<p class="hint-s">${esc(m0.name.split(' ')[0])} still owes for ${esc(periodLabel(firstOpen(m0)))}. Months are paid in order, so this pays everything up to ${esc(periodLabel(period))}. Change the amount if they paid less.</p>` : ''}
      <p class="plan" id="plan" aria-live="polite"></p>
      <div><span class="flabel">Paid by</span><div class="filters" role="group" aria-label="Payment method">${METHODS.map((x) => `<button type="button" data-how="${x}" aria-pressed="${how === x}">${x}</button>`).join('')}</div></div>
      <p class="err" id="ferr"></p><button class="btn btn-gold">${icon('check')}Save payment</button>
      ${m0 && period && preset == null && rec(m0.id, period) && period === lastTouched(m0) ? `<button type="button" class="btn btn-line" style="color:var(--bad)" data-unpart>Remove the ${eur(rec(m0.id, period).amount)} recorded for ${esc(periodLabel(period))}</button>` : ''}</form>`;
    const f = $('form', b); const amt = f.elements.amount; const planEl = $('#plan');
    f.querySelector('[data-unpart]')?.addEventListener('click', () => { const k = `${m0.id}|${period}`; const old = db.payments[k]; Reflect.deleteProperty(db.payments, k); addLog(`Removed ${eur(old.amount)} recorded for ${m0.name}, ${periodLabel(period)}`); save(); closeSheet(); render(); toast(`${eur(old.amount)} for ${periodLabel(period)} removed`, () => { db.payments[k] = old; db.log.shift(); save(); rerender(); }); });
    const who = () => m0 || mem(f.elements.m?.value);
    const val = () => Number(String(amt.value).replace(',', '.').replace(/[^\d.]/g, ''));
    const upd = () => { const m = who(); planEl.textContent = what === 'fee' && m ? planText(m, val()) : ''; };
    amt.addEventListener('input', upd); f.elements.m?.addEventListener('change', upd); upd();
    f.querySelectorAll('[data-what]').forEach((x) => x.addEventListener('click', () => { const keep = f.elements.m?.value; what = x.dataset.what; sheetRefresh(); if (keep) { $('#sheetBody select[name="m"]').value = keep; $('#sheetBody input[name="amount"]').dispatchEvent(new Event('input')); } }));
    f.querySelectorAll('[data-how]').forEach((x) => x.addEventListener('click', () => { how = x.dataset.how; f.querySelectorAll('[data-how]').forEach((y) => y.setAttribute('aria-pressed', String(y === x))); }));
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const err = $('#ferr'); const m = who(); const v = Math.round(val() * 100) / 100;
      if (!m) { err.textContent = 'Choose who paid.'; return; }
      if (!(v > 0)) { err.textContent = 'Type the amount, like 50 or 12,50.'; return; }
      const now = new Date().toISOString(); const by = me().name;
      if (what === 'fee') {
        const { parts, credit } = planPay(m, v); const before = {}; let opId = null;
        for (const x of parts) { const k = `${m.id}|${x.p}`; before[k] = db.payments[k]; const prevAmt = db.payments[k]?.amount || 0; db.payments[k] = { amount: Math.round((prevAmt + x.add) * 100) / 100, method: how, date: now, by }; }
        if (credit > 0) { opId = 'op' + Date.now(); db.otherPays.push({ id: opId, mid: m.id, kind: 'credit', name: 'Credit', amount: credit, method: how, date: now, by }); }
        addLog(`Recorded ${eur(v)} from ${m.name} (${how}): ${planText(m, v) || 'membership'}`.replace(/\.$/, '')); save(); closeSheet(); render();
        toast(`${eur(v)} from ${m.name} saved`, () => { for (const [k, old] of Object.entries(before)) { if (old) db.payments[k] = old; else delete db.payments[k]; } db.otherPays = db.otherPays.filter((x) => x.id !== opId); db.log.shift(); save(); rerender(); });
      } else {
        const fee = fees.find((x) => x.id === what); const name = fee ? fee.name : (f.elements.note?.value.trim() || 'Other payment');
        const id = 'op' + Date.now(); db.otherPays.push({ id, mid: m.id, kind: fee ? 'fee' : 'other', name, amount: v, method: how, date: now, by });
        addLog(`Recorded ${eur(v)} from ${m.name} for ${name} (${how})`); save(); closeSheet(); render();
        toast(`${eur(v)} from ${m.name} · ${name}`, () => { db.otherPays = db.otherPays.filter((x) => x.id !== id); db.log.shift(); save(); rerender(); });
      }
    });
    setTimeout(() => focusIf(f.elements.m || amt), 60);
  });
}

/* ---------- router ---------- */
// Admins get Money in the phone bar (the treasurer's most used page); Numbers is one tap away from Kit and member pages.
const NAV_ALL = [['home', 'Home'], ['members', 'Members'], ['payments', 'Payments'], ['kit', 'Kit'], ['numbers', 'Numbers'], ['money', 'Money'], ['letters', 'Letters']];
const tabKeys = () => isAdmin() ? ['home', 'members', 'payments', 'kit', 'money'] : ['home', 'members', 'payments', 'kit', 'numbers'];
const NAV = NAV_ALL.slice(0, 5);
const tabsNav = () => tabKeys().map((k) => NAV_ALL.find(([x]) => x === k));
const extraNav = () => NAV_ALL.filter(([k]) => !tabKeys().includes(k));
const EXTRA = NAV_ALL.slice(5);
const MORE = [['settings', 'Kit & fees'], ['team', 'Team & privacy'], ['activity', 'Activity'], ['reports', 'Reports']];
const VIEWS = { home, members, payments, kit, numbers, activity, reports, team, agm, settings, money: (el) => moneyView(el), letters: (el) => lettersView(el) };
const route = () => (location.hash.replace(/^#\/?/, '').split('?')[0] || 'home');
const ui = { pq: '', kq: '', ksel: new Set(), kpick: false, mq: '', mf: 'all', pm: NOW, pf: 'all', pview: 'list', kt: 'orders', kf: 'all', nq: '', mt: 'overview', mf2: 'all' };

// Filters, tabs and the open member live in the address (#/payments?pm=3&pf=unpaid), so Reload,
// Back and shared links keep them.
const QKEYS = { members: ['mf', 'mq'], payments: ['pm', 'pf', 'pview', 'pq'], kit: ['kt', 'kf', 'kq'], money: ['mt', 'mf2'], numbers: ['nq'] };
const UI_DEF = { ...ui };
function readQuery() {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  for (const k of QKEYS[route()] || []) ui[k] = q.has(k) ? (typeof UI_DEF[k] === 'number' ? Number(q.get(k)) || 0 : q.get(k)) : UI_DEF[k];
  return q.get('open') || '';
}
function writeQuery() {
  if (!role) return;
  const q = new URLSearchParams();
  for (const k of QKEYS[route()] || []) if (ui[k] !== UI_DEF[k] && ui[k] !== '') q.set(k, ui[k]);
  if (sheetOpen) q.set('open', sheetOpen);
  const h = `#/${route()}${q.toString() ? '?' + q : ''}`;
  if (h !== location.hash) history.replaceState(null, '', h);
}
function openFromQuery(open) { if (open.startsWith('m:') && mem(open.slice(2))) openMember(open.slice(2)); }
function navHTML(items, withIcons) {
  const cur = route(); const n = db.members.filter((m) => m.status === 'new').length;
  return items.map(([k, label]) => `<a href="#/${k}"${cur === k ? ' aria-current="page"' : ''}>${withIcons ? icon(k) : ''}<span>${label}</span>${k === 'members' && n ? `<b class="dot">${n}</b>` : ''}</a>`).join('');
}
function chrome() {
  $('#tabs').innerHTML = navHTML(tabsNav(), true);
  $('#railNav').innerHTML = navHTML(NAV_ALL, true) + '<div class="sep"></div>' + navHTML(MORE, true);
  $('#railMe').innerHTML = `<b>${me().name} (demo)</b><span>${me().role}${isAdmin() ? ': can mark payments and edit' : ': can view and export'}</span><br><button type="button" data-signout>Sign out</button>`;
  $('#topSub').textContent = `${me().name} · ${me().role}`;
}
let scrollKeep = false;
function rerender() { scrollKeep = true; render(); sheetRefresh?.(); }
function render() {
  if (!role) { $('#login').hidden = false; $('#app').hidden = true; return; }
  $('#login').hidden = true; $('#app').hidden = false;
  ensureMoney();
  const r = route(); const v = VIEWS[r] || home; const el = $('#view');
  const y = scrollY;
  chrome(); el.innerHTML = ''; v(el);
  if (scrollKeep) { scrollTo(0, y); $$('#view > *').forEach((n) => { n.style.animation = 'none'; }); } else scrollTo(0, 0);
  scrollKeep = false;
  document.title = `${(NAV_ALL.concat(MORE).find(([k]) => k === r) || [, 'Home'])[1]} · CTCC Committee`;
  writeQuery();
}
addEventListener('hashchange', () => { closeSheet(); const open = readQuery(); render(); openFromQuery(open); });

/* ---------- views ---------- */
const vh = (title, sub, acts = '') => `<div class="vh"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
const lock = () => isAdmin() ? '' : `<div class="lock">${icon('lock')}You're signed in as a Viewer. You can see and export everything; only Admins can change it.</div>`;
const memberRow = (m, right) => `<li><button class="row-btn" data-member="${m.id}"><span class="av">${initials(m.name)}</span><span class="t"><b>${esc(m.name)}</b><span>${esc(TIERS[m.tier].name)} · ${m.plan === 'full' ? 'Full year' : 'Monthly'}</span></span><span class="r">${right}</span></button></li>`;

function home(el) {
  const act = active(); let due = 0, pd = 0;
  act.forEach((m) => { const x = money(m); due += x.due; pd += x.paid; });
  const bh = behind(); const nw = db.members.filter((m) => m.status === 'new');
  const openKit = db.orders.filter((o) => o.status !== 'delivered').length;
  const kitUnpaid = db.orders.filter((o) => !o.paid).reduce((s, o) => s + orderTotal(o), 0);
  const pct = due ? Math.round(pd / due * 100) : 100;
  el.innerHTML = vh(`<b>Good</b> ${TODAY.getHours() < 12 ? 'morning' : 'evening'}`, `Season ${SEASON} · demo date ${TODAY.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`) + `
    <div class="home-top">
      <a class="hero" href="#/payments" style="text-decoration:none">
        <div class="cap">Membership fees outstanding</div>
        <div class="big"><small>€</small>${Math.round(due - pd).toLocaleString('en-GB')}</div>
        <div class="cap"><b>${bh.length} member${bh.length === 1 ? '' : 's'}</b> behind · ${eur(pd)} of ${eur(due)} collected so far</div>
        <div class="bar"><i style="transform:scaleX(${pct / 100})"></i></div>
        <div class="row"><span>${pct}% collected</span><span>Jan to ${MONTHS[NOW].short}</span></div>
      </a>
      <div class="stats">
        <a class="stat" href="#/members"><b>${act.length}</b><span>Active members</span></a>
        <a class="stat" href="#/members" data-filter="new"><b>${nw.length}</b><span>New, waiting for approval</span></a>
        <a class="stat${bh.length ? ' warn' : ''}" href="#/payments" data-pf="unpaid"><b>${bh.length}</b><span>Behind on payments</span></a>
        <a class="stat" href="#/kit"><b>${openKit}</b><span>Kit orders open · ${eur(kitUnpaid)} unpaid</span></a>
      </div>
    </div>
    <div class="home-grid" style="margin-top:12px">
      <section class="card"><h2>New members <a href="#/members" data-filter="new">See all</a></h2>
        ${nw.length ? `<ul class="list">${nw.map((m) => memberRow(m, `<span class="chip new">New · ${dstr(m.joined)}</span>`)).join('')}</ul>` : '<p class="empty">No one waiting. New signups appear here instantly.</p>'}</section>
      <section class="card"><h2>Behind this month <a href="#/payments" data-pf="unpaid">Payments</a></h2>
        ${bh.length ? `<ul class="list">${bh.slice(0, 6).map((m) => { const x = money(m); return memberRow(m, `<b style="color:var(--bad)">${eur(x.out)}</b><br>${x.late.map(periodLabel).join(', ')}`); }).join('')}</ul>` : '<p class="empty">Everyone is up to date.</p>'}</section>
      <section class="card"><h2>Kit sizes ordered <a href="#/kit">Kit</a></h2>${countsTable(true)}</section>
      <section class="card"><h2>Latest activity <a href="#/activity">All</a></h2>${logList(db.log.slice(0, 5))}</section>
    </div>`;
}

function members(el) {
  const counts = { all: db.members.length, new: 0, active: 0, behind: 0, monthly: 0, full: 0 };
  db.members.forEach((m) => { counts[m.status]++; counts[m.plan]++; if (money(m).late.length) counts.behind++; });
  const F = [['all', 'All'], ['new', 'New'], ['active', 'Active'], ['behind', 'Behind'], ['monthly', 'Monthly'], ['full', 'Full year']];
  const q = ui.mq.trim().toLowerCase();
  const list = db.members.filter((m) => {
    if (ui.mf === 'new' && m.status !== 'new') return false;
    if (ui.mf === 'active' && m.status !== 'active') return false;
    if (ui.mf === 'behind' && !money(m).late.length) return false;
    if ((ui.mf === 'monthly' || ui.mf === 'full') && m.plan !== ui.mf) return false;
    return !q || [m.name, m.email, m.phone, numberOf(m.id)].join(' ').toLowerCase().includes(q);
  }).sort((a, b) => (a.status === 'new' ? 0 : 1) - (b.status === 'new' ? 0 : 1) || a.name.localeCompare(b.name));
  const st = (m) => { const x = money(m); return m.status === 'new' ? '<span class="chip new">New</span>' : x.late.length ? `<span class="chip bad">Behind ${eur(x.out)}</span>` : '<span class="chip ok">Up to date</span>'; };
  el.innerHTML = vh('<b>Members</b>', `${counts.active} active · ${counts.new} new`, `<button class="btn btn-line btn-sm" data-report="members">${icon('download')}Excel</button>`) + `
    <div class="toolbar">
      <label class="search">${icon('search')}<span class="sr">Search members</span><input type="search" id="mq" placeholder="Search name, email, phone or number…" value="${esc(ui.mq)}" autocomplete="off"></label>
      <div class="filters" role="group" aria-label="Filter">${F.map(([k, l]) => `<button type="button" data-mf="${k}" aria-pressed="${ui.mf === k}">${l}<i>${counts[k]}</i></button>`).join('')}</div>
    </div>
    <div id="mlist"></div>`;
  const paint = () => {
    $('#mlist').innerHTML = !list.length ? '<p class="empty card">No members match.</p>' : `
      <section class="card cards-only"><ul class="list">${list.map((m) => memberRow(m, st(m))).join('')}</ul></section>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Membership</th><th>Plan</th><th>No.</th><th>Status</th><th class="n">Paid</th><th>Joined</th></tr></thead><tbody>
      ${list.map((m) => `<tr data-member="${m.id}"><td><span class="who"><span class="av" aria-hidden="true">${initials(m.name)}</span><a href="#/members?open=m:${m.id}" data-member="${m.id}">${esc(m.name)}</a></span></td><td>${esc(TIERS[m.tier].name)}</td><td>${m.plan === 'full' ? 'Full year' : 'Monthly'}</td><td><b>${esc(numberOf(m.id))}</b></td><td>${st(m)}</td><td class="n">${eur(money(m).got)}</td><td>${dstr(m.joined)}</td></tr>`).join('')}
      </tbody></table></div>`;
  };
  paint();
  const inp = $('#mq'); inp.addEventListener('input', () => { ui.mq = inp.value; const pos = inp.selectionStart; members(el); $$('#view > *').forEach((x) => { x.style.animation = 'none'; }); const n = $('#mq'); n.focus(); n.setSelectionRange(pos, pos); });
}

function openMember(id) {
  const m0 = mem(id); if (!m0) return;
  let confirmDel = false;
  openSheet(m0.name, (b) => {
    const m = mem(id); if (!m) { closeSheet(); return; }
    const nextNew = db.members.filter((z) => z.status === 'new' && z.id !== m.id).sort((a, c) => a.joined.localeCompare(c.joined))[0];
    const x = money(m); const no = numberOf(m.id); const ords = db.orders.filter((o) => o.memberId === m.id);
    b.innerHTML = `
      <p style="margin:0 0 6px;display:flex;gap:6px;flex-wrap:wrap">${m.status === 'new' ? '<span class="chip new">New member</span>' : '<span class="chip ok">Active</span>'}${x.late.length ? `<span class="chip bad">Behind ${eur(x.out)}</span>` : m.status === 'active' ? '<span class="chip ok">Up to date</span>' : ''}${no ? `<span class="chip gold">#${esc(no)}</span>` : ''}</p>
      ${m.status === 'new' && isAdmin() ? `<div class="sheet-acts" style="margin:12px 0 4px">${nextNew ? `<button class="btn btn-gold" data-approve-next="${m.id}|${nextNew.id}">${icon('check')}Approve &amp; next</button><button class="btn btn-line" data-approve="${m.id}">Approve</button>` : `<button class="btn btn-gold" data-approve="${m.id}">${icon('check')}Approve member</button>`}</div>${nextNew ? `<p class="hint-s" style="margin-top:6px">${db.members.filter((z) => z.status === 'new').length - 1} more waiting. “Approve &amp; next” opens the next one.</p>` : ''}` : ''}
      <div class="sec-t">Details</div>
      <dl class="kv">
        <dt>Email</dt><dd><a href="mailto:${esc(m.email)}">${esc(m.email)}</a></dd>
        <dt>Phone</dt><dd><a href="tel:${esc(m.phone.replace(/\s/g, ''))}">${esc(m.phone)}</a></dd>
        <dt>Born</dt><dd>${m.birthYear}</dd>
        <dt>Membership</dt><dd>${esc(TIERS[m.tier].name)} · ${eur(TIERS[m.tier].fee)}</dd>
        <dt>Plan</dt><dd>${m.plan === 'full' ? 'Full year' : `Monthly · ${eur(monthlyFee(m.tier))} × ${MONTHS.length}`}</dd>
        <dt>Joined</dt><dd>${new Date(m.joined).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</dd>
        <dt>Shirt number</dt><dd>${no ? `<a href="#/numbers" data-goto-num="${esc(no)}">${esc(no)}</a>` : isAdmin() && m.tier !== 'supporter' ? `<button type="button" class="linkbtn" data-assign-for="${m.id}">${icon('plus')}Assign a number</button>` : '<span style="color:var(--ink-3)">None</span>'}</dd>
        <dt>Privacy notice</dt><dd>${m.consent ? 'Accepted at signup' : 'Not accepted'}</dd>
      </dl>
      <div class="sec-t">Payments ${m.status === 'active' ? `· ${eur(x.got)} paid` : ''}${creditOf(m.id) ? ` · ${eur(creditOf(m.id))} credit for next season` : ''}</div>
      ${m.status !== 'active' ? '<p style="color:var(--ink-2);font-size:14.5px;margin:0">Payments start once the member is approved.</p>' : m.plan === 'full'
        ? (() => { const s = payBtnState(m, 'full'); return `<button class="paybtn ${s.cls}" style="width:100%" data-pay="${m.id}|full" title="${esc(s.title)}"${isAdmin() ? '' : ' disabled'}>${s.label}${s.cls === 'paid' ? ` · ${eur(TIERS[m.tier].fee)} · ${esc(paid(m.id, 'full').method)}` : s.cls === 'part' ? ' · full year' : ` · Full year ${eur(TIERS[m.tier].fee)}`}</button>`; })()
        : `<div class="mini-months">${MONTHS.map((mo, i) => { const p = paid(m.id, mo.key); const r = rec(m.id, mo.key); const late = !p && i <= NOW; return `<button class="${p ? 'paid' : r ? 'part' : late ? 'late' : ''}" data-pay="${m.id}|${mo.key}" title="${p ? esc(`${p.method} · ${dstr(p.date)} · by ${p.by}`) : ''}"${isAdmin() ? '' : ' disabled'}>${mo.short}<small>${p ? 'Paid' : r ? eur(r.amount) : late ? 'Due' : eur(monthlyFee(m.tier))}</small></button>`; }).join('')}</div>
           ${isAdmin() ? `<p style="font-size:13px;color:var(--ink-2);margin:8px 0 0">Tap a month to mark it paid (${esc(method)}). Tap again to undo.</p>` : ''}`}
      ${m.status === 'active' && isAdmin() ? `<button class="btn btn-line" style="width:100%;margin-top:10px" data-custompay="${m.id}">${icon('euro')}Record a different amount or another fee</button>` : ''}
      ${(() => { const ops = db.otherPays.filter((x) => x.mid === m.id); return ops.length ? `<div class="sec-t">Other payments</div><ul class="list">${ops.map((x) => `<li class="kvrow"><span>${esc(x.kind === 'credit' ? 'Paid ahead (credit for next season)' : x.name)}<small>${dstr(x.date)} · ${esc(x.method)}</small></span><b>${eur(x.amount)}</b></li>`).join('')}</ul>` : ''; })()}
      <div class="sec-t">Kit orders</div>
      ${ords.length ? `<ul class="list">${ords.map((o) => `<li class="order"><div class="h"><b>${o.id}</b>${o.paid ? '<span class="chip ok">Paid</span>' : '<span class="chip warn">Unpaid</span>'}</div><div class="items">${o.lines.map((l) => `${l.qty}× ${esc(ITEMS[l.item]?.name)}${l.size ? ' ' + l.size : ''}`).join(', ')} · ${eur(orderTotal(o))}</div></li>`).join('')}</ul>` : '<p style="color:var(--ink-2);font-size:14.5px;margin:0">No kit orders.</p>'}
      ${isAdmin() ? `<div class="sheet-acts" style="margin-top:14px"><button class="btn btn-line" data-letter-member="${m.id}">${icon('letters')}Write a letter to ${esc(m.name.split(' ')[0])}</button></div>` : ''}
      <div class="sec-t">Member data (GDPR)</div>
      <div class="sheet-acts" style="margin-top:0">
        <button class="btn btn-line" data-export-member="${m.id}">${icon('download')}Export this member's data</button>
        ${isAdmin() ? (confirmDel ? `<div class="confirm"><p><b>Delete ${esc(m.name)}?</b> Their details, number and orders are removed. Payment records are kept anonymised for bookkeeping. This can't be undone.</p><div style="display:flex;gap:8px"><button class="btn btn-bad btn-sm" data-del-yes="${m.id}">Delete</button><button class="btn btn-line btn-sm" data-del-no>Cancel</button></div></div>` : `<button class="btn btn-line" style="color:var(--bad)" data-del="${m.id}">Delete member on request</button>`) : ''}
      </div>`;
    b.onclick = (e) => {
      const t = e.target.closest('button,a'); if (!t) return;
      if (t.dataset.del) { confirmDel = true; sheetRefresh(); }
      else if (t.hasAttribute('data-del-no')) { confirmDel = false; sheetRefresh(); }
      else if (t.dataset.delYes) {
        const mm = mem(t.dataset.delYes); const name = mm.name;
        db.members = db.members.filter((z) => z.id !== mm.id); db.numbers = db.numbers.filter((n) => n.memberId !== mm.id); db.orders = db.orders.filter((o) => o.memberId !== mm.id);
        addLog(`Deleted member data on request: ${name}`); save(); closeSheet(); render(); toast(`${name} deleted`);
      } else if (t.dataset.gotoNum) { ui.nq = t.dataset.gotoNum; }
    };
  }, 'm:' + id);
}

function payments(el) {
  const mo = MONTHS[ui.pm];
  const act = active().slice().sort((a, b) => a.name.localeCompare(b.name));
  const rows = act.map((m) => ({ m, period: m.plan === 'full' ? 'full' : mo.key }));
  const due = rows.filter((r) => r.period === 'full' || ui.pm <= NOW);
  const isPaid = (r) => !!paid(r.m.id, r.period);
  const dueAmt = rows.reduce((s, r) => s + (r.period === 'full' ? 0 : amountFor(r.m, r.period)), 0);
  const gotAmt = rows.reduce((s, r) => s + (r.period !== 'full' ? Math.min(rec(r.m.id, r.period)?.amount || 0, amountFor(r.m, r.period)) : 0), 0);
  const monthly = rows.filter((r) => r.period !== 'full');
  const pq = ui.pq.trim().toLowerCase();
  const shown = rows.filter((r) => ui.pf === 'all' || (ui.pf === 'unpaid' ? !isPaid(r) : isPaid(r))).filter((r) => !pq || [r.m.name, numberOf(r.m.id)].join(' ').toLowerCase().includes(pq))
    .sort((a, b) => (isPaid(a) ? 1 : 0) - (isPaid(b) ? 1 : 0) || (a.period === 'full' ? 1 : 0) - (b.period === 'full' ? 1 : 0) || a.m.name.localeCompare(b.m.name));
  el.innerHTML = vh('<b>Payments</b>', `Membership fees, season ${SEASON}`, `${isAdmin() ? `<button class="btn btn-gold btn-sm" data-custompay>${icon('plus')}Record payment</button>` : ''}<button class="btn btn-line btn-sm viewtoggle" data-pview>${ui.pview === 'grid' ? 'List view' : 'Grid view'}</button><button class="btn btn-line btn-sm" data-report="payments">${icon('download')}Excel</button>`) + lock() + `
    <div class="months" role="group" aria-label="Month">${MONTHS.map((x, i) => { const n = act.filter((m) => m.plan === 'monthly' && paid(m.id, x.key)).length; const t = act.filter((m) => m.plan === 'monthly').length; return `<button type="button" data-pm="${i}" aria-pressed="${ui.pm === i}" class="${i === NOW ? 'now' : ''}">${x.short}<small>${i <= NOW ? `${n}/${t}` : '·'}</small></button>`; }).join('')}</div>
    ${isAdmin() ? `<div class="sec-t" style="margin-top:4px">New payments are marked as</div><div class="filters" role="group" aria-label="Payment method" style="margin-bottom:14px">${METHODS.map((x) => `<button type="button" data-method="${x}" aria-pressed="${method === x}">${x}</button>`).join('')}</div>` : ''}
    <div id="pbody"></div>`;
  const body = $('#pbody');
  if (ui.pview === 'grid' && matchMedia('(min-width:900px)').matches) {
    body.innerHTML = `<div class="grid-wrap"><table class="pgrid"><thead><tr><th class="nm">Member</th>${MONTHS.map((x) => `<th>${x.short}</th>`).join('')}<th>Owed</th></tr></thead><tbody>
      ${act.map((m) => { const x = money(m); return `<tr><th class="nm" data-member="${m.id}" style="cursor:pointer">${esc(m.name)}<br><small style="color:var(--ink-3);font-weight:500">${m.plan === 'full' ? 'Full year' : 'Monthly ' + eur(monthlyFee(m.tier))}</small></th>${m.plan === 'full'
        ? (() => { const p = paid(m.id, 'full'); const r = rec(m.id, 'full'); return `<td colspan="${MONTHS.length}" class="full"><button class="${p ? 'paid' : r ? 'part' : 'late'}" data-pay="${m.id}|full"${isAdmin() ? '' : ' disabled'}>${p ? `Full year paid · ${esc(p.method)} · ${dstr(p.date)}` : r ? `Full year · ${eur(r.amount)} of ${eur(TIERS[m.tier].fee)} paid` : `Full year ${eur(TIERS[m.tier].fee)} · not paid`}</button></td>`; })()
        : MONTHS.map((mo2, i) => { const p = paid(m.id, mo2.key); const r = rec(m.id, mo2.key); return `<td><button class="${p ? 'paid' : r ? 'part' : i <= NOW ? 'late' : ''}" data-pay="${m.id}|${mo2.key}" aria-label="${esc(m.name)} ${mo2.short} ${p ? 'paid' : r ? 'part paid' : 'not paid'}" title="${p ? esc(`${p.method} · ${dstr(p.date)} · by ${p.by}`) : r ? esc(`${eur(r.amount)} of ${eur(amountFor(m, mo2.key))}`) : ''}"${isAdmin() ? '' : ' disabled'}>${p ? '✓' : r ? eur(r.amount) : i <= NOW ? '!' : '·'}</button></td>`; }).join('')}<td style="padding:0 12px;font-weight:800;${x.out ? 'color:var(--bad)' : 'color:var(--ok)'}">${x.out ? eur(x.out) : '✓'}</td></tr>`; }).join('')}
      </tbody></table></div>`;
    return;
  }
  body.innerHTML = `
    <p class="pay-sum"><span><b>${eur(gotAmt)}</b> of ${eur(dueAmt)} monthly fees for ${mo.short}</span><span>${monthly.filter(isPaid).length} of ${monthly.length} paid</span></p>
    <label class="search" style="margin-bottom:10px">${icon('search')}<span class="sr">Find a member</span><input type="search" id="pq" placeholder="Find by name or shirt number…" value="${esc(ui.pq)}" autocomplete="off" spellcheck="false"></label>
    <div class="filters" role="group" aria-label="Show" style="margin-bottom:12px">${[['all', 'Everyone'], ['unpaid', 'Not paid'], ['paid', 'Paid']].map(([k, l]) => `<button type="button" data-pf="${k}" aria-pressed="${ui.pf === k}">${l}<i>${k === 'all' ? rows.length : rows.filter((r) => k === 'paid' ? isPaid(r) : !isPaid(r)).length}</i></button>`).join('')}</div>
    <section class="card" style="padding:4px 14px">${shown.length ? `<ul class="list">${shown.map(({ m, period }) => { const s = payBtnState(m, period); return `<li class="payrow"><button class="av" data-member="${m.id}" aria-label="Open ${esc(m.name)}">${initials(m.name)}</button><span class="t"><b>${esc(m.name)}</b><span>${period === 'full' ? `Full year · ${eur(TIERS[m.tier].fee)}` : `${mo.short} · ${eur(monthlyFee(m.tier))}`}${s.cls === 'paid' ? ' · ' + esc(paid(m.id, period).method) : ''}</span></span>${isAdmin() && s.cls !== 'paid' ? `<button class="amtbtn" data-custompay="${m.id}|${period}" aria-label="Other amount from ${esc(m.name)}" title="Other amount">${icon('euro')}</button>` : ''}<button class="paybtn ${s.cls}" data-pay="${m.id}|${period}" title="${esc(s.title)}"${isAdmin() ? '' : ' disabled'}>${s.label}</button></li>`; }).join('')}</ul>` : '<p class="empty">Nobody here.</p>'}</section>
    ${due.length ? '' : ''}`;
  wireSearch('pq', 'pq');
}

// Search boxes re-render the page as you type and keep the cursor where it was.
function wireSearch(id, key) {
  const inp = $('#' + id); if (!inp) return;
  inp.addEventListener('input', () => { ui[key] = inp.value; const pos = inp.selectionStart; scrollKeep = true; render(); const n = $('#' + id); if (n) { n.focus(); n.setSelectionRange(pos, pos); } });
}


function countsTable(compact) {
  const c = kitCounts(); const usedSizes = allSizes().filter((s) => c.rows.some((r) => r.by[s]));
  const hasOne = c.rows.some((r) => r.by['']);
  const rows = c.rows.filter((r) => r.total || !compact);
  if (!c.total) return '<p class="empty">No kit orders yet.</p>';
  return `<div class="counts"><table class="ctab"><thead><tr><th>Item</th>${usedSizes.map((s) => `<th>${s}</th>`).join('')}${hasOne ? '<th>One size</th>' : ''}<th class="tot">Total</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${esc(r.name)}</td>${usedSizes.map((s) => `<td class="${r.by[s] ? '' : 'z'}">${r.sized ? (r.by[s] || '–') : ''}</td>`).join('')}${hasOne ? `<td class="${r.by[''] ? '' : 'z'}">${r.sized ? '' : (r.by[''] || '–')}</td>` : ''}<td class="tot">${r.total}</td></tr>`).join('')}
    </tbody><tfoot><tr><td>All items</td>${usedSizes.map((s) => `<td>${c.rows.reduce((a, r) => a + (r.by[s] || 0), 0)}</td>`).join('')}${hasOne ? `<td>${c.rows.reduce((a, r) => a + (r.by[''] || 0), 0)}</td>` : ''}<td class="tot">${c.total}</td></tr></tfoot></table></div>`;
}

function kit(el) {
  if (ui.kt === 'printer') ui.kt = 'lists';   // old links
  const total = db.orders.reduce((s, o) => s + orderTotal(o), 0);
  const got = db.orders.filter((o) => o.paid).reduce((s, o) => s + orderTotal(o), 0);
  const nNew = newOrders().length;
  el.innerHTML = vh('<b>Kit</b> orders', `${db.orders.length} orders · ${eur(got)} of ${eur(total)} paid`, `<button class="btn btn-line btn-sm" data-report="${ui.kt === 'lists' ? 'printer' : ui.kt === 'summary' ? 'counts' : 'orders'}">${icon('download')}Excel</button>`) + lock() + `
    <div class="seg" role="group" aria-label="View">${[['orders', 'Orders'], ['lists', 'Lists'], ['summary', 'Counts']].map(([k, l]) => `<button type="button" data-kt="${k}" aria-pressed="${ui.kt === k}">${l}</button>`).join('')}</div>
    <div id="kbody"></div>`;
  const body = $('#kbody');
  // New orders since the last list: one tap puts them all on the open list (or the last one), or starts a new list.
  const L0 = listsNewest().find((l) => !l.sentAt) || listsNewest()[0];
  const newBar = nNew && isAdmin() ? `<section class="card newbar" aria-label="New orders"><p><b>${nNew} new order${nNew === 1 ? '' : 's'}</b> not on a list yet${L0 ? ` (${L0.sentAt ? `${listName(L0)} went to the printer ${dstr(L0.sentAt)}` : `${listName(L0)} is open`})` : ''}.</p>
      <div class="sheet-acts">${L0 ? `<button type="button" class="btn ${L0.sentAt ? 'btn-line' : 'btn-gold'} btn-sm" data-lnewall="${L0.id}">Add ${nNew === 1 ? 'it' : `all ${nNew}`} to ${listName(L0)}${L0.sentAt ? ' as extras' : ''}</button>` : ''}<button type="button" class="btn ${L0 && !L0.sentAt ? 'btn-line' : 'btn-gold'} btn-sm" data-lnewall="new">Start ${listName({ no: nextListNo() })} with ${nNew === 1 ? 'it' : 'them'}</button></div>
      <p class="hint-s">Or add them one by one from the order, or pick several with Select orders.</p></section>` : '';
  if (ui.kt === 'summary') {
    const unpaid = total - got;
    body.innerHTML = `<div class="kit-grid"><section class="card"><h2>Items by size</h2>${countsTable(false)}</section>
      <section class="card"><h2>Money</h2><dl class="kv"><dt>Ordered</dt><dd>${eur(total)}</dd><dt>Paid</dt><dd style="color:var(--ok)">${eur(got)}</dd><dt>Unpaid</dt><dd style="color:${unpaid ? 'var(--bad)' : 'var(--ok)'}">${eur(unpaid)}</dd></dl>
      <div class="sec-t">By status</div><dl class="kv">${STATUSES.map(([k, l]) => `<dt>${l}</dt><dd>${db.orders.filter((o) => o.status === k).length}</dd>`).join('')}</dl></section></div>`;
    return;
  }
  if (ui.kt === 'lists') {
    const ls = listsNewest();
    body.innerHTML = newBar + (ls.length ? `<div class="klists">${ls.map((L) => {
      const os = listOrders(L); const st = listState(L); const [stL, stC] = LSTATE[st];
      const items = os.reduce((n, o) => n + o.lines.reduce((a, l) => a + l.qty, 0), 0); const shirts = printerRows(os).reduce((n, r) => n + r.qty, 0);
      const atP = os.filter((o) => o.status === 'printer' && !o.extra); const extras = os.filter((o) => o.extra); const unpaid = os.filter((o) => !o.paid && o.status !== 'delivered').length;
      const ready = os.filter((o) => o.status === 'ready').length; const done = os.filter((o) => o.status === 'delivered').length;
      return `<section class="card klist" aria-labelledby="lh-${L.id}"><div class="kl-h"><h2 id="lh-${L.id}">${listName(L)}</h2><span class="chip ${stC}">${stL}</span></div>
        <p class="kl-m">${os.length} order${os.length === 1 ? '' : 's'} · ${items} item${items === 1 ? '' : 's'} · ${shirts} numbered shirt${shirts === 1 ? '' : 's'}<br>${L.sentAt ? `Sent ${dstr(L.sentAt)}` : `Started ${dstr(L.created)}`}${L.receivedAt ? ` · arrived ${dstr(L.receivedAt)}` : ''}${L.sentAt ? ` · ${atP.length} at printer · ${ready} ready · ${done} delivered` : ''}${unpaid ? ` · <span style="color:var(--bad)">${unpaid} unpaid</span>` : ''}</p>
        ${extras.length ? `<div class="kl-x"><b>${extras.length} extra${extras.length === 1 ? '' : 's'} since it was sent</b>: ${extras.map((o) => esc(mem(o.memberId)?.name ?? o.id)).join(', ')}. The printer hasn’t seen ${extras.length === 1 ? 'it' : 'these'} yet.</div>` : ''}
        ${os.length ? `<details class="kl-o"><summary>Show the ${os.length} order${os.length === 1 ? '' : 's'}</summary><ul>${os.map((o) => `<li><span>${esc(mem(o.memberId)?.name ?? 'Deleted member')} <i>${o.id}</i></span>${o.paid ? '' : '<span class="chip warn">Unpaid</span>'}${o.extra ? '<span class="chip warn">Extra</span>' : `<span class="chip${o.status === 'ready' ? ' ok' : ''}">${{ listed: 'On list', printer: 'At printer', ready: 'Ready', delivered: 'Delivered' }[o.status] ?? ''}</span>`}</li>`).join('')}</ul></details>` : '<p class="kl-m">No orders yet.</p>'}
        <div class="sheet-acts kl-a">${isAdmin() ? `${st === 'open' && os.length ? `<button type="button" class="btn btn-gold btn-sm" data-lsend="${L.id}">${icon('print')}Send to printer</button>` : ''}${extras.length ? `<button type="button" class="btn btn-gold btn-sm" data-lextra="${L.id}">${icon('print')}Send ${extras.length} extra${extras.length === 1 ? '' : 's'}</button>` : ''}${atP.length ? `<button type="button" class="btn ${extras.length ? 'btn-line' : 'btn-gold'} btn-sm" data-lrecv="${L.id}">${icon('check')}Lot arrived</button>` : ''}` : ''}${os.length ? `<button type="button" class="btn btn-line btn-sm" data-lprint="${L.id}">${icon('download')}Printer list</button>` : ''}${isAdmin() && !os.length ? `<button type="button" class="btn btn-line btn-sm" data-ldel="${L.id}">Remove empty list</button>` : ''}</div></section>`;
    }).join('')}</div>` : `<p class="empty">No lists yet. When you’re ready to order from the printer, put the new orders on a list.</p>`);
    return;
  }
  const F = [['all', 'All'], ['new', 'New'], ['onlist', 'On a list'], ['ready', 'Ready'], ['delivered', 'Delivered'], ['unpaid', 'Unpaid']];
  const inF = (o, k) => k === 'all' || (k === 'unpaid' ? !o.paid : k === 'onlist' ? o.status === 'listed' || o.status === 'printer' : o.status === k);
  const kq = ui.kq.trim().toLowerCase();
  const list = db.orders.filter((o) => inF(o, ui.kf))
    .filter((o) => !kq || [mem(o.memberId)?.name ?? '', o.number, o.id, o.nameOnBack, listOf(o.listId) ? listName(listOf(o.listId)) : ''].join(' ').toLowerCase().includes(kq)).sort((a, b) => b.created.localeCompare(a.created));
  const sel = ui.ksel; const picking = isAdmin() && ui.kpick;
  ui.ksel = new Set([...sel].filter((id) => db.orders.some((o) => o.id === id)));
  const allShown = list.length && list.every((o) => ui.ksel.has(o.id));
  const act = (o) => {
    if (!isAdmin() || picking) return '';
    const L = listOf(o.listId);
    if (o.status === 'ready') return o.paid ? `<button class="btn btn-gold btn-sm" data-khand="${o.id}">Hand over</button>` : `<button class="btn btn-gold btn-sm" data-kpay="${o.id}|deliver">Paid &amp; handed over</button>`;
    if (o.status === 'delivered') return '';
    return `${o.paid ? '' : `<button class="btn btn-line btn-sm" data-kpay="${o.id}">Mark paid</button>`}<button class="btn ${o.status === 'new' ? 'btn-gold' : 'btn-line'} btn-sm" data-kadd="${o.id}">${o.status === 'new' ? 'Add to list' : L ? 'Change list' : 'Add to list'}</button>`;
  };
  body.innerHTML = newBar + `<label class="search" style="margin-bottom:10px">${icon('search')}<span class="sr">Find an order</span><input type="search" id="kq" placeholder="Name, shirt number, order or list…" value="${esc(ui.kq)}" autocomplete="off" spellcheck="false"></label>
    <div class="filters" role="group" aria-label="Filter orders" style="margin-bottom:12px">${F.map(([k, l]) => `<button type="button" data-kf="${k}" aria-pressed="${ui.kf === k}">${l}<i>${db.orders.filter((o) => inF(o, k)).length}</i></button>`).join('')}</div>
    ${isAdmin() ? `<div class="pickbar"><button type="button" class="btn btn-line btn-sm" data-kpick>${picking ? 'Done selecting' : `${icon('check')}Select orders`}</button>${picking ? `<button type="button" class="btn btn-line btn-sm" data-kall>${allShown ? 'Clear selection' : `Select all ${list.length} shown`}</button>` : '<span class="hint-s">Select several orders to put them on a list together.</span>'}</div>` : ''}
    <section class="card" style="padding:4px 14px">${list.length ? `<ul class="list">${list.map((o) => { const m = mem(o.memberId); const on = ui.ksel.has(o.id); return `<li class="order${picking ? ' pick' : ''}${on ? ' on' : ''}"${picking ? ` data-ksel="${o.id}" role="checkbox" aria-checked="${on}" tabindex="0"` : ''}>
      <div class="h">${picking ? `<span class="box" aria-hidden="true">${on ? icon('check') : ''}</span>` : ''}<b>${esc(m?.name ?? 'Deleted member')}</b><span style="font-size:13px;color:var(--ink-3);margin-left:auto">${o.id} · ${dstr(o.created)}</span></div>
      <div class="items">${o.lines.map((l) => `${l.qty}× ${esc(ITEMS[l.item]?.name)}${l.size ? ' <b>' + l.size + '</b>' : ''}`).join(', ')}${o.number ? ` · #${esc(o.number)} ${esc(o.nameOnBack)}` : ''}</div>
      <div class="chips">${placeChip(o)}</div>
      <div class="f"><span><b>${eur(orderTotal(o))}</b> ${o.paid ? `<span class="chip ok">Paid · ${esc(o.method)}</span>` : '<span class="chip warn">Unpaid</span>'}</span>
      <span>${act(o)}</span></div></li>`; }).join('')}</ul>` : `<p class="empty">${kq ? `No order matches “${esc(ui.kq)}”.` : 'No orders here.'}</p>`}</section>
    ${picking && ui.ksel.size ? `<div class="bulkbar" role="region" aria-label="Selected orders"><div class="bb-h"><b>${ui.ksel.size} selected</b><span>${(() => { const u = db.orders.filter((o) => ui.ksel.has(o.id) && !o.paid).length; return u ? `${u} unpaid` : 'all paid'; })()}</span></div><div class="bb-a"><button type="button" class="btn btn-gold btn-sm" data-kbulkadd>${icon('kit')}Add to a list…</button>${db.orders.some((o) => ui.ksel.has(o.id) && (o.status === 'listed' || o.status === 'printer')) ? '<button type="button" class="btn btn-line btn-sm" data-kbulkoff>Take off list</button>' : ''}</div></div>` : ''}`;
  kitAfter();
}
function kitAfter() { wireSearch('kq', 'kq'); }
// Kits are handed over only once paid. Unpaid orders are left out of "Delivered".
function setStatus(orders, st) {
  const blocked = st === 'delivered' ? orders.filter((o) => !o.paid) : [];
  const ok = orders.filter((o) => !blocked.includes(o));
  const prev = ok.map((o) => [o, o.status]);
  ok.forEach((o) => { o.status = st; });
  if (ok.length) addLog(ok.length === 1 ? `Kit order ${ok[0].id} moved to ${stLabel(st)}` : `${ok.length} kit orders moved to ${stLabel(st)}: ${ok.map((o) => o.id).join(', ')}`);
  save();
  return { ok, blocked, undo: () => { prev.forEach(([o, s0]) => { o.status = s0; }); if (ok.length) db.log.shift(); save(); rerender(); } };
}

let liveDone = sess.get('ctcc-admin-live') === '1';
function numbers(el) {
  const list = db.numbers.slice().sort((a, b) => numSort(a.no, b.no));
  el.innerHTML = vh('<b>Shirt</b> numbers', `${list.length} taken · any whole number, no upper limit · 07 counts as 7`, isAdmin() ? `<button class="btn btn-gold btn-sm" data-assign>${icon('plus')}Assign a number</button>` : '') + lock() + `
    <section class="card" style="margin-bottom:14px"><h2>Check a number</h2>
      <div class="check"><label class="sr" for="nq">Number</label><input id="nq" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="e.g. 7, 23, 1001…" value="${esc(ui.nq)}" autocomplete="off"></div>
      <div class="check-res" id="nres" aria-live="polite"></div></section>
    <div class="ngrid" id="ngrid">${list.map((n) => { const m = mem(n.memberId); return `<button class="ncard" data-num="${esc(n.no)}"><span class="no">${esc(n.no)}</span><span class="who">${esc(m?.name ?? '?')}</span><span class="src">${n.source === 'current' ? 'Current player' : n.source === 'admin' ? 'Set by committee' : 'Website'} · ${dstr(n.at)}</span></button>`; }).join('')}</div>`;
  const inp = $('#nq'), res = $('#nres');
  const check = () => {
    const raw = inp.value.replace(/\D/g, ''); if (raw !== inp.value) inp.value = raw; ui.nq = raw;
    if (!raw) { res.className = 'check-res'; res.textContent = ''; return; }
    const v = normNo(raw); const same = v !== raw ? ` (${esc(raw)} counts as ${esc(v)})` : '';
    const t = db.numbers.find((n) => n.no === v);
    if (t) { res.className = 'check-res no'; res.innerHTML = `${esc(v)} is taken by ${esc(mem(t.memberId)?.name ?? '?')}${same}.`; $$('.ncard').forEach((c) => c.classList.toggle('flash', c.dataset.num === v)); }
    else { res.className = 'check-res ok'; res.innerHTML = `${esc(v)} is free${same}.${isAdmin() ? ` <button class="btn btn-gold btn-sm" style="margin-left:8px" data-assign="${esc(v)}">Assign ${esc(v)}</button>` : ''}`; }
  };
  inp.addEventListener('input', check); check();
  // Demo of the live feed: a player reserves a number on the public site while you watch.
  if (!liveDone) {
    liveDone = true; sess.set('ctcc-admin-live', '1');
    setTimeout(() => {
      if (db.numbers.some((n) => n.no === '12')) return;
      const m = db.members.find((x) => x.status === 'active' && !numberOf(x.id) && x.tier !== 'supporter'); if (!m) return;
      db.numbers.push({ no: '12', memberId: m.id, source: 'website', at: new Date().toISOString() });
      addLog(`${m.name} reserved number 12 on the website`, 'Website'); save();
      if (route() === 'numbers') { rerender(); const c = $('.ncard[data-num="12"]'); c?.classList.add('flash'); }
      toast(`Live: ${m.name} just reserved 12 on the website`);
    }, 9000);
  }
}

function openNumber(no) {
  const n0 = db.numbers.find((n) => n.no === no); if (!n0) return;
  let mode = '';
  openSheet(`Number ${no}`, (b) => {
    const n = db.numbers.find((x) => x.no === no); if (!n) { closeSheet(); return; }
    const m = mem(n.memberId);
    const others = db.numbers.filter((x) => x.no !== no).sort((a, c) => numSort(a.no, c.no));
    const free = db.members.filter((x) => x.id !== n.memberId && !numberOf(x.id) && x.tier !== 'supporter').sort((a, c) => a.name.localeCompare(c.name));
    b.innerHTML = `<div style="font-size:72px;font-weight:880;font-stretch:120%;letter-spacing:-.04em;line-height:1;color:var(--navy);margin:4px 0 10px">${esc(no)}</div>
      <dl class="kv"><dt>Held by</dt><dd>${m ? `<button style="font-weight:700;text-decoration:underline" data-member="${m.id}">${esc(m.name)}</button>` : '?'}</dd><dt>Source</dt><dd>${n.source === 'current' ? 'Current player' : n.source === 'admin' ? 'Set by committee' : 'Reserved on website'}</dd><dt>Since</dt><dd>${dstr(n.at)}</dd></dl>
      ${!isAdmin() ? '' : mode === 'change' ? `<form class="form" data-f="change" style="margin-top:18px"><label><span>New number for ${esc(m?.name ?? '')}</span><input name="v" inputmode="numeric" pattern="[0-9]*" maxlength="6" required autocomplete="off"></label><p class="err" id="ferr"></p><button class="btn btn-gold">Save</button><button type="button" class="btn btn-line" data-mode="">Cancel</button></form>`
        : mode === 'move' ? `<form class="form" data-f="move" style="margin-top:18px"><label><span>Give ${esc(no)} to</span><select name="v" required><option value="">Choose a member without a number</option>${free.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label><p class="err" id="ferr"></p><button class="btn btn-gold">Move number</button><button type="button" class="btn btn-line" data-mode="">Cancel</button></form>`
        : mode === 'swap' ? `<form class="form" data-f="swap" style="margin-top:18px"><label><span>Swap ${esc(no)} with</span><select name="v" required><option value="">Choose a number</option>${others.map((x) => `<option value="${esc(x.no)}">${esc(x.no)} · ${esc(mem(x.memberId)?.name ?? '?')}</option>`).join('')}</select></label><p class="err" id="ferr"></p><button class="btn btn-gold">Swap</button><button type="button" class="btn btn-line" data-mode="">Cancel</button></form>`
        : mode === 'free' ? `<div class="confirm"><p><b>Free number ${esc(no)}?</b> Anyone can reserve it on the website straight away.</p><div style="display:flex;gap:8px"><button class="btn btn-bad btn-sm" data-free-yes>Free it</button><button class="btn btn-line btn-sm" data-mode="">Cancel</button></div></div>`
        : `<div class="sheet-acts"><button class="btn btn-line" data-mode="change">Change ${esc(m?.name.split(' ')[0] ?? '')}'s number</button><button class="btn btn-line" data-mode="move">Give it to another member</button><button class="btn btn-line" data-mode="swap">Swap with another number</button><button class="btn btn-line" style="color:var(--bad)" data-mode="free">Free this number</button></div>
           <p style="font-size:13px;color:var(--ink-2);margin:12px 0 0">Changes are for players who ask in person. Each one is saved in the activity log.</p>`}`;
    b.onclick = (e) => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.mode !== undefined) { mode = t.dataset.mode; sheetRefresh(); focusIf($('#sheetBody input,#sheetBody select')); }
      else if (t.hasAttribute('data-free-yes')) { db.numbers = db.numbers.filter((x) => x.no !== no); addLog(`Freed number ${no} (was ${m?.name})`); save(); closeSheet(); render(); toast(`${no} is free`, () => { db.numbers.push(n); db.log.shift(); save(); rerender(); }); }
    };
    const f = $('form', b);
    f?.addEventListener('submit', (e) => {
      e.preventDefault(); const v = f.elements.v.value.trim(); const err = $('#ferr');
      if (f.dataset.f === 'change') {
        const nv = normNo(v); if (!nv) { err.textContent = 'Use digits only, like 7, 23 or 1001.'; return; }
        if (nv === no) { err.textContent = `${m?.name} already has ${nv}.`; return; }
        const t = db.numbers.find((x) => x.no === nv); if (t) { err.textContent = `${nv} is already taken by ${mem(t.memberId)?.name}.`; return; }
        n.no = nv; n.source = 'admin'; n.at = new Date().toISOString(); db.orders.filter((o) => o.memberId === n.memberId).forEach((o) => { o.number = nv; });
        addLog(`Changed ${m?.name}'s number from ${no} to ${nv} (player's request)`); save(); closeSheet(); render(); toast(`${m?.name} is now ${nv}`);
      } else if (f.dataset.f === 'move') {
        const to = mem(v); if (!to) { err.textContent = 'Choose a member.'; return; }
        n.memberId = to.id; n.source = 'admin'; n.at = new Date().toISOString();
        addLog(`Moved number ${no} from ${m?.name} to ${to.name}`); save(); closeSheet(); render(); toast(`${no} now belongs to ${to.name}`);
      } else if (f.dataset.f === 'swap') {
        const o = db.numbers.find((x) => x.no === v); if (!o) { err.textContent = 'Choose a number.'; return; }
        const a = n.memberId; n.memberId = o.memberId; o.memberId = a; n.source = o.source = 'admin'; n.at = o.at = new Date().toISOString();
        addLog(`Swapped numbers ${no} and ${v} between ${m?.name} and ${mem(n.memberId)?.name}`); save(); closeSheet(); render(); toast(`Swapped ${no} and ${v}`);
      }
    });
  });
}

function openAssign(pre = '', preMember = '') {
  openSheet(preMember ? `Number for ${mem(preMember)?.name.split(' ')[0]}` : 'Assign a number', (b) => {
    const free = db.members.filter((x) => !numberOf(x.id) && x.tier !== 'supporter').sort((a, c) => a.name.localeCompare(c.name));
    b.innerHTML = `<form class="form"><label><span>Number</span><input name="no" inputmode="numeric" pattern="[0-9]*" maxlength="6" value="${esc(pre)}" required autocomplete="off"></label>
      <label><span>Member</span><select name="m" required><option value="">Choose a member without a number</option>${free.map((x) => `<option value="${x.id}"${x.id === preMember ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <label><span>Reason</span><select name="src"><option value="current">Current player keeps their number</option><option value="admin">Player asked the committee</option></select></label>
      <p class="err" id="ferr"></p><button class="btn btn-gold">Assign</button></form>`;
    const f = $('form', b);
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const v = normNo(f.elements.no.value); const m = mem(f.elements.m.value); const err = $('#ferr');
      if (!v) { err.textContent = 'Use digits only, like 7, 23 or 1001.'; return; }
      const t = db.numbers.find((x) => x.no === v); if (t) { err.textContent = `${v} is already taken by ${mem(t.memberId)?.name}.`; return; }
      if (!m) { err.textContent = 'Choose a member.'; return; }
      db.numbers.push({ no: v, memberId: m.id, source: f.elements.src.value, at: new Date().toISOString() });
      addLog(`Assigned number ${v} to ${m.name}`); save(); ui.nq = ''; closeSheet(); render(); toast(`${v} assigned to ${m.name}`);
    });
    setTimeout(() => focusIf(f.elements[pre && !preMember ? 'm' : 'no']), 60);
  });
}

function logList(items) {
  if (!items.length) return '<p class="empty">Nothing yet.</p>';
  return `<ul class="list log">${items.map((l) => `<li><time datetime="${l.at}">${new Date(l.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}<br>${new Date(l.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time><span><b>${esc(l.who)}</b> · ${esc(l.text)}</span></li>`).join('')}</ul>`;
}
function activity(el) {
  el.innerHTML = vh('<b>Activity</b>', 'Every change by every committee member, newest first. It can\'t be edited.') + `<section class="card" style="padding:4px 14px">${logList(db.log)}</section>`;
}

function reports(el) {
  const R = [['members', 'members', 'All members', 'Details, plan, number, paid and owed'], ['payments', 'payments', 'Payments by month', 'Who paid which month, for the season'],
    ['behind', 'payments', 'Behind this month', 'Names, phone numbers and amounts to chase'], ['orders', 'kit', 'Kit orders', 'Every order with items, total and status'],
    ['counts', 'kit', 'Kit counts by size', 'How many of each item in each size'], ['printer', 'numbers', 'Printer list', 'Numbered shirts: number, name, size'],
    ['pnl', 'money', 'Profit and loss', 'Income and expenses by category'], ['ledger', 'money', 'All transactions', 'Every income and expense, with slips'], ['sponsors', 'money', 'Sponsors and donors', 'Who gave what, and status']];
  el.innerHTML = vh('<b>Reports</b>', 'Every report as Excel or as a PDF on the club letterhead. You choose each time.') + `<div class="reports">
    ${R.map(([k, ic, t, d]) => `<button class="rep" data-report="${k}"><span class="ic">${icon(ic)}</span><span><b>${t}</b><span>${d}</span></span></button>`).join('')}
    <button class="rep" data-yearpdf><span class="ic">${icon('money')}</span><span><b>Year-end financial report (PDF)</b><span>Profit and loss, balance sheet, transactions</span></span></button><a class="rep" href="#/agm" style="text-decoration:none"><span class="ic">${icon('print')}</span><span><b>Season summary (PDF)</b><span>One page for the AGM, on the letterhead</span></span></a></div>`;
}

function agm(el) {
  const act = active(); let due = 0, pd = 0; act.forEach((m) => { const x = money(m); due += x.due; pd += x.paid; });
  const tiers = db.cat.tiers.filter((t) => !t.archived || act.some((m) => m.tier === t.id)).map((t) => [t.name, act.filter((m) => m.tier === t.id).length]);
  const total = db.orders.reduce((s, o) => s + orderTotal(o), 0); const got = db.orders.filter((o) => o.paid).reduce((s, o) => s + orderTotal(o), 0);
  el.innerHTML = vh('<b>Season</b> summary', `Ceylon Tampere Cricket Club · ${SEASON} · as of ${TODAY.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, `<button class="btn btn-gold btn-sm" data-print>${icon('print')}Print or save PDF</button>`) + `
    <div class="home-grid">
      <section class="card"><h2>Members</h2><dl class="kv"><dt>Active</dt><dd>${act.length}</dd><dt>Waiting for approval</dt><dd>${db.members.length - act.length}</dd>${tiers.map(([n, c]) => `<dt>${esc(n)}</dt><dd>${c}</dd>`).join('')}<dt>Monthly plan</dt><dd>${act.filter((m) => m.plan === 'monthly').length}</dd></dl></section>
      <section class="card"><h2>Membership fees, Jan to ${MONTHS[NOW].short}</h2><dl class="kv"><dt>Due</dt><dd>${eur(due)}</dd><dt>Collected</dt><dd>${eur(pd)}</dd><dt>Outstanding</dt><dd>${eur(due - pd)}</dd><dt>Members behind</dt><dd>${behind().length}</dd></dl></section>
      <section class="card"><h2>Kit</h2><dl class="kv"><dt>Orders</dt><dd>${db.orders.length}</dd><dt>Value</dt><dd>${eur(total)}</dd><dt>Paid</dt><dd>${eur(got)}</dd><dt>Delivered</dt><dd>${db.orders.filter((o) => o.status === 'delivered').length}</dd></dl></section>
      <section class="card"><h2>Kit sizes</h2>${countsTable(true)}</section>
    </div>`;
}

/* ---------- team: committee logins and access ---------- */
const ACCESS = { admin: ['Admin', 'Marks payments and changes everything, including Team and Settings'], viewer: ['Viewer', 'Sees and exports everything, changes nothing'] };
const TITLES = ['Chairman', 'Vice Chairman', 'Secretary', 'Treasurer', 'Board member', 'Captain', 'Vice Captain', 'Other'];
const adminCount = () => db.team.filter((t) => t.access === 'admin').length;
function team(el) {
  const list = db.team.slice().sort((a, b) => (a.access === 'admin' ? 0 : 1) - (b.access === 'admin' ? 0 : 1) || TITLES.indexOf(a.title) - TITLES.indexOf(b.title) || a.name.localeCompare(b.name));
  el.innerHTML = vh('<b>Team</b> &amp; privacy', 'Who can sign in, what they can do, and how member data is protected.', isAdmin() ? `<button class="btn btn-gold btn-sm" data-teamadd>${icon('plus')}Add committee member</button>` : '') + lock() + `
    <div class="home-grid">
      <section class="card"><h2>Committee logins · ${db.team.length}</h2><ul class="list">${list.map((t) => `<li><button class="row-btn" data-teamedit="${t.id}"${isAdmin() ? '' : ' disabled style="cursor:default"'}><span class="av">${initials(t.name)}</span><span class="t"><b>${esc(t.name)}</b><span>${esc(t.title)}${t.email ? ' · ' + esc(t.email) : ' · no email yet'}${t.status === 'invited' ? ' · invite sent' : ''}</span></span><span class="r"><span class="chip ${t.access === 'admin' ? 'gold' : ''}">${ACCESS[t.access][0]}</span></span></button></li>`).join('')}</ul>
        <p style="font-size:13px;color:var(--ink-2);margin:10px 0 0">${Object.values(ACCESS).map(([a, d]) => `<b>${a}s</b>: ${d.charAt(0).toLowerCase() + d.slice(1)}.`).join(' ')} There's no public sign-up: only people on this list can log in, with their own email.</p></section>
      <section class="card"><h2>Privacy</h2><dl class="kv"><dt>Privacy notice</dt><dd><span class="chip warn">Draft, needs committee approval</span></dd><dt>Data stored in</dt><dd>EU (Supabase, Stockholm)</dd><dt>Who can read member data</dt><dd>Signed-in committee only</dd><dt>Consent at signup</dt><dd>Required</dd><dt>Export or delete a member</dt><dd>On each member's page</dd><dt>Payment records</dt><dd>Kept 6 years for bookkeeping</dd></dl>
        <div class="sec-t">Keep-alive</div><p style="font-size:14px;color:var(--ink-2);margin:0">A free daily check keeps the database awake between seasons. Last check: today, 06:00 (demo).</p></section>
    </div>`;
}
function openTeam(id) {
  const t0 = id ? db.team.find((x) => x.id === id) : null; let confirmDel = false;
  openSheet(t0 ? t0.name : 'Add committee member', (b) => {
    const t = t0 ? db.team.find((x) => x.id === id) : { name: '', title: 'Board member', access: 'viewer', email: '' };
    if (t0 && !t) { closeSheet(); return; }
    const lastAdmin = t0 && t.access === 'admin' && adminCount() === 1;
    b.innerHTML = `<form class="form" novalidate>
      <label><span>Name</span><input name="name" required maxlength="60" value="${esc(t.name)}" autocomplete="off"></label>
      <label><span>Role on the committee</span><select name="title">${TITLES.map((x) => `<option${x === t.title ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
      <label><span>Email for signing in</span><input name="email" type="email" inputmode="email" spellcheck="false" autocomplete="off" maxlength="120" value="${esc(t.email)}" placeholder="name@example.com…" autocomplete="off"></label>
      <div><span class="flabel">Access</span><div class="methods" role="radiogroup" aria-label="Access">${Object.entries(ACCESS).map(([k, [a, d]]) => `<button type="button" role="radio" data-acc="${k}" aria-checked="${t.access === k}" aria-pressed="${t.access === k}"><b>${a}</b><small>${d}</small></button>`).join('')}</div></div>
      ${lastAdmin ? '<p class="hint-s">This is the only Admin, so the access stays Admin until someone else is made Admin.</p>' : ''}
      <p class="err" id="ferr"></p>
      <button class="btn btn-gold">${t0 ? 'Save' : `${icon('plus')}Add and send invite`}</button>
      ${t0 ? (confirmDel ? `<div class="confirm"><p><b>Remove ${esc(t.name)}?</b> They can't sign in any more. Everything they did stays in the activity log.</p><div style="display:flex;gap:8px"><button type="button" class="btn btn-bad btn-sm" data-tdel-yes>Remove</button><button type="button" class="btn btn-line btn-sm" data-tdel-no>Cancel</button></div></div>`
        : `<button type="button" class="btn btn-line" style="color:var(--bad)" data-tdel${lastAdmin ? ' disabled title="Make someone else Admin first"' : ''}>Remove from the committee</button>`) : ''}
    </form>`;
    const f = $('form', b); let acc = t.access;
    f.querySelectorAll('[data-acc]').forEach((x) => x.addEventListener('click', () => { if (lastAdmin && x.dataset.acc !== 'admin') { $('#ferr').textContent = 'Make someone else Admin first.'; return; } acc = x.dataset.acc; f.querySelectorAll('[data-acc]').forEach((y) => { y.setAttribute('aria-checked', String(y === x)); y.setAttribute('aria-pressed', String(y === x)); }); }));
    f.querySelector('[data-tdel]')?.addEventListener('click', () => { confirmDel = true; sheetRefresh(); });
    f.querySelector('[data-tdel-no]')?.addEventListener('click', () => { confirmDel = false; sheetRefresh(); });
    f.querySelector('[data-tdel-yes]')?.addEventListener('click', () => {
      const i = db.team.findIndex((x) => x.id === id); const [gone] = db.team.splice(i, 1);
      addLog(`Removed ${gone.name} from the committee logins`); save(); closeSheet(); render();
      toast(`${gone.name} removed`, () => { db.team.splice(i, 0, gone); db.log.shift(); save(); rerender(); });
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const err = $('#ferr');
      const name = f.elements.name.value.trim(), email = f.elements.email.value.trim().toLowerCase(), title = f.elements.title.value;
      if (!name) { err.textContent = 'Add a name.'; return; }
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = 'Check the email address.'; return; }
      if (email && db.team.some((x) => x.email === email && x.id !== id)) { err.textContent = 'Someone on the committee already uses this email.'; return; }
      if (t0) {
        const changes = []; if (t.access !== acc) changes.push(`access ${ACCESS[t.access][0]} → ${ACCESS[acc][0]}`); if (t.title !== title) changes.push(`role ${t.title} → ${title}`); if (t.email !== email) changes.push('email');
        Object.assign(t, { name, title, email, access: acc });
        addLog(`Updated ${name}${changes.length ? ': ' + changes.join(', ') : ''}`); save(); closeSheet(); render(); toast(`${name} saved`);
      } else {
        db.team.push({ id: 't' + Date.now(), name, title, email, access: acc, status: email ? 'invited' : 'active' });
        addLog(`Added ${name} (${title}) as ${ACCESS[acc][0]}`); save(); closeSheet(); render(); toast(email ? `${name} added. In the real panel an invite goes to ${email}` : `${name} added. Add an email so they can sign in`);
      }
    });
    setTimeout(() => focusIf(f.elements.name), 60);
  });
}

/* ---------- settings: kit items, sizes, prices, membership and other fees ---------- */
const SIZE_POOL = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20) || 'item';
const newId = (base, list) => { let id = slug(base), k = 2; while (list.some((x) => x.id === id)) id = slug(base) + '_' + k++; return id; };
const sizeText = (z) => !z?.length ? 'One size' : z.length > 3 && SIZE_POOL.includes(z[0]) && SIZE_POOL.includes(z[z.length - 1]) ? `${z[0]} to ${z[z.length - 1]}` : z.join(', ');
function settings(el) {
  const it = db.cat.items, ti = db.cat.tiers, fe = db.cat.fees;
  const row = (attr, id, name, sub, right, archived) => `<li><button class="row-btn" ${attr}="${id}"${isAdmin() ? '' : ' disabled style="cursor:default"'}><span class="t"><b>${esc(name)}</b><span>${sub}</span></span><span class="r">${archived ? '<span class="chip">Hidden</span>' : `<b>${right}</b>`}</span></button></li>`;
  el.innerHTML = vh('<b>Kit</b> &amp; fees', 'What the club sells and charges. The website follows these straight away.') + lock() + `
    <p class="note-s">Change a price, add a size or a new item here and the website's kit and join pages show it at once (in this demo: open them in the same browser). Orders already placed keep the price they were ordered at.</p>
    <div class="set-grid">
      <section class="card"><h2>Kit items ${isAdmin() ? `<button type="button" data-itemadd>${icon('plus')}Add item</button>` : ''}</h2>
        <ul class="list">${it.map((x) => row('data-item', x.id, x.name, `${esc(sizeText(x.sizes))}${x.numbered ? ' · printed number and name' : ''}`, eur(x.price), x.archived)).join('')}</ul></section>
      <section class="card"><h2>Membership fees ${isAdmin() ? `<button type="button" data-tieradd>${icon('plus')}Add</button>` : ''}</h2>
        <ul class="list">${ti.map((x) => row('data-tier', x.id, x.name, `${eur(x.fee / MONTHS.length)} a month over ${MONTHS.length} months · ${db.members.filter((m) => m.tier === x.id).length} members`, eur(x.fee) + '<small style="font-weight:500;color:var(--ink-3)"> /season</small>', x.archived)).join('')}</ul></section>
      <section class="card"><h2>Other fees ${isAdmin() ? `<button type="button" data-feeadd>${icon('plus')}Add</button>` : ''}</h2>
        ${fe.length ? `<ul class="list">${fe.map((x) => row('data-fee', x.id, x.name, esc(x.note || ''), eur(x.amount), x.archived)).join('')}</ul>` : '<p class="empty">No other fees yet.</p>'}
        <p style="font-size:13px;color:var(--ink-2);margin:10px 0 0">Record one from Payments → Record payment, or on a member's page.</p></section>
    </div>`;
}
function catSaved(msg, undoSnap) {
  applyCat(db.cat); addLog(msg); save(); closeSheet(); render();
  toast(msg, undoSnap ? () => { db.cat = undoSnap; applyCat(db.cat); db.log.shift(); save(); rerender(); } : null);
}
const snapCat = () => JSON.parse(JSON.stringify(db.cat));
function removeBtns(inUse, archived, what) {
  if (archived) return `<button type="button" class="btn btn-line" data-unarchive>Show it again</button>`;
  return inUse ? `<button type="button" class="btn btn-line" style="color:var(--bad)" data-archive>Hide from the website</button><p class="hint-s">${what}, so it's hidden instead of deleted. Their records stay as they are.</p>`
    : `<button type="button" class="btn btn-line" style="color:var(--bad)" data-remove>Remove</button>`;
}
function wireRemove(b, list, id, label) {
  const x = list.find((y) => y.id === id); if (!x) return;
  b.querySelector('[data-remove]')?.addEventListener('click', () => { const snap = snapCat(); list.splice(list.indexOf(x), 1); catSaved(`Removed ${label} ${x.name}`, snap); });
  b.querySelector('[data-archive]')?.addEventListener('click', () => { const snap = snapCat(); x.archived = true; catSaved(`Hid ${label} ${x.name} from the website`, snap); });
  b.querySelector('[data-unarchive]')?.addEventListener('click', () => { const snap = snapCat(); delete x.archived; catSaved(`Showed ${label} ${x.name} on the website again`, snap); });
}
const moneyIn = (v) => { const t = String(v).trim().replace(/\s|€/g, '').replace(',', '.'); if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(t)) return NaN; return Math.round(Number(t) * 100) / 100; };
function openItem(id) {
  const x0 = id ? db.cat.items.find((y) => y.id === id) : null;
  let sizes = x0 ? [...(x0.sizes || [])] : [...SIZE_POOL.slice(0, 7)];
  openSheet(x0 ? x0.name : 'Add kit item', (b) => {
    const pool = [...SIZE_POOL, ...sizes.filter((z) => !SIZE_POOL.includes(z))];
    const inUse = x0 && db.orders.some((o) => o.lines.some((l) => l.item === x0.id));
    b.innerHTML = `<form class="form" novalidate>
      <label><span>Name</span><input name="name" required maxlength="40" value="${esc(x0?.name ?? '')}" placeholder="e.g. Training shorts…"></label>
      <label><span>Short description <i>(optional)</i></span><input name="note" maxlength="80" value="${esc(x0?.note ?? '')}" placeholder="e.g. Padded, with the crest…"></label>
      <label><span>Price (€)</span><input name="price" inputmode="decimal" required value="${esc(x0?.price ?? '')}" placeholder="e.g. 30…"></label>
      <div><span class="flabel">Sizes <i>(none ticked = one size)</i></span><div class="filters sizes" role="group" aria-label="Sizes">${pool.map((z) => `<button type="button" data-size="${esc(z)}" aria-pressed="${sizes.includes(z)}">${esc(z)}</button>`).join('')}</div>
        <div class="addsize"><input name="newsize" maxlength="8" placeholder="Add a size, e.g. 32 or Kids M…" aria-label="New size"><button type="button" class="btn btn-line btn-sm" data-addsize>Add</button></div></div>
      <label class="tick"><input type="checkbox" name="numbered"${x0?.numbered ? ' checked' : ''}><span>Printed with the player's number and name (goes on the printer list)</span></label>
      <p class="err" id="ferr"></p>
      <button class="btn btn-gold">${x0 ? 'Save' : `${icon('plus')}Add item`}</button>
      ${x0 ? removeBtns(inUse, x0.archived, 'People have ordered this') : ''}
    </form>`;
    const f = $('form', b);
    f.querySelectorAll('[data-size]').forEach((y) => y.addEventListener('click', () => { const z = y.dataset.size; sizes = sizes.includes(z) ? sizes.filter((q) => q !== z) : pool.filter((q) => q === z || sizes.includes(q)); y.setAttribute('aria-pressed', String(sizes.includes(z))); }));
    const addSize = () => { const z = f.elements.newsize.value.trim().toUpperCase(); if (!z) return; if (!sizes.includes(z)) sizes.push(z); const keep = { name: f.elements.name.value, note: f.elements.note.value, price: f.elements.price.value, numbered: f.elements.numbered.checked }; sheetRefresh(); const g = $('#sheetBody form'); g.elements.name.value = keep.name; g.elements.note.value = keep.note; g.elements.price.value = keep.price; g.elements.numbered.checked = keep.numbered; g.elements.newsize.focus(); };
    f.querySelector('[data-addsize]').addEventListener('click', addSize);
    f.elements.newsize.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSize(); } });
    if (x0) wireRemove(b, db.cat.items, x0.id, 'kit item');
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const err = $('#ferr'); const name = f.elements.name.value.trim(); const price = moneyIn(f.elements.price.value);
      if (!name) { err.textContent = 'Add a name.'; return; }
      if (Number.isNaN(price)) { err.textContent = 'Type the price, like 30 or 29,90.'; return; }
      const snap = snapCat(); const v = { name, note: f.elements.note.value.trim(), price, sizes: pool.filter((z) => sizes.includes(z)), numbered: f.elements.numbered.checked };
      if (x0) { const was = x0.price; Object.assign(db.cat.items.find((y) => y.id === x0.id), v); catSaved(`Updated kit item ${name}${was !== price ? ` (price ${eur(was)} → ${eur(price)})` : ''}`, snap); }
      else { db.cat.items.push({ id: newId(name, db.cat.items), ...v }); catSaved(`Added kit item ${name} at ${eur(price)}`, snap); }
    });
  });
}
function openTier(id) {
  const x0 = id ? db.cat.tiers.find((y) => y.id === id) : null;
  openSheet(x0 ? x0.name : 'Add membership type', (b) => {
    const n = x0 ? db.members.filter((m) => m.tier === x0.id).length : 0;
    b.innerHTML = `<form class="form" novalidate>
      <label><span>Name</span><input name="name" required maxlength="40" value="${esc(x0?.name ?? '')}" placeholder="e.g. Junior player…"></label>
      <label><span>Fee for the season (€)</span><input name="fee" inputmode="decimal" required value="${esc(x0?.fee ?? '')}" placeholder="e.g. 60…"></label>
      <p class="plan" id="mon"></p>
      <label><span>Who it's for <i>(shown on the join page)</i></span><input name="note" maxlength="120" value="${esc(x0?.note ?? '')}"></label>
      ${n ? `<p class="hint-s">${n} member${n === 1 ? ' is' : 's are'} on this plan. A new fee changes what they owe for ${SEASON}.</p>` : ''}
      <p class="err" id="ferr"></p>
      <button class="btn btn-gold">${x0 ? 'Save' : `${icon('plus')}Add`}</button>
      ${x0 ? removeBtns(n > 0, x0.archived, 'Members are on this plan') : ''}
    </form>`;
    const f = $('form', b); const mon = () => { const v = moneyIn(f.elements.fee.value); $('#mon').textContent = Number.isNaN(v) ? '' : `Monthly instalments: ${eur(v / MONTHS.length)} × ${MONTHS.length} (${MONTHS[0].short} to ${MONTHS[MONTHS.length - 1].short}).`; };
    f.elements.fee.addEventListener('input', mon); mon();
    if (x0) wireRemove(b, db.cat.tiers, x0.id, 'membership type');
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const err = $('#ferr'); const name = f.elements.name.value.trim(); const fee = moneyIn(f.elements.fee.value);
      if (!name) { err.textContent = 'Add a name.'; return; }
      if (Number.isNaN(fee)) { err.textContent = 'Type the fee, like 120.'; return; }
      const snap = snapCat(); const v = { name, fee, note: f.elements.note.value.trim() };
      if (x0) { const was = x0.fee; Object.assign(db.cat.tiers.find((y) => y.id === x0.id), v); catSaved(`Updated membership ${name}${was !== fee ? ` (fee ${eur(was)} → ${eur(fee)})` : ''}`, snap); }
      else { db.cat.tiers.push({ id: newId(name, db.cat.tiers), ...v }); catSaved(`Added membership ${name} at ${eur(fee)}`, snap); }
    });
  });
}
function openFee(id) {
  const x0 = id ? db.cat.fees.find((y) => y.id === id) : null;
  openSheet(x0 ? x0.name : 'Add a fee', (b) => {
    const used = x0 && db.otherPays.some((p) => p.name === x0.name);
    b.innerHTML = `<form class="form" novalidate>
      <label><span>Name</span><input name="name" required maxlength="40" value="${esc(x0?.name ?? '')}" placeholder="e.g. Match fee…"></label>
      <label><span>Amount (€)</span><input name="amount" inputmode="decimal" required value="${esc(x0?.amount ?? '')}" placeholder="e.g. 5…"></label>
      <label><span>When it's paid <i>(optional)</i></span><input name="note" maxlength="80" value="${esc(x0?.note ?? '')}" placeholder="e.g. Per league match…"></label>
      <p class="err" id="ferr"></p>
      <button class="btn btn-gold">${x0 ? 'Save' : `${icon('plus')}Add fee`}</button>
      ${x0 ? removeBtns(used, x0.archived, 'Payments have been recorded for it') : ''}
    </form>`;
    const f = $('form', b);
    if (x0) wireRemove(b, db.cat.fees, x0.id, 'fee');
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const err = $('#ferr'); const name = f.elements.name.value.trim(); const amount = moneyIn(f.elements.amount.value);
      if (!name) { err.textContent = 'Add a name.'; return; }
      if (Number.isNaN(amount)) { err.textContent = 'Type the amount, like 5.'; return; }
      const snap = snapCat(); const v = { name, amount, note: f.elements.note.value.trim() };
      if (x0) { Object.assign(db.cat.fees.find((y) => y.id === x0.id), v); catSaved(`Updated fee ${name}`, snap); }
      else { db.cat.fees.push({ id: newId(name, db.cat.fees), ...v }); catSaved(`Added fee ${name} at ${eur(amount)}`, snap); }
    });
  });
}

/* ---------- letterhead + print (PDF via the browser's "Save as PDF") ---------- */
const CLUB = { name: 'Ceylon Tampere Cricket Club ry', address: '[Registered address]', businessId: '[Y-tunnus]', email: CONFIG.contactEmail, web: 'ctcc-p6n1.onrender.com' };
// Letters can be signed by any committee member with a title (Chairman, Secretary...), from Team.
const signers = () => db.team.filter((t) => t.title && t.title !== 'Board member').map((t) => [t.name, t.title]);
const longDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function letterhead(inner, { foot = true } = {}) {
  return `<div class="lh-page">
    <header class="lh-head"><img src="/media/crest.png" alt="" width="512" height="512"><div><b>Ceylon Tampere</b><b>Cricket Club</b><span>Registered association · Tampere, Finland</span></div></header>
    <div class="lh-rule"><i></i></div>
    <div class="lh-body">${inner}</div>
    ${foot ? `<footer class="lh-foot"><span>${esc(CLUB.name)}</span><span>${esc(CLUB.address)}</span><span>Business ID ${esc(CLUB.businessId)}</span><span>${esc(CLUB.email)}</span><span>${esc(CLUB.web)}</span></footer>` : ''}
  </div>`;
}
function printDoc(html) {
  let p = $('#print'); if (!p) { p = document.createElement('div'); p.id = 'print'; document.body.append(p); }
  p.innerHTML = html; document.body.classList.add('printing');
  const job = (printDoc.job = (printDoc.job || 0) + 1);
  const done = () => { removeEventListener('afterprint', done); if (printDoc.job === job) document.body.classList.remove('printing'); };
  addEventListener('afterprint', done);
  const imgs = $$('img', p).filter((i) => !i.complete);
  Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))).then(() => { window.print(); setTimeout(done, 1500); });
}
function reportPDF(title, rows, note = '') {
  const [head, ...body] = rows;
  const numCol = head.map((h) => /€|qty|total|paid to date|outstanding/i.test(h));
  printDoc(letterhead(`<p class="lh-meta">Report · ${longDate(TODAY)}</p><h1 class="lh-title">${esc(title)}</h1>${note ? `<p class="lh-note">${note}</p>` : ''}
    <table class="lh-tbl${head.length > 8 ? ' wide' : ''}"><thead><tr>${head.map((h, i) => `<th${numCol[i] ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${body.map((r) => `<tr>${r.map((c, i) => `<td${numCol[i] ? ' class="n"' : ''}>${esc(typeof c === 'number' && numCol[i] && /€/.test(head[i]) ? eur(c) : c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="lh-meta" style="margin-top:14px">${body.length} rows</p>`));
}
function chooseFormat(key) {
  const [file, title] = REPORTS[key]();
  openSheet(title, (b) => {
    b.innerHTML = `<p style="margin:0 0 14px;color:var(--ink-2)">How do you want it?</p><div class="methods">
      <button type="button" data-fmt="xlsx">${icon('download')}<br>Excel</button><button type="button" data-fmt="pdf">${icon('print')}<br>PDF on letterhead</button></div>
      <p style="font-size:13px;color:var(--ink-2);margin:14px 0 0">PDF opens the print window: choose “Save as PDF”.</p>`;
    $$('.methods button', b).forEach((x) => { x.style.height = '88px'; });
    b.onclick = (e) => {
      const t = e.target.closest('[data-fmt]'); if (!t) return;
      const [f, ti, rows] = REPORTS[key](); closeSheet();
      if (t.dataset.fmt === 'xlsx') { download(f, csv(rows)); toast(`Downloaded ${f}`); }
      else setTimeout(() => reportPDF(ti, rows), reduce ? 0 : 340);
    };
  });
  return file;
}

/* ---------- money ---------- */
const IN_CATS = ['Membership fees', 'Other fees', 'Kit sales', 'Sponsorship', 'Donations', 'Fundraising', 'Other income'];
const OUT_CATS = ['League fees', 'Facilities', 'Equipment', 'Kit purchases', 'Travel & fuel', 'First aid', 'Player welfare', 'Events', 'Admin & bank fees', 'Other costs'];
const PACKAGES = [['Main sponsor', 1000], ['Shirt back', 750], ['Left sleeve', 500], ['Right sleeve', 500], ['Club equipment', 300], ['Ball sponsor', 200], ['Donation', 0], ['Other', 0]];
function seedMoney() {
  const t = (id, date, type, category, amount, note, extra = {}) => ({ id, date, type, category, amount, note, paid: true, attachment: '', hideDetail: false, eventId: '', sponsorId: '', ...extra });
  return {
    bank: { opening: { amount: 1240, date: iso(SEASON, 0, 1, 0, 0) }, checks: [{ date: iso(SEASON, 1, 28, 18), bank: null, by: 'Treasurer' }] },
    events: [
      { id: 'e1', name: 'Winter fundraiser dinner', date: iso(SEASON, 1, 14, 18), note: 'Tickets and raffle' },
      { id: 'e2', name: 'Indoor 6-a-side tournament', date: iso(SEASON, 3, 12, 10), note: 'Planned: entry fees and a food stall' },
    ],
    sponsors: [
      { id: 's1', name: 'Sample Sponsor Oy', contact: 'Anna Example', email: 'anna@example.com', pkg: 'Main sponsor', amount: 1000, inKind: '', status: 'paid', since: iso(SEASON, 0, 15) },
      { id: 's2', name: 'Demo Restaurant', contact: 'Ravi Example', email: 'ravi@example.com', pkg: 'Ball sponsor', amount: 200, inKind: '', status: 'invoiced', since: iso(SEASON, 2, 2) },
      { id: 's3', name: 'Nordic Example Ltd', contact: 'Mika Example', email: 'mika@example.com', pkg: 'Club equipment', amount: 0, inKind: '24 practice balls', status: 'received', since: iso(SEASON, 1, 3) },
      { id: 's4', name: 'A supporter (anonymous)', contact: '', email: '', pkg: 'Donation', amount: 100, inKind: '', status: 'paid', since: iso(SEASON, 0, 28) },
    ],
    tx: [
      t('t01', iso(SEASON, 0, 20), 'out', 'League fees', 450, 'Cricket Finland league registration 2027', { attachment: 'cricket-finland-invoice.pdf' }),
      t('t02', iso(SEASON, 0, 31), 'out', 'Facilities', 180, 'Indoor practice hall, January', { attachment: 'hall-jan.jpg' }),
      t('t03', iso(SEASON, 1, 28), 'out', 'Facilities', 180, 'Indoor practice hall, February'),
      t('t04', iso(SEASON, 1, 6), 'out', 'Equipment', 216, '12 match balls'),
      t('t05', iso(SEASON, 1, 10), 'out', 'First aid', 45, 'First aid kit restock'),
      t('t06', iso(SEASON, 2, 6), 'out', 'Player welfare', 150, 'Injury compensation: hand injury at practice', { hideDetail: true }),
      t('t07', iso(SEASON, 1, 15), 'out', 'Events', 310, 'Food for the dinner', { eventId: 'e1', attachment: 'catering-receipt.jpg' }),
      t('t08', iso(SEASON, 1, 15), 'out', 'Events', 120, 'Hall hire', { eventId: 'e1' }),
      t('t09', iso(SEASON, 1, 15), 'in', 'Fundraising', 640, 'Dinner tickets (32 × €20)', { eventId: 'e1' }),
      t('t10', iso(SEASON, 1, 15), 'in', 'Fundraising', 185, 'Raffle', { eventId: 'e1' }),
      t('t11', iso(SEASON, 0, 15), 'in', 'Sponsorship', 1000, 'Main shirt sponsor 2027', { sponsorId: 's1' }),
      t('t12', iso(SEASON, 0, 28), 'in', 'Donations', 100, 'Donation', { sponsorId: 's4' }),
      t('t13', iso(SEASON, 2, 10), 'out', 'Travel & fuel', 62, 'Fuel: indoor tournament in Helsinki'),
      t('t14', iso(SEASON, 2, 31), 'out', 'Kit purchases', 1200, 'Kit supplier, first order', { paid: false, due: iso(SEASON, 2, 31) }),
      t('t15', iso(SEASON, 3, 30), 'out', 'Facilities', 300, 'Mustavuori ground booking, season', { paid: false, due: iso(SEASON, 3, 30) }),
      t('t16', iso(SEASON, 3, 12), 'out', 'Events', 90, 'Tournament hall deposit', { paid: false, due: iso(SEASON, 3, 1), eventId: 'e2' }),
      t('t17', iso(SEASON, 2, 31), 'out', 'Admin & bank fees', 9, 'Bank account fee, Q1'),
    ],
    letters: [],
  };
}
function ensureMoney() {
  if (!db.tx) Object.assign(db, seedMoney());
  const c = db.bank.checks[0]; if (c && c.bank == null) { c.bank = balanceAt(c.date); save(); }
}
function autoTx() {
  const out = [];
  for (const [k, p] of Object.entries(db.payments)) { const [mid, per] = k.split('|'); const m = mem(mid); out.push({ id: 'fee-' + k, date: p.date, type: 'in', category: 'Membership fees', amount: p.amount, note: `${m ? m.name : 'Former member'} · ${periodLabel(per)} (${p.method})`, paid: true, auto: true }); }
  for (const x of db.otherPays) { const m = mem(x.mid); out.push({ id: 'op-' + x.id, date: x.date, type: 'in', category: x.kind === 'credit' ? 'Membership fees' : 'Other fees', amount: x.amount, note: `${m ? m.name : 'Former member'} · ${x.kind === 'credit' ? 'paid ahead, credit for next season' : x.name} (${x.method})`, paid: true, auto: true }); }
  for (const o of db.orders) if (o.paid) out.push({ id: 'kit-' + o.id, date: o.created, type: 'in', category: 'Kit sales', amount: orderTotal(o), note: `Kit order ${o.id} · ${mem(o.memberId)?.name ?? ''}`, paid: true, auto: true });
  return out;
}
const allTx = () => [...db.tx, ...autoTx()].sort((a, b) => b.date.localeCompare(a.date));
const signed = (t) => (t.type === 'in' ? 1 : -1) * t.amount;
function balanceAt(date) { const lim = date ? new Date(date).getTime() : Infinity; return db.bank.opening.amount + allTx().filter((t) => t.paid && new Date(t.date).getTime() <= lim && t.date >= db.bank.opening.date).reduce((s, t) => s + signed(t), 0); }
const upcoming = () => db.tx.filter((t) => !t.paid).sort((a, b) => (a.due || a.date).localeCompare(b.due || b.date));
const eventSum = (id) => { const xs = db.tx.filter((t) => t.eventId === id); const inc = xs.filter((t) => t.type === 'in').reduce((s, t) => s + t.amount, 0); const exp = xs.filter((t) => t.type === 'out').reduce((s, t) => s + t.amount, 0); return { inc, exp, net: inc - exp, n: xs.length }; };
function pnl() {
  const paidTx = allTx().filter((t) => t.paid);
  const by = (cats, type) => cats.map((c) => [c, paidTx.filter((t) => t.type === type && t.category === c).reduce((s, t) => s + t.amount, 0)]).filter(([, v]) => v);
  const inc = by(IN_CATS, 'in'), exp = by(OUT_CATS, 'out');
  const ti = inc.reduce((s, [, v]) => s + v, 0), te = exp.reduce((s, [, v]) => s + v, 0);
  return { inc, exp, ti, te, net: ti - te };
}
function balanceSheet() {
  const bank = balanceAt();
  const feesOwed = active().reduce((s, m) => s + money(m).out, 0);
  const kitOwed = db.orders.filter((o) => !o.paid).reduce((s, o) => s + orderTotal(o), 0);
  const sponsorOwed = db.sponsors.filter((x) => x.status === 'invoiced').reduce((s, x) => s + x.amount, 0);
  const assets = [['Bank account', bank], ['Membership fees owed to the club', feesOwed], ['Kit orders not yet paid', kitOwed], ['Sponsor invoices not yet paid', sponsorOwed]];
  const liabilities = upcoming().map((t) => [t.hideDetail ? t.category : `${t.category}: ${t.note}`, t.amount]);
  const ta = assets.reduce((s, [, v]) => s + v, 0), tl = liabilities.reduce((s, [, v]) => s + v, 0);
  return { assets, liabilities, ta, tl, equity: ta - tl };
}
const txLine = (t, admin) => `<li><button class="row-btn" ${t.auto ? 'disabled style="cursor:default"' : `data-tx="${t.id}"`}>
  <span class="av" style="background:${t.type === 'in' ? 'var(--ok-bg)' : 'var(--paper-2)'};color:${t.type === 'in' ? 'var(--ok)' : 'var(--ink-2)'}">${t.type === 'in' ? '+' : '−'}</span>
  <span class="t"><b>${esc(t.note)}</b><span>${esc(t.category)}${t.eventId ? ' · ' + esc(db.events.find((e) => e.id === t.eventId)?.name ?? '') : ''}${t.attachment ? ' · 📎' : ''}${t.hideDetail ? ' · details hidden in reports' : ''}${t.auto ? ' · automatic' : ''}</span></span>
  <span class="r"><b style="color:${t.type === 'in' ? 'var(--ok)' : 'var(--ink)'}">${t.type === 'in' ? '+' : '−'}${eur(t.amount)}</b><br>${t.paid ? dstr(t.date) : `<span style="color:var(--warn)">due ${dstr(t.due || t.date)}</span>`}</span></button></li>`;

function moneyView(el) {
  ensureMoney();
  const bal = balanceAt(); const up = upcoming(); const upAmt = up.reduce((s, t) => s + t.amount, 0); const P = pnl();
  const chk = db.bank.checks[db.bank.checks.length - 1]; const diff = chk ? Math.round((chk.bank - balanceAt(chk.date)) * 100) / 100 : 0;
  const acts = isAdmin() ? `<button class="btn btn-gold btn-sm" data-addtx="out">${icon('plus')}Expense</button><button class="btn btn-line btn-sm" data-addtx="in">${icon('plus')}Income</button>` : '';
  el.innerHTML = vh('<b>Money</b>', `Season ${SEASON} · club bank account`, acts) + lock() + `
    <div class="seg" role="group" aria-label="View" style="max-width:100%;overflow-x:auto">${[['overview', 'Overview'], ['tx', 'Transactions'], ['events', 'Events'], ['sponsors', 'Sponsors'], ['year', 'Year-end']].map(([k, l]) => `<button type="button" data-mt="${k}" aria-pressed="${ui.mt === k}">${l}</button>`).join('')}</div>
    <div id="mbody"></div>`;
  const body = $('#mbody');
  if (ui.mt === 'tx') {
    const F = [['all', 'All'], ['out', 'Expenses'], ['in', 'Income'], ['due', 'Upcoming'], ['manual', 'Added by hand']];
    const list = allTx().filter((t) => ui.mf2 === 'all' || (ui.mf2 === 'due' ? !t.paid : ui.mf2 === 'manual' ? !t.auto : t.type === ui.mf2));
    body.innerHTML = `<div class="filters" role="group" aria-label="Filter" style="margin-bottom:12px">${F.map(([k, l]) => `<button type="button" data-mf2="${k}" aria-pressed="${ui.mf2 === k}">${l}</button>`).join('')}</div>
      <section class="card" style="padding:4px 14px">${list.length ? `<ul class="list">${list.slice(0, 80).map((t) => txLine(t)).join('')}</ul>` : '<p class="empty">Nothing here.</p>'}</section>
      <p style="font-size:13px;color:var(--ink-2);margin:10px 2px">Membership fees and paid kit orders appear here automatically. ${list.length > 80 ? `Showing the latest 80 of ${list.length}; the Excel and PDF reports have them all.` : ''}</p>`;
    return;
  }
  if (ui.mt === 'events') {
    body.innerHTML = `${isAdmin() ? `<button class="btn btn-line btn-sm" data-addevent style="margin-bottom:12px">${icon('plus')}New event</button>` : ''}
      <div class="reports">${db.events.map((e) => { const s = eventSum(e.id); return `<button class="rep" data-event="${e.id}" style="display:block"><b>${esc(e.name)}</b><span>${longDate(e.date)} · ${esc(e.note)}</span>
        <span style="display:flex;gap:14px;margin-top:10px;font-size:14px;color:var(--ink)"><span>In <b style="color:var(--ok);display:inline">${eur(s.inc)}</b></span><span>Out <b style="display:inline">${eur(s.exp)}</b></span><span style="margin-left:auto">${s.net >= 0 ? 'Profit' : 'Loss'} <b style="display:inline;color:${s.net >= 0 ? 'var(--ok)' : 'var(--bad)'}">${eur(Math.abs(s.net))}</b></span></span></button>`; }).join('')}</div>`;
    return;
  }
  if (ui.mt === 'sponsors') {
    const st = { paid: '<span class="chip ok">Paid</span>', invoiced: '<span class="chip warn">Invoiced</span>', received: '<span class="chip ok">Received</span>', agreed: '<span class="chip new">Agreed</span>' };
    const tot = db.sponsors.reduce((s, x) => s + x.amount, 0); const got = db.sponsors.filter((x) => x.status === 'paid').reduce((s, x) => s + x.amount, 0);
    body.innerHTML = `<p class="pay-sum"><span><b>${eur(got)}</b> received of ${eur(tot)} agreed</span><span>${db.sponsors.length} sponsors and donors</span></p>
      ${isAdmin() ? `<button class="btn btn-line btn-sm" data-addsponsor style="margin-bottom:12px">${icon('plus')}Add sponsor or donor</button>` : ''}
      <section class="card" style="padding:4px 14px"><ul class="list">${db.sponsors.map((x) => `<li><button class="row-btn" data-sponsor="${x.id}"><span class="av">${initials(x.name)}</span><span class="t"><b>${esc(x.name)}</b><span>${esc(x.pkg)}${x.inKind ? ' · ' + esc(x.inKind) : ''}${x.contact ? ' · ' + esc(x.contact) : ''}</span></span><span class="r"><b>${x.amount ? eur(x.amount) : 'In kind'}</b><br>${st[x.status] || ''}</span></button></li>`).join('')}</ul></section>`;
    return;
  }
  if (ui.mt === 'year') {
    const B = balanceSheet();
    const rows = (xs) => xs.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${eur(v)}</td></tr>`).join('');
    body.innerHTML = `<div class="home-grid">
      <section class="card"><h2>Profit and loss, ${SEASON} so far</h2><table class="ctab fin"><tbody>
        <tr><th colspan="2" style="text-align:left">Income</th></tr>${rows(P.inc)}<tr class="sub"><td>Total income</td><td class="n">${eur(P.ti)}</td></tr>
        <tr><th colspan="2" style="text-align:left;padding-top:18px">Expenses</th></tr>${rows(P.exp)}<tr class="sub"><td>Total expenses</td><td class="n">${eur(P.te)}</td></tr>
        <tr class="tot"><td>${P.net >= 0 ? 'Surplus' : 'Deficit'}</td><td class="n">${eur(Math.abs(P.net))}</td></tr></tbody></table></section>
      <section class="card"><h2>Balance sheet, ${longDate(TODAY)}</h2><table class="ctab fin"><tbody>
        <tr><th colspan="2" style="text-align:left">What the club has</th></tr>${rows(B.assets)}<tr class="sub"><td>Total</td><td class="n">${eur(B.ta)}</td></tr>
        <tr><th colspan="2" style="text-align:left;padding-top:18px">What the club owes</th></tr>${rows(B.liabilities)}<tr class="sub"><td>Total</td><td class="n">${eur(B.tl)}</td></tr>
        <tr class="tot"><td>Club funds</td><td class="n">${eur(B.equity)}</td></tr></tbody></table></section></div>
      <div class="sheet-acts" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><button class="btn btn-gold" data-yearpdf>${icon('print')}Year-end report (PDF)</button><button class="btn btn-line" data-report="pnl">${icon('download')}Profit and loss</button><button class="btn btn-line" data-report="ledger">${icon('download')}All transactions</button></div>
      <p style="font-size:13px;color:var(--ink-2);margin:12px 2px">Transactions marked “hide details” are printed only as part of their category total. Their amounts are always included, so the totals match the bank.</p>`;
    return;
  }
  // overview
  const cat = (type, cats) => { const tot = allTx().filter((t) => t.paid && t.type === type); const sum = tot.reduce((s, t) => s + t.amount, 0) || 1;
    return cats.map((c) => [c, tot.filter((t) => t.category === c).reduce((s, t) => s + t.amount, 0)]).filter(([, v]) => v).sort((a, b) => b[1] - a[1])
      .map(([c, v]) => `<li class="catrow"><span>${esc(c)}</span><b>${eur(v)}</b><i style="width:${Math.max(3, v / sum * 100)}%;background:${type === 'in' ? 'var(--ok)' : 'var(--navy)'}"></i></li>`).join(''); };
  body.innerHTML = `<div class="home-top">
      <div class="hero"><div class="cap">Bank balance (calculated)</div><div class="big"><small>€</small>${Math.round(bal).toLocaleString('en-GB')}</div>
        <div class="cap">${chk ? (Math.abs(diff) < 0.01 ? `Matched the bank statement on ${dstr(chk.date)} ✓` : `<b style="color:var(--gold)">${eur(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} in the bank</b> than recorded on ${dstr(chk.date)}`) : 'Not checked against the bank yet'}</div>
        ${isAdmin() ? '<button class="btn btn-gold btn-sm" data-bankcheck style="justify-self:start">Check against the bank</button>' : ''}</div>
      <div class="stats">
        <div class="stat"><b style="color:var(--ok)">${eur(P.ti)}</b><span>Income this season</span></div>
        <div class="stat"><b>${eur(P.te)}</b><span>Expenses this season</span></div>
        <button class="stat" data-mt="tx" data-mf2-go="due" style="text-align:left"><b style="color:var(--warn)">${eur(upAmt)}</b><span>${up.length} upcoming cost${up.length === 1 ? '' : 's'}</span></button>
        <div class="stat"><b>${eur(bal - upAmt)}</b><span>Left after upcoming costs</span></div>
      </div></div>
    <div class="home-grid" style="margin-top:12px">
      <section class="card"><h2>Upcoming costs</h2>${up.length ? `<ul class="list">${up.map((t) => txLine(t)).join('')}</ul>` : '<p class="empty">Nothing due.</p>'}</section>
      <section class="card"><h2>Latest transactions <button type="button" data-mt="tx">All</button></h2><ul class="list">${allTx().filter((t) => t.paid).slice(0, 5).map((t) => txLine(t)).join('')}</ul></section>
      <section class="card"><h2>Where money came from</h2><ul class="list cats">${cat('in', IN_CATS)}</ul></section>
      <section class="card"><h2>Where it went</h2><ul class="list cats">${cat('out', OUT_CATS)}</ul></section>
    </div>`;
}

function openTx(id, type = 'out', evId = '') {
  ensureMoney();
  const t0 = id ? db.tx.find((x) => x.id === id) : null; if (id && !t0) return;
  openSheet(t0 ? (t0.type === 'in' ? 'Income' : 'Expense') : (type === 'in' ? 'Add income' : 'Add expense'), (b) => {
    const t = t0 || { type, category: type === 'in' ? 'Sponsorship' : 'League fees', amount: '', note: '', date: new Date(TODAY).toISOString(), paid: true, due: '', eventId: evId, attachment: '', hideDetail: false };
    const ro = !isAdmin(); const cats = t.type === 'in' ? IN_CATS.filter((c) => !['Membership fees', 'Kit sales'].includes(c)) : OUT_CATS;
    const d10 = (x) => (x ? new Date(x) : new Date(TODAY)).toISOString().slice(0, 10);
    b.innerHTML = `<form class="form"${ro ? ' inert' : ''}>
      <label><span>What was it for?</span><input name="note" required value="${esc(t.note)}" placeholder="${t.type === 'in' ? 'e.g. Sleeve sponsor 2027…' : 'e.g. League registration, fuel to Kerava…'}"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label><span>Amount (€)</span><input name="amount" inputmode="decimal" required value="${t.amount}"></label>
      <label><span>Category</span><select name="category">${cats.map((c) => `<option${c === t.category ? ' selected' : ''}>${c}</option>`).join('')}</select></label></div>
      <div class="filters" role="group" aria-label="Paid or due" style="margin:0;padding:0"><button type="button" data-paidmode="1" aria-pressed="${t.paid}">Already paid</button><button type="button" data-paidmode="0" aria-pressed="${!t.paid}">Due later</button></div>
      <label data-when><span>${t.paid ? 'Date paid' : 'Due date'}</span><input type="date" name="date" value="${d10(t.paid ? t.date : (t.due || t.date))}"></label>
      <label><span>Event (optional)</span><select name="eventId"><option value="">None</option>${db.events.map((e) => `<option value="${e.id}"${e.id === t.eventId ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>
      <label><span>Payment slip or receipt (optional)</span><input type="file" name="file" accept="image/*,application/pdf" style="padding-top:12px">${t.attachment ? `<small style="display:block;margin-top:6px;color:var(--ink-2)">📎 ${esc(t.attachment)}</small>` : ''}</label>
      <label style="display:flex;gap:12px;align-items:flex-start;cursor:pointer"><input type="checkbox" name="hide" ${t.hideDetail ? 'checked' : ''} style="width:22px;height:22px;flex:none;margin-top:2px"><span style="margin:0"><b style="color:var(--ink)">Hide details in printed reports</b><br>The amount still counts in its category total. Use it for private things like injury compensation.</span></label>
      <p class="err" id="ferr"></p>
      ${ro ? '' : `<button class="btn btn-gold">${t0 ? 'Save' : 'Add'}</button>${t0 ? `<button type="button" class="btn btn-line" style="color:var(--bad)" data-deltx>Delete</button>` : ''}`}</form>`;
    const f = $('form', b);
    let paidMode = t.paid;
    b.onclick = (e) => {
      const pm = e.target.closest('[data-paidmode]'); if (pm) { paidMode = pm.dataset.paidmode === '1'; $$('[data-paidmode]', b).forEach((x) => x.setAttribute('aria-pressed', String(x === pm))); $('[data-when] span', b).textContent = paidMode ? 'Date paid' : 'Due date'; return; }
      if (e.target.closest('[data-deltx]')) { const i = db.tx.indexOf(t0); db.tx.splice(i, 1); addLog(`Deleted ${t0.type === 'in' ? 'income' : 'expense'}: ${t0.hideDetail ? t0.category : t0.note} ${eur(t0.amount)}`); save(); closeSheet(); render(); toast('Deleted', () => { db.tx.splice(i, 0, t0); db.log.shift(); save(); rerender(); }); }
    };
    f?.addEventListener('submit', (e) => {
      e.preventDefault(); const err = $('#ferr');
      const amount = Number(String(f.elements.amount.value).replace(',', '.'));
      if (!f.elements.note.value.trim()) { err.textContent = 'Say what it was for.'; return; }
      if (!(amount > 0)) { err.textContent = 'Enter an amount above 0.'; return; }
      const date = new Date(f.elements.date.value + 'T12:00').toISOString();
      const file = f.elements.file.files[0];
      const rec = t0 || { id: 't' + Date.now(), type: t.type, sponsorId: '' };
      Object.assign(rec, { note: f.elements.note.value.trim(), amount, category: f.elements.category.value, paid: paidMode, date, due: paidMode ? '' : date, eventId: f.elements.eventId.value, hideDetail: f.elements.hide.checked, attachment: file ? file.name : (t0?.attachment || '') });
      if (!t0) db.tx.push(rec);
      addLog(`${t0 ? 'Edited' : 'Added'} ${rec.type === 'in' ? 'income' : 'expense'}: ${rec.hideDetail ? rec.category : rec.note} ${eur(amount)}${paidMode ? '' : ` (due ${dstr(date)})`}`);
      save(); closeSheet(); render(); toast(t0 ? 'Saved' : `${rec.type === 'in' ? 'Income' : 'Expense'} added`);
    });
  });
}
function openEvent(id) {
  const e0 = id ? db.events.find((x) => x.id === id) : null;
  openSheet(e0 ? e0.name : 'New event', (b) => {
    if (!e0) {
      b.innerHTML = `<form class="form"><label><span>Event name</span><input name="name" required placeholder="e.g. Summer barbecue fundraiser…"></label><label><span>Date</span><input type="date" name="date" value="${new Date(TODAY).toISOString().slice(0, 10)}"></label><label><span>Note</span><input name="note" placeholder="Optional"></label><p class="err" id="ferr"></p><button class="btn btn-gold">Create event</button></form>`;
      const f = $('form', b); f.addEventListener('submit', (ev) => { ev.preventDefault(); if (!f.elements.name.value.trim()) { $('#ferr').textContent = 'Give the event a name.'; return; } const e = { id: 'e' + Date.now(), name: f.elements.name.value.trim(), date: new Date(f.elements.date.value + 'T12:00').toISOString(), note: f.elements.note.value.trim() }; db.events.push(e); addLog(`Created event ${e.name}`); save(); closeSheet(); render(); toast('Event created'); });
      return;
    }
    const s = eventSum(e0.id); const xs = db.tx.filter((t) => t.eventId === e0.id);
    b.innerHTML = `<p style="margin:0 0 12px;color:var(--ink-2)">${longDate(e0.date)} · ${esc(e0.note)}</p>
      <div class="stats" style="grid-template-columns:repeat(3,1fr);margin:0 0 12px"><div class="stat"><b style="color:var(--ok);font-size:22px">${eur(s.inc)}</b><span>In</span></div><div class="stat"><b style="font-size:22px">${eur(s.exp)}</b><span>Out</span></div><div class="stat"><b style="font-size:22px;color:${s.net >= 0 ? 'var(--ok)' : 'var(--bad)'}">${eur(Math.abs(s.net))}</b><span>${s.net >= 0 ? 'Profit' : 'Loss'}</span></div></div>
      ${xs.length ? `<ul class="list">${xs.map((t) => txLine(t)).join('')}</ul>` : '<p class="empty">No income or expenses yet. Add them and pick this event.</p>'}
      ${isAdmin() ? `<div class="sheet-acts"><button class="btn btn-line" data-addtx="out" data-ev="${e0.id}">${icon('plus')}Expense for this event</button><button class="btn btn-line" data-addtx="in" data-ev="${e0.id}">${icon('plus')}Income for this event</button></div>` : ''}`;
  });
}
function openSponsor(id) {
  const s0 = id ? db.sponsors.find((x) => x.id === id) : null;
  openSheet(s0 ? s0.name : 'Add sponsor or donor', (b) => {
    const s = s0 || { name: '', contact: '', email: '', pkg: 'Main sponsor', amount: 1000, inKind: '', status: 'agreed' };
    b.innerHTML = `<form class="form"${isAdmin() ? '' : ' inert'}><label><span>Company or person</span><input name="name" required value="${esc(s.name)}"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label><span>Contact person</span><input name="contact" value="${esc(s.contact)}"></label><label><span>Email</span><input name="email" type="email" inputmode="email" spellcheck="false" autocomplete="off" value="${esc(s.email)}"></label></div>
      <label><span>Package</span><select name="pkg">${PACKAGES.map(([p, v]) => `<option data-v="${v}"${p === s.pkg ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label><span>Amount (€)</span><input name="amount" inputmode="decimal" value="${s.amount || ''}" placeholder="0 if in kind…"></label>
      <label><span>Status</span><select name="status">${[['agreed', 'Agreed'], ['invoiced', 'Invoiced'], ['paid', 'Paid'], ['received', 'Received (in kind)']].map(([k, l]) => `<option value="${k}"${k === s.status ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <label><span>Given in kind (optional)</span><input name="inKind" value="${esc(s.inKind)}" placeholder="e.g. 24 practice balls…"></label>
      <p class="err" id="ferr"></p>${isAdmin() ? `<button class="btn btn-gold">${s0 ? 'Save' : 'Add'}</button>` : ''}
      ${s0 ? `<button type="button" class="btn btn-line" data-letter-for="sponsor:${s0.id}">Write a letter to ${esc(s0.name)}</button>` : ''}</form>
      <p style="font-size:13px;color:var(--ink-2);margin:12px 0 0">When the status changes to Paid, the money is added to income automatically.</p>`;
    const f = $('form', b);
    f.elements.pkg.addEventListener('change', () => { const v = f.elements.pkg.selectedOptions[0].dataset.v; if (+v) f.elements.amount.value = v; });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (!f.elements.name.value.trim()) { $('#ferr').textContent = 'Enter a name.'; return; }
      const rec = s0 || { id: 's' + Date.now(), since: new Date().toISOString() }; const was = s0?.status;
      Object.assign(rec, { name: f.elements.name.value.trim(), contact: f.elements.contact.value.trim(), email: f.elements.email.value.trim(), pkg: f.elements.pkg.value, amount: Number(String(f.elements.amount.value || 0).replace(',', '.')) || 0, status: f.elements.status.value, inKind: f.elements.inKind.value.trim() });
      if (!s0) db.sponsors.push(rec);
      if (rec.status === 'paid' && was !== 'paid' && rec.amount && !db.tx.some((t) => t.sponsorId === rec.id)) db.tx.push({ id: 't' + Date.now(), date: new Date().toISOString(), type: 'in', category: rec.pkg === 'Donation' ? 'Donations' : 'Sponsorship', amount: rec.amount, note: `${rec.pkg}: ${rec.name}`, paid: true, attachment: '', hideDetail: false, eventId: '', sponsorId: rec.id });
      addLog(`${s0 ? 'Updated' : 'Added'} sponsor ${rec.name} (${rec.pkg}, ${rec.status})`); save(); closeSheet(); render(); toast('Saved');
    });
  });
}
function openBankCheck() {
  openSheet('Check against the bank', (b) => {
    const exp = balanceAt();
    b.innerHTML = `<p style="margin:0 0 14px;color:var(--ink-2)">Open the club's bank app and type the balance you see. The panel compares it with what's recorded here.</p>
      <form class="form"><label><span>Balance in the bank today (€)</span><input name="v" inputmode="decimal" required autocomplete="off"></label><p class="err" id="ferr" style="color:var(--ink)"></p><button class="btn btn-gold">Compare</button></form>`;
    const f = $('form', b);
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const v = Number(String(f.elements.v.value).replace(/\s/g, '').replace(',', '.')); if (!Number.isFinite(v)) { $('#ferr').textContent = 'Enter a number.'; return; }
      db.bank.checks.push({ date: new Date().toISOString(), bank: v, by: me().name }); const d = Math.round((v - exp) * 100) / 100;
      addLog(`Checked against the bank: ${eur(v)} (${Math.abs(d) < 0.01 ? 'matches' : `${eur(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than recorded`})`); save(); closeSheet(); render();
      toast(Math.abs(d) < 0.01 ? 'Matches the bank ✓' : `Difference of ${eur(Math.abs(d))}: look for a missing transaction`);
    });
  });
}
function yearPDF() {
  const P = pnl(), B = balanceSheet();
  const rows = (xs) => xs.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${eur(v)}</td></tr>`).join('');
  const detail = allTx().filter((t) => t.paid && !t.auto).sort((a, b) => a.date.localeCompare(b.date));
  printDoc(letterhead(`<p class="lh-meta">Financial report · ${longDate(TODAY)}</p><h1 class="lh-title">Season ${SEASON}: profit and loss, and balance sheet</h1>
    <h2 class="lh-h2">Profit and loss</h2><table class="lh-tbl fin"><tbody><tr class="grp"><td colspan="2">Income</td></tr>${rows(P.inc)}<tr class="sub"><td>Total income</td><td class="n">${eur(P.ti)}</td></tr>
    <tr class="grp"><td colspan="2">Expenses</td></tr>${rows(P.exp)}<tr class="sub"><td>Total expenses</td><td class="n">${eur(P.te)}</td></tr><tr class="tot"><td>${P.net >= 0 ? 'Surplus' : 'Deficit'} for the period</td><td class="n">${eur(Math.abs(P.net))}</td></tr></tbody></table>
    <h2 class="lh-h2" style="break-before:page">Balance sheet</h2><table class="lh-tbl fin"><tbody><tr class="grp"><td colspan="2">What the club has</td></tr>${rows(B.assets)}<tr class="sub"><td>Total</td><td class="n">${eur(B.ta)}</td></tr>
    <tr class="grp"><td colspan="2">What the club owes</td></tr>${rows(B.liabilities)}<tr class="sub"><td>Total</td><td class="n">${eur(B.tl)}</td></tr><tr class="tot"><td>Club funds</td><td class="n">${eur(B.equity)}</td></tr></tbody></table>
    <h2 class="lh-h2" style="break-before:page">Transactions added by hand</h2><p class="lh-note">Membership fees (${eur(P.inc.find(([c]) => c === 'Membership fees')?.[1] ?? 0)}) and kit sales are included in the totals above and listed in the membership and kit reports. Lines marked "details withheld" are included in their category totals.</p>
    <table class="lh-tbl"><thead><tr><th>Date</th><th>Category</th><th>Description</th><th class="n">In €</th><th class="n">Out €</th></tr></thead><tbody>
    ${detail.map((t) => `<tr><td>${dstr(t.date)}</td><td>${esc(t.category)}</td><td>${t.hideDetail ? '<i>Details withheld</i>' : esc(t.note)}</td><td class="n">${t.type === 'in' ? eur(t.amount) : ''}</td><td class="n">${t.type === 'out' ? eur(t.amount) : ''}</td></tr>`).join('')}</tbody></table>
    <div class="lh-sign"><div><span></span>Treasurer</div><div><span></span>Chairman</div></div>`));
}

/* ---------- letters ---------- */
const TEMPLATES = [
  { id: 'sponsor', name: 'Sponsorship request', to: 'sponsor', subject: `Partnering with Ceylon Tampere Cricket Club in ${SEASON}`,
    body: `Dear {contact},\n\nCeylon Tampere Cricket Club won Cricket Finland's Division 5 in our first season, 2026. In ${SEASON} we step up to Division 4, and we are looking for local partners to come with us.\n\nOur sponsorship packages for ${SEASON} are: main shirt sponsor €1,000, shirt back €750, left or right sleeve €500 each, club equipment €300 and ball sponsor €200. Every partner gets their logo on our website and a thank-you post on our social media.\n\nWe would be glad to meet and tell you more about the club.` },
  { id: 'recommend', name: 'Recommendation', to: 'member', subject: 'Recommendation: {name}',
    body: `To whom it may concern,\n\n{name} has been a member of Ceylon Tampere Cricket Club since {joined}.\n\n[Describe their role, reliability and contribution to the club here.]\n\nWe are happy to recommend {first}, and we are available for any further questions.` },
  { id: 'member', name: 'Membership confirmation', to: 'member', subject: 'Confirmation of membership',
    body: `Dear {first},\n\nThis letter confirms that {name} is a member of Ceylon Tampere Cricket Club ry for the ${SEASON} season, with the membership type "{tier}".` },
  { id: 'leaving', name: 'Leaving the club', to: 'member', subject: 'Confirmation that your membership has ended',
    body: `Dear {first},\n\nThis letter confirms that your membership of Ceylon Tampere Cricket Club ry ended on {date}.\n\nThank you for everything you have given the club. You are always welcome back.` },
  { id: 'blank', name: 'Blank letter', to: 'other', subject: '', body: 'Dear ,\n\n' },
];
function fillTpl(s, r) {
  return s.replace(/\{(\w+)\}/g, (m, k) => ({ name: r.name, first: r.first, contact: r.contact || r.name, joined: r.joined, tier: r.tier, date: longDate(TODAY) })[k] ?? m);
}
function recipientOf(v) {
  if (v.startsWith('member:')) { const m = mem(v.slice(7)); return m && { name: m.name, first: m.name.split(' ')[0], joined: new Date(m.joined).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), tier: TIERS[m.tier].name, address: m.name }; }
  if (v.startsWith('sponsor:')) { const s = db.sponsors.find((x) => x.id === v.slice(8)); return s && { name: s.name, first: s.contact?.split(' ')[0] || s.name, contact: s.contact || '', address: [s.contact, s.name].filter(Boolean).join('\n') }; }
  return { name: '', first: '', address: '' };
}
function letterHTML(L) {
  const paras = L.body.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  return letterhead(`<div class="lh-letter"><p class="lh-date">Tampere, ${longDate(L.date)}</p><p class="lh-to">${esc(L.toAddress).replace(/\n/g, '<br>')}</p>
    ${L.subject ? `<p class="lh-subj">${esc(L.subject)}</p>` : ''}${paras}<p>Kind regards,</p><div class="lh-sig"><span></span><b>${esc(L.signer)}</b><br>${esc(L.role)}, Ceylon Tampere Cricket Club ry</div></div>`);
}
function lettersView(el) {
  ensureMoney();
  el.innerHTML = vh('<b>Letters</b>', 'On the club letterhead, saved as PDF. A copy of every letter is kept here.') + lock() + `
    <div class="sec-t" style="margin-top:0">Start a letter</div>
    <div class="reports">${TEMPLATES.map((t) => `<button class="rep" data-tpl="${t.id}"${isAdmin() ? '' : ' disabled'}><span class="ic">${icon('reports')}</span><span><b>${t.name}</b><span>${t.to === 'sponsor' ? 'To a sponsor or company' : t.to === 'member' ? 'About a member' : 'Write anything'}</span></span></button>`).join('')}
      <button class="rep" data-lhpreview><span class="ic">${icon('print')}</span><span><b>Letterhead only</b><span>Empty page, to print or save as PDF</span></span></button></div>
    <div class="sec-t">Sent letters</div>
    <section class="card" style="padding:4px 14px">${db.letters.length ? `<ul class="list">${db.letters.slice().reverse().map((L) => `<li><button class="row-btn" data-reprint="${L.id}"><span class="av">${icon('reports')}</span><span class="t"><b>${esc(L.subject || L.template)}</b><span>To ${esc(L.toName || '—')} · ${esc(L.template)} · by ${esc(L.by)}</span></span><span class="r">${dstr(L.date)}<br>PDF</span></button></li>`).join('')}</ul>` : '<p class="empty">No letters yet.</p>'}</section>`;
}
function openLetter(tplId, preset = '') {
  const T = TEMPLATES.find((t) => t.id === tplId) || TEMPLATES[4];
  openSheet(T.name, (b) => {
    const opts = T.to === 'sponsor' ? db.sponsors.map((s) => [`sponsor:${s.id}`, s.name]) : T.to === 'member' ? db.members.slice().sort((a, c) => a.name.localeCompare(c.name)).map((m) => [`member:${m.id}`, m.name]) : [...db.sponsors.map((s) => [`sponsor:${s.id}`, s.name]), ...db.members.map((m) => [`member:${m.id}`, m.name])];
    b.innerHTML = `<form class="form">
      <label><span>To</span><select name="to"><option value="other">Someone else (type below)</option>${opts.map(([v, l]) => `<option value="${v}"${v === preset ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <label><span>Name and address on the letter</span><textarea name="addr" rows="3" style="width:100%;border-radius:12px;border:0;box-shadow:inset 0 0 0 1.5px var(--line-2);background:var(--card);padding:12px 14px;font:inherit;font-size:16px;resize:vertical"></textarea></label>
      <label><span>Subject</span><input name="subject"></label>
      <label><span>Letter</span><textarea name="body" rows="12" style="width:100%;border-radius:12px;border:0;box-shadow:inset 0 0 0 1.5px var(--line-2);background:var(--card);padding:12px 14px;font:inherit;font-size:16px;line-height:1.5;resize:vertical"></textarea></label>
      <label><span>Signed by</span><select name="signer">${signers().map(([n, r], i) => `<option value="${i}">${esc(n)}, ${r}</option>`).join('')}</select></label>
      <button class="btn btn-gold">${icon('print')}Save and make PDF</button></form>`;
    const f = $('form', b);
    const fill = () => { const r = recipientOf(f.elements.to.value) || {}; f.elements.addr.value = r.address || ''; f.elements.subject.value = fillTpl(T.subject, r); f.elements.body.value = fillTpl(T.body, r); };
    f.elements.to.addEventListener('change', fill); fill();
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const [n, r] = signers()[+f.elements.signer.value]; const rec = recipientOf(f.elements.to.value) || {};
      const L = { id: 'L' + Date.now(), template: T.name, toName: rec.name || f.elements.addr.value.split('\n')[0], toAddress: f.elements.addr.value, subject: f.elements.subject.value.trim(), body: f.elements.body.value.trim(), signer: n, role: r, date: new Date(TODAY).toISOString(), by: me().name };
      db.letters.push(L); addLog(`Wrote letter "${L.subject || L.template}" to ${L.toName || 'someone'}`); save(); closeSheet(); render();
      setTimeout(() => printDoc(letterHTML(L)), reduce ? 0 : 340);
    });
  });
}


// Payment for a kit order: tap how they paid and it's saved. With deliver, the kit is handed over in the same tap.
function openKitPay(id, deliver) {
  const o = db.orders.find((x) => x.id === id); if (!o) return;
  openSheet(deliver ? 'Paid & handed over' : 'Mark kit order paid', (b) => {
    const m = mem(o.memberId);
    b.innerHTML = `<p style="margin:0 0 4px"><b>${esc(m?.name ?? 'Deleted member')}</b> · ${o.id}</p>
      <p style="margin:0 0 14px;color:var(--ink-2);font-size:14.5px">${o.lines.map((l) => `${l.qty}× ${esc(ITEMS[l.item]?.name)}${l.size ? ' ' + l.size : ''}`).join(', ')}</p>
      <p style="font-size:28px;font-weight:850;margin:0 0 14px">${eur(orderTotal(o))}</p>
      <span class="flabel">How did they pay?</span>
      <div class="methods">${METHODS.map((x) => `<button type="button" data-kmethod="${x}">${x}</button>`).join('')}</div>
      ${deliver ? '<p class="hint-s" style="margin-top:12px">Saves the payment and marks the kit delivered.</p>' : ''}`;
    b.onclick = (e) => {
      const t = e.target.closest('[data-kmethod]'); if (!t) return;
      const prev = { paid: o.paid, method: o.method, status: o.status };
      o.paid = true; o.method = t.dataset.kmethod; if (deliver) o.status = 'delivered';
      addLog(`Kit order ${o.id} paid (${o.method})${deliver ? ' and handed over' : ''}`); save(); closeSheet(); rerender();
      toast(`${o.id} paid · ${o.method}${deliver ? ' · handed over' : ''}`, () => { Object.assign(o, prev); db.log.shift(); save(); rerender(); });
    };
  });
}
// After a batch goes to the printer: the printer list for exactly that batch.
function openBatch(orders, undo, title) {
  openSheet(title || `${orders.length} order${orders.length === 1 ? '' : 's'} at the printer`, (b) => {
    const rows = printerRows(orders); const unpaid = orders.filter((o) => !o.paid).length;
    const tbl = [['No.', 'Name on back', 'Item', 'Size', 'Qty'], ...rows.map((r) => [r.number, r.nameOnBack, r.item, r.size, r.qty])];
    b.innerHTML = `<p style="margin:0 0 14px;color:var(--ink-2)">${rows.length} numbered shirt${rows.length === 1 ? '' : 's'} in this lot.${unpaid ? ` ${unpaid} order${unpaid === 1 ? ' is' : 's are'} unpaid: take the money before handing ${unpaid === 1 ? 'it' : 'them'} over.` : ''}</p>
      <div class="methods"><button type="button" data-bfmt="xlsx">${icon('download')}<br>Printer list (Excel)</button><button type="button" data-bfmt="pdf">${icon('print')}<br>Printer list (PDF)</button></div>
      ${undo ? '<div class="sheet-acts"><button type="button" class="btn btn-line" data-bundo>Undo: not sent yet</button></div>' : ''}`;
    $$('.methods button', b).forEach((x) => { x.style.height = '88px'; });
    b.onclick = (e) => {
      const t = e.target.closest('[data-bfmt],[data-bundo]'); if (!t) return;
      if (t.dataset.bfmt === 'xlsx') { download('ctcc-printer-batch.csv', csv(tbl)); toast('Downloaded ctcc-printer-batch.csv'); }
      else if (t.dataset.bfmt === 'pdf') { closeSheet(); setTimeout(() => reportPDF(title ? `Printer list: ${title}` : `Printer list: ${orders.length} orders`, tbl), reduce ? 0 : 340); }
      else { undo(); closeSheet(); toast('Moved back'); }
    };
  });
}
// Letters to a member, with the member already filled in.
function openMemberLetter(id) {
  const m = mem(id); if (!m) return;
  openSheet(`Letter to ${m.name.split(' ')[0]}`, (b) => {
    b.innerHTML = `<ul class="list menu-list">${TEMPLATES.filter((t) => t.to === 'member').map((t) => `<li><button type="button" data-mtpl="${t.id}">${icon('letters')}${esc(t.name)}</button></li>`).join('')}</ul>`;
    b.onclick = (e) => { const t = e.target.closest('[data-mtpl]'); if (t) openLetter(t.dataset.mtpl, 'member:' + id); };
  });
}

/* ---------- global events ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-member],[data-pay],[data-mf],[data-pm],[data-pf],[data-pview],[data-method],[data-kt],[data-kf],[data-kpaid],[data-num],[data-assign],[data-report],[data-approve],[data-export-member],[data-signout],[data-print],[data-filter],[data-mt],[data-mf2],[data-addtx],[data-tx],[data-event],[data-addevent],[data-sponsor],[data-addsponsor],[data-bankcheck],[data-yearpdf],[data-tpl],[data-reprint],[data-lhpreview],[data-letter-for],[data-custompay],[data-approve-next],[data-assign-for],[data-letter-member],[data-kpay],[data-khand],[data-kpick],[data-kall],[data-ksel],[data-kbulkadd],[data-kbulkoff],[data-kadd],[data-lnewall],[data-lsend],[data-lextra],[data-lrecv],[data-lprint],[data-ldel],[data-teamadd],[data-teamedit],[data-item],[data-itemadd],[data-tier],[data-tieradd],[data-fee],[data-feeadd]');
  if (!t) return;
  const d = t.dataset;
  if (d.filter !== undefined && t.tagName === 'A') { ui.mf = d.filter; return; }
  if (d.pf !== undefined && t.tagName === 'A') { ui.pf = d.pf; ui.pm = NOW; return; }
  if (t.tagName === 'A' && d.member !== undefined) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); }
  if (d.approveNext) {
    if (!isAdmin()) return; const [a, nx] = d.approveNext.split('|'); const m = mem(a); m.status = 'active';
    addLog(`Approved new member ${m.name}`); save(); render(); openMember(nx);
    toast(`${m.name} approved`, () => { m.status = 'new'; db.log.shift(); save(); rerender(); }); return;
  }
  if (d.assignFor) { if (!isAdmin()) return; const id = d.assignFor; closeSheet(); setTimeout(() => openAssign('', id), reduce ? 0 : 340); return; }
  if (d.letterMember) { if (!isAdmin()) return; openMemberLetter(d.letterMember); return; }
  if (d.kpay) { if (!isAdmin()) return; const [id, mode] = d.kpay.split('|'); openKitPay(id, mode === 'deliver'); return; }
  if (d.khand) { if (!isAdmin()) return; const o = db.orders.find((x) => x.id === d.khand); const r = setStatus([o], 'delivered'); rerender(); toast(`${o.id} handed over`, r.undo); return; }
  if (d.member !== undefined && !t.closest('#sheet .kv')) { openMember(d.member); return; }
  if (d.member !== undefined) { closeSheet(); setTimeout(() => openMember(d.member), reduce ? 0 : 340); return; }
  if (d.pay) { const [mid, p] = d.pay.split('|'); togglePay(mid, p); return; }
  if (d.custompay !== undefined) { if (!isAdmin()) return; const [mid, p] = d.custompay.split('|'); if (t.closest('#sheet')) { closeSheet(); setTimeout(() => openPay(mid, p), reduce ? 0 : 340); } else openPay(mid, p); return; }
  if (!isAdmin() && (d.teamadd !== undefined || d.teamedit || d.item || d.itemadd !== undefined || d.tier || d.tieradd !== undefined || d.fee || d.feeadd !== undefined)) return;
  if (d.teamadd !== undefined) { openTeam(null); return; }
  if (d.teamedit) { openTeam(d.teamedit); return; }
  if (d.itemadd !== undefined) { openItem(null); return; }
  if (d.item) { openItem(d.item); return; }
  if (d.tieradd !== undefined) { openTier(null); return; }
  if (d.tier) { openTier(d.tier); return; }
  if (d.feeadd !== undefined) { openFee(null); return; }
  if (d.fee) { openFee(d.fee); return; }
  if (d.mf) { ui.mf = d.mf; render(); return; }
  if (d.pm) { ui.pm = +d.pm; rerender(); return; }
  if (d.pf) { ui.pf = d.pf; rerender(); return; }
  if (d.pview !== undefined) { ui.pview = ui.pview === 'grid' ? 'list' : 'grid'; rerender(); return; }
  if (d.method) { method = d.method; sess.set('ctcc-admin-method', method); rerender(); return; }
  if (d.kt) { ui.kt = d.kt; rerender(); return; }
  if (d.kf) { ui.kf = d.kf; rerender(); return; }
  if (d.kpick !== undefined) { ui.kpick = !ui.kpick; if (!ui.kpick) ui.ksel = new Set(); rerender(); return; }
  if (d.ksel) { const n = new Set(ui.ksel); if (n.has(d.ksel)) n.delete(d.ksel); else n.add(d.ksel); ui.ksel = n; rerender(); return; }
  if (d.kall !== undefined) { const shown = $$('[data-ksel]').map((x) => x.dataset.ksel); const all = shown.every((id) => ui.ksel.has(id)); ui.ksel = all ? new Set([...ui.ksel].filter((id) => !shown.includes(id))) : new Set([...ui.ksel, ...shown]); rerender(); return; }
  if (d.kbulkadd !== undefined) { if (isAdmin()) openAddList([...ui.ksel]); return; }
  if (d.kbulkoff !== undefined) { if (!isAdmin()) return; const r = takeOffList(db.orders.filter((o) => ui.ksel.has(o.id))); ui.ksel = new Set(); ui.kpick = false; rerender(); if (r) toast(`${r.n} order${r.n === 1 ? '' : 's'} back to new`, r.undo); return; }
  if (d.kadd) { if (isAdmin()) openAddList([d.kadd]); return; }
  if (d.lnewall) { if (!isAdmin()) return; const r = addToList(newOrders(), d.lnewall); rerender(); if (r) toast(`${r.n} order${r.n === 1 ? '' : 's'} → ${r.made ? 'new ' : ''}${listName(r.L)}${r.L.sentAt ? ' as extras' : ''}`, r.undo); return; }
  if (d.lsend) { if (isAdmin()) sendList(listOf(d.lsend)); return; }
  if (d.lextra) { if (isAdmin()) sendExtras(listOf(d.lextra)); return; }
  if (d.lrecv) { if (isAdmin()) openReceive(listOf(d.lrecv)); return; }
  if (d.lprint) { const L = listOf(d.lprint); openBatch(listOrders(L), null, `${listName(L)} printer list`); return; }
  if (d.ldel) { if (!isAdmin()) return; const L = listOf(d.ldel); if (listOrders(L).length) return; db.lists = db.lists.filter((l) => l !== L); addLog(`Removed empty ${listName(L)}`); save(); rerender(); toast(`${listName(L)} removed`, () => { db.lists.push(L); db.log.shift(); save(); rerender(); }); return; }
  if (d.kpaid) { const o = db.orders.find((x) => x.id === d.kpaid); o.paid = true; o.method = method; addLog(`Marked kit order ${o.id} paid (${method})`); save(); rerender(); toast(`${o.id} marked paid`, () => { o.paid = false; o.method = ''; db.log.shift(); save(); rerender(); }); return; }
  if (d.num) { openNumber(d.num); return; }
  if (d.assign !== undefined) { openAssign(normNo(d.assign)); return; }
  if (d.report) { chooseFormat(d.report); return; }
  if (d.mt) { ui.mt = d.mt; if (d.mf2Go) ui.mf2 = d.mf2Go; rerender(); return; }
  if (d.mf2) { ui.mf2 = d.mf2; rerender(); return; }
  if (d.addtx) { openTx(null, d.addtx, d.ev || ''); return; }
  if (d.tx) { openTx(d.tx); return; }
  if (d.event) { openEvent(d.event); return; }
  if (d.addevent !== undefined) { openEvent(null); return; }
  if (d.sponsor) { openSponsor(d.sponsor); return; }
  if (d.addsponsor !== undefined) { openSponsor(null); return; }
  if (d.bankcheck !== undefined) { openBankCheck(); return; }
  if (d.yearpdf !== undefined) { yearPDF(); return; }
  if (d.tpl) { openLetter(d.tpl); return; }
  if (d.letterFor) { openLetter(d.letterFor.startsWith('sponsor:') ? 'sponsor' : 'blank', d.letterFor); return; }
  if (d.reprint) { const L = db.letters.find((x) => x.id === d.reprint); if (L) printDoc(letterHTML(L)); return; }
  if (d.lhpreview !== undefined) { printDoc(letterhead('')); return; }
  if (d.approve) { const m = mem(d.approve); m.status = 'active'; addLog(`Approved new member ${m.name}`); save(); rerender(); toast(`${m.name} approved`, () => { m.status = 'new'; db.log.shift(); save(); rerender(); }); return; }
  if (d.exportMember) { const m = mem(d.exportMember); const data = { member: m, shirtNumber: numberOf(m.id), payments: Object.entries(db.payments).filter(([k]) => k.startsWith(m.id + '|')).map(([k, v]) => ({ period: k.split('|')[1], ...v })), kitOrders: db.orders.filter((o) => o.memberId === m.id), exported: new Date().toISOString() }; download(`ctcc-member-${m.id}.json`, JSON.stringify(data, null, 2), 'application/json'); addLog(`Exported data for ${m.name}`); save(); toast('Member data downloaded'); return; }
  if (d.signout !== undefined) { role = null; sess.del('ctcc-admin-role'); closeSheet(); location.hash = '#/home'; render(); return; }
  if (d.print !== undefined) { printDoc(letterhead(`<p class="lh-meta">Report · ${longDate(TODAY)}</p><h1 class="lh-title">Season ${SEASON} summary</h1>${$('#view .home-grid').outerHTML}`)); return; }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('tr[data-member]')) openMember(e.target.dataset.member);
  if ((e.key === ' ' || e.key === 'Enter') && e.target.matches('[data-ksel],[data-rpick]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('change', (e) => {
  const s = e.target.closest('[data-kstatus]'); if (!s) return;
  const o = db.orders.find((x) => x.id === s.dataset.kstatus); const r = setStatus([o], s.value); rerender();
  if (r.blocked.length) toast(`${o.id} is unpaid. Take the payment before handing it over.`);
  else toast(`${o.id}: ${stLabel(s.value)}`, r.undo);
});
$('#menuBtn').addEventListener('click', () => openSheet('More', (b) => {
  b.innerHTML = `<ul class="list menu-list">${extraNav().concat(MORE).map(([k, l]) => `<li><a href="#/${k}">${icon(k)}${l}</a></li>`).join('')}<li><button type="button" data-signout>${icon('out')}Sign out (${me().name})</button></li></ul>`;
}));
$('#resetDemo').addEventListener('click', () => { const prev = db; db = seed(); save(); liveDone = false; sess.del('ctcc-admin-live'); render(); toast('Demo data reset', () => { db = prev; save(); render(); }); });

/* ---------- sign in ---------- */
$('#loginForm').addEventListener('submit', (e) => { e.preventDefault(); signIn('admin'); });
$$('[data-demo]').forEach((b) => b.addEventListener('click', () => signIn(b.dataset.demo)));
function signIn(r) { role = r; sess.set('ctcc-admin-role', r); if (!location.hash) location.hash = '#/home'; render(); }

{ const open = readQuery(); render(); if (role) openFromQuery(open); }
// Skip link: hash routing means a plain #view link would change the page, so focus the main area directly.
$('#skip').addEventListener('click', (e) => { e.preventDefault(); $('#view').focus(); });
