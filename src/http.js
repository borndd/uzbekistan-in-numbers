// fetch() with a timeout and a clear error message (Node 18+ has fetch built in).

async function getJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'uzbekistan-in-numbers' } });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`timeout after ${timeoutMs} ms for ${url}`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { getJson };
