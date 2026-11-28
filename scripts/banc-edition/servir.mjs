// Banc d'essai du script d'édition (pas 3) : sert l'aperçu sous /site/apercu/ avec les en-têtes de l'atelier,
// et une page parente /cadre.html qui joue le module (même origine). node servir.mjs <aperçu> <port>
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const [r0, port = "4399"] = process.argv.slice(2); const racine = path.resolve(r0);
const prefixe = "/site/apercu/";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webp": "image/webp", ".jpg": "image/jpeg", ".avif": "image/avif", ".woff2": "font/woff2", ".woff": "font/woff", ".xml": "application/xml", ".txt": "text/plain", ".webmanifest": "application/manifest+json" };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; form-action 'none'; base-uri 'self'; object-src 'none'";
const cadre = (sandbox) => `<!doctype html><meta charset=utf-8><title>cadre</title>
<iframe id=f src="/site/apercu/" sandbox="${sandbox}" style="width:1200px;height:800px;border:0"></iframe>
<iframe id=intrus src="/intrus.html" style="width:10px;height:10px"></iframe>
<script>
window.journal = [];
const f = document.getElementById("f");
addEventListener("message", (e) => {
  if (e.source !== f.contentWindow) return;
  window.journal.push({ origine: e.origin, ...e.data });
  const m = e.data;
  if (m && m.type === "saisie") {
    const refuse = /€/.test(m.apres);
    setTimeout(() => f.contentWindow.postMessage({ source: "editeur-site", v: 1, type: "valeur", chemin: m.chemin, valeur: refuse ? m.avant : m.apres, refuse }, location.origin), 150);
  }
  if (m && m.type === "lien") f.src = "/site/apercu" + m.chemin;
});
</script>`;
const intrus = `<!doctype html><script>window.frappe = (msg) => parent.frames[0].postMessage(msg, location.origin);</script>`;
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); const p = decodeURIComponent(u.pathname);
  if (p === "/cadre.html") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(cadre(u.searchParams.get("sandbox") ?? "allow-scripts allow-same-origin")); }
  if (p === "/intrus.html") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(intrus); }
  if (!p.startsWith(prefixe)) { res.writeHead(404); return res.end(); }
  let f = path.join(racine, p.slice(prefixe.length)); if (!f.startsWith(path.resolve(racine))) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  const ext = path.extname(f);
  res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream", "Content-Security-Policy": CSP, "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" });
  fs.createReadStream(f).pipe(res);
}).listen(Number(port), "127.0.0.1", () => console.log(`banc sur http://127.0.0.1:${port}/cadre.html`));
