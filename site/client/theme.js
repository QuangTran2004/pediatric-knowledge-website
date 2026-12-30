// Loaded in the head, before anything is drawn. Settings stay in this browser.
try { var d = document.documentElement, t = localStorage.getItem("pk-nen"), c = localStorage.getItem("pk-co-chu"); if (t === "sang" || t === "toi") d.dataset.theme = t; if (/^[0-4]$/.test(c || "")) d.dataset.size = c; } catch { /* no storage: the system setting holds */ }
// Long lists fold on a phone before the first paint. When the script that opens them does not start, they are shown in full.
document.documentElement.classList.add("folds"); setTimeout(function () { if (!document.documentElement.dataset.app) document.documentElement.classList.remove("folds"); }, 4000);
