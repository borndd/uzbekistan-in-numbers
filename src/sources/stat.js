// Statistics by region from the Statistics Agency's open data (siat.stat.uz).
// Each indicator is a JSON file: [{ metadata: [...], data: [ { Code, Klassifikator, Klassifikator_ru,
// Klassifikator_en, "2010": 29215.9, "2011": ..., } ] }]. Rows are the country, regions, cities and districts.

const { getJson } = require('../http');
const { REGIONS, COUNTRY_SOATO } = require('../regions');

const BASE = 'https://api.siat.stat.uz/media/uploads/sdmx/sdmx_data_';

// What we show. "digits" = decimals on screen.
// "multiply": the source counts in thousands (39 023.6 = 39 023 600 people), we store full numbers.
const INDICATORS = [
  { key: 'population', id: 246, digits: 0, multiply: 1000,
    label: { en: 'Population', uz: 'Aholi soni', ru: 'Население' },
    unit: { en: 'people', uz: 'kishi', ru: 'человек' } },
  { key: 'urban', id: 244, digits: 0, multiply: 1000, hidden: true,
    label: { en: 'Urban population', uz: 'Shahar aholisi', ru: 'Городское население' },
    unit: { en: 'people', uz: 'kishi', ru: 'человек' } },
  { key: 'density', id: 4519, digits: 1,
    label: { en: 'Population density', uz: 'Aholi zichligi', ru: 'Плотность населения' },
    unit: { en: 'people per km²', uz: 'kishi / km²', ru: 'чел. на км²' } },
  { key: 'grpPerCapita', id: 660, digits: 0, multiply: 1000,
    label: { en: 'GRP per person', uz: 'Aholi jon boshiga YaHM', ru: 'ВРП на душу населения' },
    unit: { en: 'soums', uz: 'so‘m', ru: 'сумов' } },
  { key: 'wage', id: 500, digits: 0, districts: true,
    label: { en: 'Average salary', uz: 'O‘rtacha ish haqi', ru: 'Средняя зарплата' },
    unit: { en: 'soums a month', uz: 'so‘m / oy', ru: 'сумов в месяц' } },
  { key: 'employment', id: 1311, digits: 1,
    label: { en: 'Employment rate', uz: 'Bandlik darajasi', ru: 'Уровень занятости' },
    unit: { en: '% of working age', uz: 'mehnatga layoqatlilarning %', ru: '% трудоспособных' } },
];

// "2026", "2026-Q1" -> sortable period keys
const PERIOD = /^\d{4}(-Q[1-4])?$/;

function toNumber(v) {
  if (typeof v === 'number') return v;
  if (v == null) return NaN;
  return parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
}

/** Turns one indicator file into Map(code -> { names, series: [{period, value}] }). */
function parseIndicator(json) {
  const block = Array.isArray(json) ? json[0] : json;
  const rows = block && Array.isArray(block.data) ? block.data : [];
  const out = new Map();
  for (const row of rows) {
    const code = String(row.Code ?? '').trim();
    const series = Object.keys(row)
      .filter(k => PERIOD.test(k))
      .sort()
      .map(k => ({ period: k, value: toNumber(row[k]) }))
      .filter(p => Number.isFinite(p.value) && p.value > 0);   // 0.0 = "did not exist yet"
    out.set(code, {
      code,
      names: { uz: row.Klassifikator, ru: row.Klassifikator_ru, en: row.Klassifikator_en },
      series,
    });
  }
  return out;
}

/** Finds a region's row: by its English name first (region rows have short codes, districts long ones),
 *  then by the statistics code. Name first, so a wrong code can never show another region's numbers. */
function findRow(rows, region) {
  for (const r of rows.values()) {
    const en = String(r.names.en || '').toLowerCase();
    if (r.code.length <= 4 && en.includes(region.match)) return r;
  }
  return rows.get(region.soato) || null;
}

