// The 14 regions of Uzbekistan.
//   iso    - code used by the map file (amCharts geodata, ISO 3166-2)
//   soato  - code used by the Statistics Agency (siat.stat.uz)
//   match  - a word from the English name, used if the code ever changes
//   capital - the region's centre, used for the weather
//   names  - shown if the statistics service is not reachable (it also sends names in 3 languages)

const REGIONS = [
  { iso: 'UZ-QR', soato: '1735', match: 'karakalpak', names: { en: 'Karakalpakstan', uz: 'Qoraqalpog‘iston', ru: 'Каракалпакстан' },
    capital: { en: 'Nukus', uz: 'Nukus', ru: 'Нукус', lat: 42.46, lon: 59.60 } },
  { iso: 'UZ-XO', soato: '1733', match: 'khorezm', names: { en: 'Khorezm', uz: 'Xorazm', ru: 'Хорезм' },
    capital: { en: 'Urgench', uz: 'Urganch', ru: 'Ургенч', lat: 41.55, lon: 60.63 } },
  { iso: 'UZ-NW', soato: '1712', match: 'navoi', names: { en: 'Navoi', uz: 'Navoiy', ru: 'Навои' },
    capital: { en: 'Navoi', uz: 'Navoiy', ru: 'Навои', lat: 40.10, lon: 65.38 } },
  { iso: 'UZ-BU', soato: '1706', match: 'bukhara', names: { en: 'Bukhara', uz: 'Buxoro', ru: 'Бухара' },
    capital: { en: 'Bukhara', uz: 'Buxoro', ru: 'Бухара', lat: 39.77, lon: 64.42 } },
  { iso: 'UZ-QA', soato: '1710', match: 'kashkadarya', names: { en: 'Kashkadarya', uz: 'Qashqadaryo', ru: 'Кашкадарья' },
    capital: { en: 'Karshi', uz: 'Qarshi', ru: 'Карши', lat: 38.86, lon: 65.79 } },
  { iso: 'UZ-SU', soato: '1722', match: 'surkhandarya', names: { en: 'Surkhandarya', uz: 'Surxondaryo', ru: 'Сурхандарья' },
    capital: { en: 'Termez', uz: 'Termiz', ru: 'Термез', lat: 37.22, lon: 67.28 } },
  { iso: 'UZ-SA', soato: '1718', match: 'samarkand', names: { en: 'Samarkand', uz: 'Samarqand', ru: 'Самарканд' },
    capital: { en: 'Samarkand', uz: 'Samarqand', ru: 'Самарканд', lat: 39.65, lon: 66.96 } },
  { iso: 'UZ-JI', soato: '1708', match: 'jizzakh', names: { en: 'Jizzakh', uz: 'Jizzax', ru: 'Джизак' },
    capital: { en: 'Jizzakh', uz: 'Jizzax', ru: 'Джизак', lat: 40.12, lon: 67.84 } },
  { iso: 'UZ-SI', soato: '1724', match: 'syrdarya', names: { en: 'Syrdarya', uz: 'Sirdaryo', ru: 'Сырдарья' },
    capital: { en: 'Gulistan', uz: 'Guliston', ru: 'Гулистан', lat: 40.49, lon: 68.78 } },
  { iso: 'UZ-TO', soato: '1727', match: 'tashkent region', names: { en: 'Tashkent region', uz: 'Toshkent viloyati', ru: 'Ташкентская область' },
    capital: { en: 'Nurafshon', uz: 'Nurafshon', ru: 'Нурафшан', lat: 41.04, lon: 69.36 } },
  { iso: 'UZ-TK', soato: '1726', match: 'tashkent city', names: { en: 'Tashkent city', uz: 'Toshkent shahri', ru: 'город Ташкент' },
    capital: { en: 'Tashkent', uz: 'Toshkent', ru: 'Ташкент', lat: 41.31, lon: 69.28 } },
  { iso: 'UZ-NG', soato: '1714', match: 'namangan', names: { en: 'Namangan', uz: 'Namangan', ru: 'Наманган' },
    capital: { en: 'Namangan', uz: 'Namangan', ru: 'Наманган', lat: 41.00, lon: 71.67 } },
  { iso: 'UZ-AN', soato: '1703', match: 'andijan', names: { en: 'Andijan', uz: 'Andijon', ru: 'Андижан' },
    capital: { en: 'Andijan', uz: 'Andijon', ru: 'Андижан', lat: 40.78, lon: 72.34 } },
  { iso: 'UZ-FA', soato: '1730', match: 'fergana', names: { en: 'Fergana', uz: 'Farg‘ona', ru: 'Фергана' },
    capital: { en: 'Fergana', uz: 'Farg‘ona', ru: 'Фергана', lat: 40.39, lon: 71.78 } },
];

const COUNTRY_SOATO = '1700';

module.exports = { REGIONS, COUNTRY_SOATO };
