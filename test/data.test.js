// Run with: npm test   (uses Node's built-in test runner, no extra packages)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { parseIndicator, findRow, loadRegions } = require('../src/sources/stat');
const { parseRates, isoDate, loadRates } = require('../src/sources/cbu');
const { parseWeather, buildUrl } = require('../src/sources/weather');
const { demoFetch } = require('../src/demo');
const { REGIONS } = require('../src/regions');

test('statistics file: rows, names in 3 languages, years in order, zeros skipped', () => {
  const json = [{ metadata: [], data: [
    { Code: '1700', Klassifikator: 'O‘zbekiston Respublikasi', Klassifikator_ru: 'Республика Узбекистан', Klassifikator_en: 'Republic of Uzbekistan', '2011': 29689.1, '2010': 29215.9 },
    { Code: '1735', Klassifikator: 'Qoraqalpog‘iston', Klassifikator_ru: 'Каракалпакстан', Klassifikator_en: 'Republic of Karakalpakstan', '2010': '1 742,2', '2011': 0 },
  ] }];
  const rows = parseIndicator(json);
  const uz = rows.get('1700');
  assert.equal(uz.names.en, 'Republic of Uzbekistan');
  assert.deepEqual(uz.series.map(p => p.period), ['2010', '2011']);
  assert.equal(rows.get('1735').series[0].value, 1742.2);       // "1 742,2" -> 1742.2
  assert.equal(rows.get('1735').series.length, 1);              // 0 = "did not exist yet"
});

test('quarterly periods are kept and sorted', () => {
  const rows = parseIndicator([{ data: [{ Code: '1726', '2026-Q1': 7352.4, '2025-Q4': 7311.6 }] }]);
  assert.deepEqual(rows.get('1726').series.map(p => p.period), ['2025-Q4', '2026-Q1']);
});

test('a region is found by its English name even if the code is different', () => {
  const rows = parseIndicator([{ data: [{ Code: '9999', Klassifikator_en: 'Samarkand region', '2026': 4300 }] }]);
  const samarkand = REGIONS.find(r => r.iso === 'UZ-SA');
  assert.equal(findRow(rows, samarkand).code, '9999');
});

test('exchange rates: numbers, date, rate for one unit', () => {
  const rates = parseRates([
    { Ccy: 'USD', CcyNm_EN: 'US Dollar', CcyNm_UZ: 'AQSH dollari', CcyNm_RU: 'Доллар США', Nominal: '1', Rate: '12172.12', Diff: '24.41', Date: '12.12.2026' },
    { Ccy: 'IDR', CcyNm_EN: 'Rupiah', Nominal: '10', Rate: '7.4', Diff: '-0.02', Date: '12.12.2026' },
  ]);
  assert.equal(rates[0].rate, 12172.12);
  assert.equal(rates[0].date, '2026-12-12');
  assert.equal(rates[1].perUnit, 0.74);
  assert.equal(isoDate('01.02.2026'), '2026-02-01');
  assert.equal(isoDate('bad'), null);
});

test('weather: one request for all 14 centres, parsed in region order', () => {
  const url = buildUrl();
  assert.equal(url.split('latitude=')[1].split('&')[0].split(',').length, 14);
  const one = { current: { temperature_2m: 5, weather_code: 3, is_day: 1 }, daily: { time: ['2026-12-12'], temperature_2m_max: [8], temperature_2m_min: [-1], weather_code: [3] } };
  const cities = parseWeather(REGIONS.map(() => one));
  assert.equal(cities.length, 14);
  assert.equal(cities[0].iso, REGIONS[0].iso);
  assert.equal(cities[0].days[0].max, 8);
});

test('whole pipeline with demo data: 14 regions, every indicator filled', async () => {
  const data = await loadRegions(demoFetch);
  assert.equal(data.regions.length, 14);
  assert.deepEqual(data.warnings, []);
  for (const r of data.regions) {
    for (const ind of data.indicators) assert.ok(r.indicators[ind.key], `${r.iso} is missing ${ind.key}`);
  }
  assert.ok(data.country.indicators.population.value > 0);
});

test('one indicator failing does not break the others', async () => {
  const flaky = url => url.includes('sdmx_data_660') ? Promise.reject(new Error('offline')) : demoFetch(url);
  const data = await loadRegions(flaky);
  assert.equal(data.regions[0].indicators.grpPerCapita, null);
  assert.ok(data.regions[0].indicators.population);
  assert.equal(data.warnings.length, 1);
});

test('rates history is saved per day', async () => {
  const data = await loadRates(demoFetch);
  assert.ok(data.history[data.date].USD > 0);
});

test('cache: uses saved data when the service is down', async () => {
  const { cached } = require('../src/cache');
  const key = 'test-' + process.pid;
  const first = await cached(key, 0, async () => ({ n: 1 }));
  assert.equal(first.stale, false);
  const second = await cached(key, 0, async () => { throw new Error('down'); });
  assert.equal(second.stale, true);
  assert.deepEqual(second.value, { n: 1 });
  fs.rmSync(path.join(__dirname, '..', 'data', 'cache', key + '.json'), { force: true });
});

test('API answers in demo mode', async () => {
  process.env.DEMO = '1';
  delete require.cache[require.resolve('../server')];
  const app = require('../server');
  const server = app.listen(0);
  const port = server.address().port;
  try {
    for (const route of ['/api/regions', '/api/rates', '/api/weather']) {
      const res = await fetch(`http://localhost:${port}${route}`);
      assert.equal(res.status, 200, route);
      const body = await res.json();
      assert.equal(body.demo, true);
    }
    const page = await fetch(`http://localhost:${port}/`);
    assert.match(await page.text(), /Uzbekistan in Numbers/);
  } finally {
    server.close();
  }
});

test('districts: each region gets its own districts, sorted by population, with salary', async () => {
  const data = await loadRegions(demoFetch);
  const sam = data.regions.find(r => r.iso === 'UZ-SA');
  assert.ok(sam.districts.length > 0);
  assert.ok(sam.districts.every(d => d.code.startsWith(sam.soato) && d.code.length > 4));
  for (let i = 1; i < sam.districts.length; i++) assert.ok(sam.districts[i - 1].population >= sam.districts[i].population);
  assert.ok(sam.districts[0].population > 1000, 'population is in people, not thousands');
  assert.ok(sam.districts.some(d => d.wage > 0));
});

test('salary and employment are new indicators; living in cities has a series', async () => {
  const data = await loadRegions(demoFetch);
  const tk = data.regions.find(r => r.iso === 'UZ-TK');
  assert.ok(tk.indicators.wage.value > 100000);
  assert.ok(tk.indicators.employment.value > 0 && tk.indicators.employment.value <= 100);
  assert.ok(tk.indicators.urbanShare.series.length > 1);
});

test('air quality is added to each weather centre', async () => {
  const { loadWeather } = require('../src/sources/weather');
  const w = await loadWeather(demoFetch);
  assert.equal(w.cities.length, 14);
  assert.ok(w.cities.every(c => c.air && c.air.aqi >= 0 && c.air.pm25 >= 0));
});
