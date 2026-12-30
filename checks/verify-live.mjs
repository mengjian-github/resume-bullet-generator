// Resume Bullet Generator — the site's own real-use gate, run by verify_live
// against the deployed site in Chromium and WebKit (SHIPSITE_BROWSER).
// Drives every control of both tools with the acceptance inputs, checks the
// visible answers, the .txt download's bytes, the share round trip, the
// prefilled sample + stale-on-edit contract, print, phone-width use without
// WebGPU, first-screen fit, overflow, console errors and failed requests.
import { chromium, webkit } from "playwright";

const BASE = (process.env.SHIPSITE_URL || "").replace(/\/$/, "");
if (!BASE) {
  console.error("SHIPSITE_URL is not set");
  process.exit(1);
}
const browserName = process.env.SHIPSITE_BROWSER === "webkit" ? "webkit" : "chromium";
const browser = await (browserName === "webkit" ? webkit : chromium).launch();

const controls = [];
const downloads = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
let shareOk = false;
let allOk = true;

function rec(name, ok, detail) {
  controls.push({ name, ok: !!ok, detail: String(detail).slice(0, 140) });
  if (!ok) allOk = false;
}
function watch(page) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const t = msg.text();
    if (t.includes("[Report Only]") || t.includes("report-only mode")) return;
    consoleErrors.push(t.slice(0, 200));
  });
  page.on("requestfailed", (req) => {
    if (req.url().startsWith(BASE)) failedRequests.push(`failed ${req.url().slice(0, 120)}`);
  });
  page.on("response", (res) => {
    if (res.url().startsWith(BASE) && res.status() >= 400) failedRequests.push(`${res.status()} ${res.url().slice(0, 120)}`);
  });
}
async function measureOverflow(page, route) {
  const m = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }));
  if (m.scroll > m.inner + 1) overflow.push(`${route}: ${m.scroll}>${m.inner}`);
}
const state = (page) =>
  page.evaluate(() => document.querySelector('[data-capability="resume-bullet-generator"]')?.getAttribute("data-state"));
// Wait until a real (non-stale) result of 3 bullets is on screen.
async function waitResult(page, opts = {}) {
  await page.waitForFunction(
    (o) => {
      const root = document.querySelector('[data-capability="resume-bullet-generator"]');
      const lis = document.querySelectorAll('[data-tool-output="bullets"] li');
      const stale = !!document.querySelector(".rbg-bullet-list.rbg-stale");
      if (!(root?.getAttribute("data-state") === "result" && lis.length === 3 && !stale)) return false;
      const first = lis[0].textContent || "";
      if (o.notText && new RegExp(o.notText).test(first)) return false;
      if (o.hasText && !first.includes(o.hasText)) return false;
      return true;
    },
    opts,
    { timeout: 15000 },
  );
}

const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
watch(page);

// ---------- home: bullet generator ----------
await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
rec("tool visible on load", await page.locator('[data-tool-input="task"]').isVisible(), "task field");
rec("primary visible on load", await page.locator("[data-primary-action]").isVisible(), "generate button");

// Prefilled sample: the sales example AND the three bullets it really produced.
await page.waitForSelector('[data-tool-output="bullets"] li');
const openCount = await page.locator('[data-tool-output="bullets"] li').count();
const openRole = await page.inputValue('[data-tool-input="role"]');
const noteVisible = await page.locator("[data-sample-note]").isVisible();
const openReady = (await page.getAttribute("[data-primary-action]", "aria-disabled")) === "false";
rec("sample output on open", openCount === 3 && openRole === "Sales Associate" && noteVisible && openReady, `${openCount} li, role=${openRole}, note=${noteVisible}, ready=${openReady}`);

// First keystroke wipes the whole sample; the old bullets stay but go stale.
await page.fill('[data-tool-input="task"]', "X");
const roleAfter = await page.inputValue('[data-tool-input="role"]');
const methodAfter = await page.inputValue('[data-tool-input="method"]');
rec("first keystroke clears sample", roleAfter === "" && methodAfter === "", `role="${roleAfter}" method="${methodAfter}"`);
const staleCount = await page.locator('[data-tool-output="bullets"] li').count();
const staleClass = await page.locator(".rbg-bullet-list.rbg-stale").count();
const staleNote = await page.locator("[data-stale-note]").isVisible();
const copyAllDisabled = await page.locator("[data-copy-all]").isDisabled();
const exportDisabled = await page.locator("[data-export-txt]").isDisabled();
const printDisabled = await page.locator("[data-print]").isDisabled();
rec("stale bullets marked + excluded", staleCount === 3 && staleClass === 1 && staleNote && copyAllDisabled && exportDisabled && printDisabled, `li=${staleCount} staleClass=${staleClass} note=${staleNote} copyAll=${copyAllDisabled} export=${exportDisabled} print=${printDisabled}`);

