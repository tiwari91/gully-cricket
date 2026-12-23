// Starts one short headless Chrome for the smoke test and for screenshots.
import { createRequire } from "node:module";
import { serve } from "../tools/serve.mjs";

export async function withPage(fn, { path = "/", port = 8880, width = 1280, height = 720, limit = 60000 } = {}) {
	const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)("playwright");
	const server = await serve(port);
	const browser = await chromium.launch({ channel: "chrome", args: [ "--use-angle=metal", "--mute-audio" ] });
	const timer = setTimeout(() => browser.close(), limit), errors = [];
	try {
		const page = await browser.newPage({ viewport: { width, height } });
		page.on("console", m => { if (m.type() === "error" || m.type() === "warning") { errors.push(m.text()); } });
		page.on("pageerror", e => errors.push(String(e.stack || e)));
		await page.goto(`http://127.0.0.1:${port}${path}`);
		await page.waitForFunction(() => window.__gully && window.__gully.app.frames.length > 3, null, { timeout: 20000 }).catch(() => errors.push("The game did not start."));
		return await fn(page, errors);
	} finally { clearTimeout(timer); await browser.close().catch(() => {}); server.close(); }
}
