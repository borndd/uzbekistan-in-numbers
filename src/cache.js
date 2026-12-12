// A small cache so we don't ask the data services on every page load.
//   1. fresh value in memory or on disk  -> use it
//   2. otherwise load it from the service -> save it (memory + disk)
//   3. the service fails                  -> use the last saved value, marked "stale"
// Files go to data/cache/<key>.json, so the site still works offline after the first run.

const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'data', 'cache');
const memory = new Map();

function readDisk(key) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DIR, key + '.json'), 'utf8'));
  } catch {
    return null;
  }
}

function writeDisk(key, entry) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(path.join(DIR, key + '.json'), JSON.stringify(entry));
  } catch (e) {
    console.warn(`[cache] could not save ${key}: ${e.message}`);
  }
}

/**
 * @param {string} key     name of the cached item
 * @param {number} ttlMs   how long a value stays fresh
 * @param {() => Promise<any>} loader  fetches a new value
 * @returns {Promise<{value: any, updated: string, stale: boolean}>}
 */
async function cached(key, ttlMs, loader) {
  let entry = memory.get(key) || readDisk(key);
  if (entry && Date.now() - entry.time < ttlMs) {
    memory.set(key, entry);
    return { value: entry.value, updated: new Date(entry.time).toISOString(), stale: false };
  }
  try {
    const value = await loader();
    entry = { time: Date.now(), value };
    memory.set(key, entry);
    writeDisk(key, entry);
    return { value, updated: new Date(entry.time).toISOString(), stale: false };
  } catch (e) {
    console.warn(`[cache] ${key}: ${e.message}${entry ? ' - using saved data' : ''}`);
    if (entry) return { value: entry.value, updated: new Date(entry.time).toISOString(), stale: true };
    throw e;
  }
}

module.exports = { cached };