// Not-ready primary keeps its shape, names what is missing, press points at the field.
const ariaDisabled = await page.getAttribute("[data-primary-action]", "aria-disabled");
const label = (await page.textContent("[data-primary-action]")).trim();
rec("not-ready state", ariaDisabled === "true" && /Add role, task and method/.test(label), label);
await page.locator("[data-primary-action]").click();
const focused = await page.evaluate(() => document.activeElement?.id);
rec("not-ready press focuses first empty field", focused === "rbg-role", `focused=${focused}`);

// Refill with the exact sample values -> stale clears (same input as the run).
await page.fill('[data-tool-input="role"]', "Sales Associate");
await page.fill('[data-tool-input="task"]', "Grew monthly recurring revenue across a 60-account territory");
await page.fill('[data-tool-input="method"]', "Running weekly account reviews and a referral ask after each resolved support ticket");
await page.fill('[data-tool-input="result"]', "Grew monthly recurring revenue from $18k to $31k");
await page.fill('[data-tool-input="metric"]', "$18k to $31k");
await page.selectOption('[data-tool-input="tense"]', "past");
const staleCleared = (await page.locator(".rbg-bullet-list.rbg-stale").count()) === 0 && !(await page.locator("[data-copy-all]").isDisabled());
rec("editing back to run input clears stale", staleCleared, `staleClass gone + copyAll enabled`);

await page.locator("[data-primary-action]").click();
await waitResult(page);
const bullets = await page.locator('[data-tool-output="bullets"] li').allTextContents();
rec("3 bullets generated", bullets.length === 3, `${bullets.length} li`);
rec("metric-forward leads with the number", /\$18k to \$31k/.test(bullets[0] || ""), (bullets[0] || "").slice(0, 60));
const flagCount = await page.locator(".rbg-verb-flag").count();
rec("verb flagged in each line", flagCount >= 3, `${flagCount} flags`);
rec("no placeholder tokens", !bullets.some((b) => /\{[a-z]+\}/.test(b)), "checked");

// Present-tense regenerate: same input, different tense, verb changes.
await page.selectOption('[data-tool-input="tense"]', "present");
await page.locator("[data-primary-action]").click();
await waitResult(page, { notText: "\\bGrew\\b" });
const presentBullets = await page.locator('[data-tool-output="bullets"] li').allTextContents();
rec("present tense regenerates", presentBullets.length === 3 && !/^Grew\b/.test(presentBullets[0] || ""), (presentBullets[0] || "").slice(0, 50));

// Pin toggles on and off (aria-pressed), tray follows.
await page.locator('[data-pin="0"]').click();
const pinOn = await page.getAttribute('[data-pin="0"]', "aria-pressed");
const trayOn = await page.locator('[data-pinned-tray] li').count();
await page.locator('[data-pin="0"]').click();
const pinOff = await page.getAttribute('[data-pin="0"]', "aria-pressed");
const trayOff = await page.locator('[data-pinned-tray] li').count();
rec("pin toggles", pinOn === "true" && trayOn === 1 && pinOff === "false" && trayOff === 0, `on=${pinOn}/${trayOn} off=${pinOff}/${trayOff}`);

// Copy answers visibly (the button's own label flips to Copied).
await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
await page.locator('[data-copy="0"]').click();
await page.waitForTimeout(300);
const copyFeedback = (await page.textContent('[data-copy="0"]')) || "";
rec("copy feedback", /Copied|Copy failed/.test(copyFeedback), copyFeedback.trim().slice(0, 40));

// Delete removes one line.
await page.locator('[data-delete="0"]').click();
const afterDelete = await page.locator('[data-tool-output="bullets"] li').count();
rec("delete removes a bullet", afterDelete === 2, `${afterDelete} li`);

// Copy all + export .txt: real bytes, real content.
await page.locator("[data-copy-all]").click();
const dlPromise = page.waitForEvent("download", { timeout: 10000 });
await page.locator("[data-export-txt]").click();
const dl = await dlPromise;
const path = await dl.path();
let bytes = 0;
let head = "";
if (path) {
  const fs = await import("node:fs");
  const buf = fs.readFileSync(path);
  bytes = buf.length;
  head = buf.subarray(0, 40).toString("utf8");
}
const nameOk = /\.txt$/.test(dl.suggestedFilename());
downloads.push({ name: "txt", ok: nameOk && bytes > 40 && head.startsWith("•"), type: "text/plain", bytes });
if (!(nameOk && bytes > 40 && head.startsWith("•"))) allOk = false;

