// One headless Chrome for a test or for pictures, on a free port. tools/check.mjs starts one Chrome for all tests
// and gives its address in CHROME_AT; then each test only opens a page of its own.
import { createRequire } from "node:module";
import { serve } from "../tools/serve.mjs";

const chrome = () => createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)("playwright").chromium, HOW = { channel: "chrome", args: [ "--use-angle=metal", "--mute-audio" ] };
// Chrome sometimes does not close: do not wait for it forever.
export const shut = b => Promise.race([ b.close().catch(() => {}), new Promise(done => { setTimeout(done, 4000); }) ]);
export const shared = () => chrome().launchServer(HOW);
export async function withPage(fn, { path = "/", port = 0, width = 1280, height = 720, limit = 60000 } = {}) {
	const server = await serve(port), free = server.address().port, at = process.env.CHROME_AT, browser = at ? await chrome().connect(at) : await chrome().launch(HOW), errors = [];
	const timer = setTimeout(() => shut(browser), limit);
	try {
		const page = await browser.newPage({ viewport: { width, height } });
		page.on("console", m => { if (m.type() === "error" || m.type() === "warning") { errors.push(m.text()); } });
		page.on("pageerror", e => errors.push(String(e.stack || e)));
		page.home = `http://127.0.0.1:${free}`;
		await page.goto(page.home + path);
		await page.waitForFunction(() => window.__gully && window.__gully.app.frames.length > 3, null, { timeout: 20000 }).catch(() => errors.push("The game did not start."));
		return await fn(page, errors);
	} finally { clearTimeout(timer); await shut(browser); server.close(); server.closeAllConnections(); }
}
