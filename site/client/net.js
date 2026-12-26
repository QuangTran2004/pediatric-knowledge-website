/** Reads a file of the site. The free host now and then answers 5xx for a single file, and a phone loses its signal for a moment: ask twice more, a little later each time, before giving up. */
export const get = async (url, options, waits = [400, 1500]) => {
  for (const wait of [...waits, null]) {
    try { const r = await fetch(url, options); if (r.status < 500 || wait === null) return r; } catch (e) { if (wait === null || e?.name === "AbortError") throw e; }
    await new Promise((ok) => setTimeout(ok, wait));
  }
};