// First-screen fit at 1440x900 with a live result: inputs, primary, result,
// its per-line controls and the export all inside the first screen.
const fit = await page.evaluate(() => {
  const sel = [
    '[data-tool-input="role"]',
    '[data-tool-input="task"]',
    "[data-primary-action]",
    '[data-tool-output="bullets"]',
    '[data-pin="0"]',
    '[data-copy="0"]',
    "[data-export-txt]",
  ];
  const out = [];
  for (const s of sel) {
    const el = document.querySelector(s);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    out.push({ s, bottom: Math.round(r.bottom), vh: window.innerHeight });
  }
  return out;
});
const fitBad = fit.filter((f) => f.bottom > f.vh + 2);
rec("tool loop inside first screen", fitBad.length === 0, fitBad.length ? JSON.stringify(fitBad) : `${fit.length} elements within ${fit[0]?.vh}px`);

// Print: wired (window.print called) and the print stylesheet keeps only the bullets.
await page.evaluate(() => {
  window.__printed = false;
  window.print = () => {
    window.__printed = true;
  };
});
await page.locator("[data-print]").click();
const printed = await page.evaluate(() => window.__printed);
rec("print button wired", printed === true, `window.print called=${printed}`);
await page.emulateMedia({ media: "print" });
const printVis = await page.evaluate(() => {
  const vis = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  };
  return {
    bullets: vis(document.querySelector(".rbg-bullet-list")),
    header: vis(document.querySelector("header")),
    actions: vis(document.querySelector(".rbg-sheet-actions")),
  };
});
await page.emulateMedia({ media: null });
rec("print stylesheet isolates bullets", printVis.bullets && !printVis.header && !printVis.actions, JSON.stringify(printVis));

// One-click samples re-run the tool with a real example.
await page.locator('[data-shipsite-sample="sales"]').click();
await waitResult(page, { hasText: "$18k to $31k" });
const sampleBullets = await page.locator('[data-tool-output="bullets"] li').allTextContents();
rec("sales sample runs", sampleBullets.length === 3 && /\$18k to \$31k/.test(sampleBullets[0] || ""), (sampleBullets[0] || "").slice(0, 50));

// Clear resets everything, including the result, and shows the empty-state line.
await page.locator(".rbg-secondary").click();
const clearedState = await state(page);
const clearedRole = await page.inputValue('[data-tool-input="role"]');
const clearedCount = await page.locator('[data-tool-output="bullets"] li').count();
const emptyNote = await page.locator(".rbg-tool-note").isVisible().catch(() => false);
rec("clear resets tool", clearedState === "idle" && clearedRole === "" && clearedCount === 0 && emptyNote, `state=${clearedState} li=${clearedCount} emptyNote=${emptyNote}`);

// Missing-required-field error state.
await page.locator("[data-primary-action]").click();
const errShown = await page.locator('[data-error="blank_required"]').isVisible();
rec("required-field error shown", errShown && (await state(page)) === "error", `error=${errShown}`);
await measureOverflow(page, "/");

// Share round trip: verb link restores the task in a fresh page, no stale sample.
const share = await context.newPage();
watch(share);
await share.goto(`${BASE}/?verb=Resolved`, { waitUntil: "networkidle" });
const shareTask = await share.inputValue('[data-tool-input="task"]');
const shareCount = await share.locator('[data-tool-output="bullets"] li').count();
shareOk = shareTask === "Resolved" && shareCount === 0;
rec("share link restores verb", shareOk, `task="${shareTask}" li=${shareCount}`);
await share.close();

