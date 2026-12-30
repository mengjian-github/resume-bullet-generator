// Independent measurement of the tools' computed answers on the deployed site.
// Runs a matrix of real inputs through the bullet generator and the verb
// library and asserts bounds a visitor would notice if broken. Prints MEASURE
// lines; exits 0 only when every measurement is within bounds.
import { chromium } from "playwright";

const BASE = (process.env.SHIPSITE_URL || "").replace(/\/$/, "");
if (!BASE) { console.error("SHIPSITE_URL not set"); process.exit(1); }
const measures = [];
function measure(name, ok, value, unit, detail) {
  measures.push({ name, ok: !!ok, value, unit, detail });
  console.log("MEASURE " + JSON.stringify({ name, ok: !!ok, value, unit, detail }));
}
const BANNED = /responsible for|duties included|helped with|worked on/i;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function runBullet(input) {
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.fill('[data-tool-input="role"]', input.role);
  await page.selectOption('[data-tool-input="tense"]', input.tense);
  await page.fill('[data-tool-input="task"]', input.task);
  await page.fill('[data-tool-input="method"]', input.method || "");
  await page.fill('[data-tool-input="result"]', input.result || "");
  await page.fill('[data-tool-input="metric"]', input.metric || "");
  await page.locator("[data-primary-action]").click();
  await page.waitForSelector('[data-tool-output="bullets"] li', { timeout: 8000 });
  return page.locator('[data-tool-output="bullets"] li').allTextContents();
}

const cases = [
  { id: "metric-past", role: "Sales Associate", tense: "past", task: "Grew monthly recurring revenue across a 60-account territory", method: "Running weekly account reviews and a referral ask after each resolved support ticket", result: "Grew monthly recurring revenue from $18k to $31k", metric: "$18k to $31k" },
  { id: "no-metric", role: "Customer Support Representative", tense: "past", task: "Resolved billing and login tickets", method: "triaging the queue each morning and writing a shared reply library for the five most common issues", result: "", metric: "" },
  { id: "present", role: "Software Engineer", tense: "present", task: "Ship the checkout service", method: "a weekly release train and automated rollback checks", result: "cut failed deploys by half", metric: "" },
  { id: "duty-led", role: "Office Manager", tense: "past", task: "Managed the front desk", method: "a shared calendar and a vendor checklist", result: "", metric: "" },
  { id: "weak-verb", role: "Marketing Coordinator", tense: "past", task: "Helped with the newsletter", method: "a weekly editorial calendar", result: "grew open rate from 22% to 31%", metric: "22% to 31%" },
  { id: "led-team", role: "Engineering Manager", tense: "past", task: "Led a team of six engineers", method: "weekly one-on-ones and a shared on-call rotation", result: "shipped the payments rewrite a month early", metric: "" },
];

let maxLen = 0;
for (const c of cases) {
  const b = await runBullet(c);
  measure(`bullet count ${c.id}`, b.length === 3, b.length, "bullets", "expected 3");
  const longest = Math.max(...b.map((x) => x.length));
  maxLen = Math.max(maxLen, longest);
  measure(`bullet length ${c.id}`, longest <= 220, longest, "chars", "bounds 1..220");
  measure(`no banned phrases ${c.id}`, !b.some((x) => BANNED.test(x)), b.filter((x) => BANNED.test(x)).length, "hits", "expected 0");
  if (c.metric) {
    const token = c.metric.replace(/\s+/g, " ");
    measure(`metric present ${c.id}`, b[0].includes(token), b[0].includes(token) ? 1 : 0, "bool", `first bullet carries "${token}"`);
  }
  if (c.tense === "present") {
    measure(`present tense ${c.id}`, !b.some((x) => /\b(Grew|Led|Built|Shipped|Resolved|Managed)\b/.test(x)), 0, "past-verbs", "no past-tense lead verbs");
  }
}
measure("max bullet length overall", maxLen <= 220, maxLen, "chars", "bounds 1..220");

// verb library: every category returns 5 verbs in both tenses, first verb matches tense
await page.goto(BASE + "/action-verbs/", { waitUntil: "networkidle" });
const cats = await page.locator('[data-tool-input="category"] option').evaluateAll((opts) => opts.map((o) => o.value).filter((v) => v && v !== "all"));
let verbCatsOk = true;
for (const cat of cats) {
  for (const tense of ["past", "present"]) {
    await page.selectOption('[data-tool-input="category"]', cat);
    await page.selectOption('[data-tool-input="tense"]', tense);
    await page.waitForTimeout(60);
    const n = await page.locator('[data-tool-output="verbs"] li').count();
    if (n !== 5) verbCatsOk = false;
  }
}
measure("verb categories x tenses count", verbCatsOk, cats.length, "categories", "each returns 5 verbs in past+present");

// resolved-past first verb is Resolved (frozen acceptance)
await page.selectOption('[data-tool-input="category"]', "solved");
await page.selectOption('[data-tool-input="tense"]', "past");
await page.waitForTimeout(80);
const vfirst = (await page.locator('[data-tool-output="verbs"] li:first-child').textContent() || "").trim();
measure("solved past first verb", /^Resolved\b/.test(vfirst), vfirst.slice(0, 16), "verb", "expected Resolved");

await browser.close();
const allOk = measures.every((m) => m.ok);
process.exit(allOk ? 0 : 1);
