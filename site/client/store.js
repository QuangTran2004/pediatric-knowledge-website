// What this browser remembers for the reader: pages read, pages kept, colours, letter size, the last search. Nothing is sent anywhere.
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const clean = (xs) => (Array.isArray(xs) ? xs.filter((x) => x && typeof x.p === "string" && /^\/[a-z0-9/#-]*$/.test(x.p) && typeof x.t === "string").map((x) => ({ p: x.p, t: x.t.slice(0, 160) })) : []);
export const seen = () => clean(get("pk-da-xem", [])), saved = () => clean(get("pk-da-luu", []));
export const visit = (p, t) => put("pk-da-xem", [{ p, t }, ...seen().filter((x) => x.p !== p)].slice(0, 30));
export const isSaved = (p) => saved().some((x) => x.p === p);
/** Returns true when the page is kept after the call; null when the browser refuses to store. */
export const toggle = (p, t) => { const on = isSaved(p), xs = saved().filter((x) => x.p !== p); return put("pk-da-luu", on ? xs : [{ p, t }, ...xs].slice(0, 200)) ? !on : null; };
export const forget = (which) => put(which === "luu" ? "pk-da-luu" : "pk-da-xem", []);
export const theme = { get: () => { try { return localStorage.getItem("pk-nen"); } catch { return null; } }, set: (v) => { try { if (v) localStorage.setItem("pk-nen", v); else localStorage.removeItem("pk-nen"); } catch { /* kept for this page only */ } if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme; } };
export const size = { get: () => Number(document.documentElement.dataset.size ?? 1), set: (n) => { const v = Math.max(0, Math.min(4, n)); document.documentElement.dataset.size = v; try { localStorage.setItem("pk-co-chu", String(v)); } catch { /* kept for this page only */ } return v; } };
export const lastSearch = { get: () => { try { return JSON.parse(sessionStorage.getItem("pk-tim")); } catch { return null; } }, set: (v) => { try { sessionStorage.setItem("pk-tim", JSON.stringify(v)); } catch { /* the link back is only a convenience */ } } };