// ---------- action verbs: verb finder ----------
await page.goto(`${BASE}/action-verbs/`, { waitUntil: "networkidle" });
rec("verb finder visible", await page.locator('[data-tool-input="category"]').isVisible(), "category select");
await page.selectOption('[data-tool-input="category"]', "solved");
await page.selectOption('[data-tool-input="tense"]', "past");
await page.waitForSelector('[data-verb="Resolved"]');
const resolvedRow = page.locator('[data-verb="Resolved"]');
rec("solved category lists Resolved", (await resolvedRow.count()) === 1, "row present");
const useLink = resolvedRow.locator("a");
const href = await useLink.getAttribute("href");
rec("Use link carries the verb", href === "/?verb=Resolved", String(href));
await page.fill('[data-tool-input="search"]', "resol");
const rowCount = await page.locator("[data-verb]").count();
rec("search filters rows", rowCount === 1, `${rowCount} rows`);
await page.fill('[data-tool-input="search"]', "zzzznothing");
const emptyShown = await page.locator("[data-verbs-empty]").isVisible();
rec("empty search state", emptyShown, "no-match message");
await page.fill('[data-tool-input="search"]', "");
await page.selectOption('[data-tool-input="category"]', "all");
const allCount = await page.locator("[data-verb]").count();
rec("all categories list", allCount >= 80, `${allCount} verbs`);
await measureOverflow(page, "/action-verbs/");

// ---------- every other route: overflow + load ----------
for (const route of ["/how-to-write-resume-bullets/", "/pricing/", "/refund/", "/contact/", "/methodology/", "/privacy/", "/terms/", "/cookies/"]) {
  await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
  const h1 = await page.locator("h1").count();
  rec(`route ${route} renders`, h1 === 1, `h1=${h1}`);
  await measureOverflow(page, route);
}

// ---------- contact form ----------
await page.goto(`${BASE}/contact/`, { waitUntil: "networkidle" });
const form = page.locator("form[data-shipsite-contact]");
rec("contact form present", (await form.count()) === 1, "data-shipsite-contact");
await form.locator('input[name="email"]').fill("verify@example.com");
await form.locator('textarea[name="message"]').fill("Real-use verification message from the site's own check.");
await form.locator('button[type="submit"]').click();
await page.waitForFunction(() => {
  const el = document.querySelector("[data-shipsite-status]");
  return el && el.textContent.trim().length > 0;
}, { timeout: 15000 });
const status = (await page.textContent("[data-shipsite-status]")).trim();
rec("contact form answers", /stored|saved|sent|thank|received|error|failed|try again/i.test(status), status.slice(0, 80));

// ---------- pricing: sales stay closed, no checkout ----------
await page.goto(`${BASE}/pricing/`, { waitUntil: "networkidle" });
const checkoutCount = await page.locator("[data-shipsite-checkout]").count();
rec("no checkout while sales closed", checkoutCount === 0, `${checkoutCount} checkout controls`);

// ---------- phone: the core job without WebGPU ----------
if (browserName === "chromium") {
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const ppage = await phone.newPage();
  await ppage.addInitScript(() => {
    delete Navigator.prototype.gpu;
  });
  watch(ppage);
  await ppage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const toolTop = await ppage.evaluate(() => {
    const el = document.querySelector('[data-tool-input="role"]');
    return el ? el.getBoundingClientRect().top : 99999;
  });
  rec("phone: tool on first screen", toolTop < 844, `role field top=${Math.round(toolTop)}`);
  await ppage.fill('[data-tool-input="role"]', "Customer Service Representative");
  await ppage.fill('[data-tool-input="task"]', "Resolving billing and account tickets");
  await ppage.fill('[data-tool-input="method"]', "Answering chats and calls");
  await ppage.locator("[data-primary-action]").click();
  await ppage.waitForFunction(
    () => {
      const root = document.querySelector('[data-capability="resume-bullet-generator"]');
      const li = document.querySelector('[data-tool-output="bullets"] li');
      return root?.getAttribute("data-state") === "result" && li && /Resolving/.test(li.textContent) && !document.querySelector(".rbg-bullet-list.rbg-stale");
    },
    { timeout: 15000 },
  );
  const pbullets = await ppage.locator('[data-tool-output="bullets"] li').allTextContents();
  rec("phone: runs without WebGPU", pbullets.length === 3 && /Resolving/.test(pbullets[0] || "") && !/\$|%/.test(pbullets[0] || ""), (pbullets[0] || "").slice(0, 50));
  const pOverflow = await ppage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (pOverflow > 1) overflow.push(`/:phone ${pOverflow}px`);
  await phone.close();
}

await context.close();
await browser.close();

const uniqueErrors = [...new Set(consoleErrors)];
const uniqueFailed = [...new Set(failedRequests)];
if (overflow.length || uniqueErrors.length || uniqueFailed.length || !shareOk) allOk = false;
console.log(
  `VERIFY_LIVE ${JSON.stringify({
    controls,
    downloads,
    share: { ok: shareOk },
    overflow,
    consoleErrors: uniqueErrors,
    failedRequests: uniqueFailed,
  })}`,
);
process.exit(allOk ? 0 : 1);
