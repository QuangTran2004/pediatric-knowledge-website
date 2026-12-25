// A plain file server for looking at dist/ on this computer. Usage: node scripts/serve.mjs [thư mục] [cổng]; BASE_PATH as in the build.
import { createReadStream, existsSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { createGzip } from "node:zlib";

const root = path.resolve(process.argv[2] ?? "dist"), port = Number(process.argv[3] ?? 4300), base = (process.env.BASE_PATH ?? "").replace(/\/$/, "");
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8" };
http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (!p.startsWith(base)) { r.writeHead(404).end(); return; }
  let f = path.join(root, p.slice(base.length)); if (!f.startsWith(root)) { r.writeHead(403).end(); return; }
  if (existsSync(f) && statSync(f).isDirectory()) { if (!p.endsWith("/")) { r.writeHead(301, { Location: `${p}/` }).end(); return; } f = path.join(f, "index.html"); }
  const ok = existsSync(f); if (!ok) f = path.join(root, "404.html"); const t = path.extname(f), zip = /gzip/.test(q.headers["accept-encoding"] ?? "") && [".html", ".js", ".css", ".json", ".svg", ".xml", ".txt"].includes(t);
  r.writeHead(ok ? 200 : 404, { "Content-Type": TYPE[t] ?? "application/octet-stream", "Cache-Control": "max-age=600", ...(zip ? { "Content-Encoding": "gzip" } : {}) }); const s = createReadStream(f); if (zip) s.pipe(createGzip()).pipe(r); else s.pipe(r);
}).listen(port, () => console.log(`http://localhost:${port}${base}/`));
