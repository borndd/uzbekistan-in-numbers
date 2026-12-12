// Uzbekistan in Numbers - the page.
// Loads /api/regions, /api/rates, /api/weather and the region shapes, then draws:
//   Map      - coloured map of the 14 regions (pick what to colour by), a region panel and a ranking
//   Compare  - two regions side by side + population chart
//   Rates    - Central Bank rates, a converter, a chart of saved days and a full table
//   Weather  - now and 3 days for every region centre
(function () {
  'use strict';

  const state = {
    lang: localStorage.getItem('lang') || 'en',
    tab: location.hash.replace('#', '') || 'map',
    indicator: 'population',
    selected: null,
    cmpA: 'UZ-TK', cmpB: 'UZ-SA',
    ccy: 'USD',
    regions: null, rates: null, weather: null, geo: null,
  };
  const charts = {};
  const $ = id => document.getElementById(id);
  const LOCALE = { en: 'en-US', uz: 'uz-UZ', ru: 'ru-RU' };

  // ---------- text helpers ----------
  function t(key, vars) {
    const s = (I18N[state.lang] && I18N[state.lang][key]) ?? I18N.en[key] ?? key;
    return typeof s === 'string' && vars ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') : s;
  }
  const L = obj => (obj && (obj[state.lang] || obj.en)) || '';
  function num(v, digits = 0) {
    if (v == null || !Number.isFinite(v)) return '—';
    v = Number(v.toFixed(digits)) || 0;          // no "-0"
    return new Intl.NumberFormat(LOCALE[state.lang], { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(v);
  }
  // big numbers in words: 39 023 600 -> "39.0 million" (en), "39,0 mln" (uz), "39,0 млн" (ru)
  function big(v, digits = 0) {
    if (v == null || !Number.isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e9) return num(v / 1e9, 1) + ' ' + t('billion');
    if (a >= 1e6) return num(v / 1e6, 1) + ' ' + t('million');
    return num(v, digits);
  }
  const pct = v => num(Math.abs(v * 100), 1) + '%';
  function time(iso) {
    return new Date(iso).toLocaleString(LOCALE[state.lang], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  function dateText(iso) {
    return iso ? new Date(iso + 'T12:00:00').toLocaleDateString(LOCALE[state.lang], { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  }
  function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // ---------- colours ----------
  function mix(a, b, k) {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join('');
  }
  function scale(stops, k) {
    k = Math.min(1, Math.max(0, k));
    const n = stops.length - 1, i = Math.min(n - 1, Math.floor(k * n));
    return mix(stops[i], stops[i + 1], k * n - i);
  }
  const DATA_STOPS = ['#DDF1EF', '#1E9AA0', '#142B66'];          // tile turquoise -> cobalt
  const TEMP_STOPS = ['#1F3F8F', '#9FC9DA', '#F3E2B8', '#E0A12E', '#A8452B'];

  // ---------- loading ----------
  async function getJSON(url, what) {
    const res = await fetch(url);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || t('error', { what: t(what) }));
    return body;
  }

  async function load() {
    const [regions, rates, weather, geo] = await Promise.allSettled([
      getJSON('/api/regions', 'regionsWhat'), getJSON('/api/rates', 'ratesWhat'),
      getJSON('/api/weather', 'weatherWhat'), getJSON('data/uzbekistan-regions.geo.json', 'regionsWhat'),
    ]);
    const errors = [];
    const take = (r, what) => { if (r.status === 'fulfilled') return r.value; errors.push(t('error', { what: t(what) })); return null; };
    state.regions = take(regions, 'regionsWhat');
    state.rates = take(rates, 'ratesWhat');
    state.weather = take(weather, 'weatherWhat');
    state.geo = take(geo, 'regionsWhat');
    $('error').hidden = errors.length === 0;
    $('error').textContent = errors.join(' ');
    const demo = [state.regions, state.rates, state.weather].some(d => d && d.demo);
    $('demoBadge').hidden = !demo;
    render();
  }

  // ---------- whole page ----------
  function render() {
    document.documentElement.lang = state.lang;
    document.title = t('title');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
    document.querySelectorAll('.tabs button').forEach(b => {
      const on = b.dataset.tab === state.tab;
      b.setAttribute('aria-selected', String(on));
      $('tab-' + b.dataset.tab).hidden = !on;
    });
    const demo = !$('demoBadge').hidden;
    $('sources').innerHTML = (demo ? `<strong>${esc(t('demoSources'))}</strong><br>` : '') + t('sources');

    if (state.regions && state.geo) renderMap();
    if (state.regions) { renderPanel(); renderRanking(); renderCompare(); }
    if (state.rates) renderRates();
    if (state.weather) renderWeather();
  }

  // ---------- map ----------
  function indicatorList() {
    const list = state.regions.indicators.map(i => ({ ...i }));
    if (state.weather) list.push({ key: 'temp', label: { en: I18N.en.weatherLayer, uz: I18N.uz.weatherLayer, ru: I18N.ru.weatherLayer }, unit: { en: '°C', uz: '°C', ru: '°C' }, digits: 0 });
    return list;
  }
  function currentIndicator() { return indicatorList().find(i => i.key === state.indicator) || indicatorList()[0]; }
  function valueOf(region, key) {
    if (key === 'temp') {
      const w = state.weather && state.weather.cities.find(c => c.iso === region.iso);
      return w ? w.temp : null;
    }
    const s = region.indicators[key];
    return s ? s.value : null;
  }
  const regionByIso = iso => state.regions.regions.find(r => r.iso === iso);

  let projected = null;
  function project() {
    if (projected) return projected;
    const features = state.geo.features;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const each = (geom, fn) => {
      const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
      polys.forEach(poly => poly.forEach(ring => ring.forEach(fn)));
    };
    features.forEach(f => each(f.geometry, ([x, y]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }));
    const k = Math.cos(((minY + maxY) / 2) * Math.PI / 180);        // squeeze longitudes at this latitude
    const W = 1000, s = W / ((maxX - minX) * k), H = Math.round((maxY - minY) * s);
    const P = ([x, y]) => [((x - minX) * k * s).toFixed(1), ((maxY - y) * s).toFixed(1)];
    projected = {
      W, H,
      shapes: features.map(f => {
        const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
        let d = '', cx = 0, cy = 0, n = 0, best = 0;
        polys.forEach(poly => {
          poly.forEach(ring => { d += 'M' + ring.map(p => P(p).join(',')).join('L') + 'Z'; });
          // label at the centre of the biggest outline
          const ring = poly[0];
          if (ring.length > best) {
            best = ring.length; cx = 0; cy = 0; n = 0;
            ring.forEach(p => { const q = P(p); cx += +q[0]; cy += +q[1]; n++; });
          }
        });
        return { iso: f.id, d, cx: cx / n, cy: cy / n };
      }),
    };
    return projected;
  }

  function renderMap() {
    const ind = currentIndicator();
    state.indicator = ind.key;
    // chips
    $('indicatorChips').innerHTML = indicatorList().map(i =>
      `<button type="button" role="radio" aria-checked="${i.key === ind.key}" data-ind="${i.key}">${esc(L(i.label))}</button>`).join('');

    // big country number
    const cs = ind.key === 'temp' ? null : state.regions.country.indicators[ind.key];
    if (ind.key === 'temp') {
      const tk = state.weather.cities.find(c => c.iso === 'UZ-TK');
      $('countryValue').textContent = tk ? `${num(tk.temp)}°C` : '—';
      $('countryLabel').textContent = t('weatherNow', { city: L(tk && tk.city) });
    } else {
      $('countryValue').textContent = cs ? big(cs.value, ind.digits) : '—';
      $('countryLabel').textContent = cs ? t('countryLabel', { label: L(ind.label), unit: L(ind.unit), period: cs.period }) : t('noData');
    }

    // map
    const { W, H, shapes } = project();
    const values = state.regions.regions.map(r => valueOf(r, ind.key)).filter(v => v != null);
    const min = Math.min(...values), max = Math.max(...values);
    const stops = ind.key === 'temp' ? TEMP_STOPS : DATA_STOPS;
    // Tashkent city is tiny and extreme on density: use a log scale so other regions still differ
    const useLog = ind.key === 'density' && min > 0;
    const pos = v => useLog ? (Math.log(v) - Math.log(min)) / ((Math.log(max) - Math.log(min)) || 1) : (v - min) / ((max - min) || 1);
    const svg = $('map');
    svg.setAttribute('viewBox', `-10 -10 ${W + 20} ${H + 20}`);
    svg.innerHTML = shapes.map(sh => {
      const r = regionByIso(sh.iso);
      const v = r ? valueOf(r, ind.key) : null;
      const fill = v == null ? '#E3E8EE' : scale(stops, pos(v));
      return `<path d="${sh.d}" fill="${fill}" data-iso="${sh.iso}" tabindex="0" class="${sh.iso === state.selected ? 'selected' : ''}" aria-label="${esc(r ? L(r.names) : sh.iso)}"></path>`;
    }).join('') + shapes.filter(sh => sh.iso !== 'UZ-TK').map(sh => {
      const r = regionByIso(sh.iso);
      return `<text x="${sh.cx.toFixed(0)}" y="${sh.cy.toFixed(0)}" text-anchor="middle">${esc(r ? L(r.names) : '')}</text>`;
    }).join('');
    // the selected region on top so its outline is not hidden
    const sel = svg.querySelector('path.selected');
    if (sel) svg.insertBefore(sel, svg.querySelector('text'));

    $('legend').innerHTML = `<span>${big(min, ind.digits)}</span><span class="bar" style="background:linear-gradient(90deg,${stops.join(',')})"></span><span>${big(max, ind.digits)} ${esc(L(ind.unit))}</span>`;
  }

  function showTooltip(e) {
    const path = e.target.closest('path');
    const tip = $('tooltip');
    if (!path) { tip.hidden = true; return; }
    const r = regionByIso(path.dataset.iso);
    if (!r) return;
    const ind = currentIndicator();
    const box = $('map').parentElement.getBoundingClientRect();
    tip.innerHTML = `<strong>${esc(L(r.names))}</strong>${big(valueOf(r, ind.key), ind.digits)} ${esc(L(ind.unit))}`;
    tip.style.left = (e.clientX - box.left) + 'px';
    tip.style.top = (e.clientY - box.top) + 'px';
    tip.hidden = false;
  }

  function select(iso) {
    state.selected = state.selected === iso ? null : iso;
    renderMap(); renderPanel(); renderRanking();
  }

  // ---------- region panel ----------
  function renderPanel() {
    const panel = $('regionPanel');
    const r = state.selected && regionByIso(state.selected);
    if (!r) { panel.innerHTML = `<p class="hint">${esc(t('pickRegion'))}</p>`; destroy('panel'); return; }
    const w = state.weather && state.weather.cities.find(c => c.iso === r.iso);
    const stats = state.regions.indicators.map(ind => {
      const s = r.indicators[ind.key];
      if (!s) return `<div class="stat"><span class="name">${esc(L(ind.label))}</span><span class="value">${esc(t('noData'))}</span></div>`;
      const change = s.change != null && s.series && s.series.length > 1
        ? `<span class="change ${s.change >= 0 ? 'up' : 'down'}">${esc(t('vsPrev', { sign: s.change >= 0 ? '+' : '−', pct: pct(s.change), prev: s.series[s.series.length - 2].period }))}</span>` : '';
      return `<div class="stat"><span class="name">${esc(L(ind.label))}<br><small>${esc(L(ind.unit))}, ${esc(s.period)}</small></span><span class="value">${big(s.value, ind.digits)}</span>${change}</div>`;
    }).join('');
    const now = w ? `<div class="now"><span class="icon">${icon(w.code, w.isDay)}</span><span>${esc(t('weatherNow', { city: L(w.city) }))}: <strong>${num(w.temp)}°C</strong>, ${esc(wmoText(w.code))}</span></div>` : '';
    panel.innerHTML = `<h2>${esc(L(r.names))}</h2><p class="capital">${esc(t('capital', { city: L(r.capital) }))}</p>${stats}${now}
      <div class="chart-box"><canvas id="panelChart" aria-label="${esc(t('popTrend'))}"></canvas></div>`;
    const pop = r.indicators.population;
    if (pop && pop.series.length > 1) {
      line('panel', 'panelChart', pop.series.map(p => p.period), [{ label: t('popTrend'), data: pop.series.map(p => p.value), color: '#1E9AA0' }], true);
    }
  }

  // ---------- ranking ----------
  function renderRanking() {
    const ind = currentIndicator();
    $('rankingTitle').textContent = t('ranking', { label: L(ind.label).toLowerCase() });
    const list = state.regions.regions.map(r => ({ r, v: valueOf(r, ind.key) })).filter(x => x.v != null).sort((a, b) => b.v - a.v);
    const max = Math.max(...list.map(x => x.v), 0);
    const min = Math.min(...list.map(x => x.v), 0);
    const stops = ind.key === 'temp' ? TEMP_STOPS : DATA_STOPS;
    $('ranking').innerHTML = list.map(({ r, v }) => {
      const width = max > min ? Math.max(2, (v - Math.min(0, min)) / (max - Math.min(0, min)) * 100) : 100;
      return `<li data-iso="${r.iso}" class="${r.iso === state.selected ? 'selected' : ''}" tabindex="0">
        <span class="rname">${esc(L(r.names))}</span>
        <span class="track"><span class="fill" style="width:${width.toFixed(1)}%;background:${scale(stops, 0.35 + 0.65 * width / 100)}"></span></span>
        <span class="rvalue">${big(v, ind.digits)}</span></li>`;
    }).join('');
  }

  // ---------- compare ----------
  function renderCompare() {
    const opts = state.regions.regions.map(r => ({ iso: r.iso, name: L(r.names) })).sort((a, b) => a.name.localeCompare(b.name, LOCALE[state.lang]));
    for (const [id, val] of [['cmpA', state.cmpA], ['cmpB', state.cmpB]]) {
      $(id).innerHTML = opts.map(o => `<option value="${o.iso}" ${o.iso === val ? 'selected' : ''}>${esc(o.name)}</option>`).join('');
    }
    const A = regionByIso(state.cmpA), B = regionByIso(state.cmpB);
    if (!A || !B) return;
    const rows = state.regions.indicators.map(ind => {
      const a = A.indicators[ind.key], b = B.indicators[ind.key];
      const av = a ? a.value : null, bv = b ? b.value : null;
      const ratio = av && bv ? Math.max(av, bv) / Math.min(av, bv) : null;
      const note = ratio && ratio >= 1.05 ? `<span class="ratio">${esc(t('timesMore', { x: num(ratio, 1) }))}</span>` : '';
      return `<tr><td>${esc(L(ind.label))}<br><small>${esc(L(ind.unit))}</small></td>
        <td class="${av != null && bv != null && av > bv ? 'win' : ''}">${big(av, ind.digits)}${av > bv ? note : ''}</td>
        <td class="${av != null && bv != null && bv > av ? 'win' : ''}">${big(bv, ind.digits)}${bv > av ? note : ''}</td></tr>`;
    }).join('');
    $('cmpTable').innerHTML = `<thead><tr><th></th><th>${esc(L(A.names))}</th><th>${esc(L(B.names))}</th></tr></thead><tbody>${rows}</tbody>`;
    const pa = A.indicators.population, pb = B.indicators.population;
    if (pa && pb) {
      const periods = [...new Set([...pa.series, ...pb.series].map(p => p.period))].sort();
      const pick = (s) => periods.map(p => { const x = s.series.find(q => q.period === p); return x ? x.value : null; });
      line('cmp', 'cmpChart', periods, [
        { label: L(A.names), data: pick(pa), color: '#1F3F8F' },
        { label: L(B.names), data: pick(pb), color: '#E0A12E' },
      ]);
    }
  }

  // ---------- rates ----------
  function renderRates() {
    const R = state.rates;
    $('ratesDate').textContent = t('ratesDate', { date: dateText(R.date) }) + (R.stale ? ' ' + t('stale', { time: time(R.updated) }) : '');
    const card = r => {
      const up = r.diff >= 0;
      return `<div class="rate-card"><div class="rc-code">${esc(r.code)}</div><div class="rc-name">${esc(L(r.names))}</div>
        <div class="rc-value">${num(r.rate, 2)}</div>
        <div class="rc-unit">${esc(t('soums'))}${r.nominal !== 1 ? ' ' + esc(t('perUnits', { n: r.nominal })) : ''}
        <span class="${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${num(Math.abs(r.diff), 2)}</span></div></div>`;
    };
    const main = R.rates.filter(r => ['USD', 'EUR', 'RUB', 'CNY', 'GBP', 'KZT'].includes(r.code));
    $('rateCards').innerHTML = main.map(card).join('');

    // converter
    const sel = $('convCcy');
    sel.innerHTML = R.rates.map(r => `<option value="${r.code}" ${r.code === state.ccy ? 'selected' : ''}>${esc(r.code)} – ${esc(L(r.names))}</option>`).join('');
    convert();

    // table
    filterRates();
    renderHistory();
  }

  function convert() {
    const r = state.rates.rates.find(x => x.code === state.ccy);
    const amount = parseFloat($('convAmount').value) || 0;
    if (!r) return;
    $('convResult').textContent = `${num(amount, 2)} ${r.code} = ${num(amount * r.perUnit, 2)} ${t('soums')}`;
    $('convBack').textContent = `${num(amount, 2)} ${t('soums')} = ${num(amount / r.perUnit, 4)} ${r.code}`;
  }

  function filterRates() {
    const q = ($('rateSearch').value || '').trim().toLowerCase();
    const rows = state.rates.rates.filter(r => !q || r.code.toLowerCase().includes(q) || L(r.names).toLowerCase().includes(q) || (r.names.en || '').toLowerCase().includes(q));
    $('ratesTable').innerHTML = rows.map(r => `<tr><td class="code">${esc(r.code)}</td><td>${esc(L(r.names))}${r.nominal !== 1 ? ` <small>(${esc(t('perUnits', { n: r.nominal }))})</small>` : ''}</td>
      <td>${num(r.rate, 2)}</td><td class="${r.diff >= 0 ? 'up' : 'down'}">${r.diff >= 0 ? '+' : '−'}${num(Math.abs(r.diff), 2)}</td></tr>`).join('');
  }

  function renderHistory() {
    const h = state.rates.history || {};
    const days = Object.keys(h).sort().filter(d => h[d][state.ccy] != null);
    $('historyTitle').textContent = t('historyTitle', { code: state.ccy });
    $('historyNote').textContent = days.length < 2 ? t('historyEmpty', { n: days.length }) : t('historyNote');
    line('rate', 'rateChart', days.map(d => dateText(d)), [{ label: state.ccy, data: days.map(d => h[d][state.ccy]), color: '#1F3F8F' }]);
  }

  // ---------- weather ----------
  const WMO_GROUP = c => c === 0 ? 0 : c <= 1 ? 1 : c === 2 ? 2 : c === 3 ? 3 : c <= 48 ? 45 : c <= 57 ? 51 : c <= 65 ? 61 : c <= 67 ? 66 : c <= 75 ? 71 : c === 77 ? 77 : c <= 82 ? 80 : c <= 86 ? 85 : 95;
  function wmoText(code) { const m = t('wmo'); return m[WMO_GROUP(code)] || ''; }
  function icon(code, day = true) {
    const g = WMO_GROUP(code);
    return { 0: day ? '☀️' : '🌙', 1: day ? '🌤️' : '🌙', 2: '⛅', 3: '☁️', 45: '🌫️', 51: '🌦️', 61: '🌧️', 66: '🌧️', 71: '❄️', 77: '🌨️', 80: '🌦️', 85: '🌨️', 95: '⛈️' }[g] || '';
  }
  function renderWeather() {
    const W = state.weather;
    $('weatherUpdated').textContent = (W.stale ? t('stale', { time: time(W.updated) }) : t('updated', { time: time(W.updated) }));
    const dayName = (d, i) => i === 0 ? t('today') : i === 1 ? t('tomorrow') : new Date(d + 'T12:00:00').toLocaleDateString(LOCALE[state.lang], { weekday: 'short' });
    $('weatherGrid').innerHTML = W.cities.map(c => {
      const r = state.regions && regionByIso(c.iso);
      return `<article class="wcard">
        <div class="city">${esc(L(c.city))}</div><div class="region">${esc(r ? L(r.names) : '')}</div>
        <div class="main"><span class="icon" aria-hidden="true">${icon(c.code, c.isDay)}</span><span class="temp">${num(c.temp)}°</span><span class="desc">${esc(wmoText(c.code))}</span></div>
        <div class="facts">${esc(t('feels', { t: num(c.feels) }))}, ${esc(t('humidity', { h: num(c.humidity) }))}, ${esc(t('wind', { w: num(c.wind) }))}</div>
        <div class="days">${c.days.map((d, i) => `<div><b>${esc(dayName(d.date, i))}</b><span aria-hidden="true">${icon(d.code)}</span>${num(d.max)}° / ${num(d.min)}°</div>`).join('')}</div>
      </article>`;
    }).join('');
  }

  // ---------- charts ----------
  function destroy(name) { if (charts[name]) { charts[name].destroy(); delete charts[name]; } }
  function line(name, canvasId, labels, sets, small) {
    destroy(name);
    const canvas = $(canvasId);
    if (!canvas || typeof Chart === 'undefined') return;
    charts[name] = new Chart(canvas, {
      type: 'line',
      data: { labels, datasets: sets.map(s => ({ label: s.label, data: s.data, borderColor: s.color, backgroundColor: s.color + '22', fill: sets.length === 1, tension: 0.3, pointRadius: small ? 0 : 3, borderWidth: 2.5, spanGaps: true })) },
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
        plugins: { legend: { display: sets.length > 1 }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y >= 1e6 ? big(c.parsed.y) : num(c.parsed.y, 2)}` } } },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: small ? 4 : 10, color: '#5B6680' } },
          y: { grid: { color: '#E3E8EE' }, ticks: { color: '#5B6680', callback: v => Math.abs(v) >= 1e6 ? big(v) : num(v) } },
        },
      },
    });
  }

  // ---------- events ----------
  document.querySelector('.lang').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    state.lang = b.dataset.lang; localStorage.setItem('lang', state.lang); render();
  });
  document.querySelector('.tabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    state.tab = b.dataset.tab; history.replaceState(null, '', '#' + state.tab); render();
  });
  $('indicatorChips').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    state.indicator = b.dataset.ind; renderMap(); renderRanking();
  });
  const map = $('map');
  map.addEventListener('mousemove', showTooltip);
  map.addEventListener('mouseleave', () => { $('tooltip').hidden = true; });
  map.addEventListener('click', e => { const p = e.target.closest('path'); if (p) select(p.dataset.iso); });
  map.addEventListener('keydown', e => { const p = e.target.closest('path'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(p.dataset.iso); } });
  $('ranking').addEventListener('click', e => { const li = e.target.closest('li'); if (li) select(li.dataset.iso); });
  $('ranking').addEventListener('keydown', e => { const li = e.target.closest('li'); if (li && e.key === 'Enter') select(li.dataset.iso); });
  $('cmpA').addEventListener('change', e => { state.cmpA = e.target.value; renderCompare(); });
  $('cmpB').addEventListener('change', e => { state.cmpB = e.target.value; renderCompare(); });
  $('cmpSwap').addEventListener('click', () => { [state.cmpA, state.cmpB] = [state.cmpB, state.cmpA]; renderCompare(); });
  $('convAmount').addEventListener('input', convert);
  $('convCcy').addEventListener('change', e => { state.ccy = e.target.value; convert(); renderHistory(); });
  $('rateSearch').addEventListener('input', filterRates);

  if (!['map', 'compare', 'rates', 'weather'].includes(state.tab)) state.tab = 'map';
  load();
})();
