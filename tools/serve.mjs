// A tiny static server, only because browsers do not load modules from file://.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript", ".css": "text/css; charset=utf-8", ".json": "application/json", ".glb": "model/gltf-binary", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
export function serve(port = 8877) {
	const s = createServer(async (q, r) => {
		try {
			let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) { p += "index.html"; }
			const f = normalize(join(root, p)); if (!f.startsWith(root) || f.includes("/.git")) { throw new Error("no"); }
			const d = await readFile(f); r.writeHead(200, { "content-type": types[extname(f)] || "application/octet-stream", "cache-control": "no-cache" }); r.end(d);
		} catch { r.writeHead(404); r.end("Not found"); }
	});
	return new Promise((ok, no) => { s.on("error", no); s.listen(port, "127.0.0.1", () => ok(s)); });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const port = Number(process.env.PORT || 8877);
	serve(port).then(() => console.log(`Gully Cricket: http://localhost:${port}`), e => { console.error(e.code === "EADDRINUSE" ? `Port ${port} is busy. Try: PORT=8878 npm start` : e.message); process.exit(1); });
}
