// Uzbekistan in Numbers - a small Express server.
//   GET /api/regions  statistics by region (cached 12 h)
//   GET /api/rates    Central Bank exchange rates + saved history (cached 1 h)
//   GET /api/weather  weather in the 14 region centres (cached 15 min)
//   everything else   the website in /public
// Run:  npm start         (live data)
//       npm run demo      (sample data, works without internet)

const express = require('express');
const path = require('path');
const { cached } = require('./src/cache');
const { getJson } = require('./src/http');
const { loadRegions } = require('./src/sources/stat');
const { loadRates } = require('./src/sources/cbu');
const { loadWeather } = require('./src/sources/weather');
const { demoFetch, demoHistory } = require('./src/demo');

const DEMO = process.env.DEMO === '1' || process.argv.includes('--demo');
const PORT = Number(process.env.PORT) || 3000;
const fetchJson = DEMO ? demoFetch : getJson;
const HOUR = 60 * 60 * 1000;

const app = express();

// one handler for all API routes: cached data + when it was updated + whether it is old
function api(key, ttl, loader) {
  return async (req, res) => {
    try {
      const r = await cached((DEMO ? 'demo-' : '') + key, ttl, () => loader(fetchJson));
      res.set('Cache-Control', 'no-store');
      res.json({ ...r.value, updated: r.updated, stale: r.stale, demo: DEMO });
    } catch (e) {
      console.error(`[api] ${key}: ${e.message}`);
      res.status(502).json({ error: `Could not load ${key}. Check your internet connection and try again.` });
    }
  };
}

// bump the version when the shape of the saved data changes, so old saved files are not used
app.get('/api/regions', api('regions-v3', 12 * HOUR, loadRegions));
app.get('/api/rates', api('rates', HOUR, DEMO
  ? async f => { const r = await loadRates(f); r.history = { ...demoHistory(), ...r.history }; return r; }   // demo: sample past days
  : loadRates));
app.get('/api/weather', api('weather-v2', 15 * 60 * 1000, loadWeather));
app.get('/api/health', (req, res) => res.json({ ok: true, demo: DEMO }));

app.use('/vendor/chart.js', express.static(path.join(__dirname, 'node_modules', 'chart.js', 'dist')));
app.use(express.static(path.join(__dirname, 'public')));

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Uzbekistan in Numbers is running: http://localhost:${PORT}${DEMO ? '   (DEMO data)' : ''}`);
  });
}

module.exports = app;
