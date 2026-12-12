// DEMO mode: answers the same requests as the real services, with made-up sample numbers in the
// same format. Used to try the site without internet and for the tests. The site shows a "DEMO" label.
// These numbers are NOT real statistics.

const { REGIONS, COUNTRY_SOATO } = require('./regions');

// rough sample sizes per region (thousand people, km²) - only for the demo
const SAMPLE = {
  '1735': [2150, 161000], '1733': [2000, 6100], '1712': [1070, 111000], '1706': [2020, 40300],
  '1710': [3580, 28600], '1722': [2950, 20100], '1718': [4300, 16800], '1708': [1500, 21200],
  '1724': [930, 4300], '1727': [3060, 15300], '1726': [3100, 440], '1714': [3100, 7400],
  '1703': [3410, 4300], '1730': [4060, 6800],
};

function seeded(code, k) {
  let x = 0;
  for (const ch of code + k) x = (x * 31 + ch.charCodeAt(0)) % 10007;
  return (x % 1000) / 1000;
}

function sdmx(kind) {
  const years = [];
  for (let y = 2015; y <= 2026; y++) years.push(String(y));
  const quarters = ['2025-Q1', '2025-Q2', '2025-Q3', '2025-Q4', '2026-Q1'];
  const row = (code, names, value) => {
    const r = { Code: code, Klassifikator: names.uz, Klassifikator_ru: names.ru, Klassifikator_en: names.en };
    const keys = kind === 'density' ? quarters : years;
    keys.forEach((k, i) => { r[k] = Math.round(value(i, keys.length) * 10) / 10; });
    return r;
  };
  const rows = [];
  let total = 0, totalUrban = 0, totalArea = 0;
  for (const reg of REGIONS) {
    const [pop, area] = SAMPLE[reg.soato];
    const growth = 0.012 + seeded(reg.soato, 'g') * 0.012;
    const urbanShare = reg.soato === '1726' ? 1 : 0.35 + seeded(reg.soato, 'u') * 0.3;
    const grp = (reg.soato === '1712' ? 140000 : reg.soato === '1726' ? 115000 : 30000 + seeded(reg.soato, 'r') * 35000);
    total += pop; totalUrban += pop * urbanShare; totalArea += area;
    const names = { uz: reg.names.uz, ru: reg.names.ru, en: reg.names.en };
    if (kind === 'population') rows.push(row(reg.soato, names, (i, n) => pop / Math.pow(1 + growth, n - 1 - i)));
    if (kind === 'urban') rows.push(row(reg.soato, names, (i, n) => pop * urbanShare / Math.pow(1 + growth, n - 1 - i)));
    if (kind === 'density') rows.push(row(reg.soato, names, (i, n) => pop * 1000 / area * (1 - (n - 1 - i) * 0.004)));
    if (kind === 'grp') rows.push(row(reg.soato, names, (i, n) => grp / Math.pow(1.17, n - 1 - i)));
    const wage = reg.soato === '1726' ? 8700000 : reg.soato === '1712' ? 7300000 : 4200000 + seeded(reg.soato, 'w') * 1400000;
    if (kind === 'wage') rows.push(row(reg.soato, names, (i, n) => wage / Math.pow(1.16, n - 1 - i)));
    if (kind === 'employment') rows.push(row(reg.soato, names, (i, n) => 62 + seeded(reg.soato, 'e') * 12 + i * 0.2));
    // a few sample districts per region (codes start with the region code, like the real data)
    if (kind === 'population' || kind === 'wage') {
      const parts = [
        { en: `${reg.capital.en} city`, uz: `${reg.capital.uz} shahri`, ru: `город ${reg.capital.ru}`, share: 0.22 },
        { en: 'Central district', uz: 'Markaziy tumani', ru: 'Центральный район', share: 0.18 },
        { en: 'Northern district', uz: 'Shimoliy tumani', ru: 'Северный район', share: 0.14 },
        { en: 'Southern district', uz: 'Janubiy tumani', ru: 'Южный район', share: 0.11 },
        { en: 'River district', uz: 'Daryo bo‘yi tumani', ru: 'Приречный район', share: 0.08 },
      ];
      parts.forEach((d, k) => {
        const code = reg.soato + String(201 + k);
        const dn = { uz: d.uz, ru: d.ru, en: d.en };
        if (kind === 'population') rows.push(row(code, dn, (i, n) => pop * d.share / Math.pow(1 + growth + k * 0.002, n - 1 - i)));
        else rows.push(row(code, dn, (i, n) => wage * (1.15 - k * 0.08) / Math.pow(1.16, n - 1 - i)));
      });
    }
  }
  const country = { uz: 'O‘zbekiston Respublikasi', ru: 'Республика Узбекистан', en: 'Republic of Uzbekistan' };
  if (kind === 'population') rows.unshift(row(COUNTRY_SOATO, country, (i, n) => total / Math.pow(1.02, n - 1 - i)));
  if (kind === 'urban') rows.unshift(row(COUNTRY_SOATO, country, (i, n) => totalUrban / Math.pow(1.02, n - 1 - i)));
  if (kind === 'density') rows.unshift(row(COUNTRY_SOATO, country, (i, n) => total * 1000 / totalArea));
  if (kind === 'grp') rows.unshift(row(COUNTRY_SOATO, country, (i, n) => 55000 / Math.pow(1.17, n - 1 - i)));
  if (kind === 'wage') rows.unshift(row(COUNTRY_SOATO, country, (i, n) => 6400000 / Math.pow(1.16, n - 1 - i)));
  if (kind === 'employment') rows.unshift(row(COUNTRY_SOATO, country, (i, n) => 68 + i * 0.2));
  return [{ metadata: [], data: rows }];
}

