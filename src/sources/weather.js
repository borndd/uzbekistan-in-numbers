// Weather in the 14 region centres from Open-Meteo (free, no key; data CC BY 4.0, attribution shown on the site).
// One request for all cities: Open-Meteo accepts comma-separated coordinates and returns a list.

const { getJson } = require('../http');
const { REGIONS } = require('../regions');

function buildUrl() {
  const lat = REGIONS.map(r => r.capital.lat).join(',');
  const lon = REGIONS.map(r => r.capital.lon).join(',');
  return 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${lat}&longitude=${lon}`
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day'
    + '&daily=temperature_2m_max,temperature_2m_min,weather_code'
    + '&timezone=Asia%2FTashkent&forecast_days=3';
}

function parseWeather(json) {
  const list = Array.isArray(json) ? json : [json];
  return REGIONS.map((region, i) => {
    const w = list[i] || {};
    const c = w.current || {};
    const d = w.daily || {};
    return {
      iso: region.iso,
      city: region.capital,
      temp: c.temperature_2m,
      feels: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      wind: c.wind_speed_10m,
      code: c.weather_code,
      isDay: c.is_day === 1,
      days: (d.time || []).map((date, k) => ({
        date,
        max: d.temperature_2m_max[k],
        min: d.temperature_2m_min[k],
        code: d.weather_code[k],
      })),
    };
  });
}

async function loadWeather(fetchJson = getJson) {
  return { cities: parseWeather(await fetchJson(buildUrl())), source: 'Open-Meteo.com (CC BY 4.0)' };
}

module.exports = { loadWeather, parseWeather, buildUrl };
