// Official exchange rates from the Central Bank of Uzbekistan (cbu.uz), updated every working day.
// The feed: [{ Ccy: "USD", CcyNm_EN, CcyNm_UZ, CcyNm_RU, Nominal: "1", Rate: "12172.12", Diff: "24.41", Date: "12.12.2026" }, ...]
// The Central Bank feed has no history, so we save each day's rates ourselves (data/history/rates.json)
// and the chart grows day by day.

const fs = require('fs');
const path = require('path');
const { getJson } = require('../http');

const URL = 'https://cbu.uz/uz/arkhiv-kursov-valyut/json/';
const MAIN = ['USD', 'EUR', 'RUB', 'CNY', 'GBP', 'KZT', 'TRY', 'KRW', 'JPY', 'AED', 'CHF', 'KGS', 'TJS'];
const HISTORY_FILE = path.join(__dirname, '..', '..', 'data', 'history', 'rates.json');
const KEEP_DAYS = 400;

/** "12.12.2026" -> "2026-12-12" */
function isoDate(d) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(d || '').trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

function parseRates(json) {
  if (!Array.isArray(json)) throw new Error('unexpected exchange rate format');
  return json.map(r => {
    const nominal = parseFloat(r.Nominal) || 1;
    const rate = parseFloat(r.Rate);
    return {
      code: r.Ccy,
      names: { en: r.CcyNm_EN, uz: r.CcyNm_UZ, ru: r.CcyNm_RU },
      nominal,
      rate,                      // soums for "nominal" units
      perUnit: rate / nominal,   // soums for 1 unit
      diff: parseFloat(r.Diff) || 0,
      date: isoDate(r.Date),
    };
  }).filter(r => r.code && Number.isFinite(r.rate));
}

function readHistory() {
  try { return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8')); } catch { return {}; }
}

/** Saves today's rates of the main currencies and returns the whole history. */
function remember(rates) {
  const history = readHistory();
  const date = rates[0] && rates[0].date;
  if (date) {
    history[date] = {};
    for (const r of rates) if (MAIN.includes(r.code)) history[date][r.code] = r.perUnit;
    const days = Object.keys(history).sort();
    for (const old of days.slice(0, Math.max(0, days.length - KEEP_DAYS))) delete history[old];
    try {
      fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(history));
    } catch (e) { console.warn('[rates] could not save history: ' + e.message); }
  }
  return history;
}

async function loadRates(fetchJson = getJson) {
  const rates = parseRates(await fetchJson(URL));
  const history = remember(rates);
  rates.sort((a, b) => {
    const ia = MAIN.indexOf(a.code), ib = MAIN.indexOf(b.code);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.code.localeCompare(b.code);
  });
  return { date: rates[0] ? rates[0].date : null, rates, main: MAIN, history, source: 'Central Bank of Uzbekistan (cbu.uz)' };
}

module.exports = { loadRates, parseRates, isoDate, MAIN };
