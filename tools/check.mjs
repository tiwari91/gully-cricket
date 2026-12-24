// All tests, as many as possible at the same time, with one Chrome for all of them.
//   node tools/check.mjs         everything
//   node tools/check.mjs rules   only the tests without a browser: a few seconds, for every small change
// A test that needs more than 100 s is stopped and counts as failed.
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { shared, shut } from "../tests/browser.mjs";

const began = Date.now(), PARTS = 5, secs = t => ((Date.now() - t) / 1000).toFixed(1), env = { ...process.env };
const run = cmd => new Promise(done => {
	const t = Date.now(), p = spawn(process.execPath, cmd, { env }); let text = "";
	const stop = setTimeout(() => { text += "\nstopped after 100 s"; p.kill("SIGTERM"); }, 100000);
	p.stdout.on("data", d => { text += d; }); p.stderr.on("data", d => { text += d; });
	p.on("close", (code, signal) => { clearTimeout(stop); code ??= signal; console.log(`${code ? "FAILED" : "ok    "} ${secs(t).padStart(5)} s  ${cmd.join(" ")}`); if (code) { console.log(text.split("\n").filter(l => !l.startsWith("ok ")).join("\n").slice(-3000)); } done(code); });
});
const files = readdirSync("tests"), rules = files.filter(f => f.endsWith(".test.mjs")).flatMap(f => f === "sim.test.mjs" ? Array.from({ length: PARTS }, (_, i) => [ `tests/${f}`, `${i + 1}/${PARTS}` ]) : [ [ `tests/${f}` ] ]);
const codes = rules.map(run);
if (!process.argv.includes("rules")) {
	const chrome = await shared(); env.CHROME_AT = chrome.wsEndpoint();
	// How fast pictures are drawn is measured first, while no other page is open.
	codes.push(await run([ "tests/frames.mjs" ]));
	codes.push(...await Promise.all(files.filter(f => f.endsWith(".mjs") && !f.endsWith(".test.mjs") && f !== "browser.mjs" && f !== "frames.mjs").map(f => run([ `tests/${f}` ]))));
	await shut(chrome);
}
const bad = (await Promise.all(codes)).filter(Boolean).length;
console.log(`${bad ? `${bad} FAILED` : "All tests passed"} in ${secs(began)} s`); process.exit(bad ? 1 : 0);
