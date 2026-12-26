/** Reads a file of the site. The free host now and then answers 5xx for a single file, and a phone loses its signal for a moment: ask twice more, a little later each time, before giving up. */
export const get = async (url, options, waits = [400, 1500]) => {
  for (const wait of [...waits, null]) {
    try { const r = await fetch(url, options); if (r.status < 500 || wait === null) return r; } catch (e) { if (wait === null || e?.name === "AbortError") throw e; }
    await new Promise((ok) => setTimeout(ok, wait));
  }
};

/** The same patience for pictures, which the browser fetches itself, also for those added later (enlarged, revealed, library). `lost` is told of a picture that still does not come. */
export const pictures = (lost, waits = [400, 1500]) => {
  const tried = new WeakMap();
  const again = (img) => {
    const n = tried.get(img) ?? 0; if (!img.src || new URL(img.src).origin !== location.origin) return;
    if (n >= waits.length) return lost(img);
    tried.set(img, n + 1); setTimeout(() => { const u = new URL(img.src); u.searchParams.set("lan", n + 2); img.src = u.href; }, waits[n]);
  };
  document.addEventListener("error", (e) => { if (e.target instanceof HTMLImageElement) again(e.target); }, true);
  for (const i of document.images) if (i.complete && i.currentSrc && !i.naturalWidth) again(i); // failed before this script ran
};
