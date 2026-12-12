# Uzbekistan in Numbers

A website about Uzbekistan's 14 regions, built from **official open data**: population, density, GRP per person and city life on a coloured map; a side-by-side region comparison; Central Bank exchange rates with a converter; and live weather in every region centre. Available in **English, Uzbek and Russian**.

Built with **Node.js + Express** (backend with caching) and plain JavaScript, SVG and Chart.js (frontend). No API keys needed.

![Map](docs/map.png)

> Screenshots show the built-in **demo data** (made-up sample numbers for testing). Run `npm start` for the real numbers.

## Features

- **Map:** the regions coloured by population, population density, GRP per person, share living in cities, or temperature right now. Hover for a value, click a region for its card (latest numbers, change from the previous period, population trend, weather now), plus a ranking of all 14 regions.
- **Compare:** pick two regions and see every indicator side by side ("3.3× more"), with population over the years on one chart.
- **Exchange rates:** today's official Central Bank of Uzbekistan rates for 70+ currencies, a converter in both directions, a searchable table, and a chart that grows each day (see below).
- **Weather:** now and the next 3 days for all 14 region centres.
- **3 languages:** the interface in EN / UZ / RU; region and currency names come from the official data in all three.
- **Works offline after the first run:** every answer is saved to disk; if a service is down, the site shows the last saved data and says so.

| Compare | Exchange rates | Weather (Russian) |
|---|---|---|
| ![Compare](docs/compare.png) | ![Rates](docs/rates.png) | ![Weather](docs/weather-ru.png) |

## Data sources

| Data | Source | Refreshed |
|---|---|---|
| Population, urban population, density, GRP per person (by region) | [Statistics Agency of Uzbekistan](https://siat.stat.uz) open data (JSON per indicator) | every 12 h (the data itself changes yearly or quarterly) |
| Exchange rates | [Central Bank of Uzbekistan](https://cbu.uz) daily JSON feed | every hour |
| Weather | [Open-Meteo.com](https://open-meteo.com), free, no key, CC BY 4.0 | every 15 min |
| Region shapes | [amCharts geodata](https://github.com/amcharts/amcharts5) (free linkware licence, see `public/data/LICENSE-amcharts-geodata.md`) | — |

The Central Bank feed only has today's rates, so the server **saves each day's rates** to `data/history/rates.json`; the rate chart grows by one point per day the app runs.

## Run it

Requires **Node.js 18 or newer**.

```bash
npm install
npm start          # real data  ->  http://localhost:3000
npm run demo       # sample data, works without internet
npm test           # 10 tests (Node's built-in test runner)
```

## How it works

```
public/                 the website (index.html, css, js/app.js, js/i18n.js, data/ region shapes)
server.js               Express: /api/regions, /api/rates, /api/weather + static files
src/cache.js            memory + disk cache; falls back to the last saved data if a service is down
src/sources/stat.js     downloads each indicator, picks out the 14 regions + the country
src/sources/cbu.js      exchange rates + the saved daily history
src/sources/weather.js  one request for all 14 cities
src/regions.js          the regions: map codes, statistics codes, region centres
src/demo.js             sample data in the same format as the real services
test/                   unit tests and an API test
```

- **Regions are matched by name first**, then by statistics code, so a code change in the source can never show one region's numbers under another region's name.
- **The map is plain SVG**, projected from the GeoJSON in the browser (longitudes squeezed by the cosine of the latitude), with no map library.
- Population density uses a **log colour scale**, because Tashkent city is about 25 times denser than the next region and would wash out every other colour.
- **One failing indicator doesn't break the page:** each one is loaded separately and missing ones show "no data".

## Ideas for later

- More indicators: wages, births, unemployment by region.
- District-level data for each region.
- Deploy online (Render / Railway) with a daily job that saves exchange rates.

Made by **Diyorbek Ismoilov**.
