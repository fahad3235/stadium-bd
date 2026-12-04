// Stadium BD — pure logic (no DOM). Node-testable.
'use strict';

const BN_DIGITS = { '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯' };
function bnDigits(s) {
  return String(s).replace(/[0-9]/g, (d) => BN_DIGITS[d]);
}
function fmtNum(n, lang) {
  const s = Number(n).toLocaleString('en-US');
  return lang === 'bn' ? bnDigits(s) : s;
}
function fmtMoney(n, lang) {
  return '৳' + fmtNum(n, lang);
}

function filterStadiums(stadiums, opts) {
  const q = (opts.query || '').trim().toLowerCase();
  return stadiums.filter((s) => {
    if (opts.sport && opts.sport !== 'all' && s.sport !== opts.sport) return false;
    if (opts.city && opts.city !== 'all' && s.city !== opts.city) return false;
    if (opts.status && opts.status !== 'all' && s.status !== opts.status) return false;
    if (opts.favOnly && !(opts.favourites || []).includes(s.id)) return false;
    if (opts.minCapacity && s.capacity < opts.minCapacity) return false;
    if (!q) return true;
    const cityNames = opts.cityNames && opts.cityNames[s.city]
      ? [opts.cityNames[s.city].en, opts.cityNames[s.city].bn] : [];
    const hay = [s.name.en, s.name.bn, s.aka.en, s.aka.bn, s.area.en, s.area.bn].concat(cityNames).join(' ').toLowerCase();
    return hay.includes(q);
  });
}

function sortStadiums(list, sort) {
  const arr = list.slice();
  switch (sort) {
    case 'capacity-desc': return arr.sort((a, b) => b.capacity - a.capacity);
    case 'capacity-asc': return arr.sort((a, b) => a.capacity - b.capacity);
    case 'year-asc': return arr.sort((a, b) => (a.firstUsed || 9999) - (b.firstUsed || 9999));
    case 'year-desc': return arr.sort((a, b) => (b.firstUsed || 0) - (a.firstUsed || 0));
    case 'name-asc': return arr.sort((a, b) => a.name.en.localeCompare(b.name.en));
    default: return arr;
  }
}

// Match-day budget: ticket band price x people + transport + food per person.
function calcBudget(bandPrice, people, transportPer, foodPer) {
  const errors = [];
  if (!Number.isFinite(bandPrice) || bandPrice <= 0) errors.push('band');
  if (!Number.isInteger(people) || people < 1 || people > 20) errors.push('people');
  if (!Number.isFinite(transportPer) || transportPer < 0 || transportPer > 10000) errors.push('transport');
  if (!Number.isFinite(foodPer) || foodPer < 0 || foodPer > 5000) errors.push('food');
  if (errors.length) return { ok: false, errors };
  const tickets = bandPrice * people;
  const transport = transportPer * people;
  const food = foodPer * people;
  const total = tickets + transport + food;
  return { ok: true, tickets, transport, food, total, perPerson: Math.round(total / people) };
}

function quizScore(answers, quiz) {
  let correct = 0;
  quiz.forEach((item, i) => { if (answers[i] === item.answer) correct++; });
  return { correct, total: quiz.length, pct: Math.round((correct / quiz.length) * 100) };
}

// Deterministic shuffle with a seed (so tests are stable).
function shuffle(arr, seed) {
  const out = arr.slice();
  let s = seed >>> 0 || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function totalCapacity(stadiums) {
  return stadiums.reduce((sum, s) => sum + (s.status === 'operating' ? s.capacity : 0), 0);
}
function biggestOperating(stadiums) {
  const ops = stadiums.filter((s) => s.status === 'operating');
  return ops.reduce((a, b) => (b.capacity > a.capacity ? b : a), ops[0]);
}
function oldestStadium(stadiums) {
  const dated = stadiums.filter((s) => s.firstUsed);
  return dated.reduce((a, b) => (b.firstUsed < a.firstUsed ? b : a), dated[0]);
}

const CHECKLIST_GROUPS = ['before', 'day', 'ground'];

function validateImport(payload, DATA) {
  if (!payload || typeof payload !== 'object') return { ok: false, reason: 'not-object' };
  if (payload.app !== 'stadium-bd' || payload.version !== 1) return { ok: false, reason: 'bad-app' };
  const st = payload.state;
  if (!st || typeof st !== 'object') return { ok: false, reason: 'no-state' };
  const ids = new Set(DATA.stadiums.map((s) => s.id));
  const checkIds = new Set(DATA.checklist.map((c) => c.id));
  if (st.favourites !== undefined && (!Array.isArray(st.favourites) || !st.favourites.every((x) => ids.has(x)))) return { ok: false, reason: 'bad-favourites' };
  if (st.compare !== undefined && (!Array.isArray(st.compare) || st.compare.length > 3 || !st.compare.every((x) => ids.has(x)))) return { ok: false, reason: 'bad-compare' };
  if (st.checklist !== undefined && (!Array.isArray(st.checklist) || !st.checklist.every((x) => checkIds.has(x)))) return { ok: false, reason: 'bad-checklist' };
  if (st.lang !== undefined && st.lang !== 'en' && st.lang !== 'bn') return { ok: false, reason: 'bad-lang' };
  if (st.bestQuiz !== undefined && (typeof st.bestQuiz !== 'number' || st.bestQuiz < 0 || st.bestQuiz > DATA.quiz.length)) return { ok: false, reason: 'bad-bestQuiz' };
  return { ok: true };
}

const __api = {
  bnDigits, fmtNum, fmtMoney, filterStadiums, sortStadiums, calcBudget,
  quizScore, shuffle, totalCapacity, biggestOperating, oldestStadium,
  CHECKLIST_GROUPS, validateImport,
};
if (typeof module !== 'undefined') module.exports = __api;
if (typeof window !== 'undefined') window.__logic = __api;
