# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-29 · Resume Bullet Generator 站点保持销售关闭，永不加入升级链接。 — owner's words: "Leave sales closed and never add an upgrade link." — examples, not rules: no upgrade link — why: 运营者明确要求账号集成完成后仍保留免费匿名使用与下载，且不添加升级入口。 [seen 2×] (from owner)
- 2026-12-29 · Resume Bullet Generator 保留访客免费匿名使用与下载，账户集成不得要求登录才能使用工具。 — owner's words: "Preserve the return to the current page, free anonymous work and downloads, the current UI, and all pending settings." — why: 操作者要求在完成访客账户集成的同时保留免费匿名工作与下载。 (from owner)

## Never do
_(none yet)_

## Product decisions
- 2026-12-31 · Homepage webfonts load after hydration via components/site/FontLoader.tsx (mounted in SiteHeader); lib/site-config.json "fontLinks" must stay empty — never re-add the Google Fonts css2 URLs there. — why: PageRenderer emits fontLinks as render-blocking stylesheets; two cross-origin round trips held first paint to LCP 5.1s/3.7s (patrol change chg_ux_f2ad297c31585466). Empty fontLinks + post-hydration loader keeps the same fonts (Archivo headings, Atkinson Hyperl (from run_44650232-9ad)

## Open issues
- 2027-01-01 · Homepage residual CLS root cause (measured on dist): .rbg-header-inner has flex-wrap:wrap; the .resume-account block hydrates from ~96px (SSR placeholder) to ~150px, wrapping to a second header row pre-webfont (header 72 — why: Playwright layout-shift entry sources on the passing build's dist (turn 7): DIV (account wrapper) moves (1203,14)→(140,70)→(1169,14); MAIN.rbg-main y 72→128→72. LCP verified 148ms. Sandbox fc-list has no Arial/Helvetica; local() fallback resolution there is un (from run_80905343-212)
- 2026-12-31 · Sales-flag mismatch left open (audit-only): lib/site-config.json still has requiresBilling=true and publicSalesAllowed=true while the owner keeps sales closed and the Worker reports ready=false/mode=setup; also handlePay — why: 2026-12-31 live Stripe audit of release ver_36ef0e71-458: read worker.mjs handlePayWebhook (return value of fulfillStripeEvent ignored) and lib/site-config.json lines 1414/1416; audit task forbade modifying sales flags or code, so reported not fixed. Task-quot (from run_346efafc-b2b)
- 2026-12-31 · Open source defects reported, not fixed (audit-only run): production NEXT_PUBLIC_SITE_URL var in wrangler.toml points at the preview origin; /api/pay/webhook acks 200 even when fulfillment is refused; the charge.refunded — why: Found by reading the deployed ver_44650232-9ad handler and wrangler.toml during the live Stripe audit; all latent while sales are closed (zero project orders/subscriptions), but they must be fixed before sales ever reopen. Live canonical/og:url are correct bec (from run_36ef0e71-458)
- 2026-12-31 · Live Stripe audit (2026-12-31): sales stay closed by owner decision; no project-tagged live prices/products/coupons exist and production payment bindings stay unbound (keysBound=false) on purpose — do not create prices o — why: Audit-only task stopped on its own conditions: paused sales, disabled checkout, zero exact verified live matches for the approved tiers, signed-probe evidence unavailable. The owner's Stripe account is at the 16-endpoint limit; the shared gateway endpoint is t (from run_36ef0e71-458)

## Lessons
- 2027-01-01 · content:search-identity density = (phrase occurrences x phrase word count) / visible body words; the h1 counts as visible text and headings are separate sentences, so a naive innerText sentence split that merges h1+heroT — why: B1 on /how-to-write-resume-bullets/: 0.257% x 1947 words = 5 = one 5-word occurrence; after the copy agent's revisions 7 occurrences measured 1.442% (1440) / 1.450% (390) with 0 real repeated-phrase sentences. (from run_866cb270-287)
- 2027-01-01 · The page's exact keyword must reach 1-3% of visible words: write 'how to write resume bullets' in the intro and section bodies, not only in the H1, and never twice in one sentence. — why: QA sent it back on /how-to-write-resume-bullets/ (from copy agent)
- 2026-12-30 · In this run read_file returns a stale/different version of files the agent wrote earlier (e.g. BulletTool.tsx showed SAMPLES imported from bullet-engine, but the real file defines SAMPLES locally and imports generateBull — why: t13: read_file(BulletTool.tsx) showed imports/exports that do not exist on disk (SAMPLES/toPlainText/MAX_LENGTHS not exported by bullet-engine.ts); cat revealed the real file. tsc passed because the real imports are valid. Editing from the read_file version wo (from run_ff2ea7eb-2d5)
- 2026-12-28 · 本工作区设计阶段云浏览器可能未开启（render_draft 返回 owner_browser_unavailable:cloud_browser_held），出图失败后工具明确禁止本阶段重试，应先写好草稿并用 self_check_draft 清零源码问题。 — why: 2026-12 设计运行中 render_draft 因站长未开启云浏览器额度无法执行；契约本身可由 check_design 完整验收。 (from run_332457d0-6e1)