function summary(row, indicator) {
  if (!row || row.series.length === 0) return null;
  const k = indicator.multiply || 1;
  const series = row.series.map(p => ({ period: p.period, value: p.value * k }));
  const last = series[series.length - 1];
  const prev = series.length > 1 ? series[series.length - 2] : null;
  return {
    value: last.value,
    period: last.period,
    change: prev ? (last.value - prev.value) / prev.value : null,   // vs. the previous period
    series: series.slice(-12),
    digits: indicator.digits,
  };
}

/** Districts and cities inside a region (their codes start with the region's code). */
function districtsOf(parsed, regionRow) {
  const pop = parsed.population, wage = parsed.wage;
  if (!pop || !regionRow) return [];
  const out = [];
  for (const row of pop.values()) {
    if (row.code.length <= 4 || !row.code.startsWith(regionRow.code) || row.series.length === 0) continue;
    const last = row.series[row.series.length - 1], prev = row.series[row.series.length - 2];
    const w = wage && wage.get(row.code);
    const wl = w && w.series.length ? w.series[w.series.length - 1] : null;
    out.push({
      code: row.code,
      names: row.names,
      population: last.value * 1000,
      period: last.period,
      growth: prev ? (last.value - prev.value) / prev.value : null,
      wage: wl ? wl.value : null,
      wagePeriod: wl ? wl.period : null,
    });
  }
  return out.sort((a, b) => b.population - a.population);
}

/** Downloads every indicator and builds one object per region (+ the whole country). */
async function loadRegions(fetchJson = getJson) {
  const results = await Promise.allSettled(INDICATORS.map(ind => fetchJson(BASE + ind.id + '.json')));
  const parsed = {};
  const failed = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') parsed[INDICATORS[i].key] = parseIndicator(r.value);
    else failed.push(`${INDICATORS[i].key}: ${r.reason.message}`);
  });
  if (Object.keys(parsed).length === 0) throw new Error('no statistics could be loaded: ' + failed.join('; '));

  const build = (lookup, fallbackNames) => {
    const indicators = {};
    let names = null;
    for (const ind of INDICATORS) {
      const rows = parsed[ind.key];
      const row = rows ? lookup(rows) : null;
      if (row && !names && row.names.en) names = row.names;
      indicators[ind.key] = summary(row, ind);
    }
    // share of people living in cities, from urban / total, for every year both exist
    const pop = indicators.population, urb = indicators.urban;
    if (pop && urb) {
      const series = urb.series
        .map(u => { const p = pop.series.find(x => x.period === u.period); return p ? { period: u.period, value: u.value / p.value * 100 } : null; })
        .filter(Boolean);
      const last = series[series.length - 1], prev = series[series.length - 2];
      indicators.urbanShare = last ? { value: last.value, period: last.period, change: prev ? (last.value - prev.value) / prev.value : null, series, digits: 1 } : null;
    } else indicators.urbanShare = null;
    delete indicators.urban;
    return { names: names || fallbackNames, indicators };
  };

  const regions = REGIONS.map(region => {
    const popRow = parsed.population ? findRow(parsed.population, region) : null;
    return {
      iso: region.iso,
      soato: region.soato,
      capital: region.capital,
      ...build(rows => findRow(rows, region), region.names),
      districts: districtsOf(parsed, popRow),
    };
  });
  const country = build(rows => rows.get(COUNTRY_SOATO) || null, { en: 'Uzbekistan', uz: 'O‘zbekiston', ru: 'Узбекистан' });

  return {
    indicators: INDICATORS.filter(i => !i.hidden).map(({ key, label, unit, digits }) => ({ key, label, unit, digits }))
      .concat([{ key: 'urbanShare', digits: 1,
        label: { en: 'Living in cities', uz: 'Shaharda yashovchilar', ru: 'Городское население' },
        unit: { en: '% of people', uz: 'aholining %', ru: '% населения' } }]),
    regions,
    country,
    warnings: failed,
    source: 'Statistics Agency of Uzbekistan (siat.stat.uz)',
  };
}

module.exports = { loadRegions, parseIndicator, findRow, INDICATORS, BASE };