function rates() {
  const list = [['USD', 'US Dollar', 'AQSH dollari', 'Доллар США', 1, 12172.12, 24.41],
    ['EUR', 'Euro', 'EVRO', 'Евро', 1, 14150.3, -12.2], ['RUB', 'Russian Ruble', 'Rossiya rubli', 'Российский рубль', 1, 152.4, 0.8],
    ['CNY', 'Yuan Renminbi', 'Xitoy yuani', 'Юань', 1, 1688.2, 2.1], ['GBP', 'Pound Sterling', 'Angliya funt sterlingi', 'Фунт стерлингов', 1, 16420.5, 18.6],
    ['KZT', 'Tenge', 'Qozog‘iston tengesi', 'Казахстанский тенге', 1, 23.9, -0.05], ['TRY', 'Turkish Lira', 'Turk lirasi', 'Турецкая лира', 1, 301.7, -0.9],
    ['KRW', 'Won', 'Koreya respublikasi voni', 'Вона', 1, 8.6, 0.01], ['JPY', 'Yen', 'Yaponiya iyenasi', 'Японская иена', 1, 80.1, 0.3]];
  const now = new Date();
  const date = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
  return list.map(([c, en, uz, ru, nom, rate, diff], i) => ({
    id: i + 1, Code: String(i), Ccy: c, CcyNm_EN: en, CcyNm_UZ: uz, CcyNm_UZC: uz, CcyNm_RU: ru,
    Nominal: String(nom), Rate: String(rate), Diff: String(diff), Date: date,
  }));
}

function weather() {
  const codes = [0, 1, 2, 3, 45, 61, 71, 0, 1, 2, 3, 0, 61, 2];
  const today = new Date();
  const days = [0, 1, 2].map(k => new Date(today.getTime() + k * 864e5).toISOString().slice(0, 10));
  return REGIONS.map((r, i) => {
    const t = 8 - (r.capital.lat - 38) * 2 + seeded(r.soato, 't') * 4;
    return {
      latitude: r.capital.lat, longitude: r.capital.lon,
      current: { temperature_2m: Math.round(t * 10) / 10, apparent_temperature: Math.round((t - 2) * 10) / 10,
        relative_humidity_2m: 40 + Math.round(seeded(r.soato, 'h') * 40), wind_speed_10m: Math.round(5 + seeded(r.soato, 'w') * 15),
        weather_code: codes[i], is_day: 1 },
      daily: { time: days, temperature_2m_max: days.map((d, k) => Math.round(t + 3 + k)), temperature_2m_min: days.map((d, k) => Math.round(t - 6 + k)),
        weather_code: days.map((d, k) => codes[(i + k) % codes.length]) },
    };
  });
}

function air() {
  return REGIONS.map(r => {
    const aqi = Math.round(35 + seeded(r.soato, 'a') * 140 + (r.soato === '1726' ? 40 : 0));
    return { current: { us_aqi: aqi, pm2_5: Math.round(aqi * 0.42 * 10) / 10, pm10: Math.round(aqi * 0.7) } };
  });
}

async function demoFetch(url) {
  if (url.includes('sdmx_data_246')) return sdmx('population');
  if (url.includes('sdmx_data_244')) return sdmx('urban');
  if (url.includes('sdmx_data_4519')) return sdmx('density');
  if (url.includes('sdmx_data_660')) return sdmx('grp');
  if (url.includes('sdmx_data_500')) return sdmx('wage');
  if (url.includes('sdmx_data_1311')) return sdmx('employment');
  if (url.includes('air-quality-api')) return air();
  if (url.includes('cbu.uz')) return rates();
  if (url.includes('open-meteo')) return weather();
  throw new Error('demo: no sample data for ' + url);
}

/** 45 days of made-up past rates (DEMO only), so the currency charts have lines to show. */
function demoHistory() {
  const base = { USD: 12172.12, EUR: 14150.3, RUB: 152.4, CNY: 1688.2, GBP: 16420.5, KZT: 23.9, TRY: 301.7 };
  const out = {};
  for (let d = 45; d >= 1; d--) {
    const date = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
    out[date] = {};
    for (const [c, v] of Object.entries(base)) {
      const drift = c === 'RUB' ? 0.0012 : c === 'TRY' ? 0.0016 : 0.0004;
      out[date][c] = Math.round(v * (1 - drift * d + Math.sin(d / 4 + c.length) * 0.004) * 100) / 100;
    }
  }
  return out;
}

module.exports = { demoFetch, demoHistory };
