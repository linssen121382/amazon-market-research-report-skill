---
name: amazon-market-research-report
description: Turn Amazon category exports and optional competitor evidence into a formula-driven Chinese monthly market-research workbook, including source cleaning, brand and parent-ASIN reconciliation, root-cause analysis, executive conclusions, and next-month actions. Use for reusable category/monthly reports; do not use for a single-ASIN lookup or non-Amazon research.
---

# Amazon Market Research Report

Produce the finished report after confirming the business configuration with the user. Infer technical column mappings yourself; do not ask the user to calculate metrics or draft conclusions. Treat a user-supplied final workbook as authority for layout and writing style, never as evidence for another category/month. Otherwise use [assets/canonical-market-report-template.xlsx](assets/canonical-market-report-template.xlsx).

## Required outcome

Return one `.xlsx` workbook containing, in this order: previous-period source data, current-period source data, `数据说明`, `品牌透视表`, `品牌链接拆解`, `西柚根因证据`, and `数据展示`. Put the executive conclusion in the right-side panel of `数据展示`; create a separate `结论分析` sheet only when the user requests it or the supplied reference uses one.

Keep brands, category, ASINs, periods, site, company identity, keywords, price bands, and seasonality dynamic. Never encode a particular market example as a permanent rule.

The operating grain is `market → brand → historical parent → child ASIN`. A representative child can explain a parent only after the full brand and parent contribution has been reconciled.

## Workflow

### 1. Mandatory configuration conversation — stop until answered

For EVERY new report, first read [references/configuration.md](references/configuration.md), then present a short configuration question/dialogue. Show known settings and ask the user to confirm them and resolve material unknowns, especially company brand, core competitors, source/reference identity, category/period and decision purpose. Even when all settings are supplied, explicitly confirm the configuration before report generation. A clear confirmation of the settings in the current request counts; do not ask the same questions again on a resumed run with unchanged confirmed scope.

Announce that this skill requires configuration confirmation. Before the reply, only inspect headers/reference identity to prepare questions or work on independently authorized skill maintenance/tests. Do not start bulk evidence calls, calculate or generate the user's report. Empty arrays are NOT permission to omit company/core analysis. The user may explicitly choose `无自有品牌` or `由数据选择竞品`; record that choice. If unavailable information affects only budget/inventory advice, record the limitation and omit that advice after the user confirms proceeding. Do not substitute defaults for unanswered choices.

Save the actual answer and scope in `meta.configuration`; run `node validate_report_job.mjs --job <job.json> --stage configuration` before substantive report work. If scope or reference changes, reconfirm affected settings. Do not manufacture a confirmation to satisfy the script.

### 2. Inspect and map

Read [references/input-contract.md](references/input-contract.md). Inspect every supplied sheet and infer site, category, periods, snapshot dates, units, sales grain, field mappings, and whether each period is a full month, rolling window, or point-in-time estimate. Preserve every original column and row in the period source tabs.

Before building, render the reference workbook's `数据展示` and inspect its sheet order, used ranges, merged ranges, title/section anchors, fills, fonts, borders, number formats, row heights, column widths, freeze panes, legend, and conclusion panel. Save the selected reference path in the job. Do not claim template matching from colors alone.

Resolve any newly discovered material ambiguity before proceeding. If the confirmed choice is no company brand, retain a short `自有品牌：本次不适用` section; do not guess ownership or silently remove it.

### 3. Audit before calculating

Normalize brands, ASINs, historical parent ASINs, dates, currencies, percentages, and numeric text. Add analysis columns beside raw values. Log out-of-scope products, duplicates, repeated parent estimates, missing parents, sentinel values, schema drift, source conflicts, incomplete periods, and different sampling rules.

Exclude only with a reproducible rule and explicit reason. Never silently repair an anomaly. Preserve the raw value, put the correction in a separate analysis field, and document the method and effect on totals. Keep correction detail in `数据说明`; do not repeatedly foreground correction history in the executive narrative.

For a blank sales estimate caused by an in-scope listing ranking under an unrelated large category, apply only the same-leaf, two-sided neighboring-rank mean defined in [references/analysis-rules.md](references/analysis-rules.md); otherwise keep the sales missing.

### 4. Calculate with the correct grain

Read [references/analysis-rules.md](references/analysis-rules.md). Reconcile every brand's full link pool, then compare historical parents before children. Use all included records as share denominators and keep derived workbook values formula-driven.

Use actual calendar days for calendar-month totals and 30 only for explicitly rolling-30-day exports. Treat third-party revenue derived from current price × estimated sales as a snapshot estimate; lead with sales volume. Do not estimate total market size from an undocumented coverage rate. Show YoY and seasonality only with comparable evidence. Calculate Top1/Top2/Top3/Top5/Top10 share and HHI when concentration affects the market or strategy interpretation.

### 5. Select subjects dynamically

Select head brands, largest positive/negative contributors, share movers and entrants/exits dynamically; always retain confirmed core competitors and company brands in their dedicated sections. Reconcile all historical parents first. For each material brand, select parents covering at least 70% of gross movement: sum(abs(selected parent daily-sales delta)) / sum(abs(ALL parent daily-sales deltas)), not abs(brand net delta). Keep meaningful positive/negative offsets. Stable core/company brands still require their main sales parents. Save selected brands/parents and coverage; do not use call count as coverage.

Create one `priority_brands` registry before assigning display colors or drafting conclusions. It is the single source for highlighted roles, `selected_brands`, evidence priority and required conclusion placement. A positive percentage by itself is insufficient for `飙升品牌`: inspect absolute daily-sales gain, current scale, share gain, sample/estimation sensitivity and parent continuity. Record the selection reason. If a brand is shown as `飙升品牌` in `数据展示`, the growth section must name it explicitly (a compact grouped paragraph is allowed for minor brands); otherwise remove that highlight before export. A brand may appear in more than one section, but a core/company role remains the display priority. See [references/priority-brand-contract.md](references/priority-brand-contract.md).

### 6. Enrich causes

When Xiyou Insight tools are available or the user requests traffic, advertising, keyword, price/promotion, or competitor root-cause analysis, read [references/xiyou-enrichment.md](references/xiyou-enrichment.md) and actually call the relevant Xiyou MCP tools. Enrich selected parents and representative children with natural traffic, SP, SB, SBV, SOR/product placement, named keywords, parent/category BSR, price, Deal/Coupon, page changes, child-switch timing, and listing age. Reconstruct the promotion rhythm across the month when price or Deal is a material cause.

Advertising/traffic depth is required for the core competitor, company main parents and material ad/traffic movers, not satisfied by a natural/paid percentage or a few top keywords. Read [references/advertising-deep-dive.md](references/advertising-deep-dive.md) and execute its supported MCP queries after configuration confirmation. Save dated ad-lane, keyword and response evidence, then explicitly connect the findings to operating choices. Do not use extra call counts as a substitute for answering the business questions.

This is a completion gate, not an optional embellishment. If the tools are available, a final causal report must contain a Xiyou call manifest and non-placeholder evidence for the selected material parents. Do not create a populated `西柚根因证据` sheet from source columns alone. If the tools are unavailable or calls fail after a bounded retry, finish the calculation workbook only when useful, mark the report `根因分析未完成`, list the missing evidence and failed/unavailable tools, and do not present hypotheses as a completed competitor analysis. Never invent ad type, keyword, budget, price history, page change, or historical parent relationship.

### 7. Synthesize, then edit for business decisions

Read [references/conclusion-writing.md](references/conclusion-writing.md) and [references/workbook-format.md](references/workbook-format.md). Draft a provisional market summary after calculation. Complete all brand and parent analysis, then rewrite the market summary from the combined evidence. Do not freeze the market explanation before detailed analysis is finished.

Before drafting, identify the decision each material finding can change. After drafting, perform the substantive review in [references/conclusion-review.md](references/conclusion-review.md). A required section with numbers and evidence IDs is not necessarily an explained conclusion. Repair missing synthesis separately from missing evidence; do not make the language more certain to hide an unresolved cause.

For every priority brand, write an internal brand-to-parent brief first: brand net and gross movement, ranked positive/negative parent contributions, selected-parent gross coverage, then an ordered parent review of page/variation, price, promotion, natural/paid traffic by child, ad lanes, decisive keywords with paid/natural position changes, BSR/orders and alternative explanations. Use `observed`, `unchanged with comparable evidence`, `unavailable`, or `not material` for each dimension; no blank dimension may silently become a causal claim. The main prose should retain only the dimensions that explain movement or change an operating decision. End each brand with a synthesis of the most likely mechanism and its evidence boundary. The sequence is brand → material parents → operating signals → synthesis, not a collection of link-sales deltas.

After factual review, perform a separate Chinese editorial pass: lead with positive findings, remove repetitive “不能 / 而不是 / 不等于” contrast formulas and process commentary, and retain one specific local uncertainty when it changes the decision. Preserve every number, date, keyword and legitimate caution. The goal is direct, readable analysis, not mechanical deletion of all negation.

Create the machine-checked `analysis.decision_review` described in [references/decision-review-contract.md](references/decision-review-contract.md). Re-read the underlying response lists and sibling membership for every priority keyword-gap claim; summaries alone can omit counterevidence. `validateFiles` now requires this review even for incomplete reports. Incomplete is a disclosure, not a bypass for unsupported operating advice.

Conclusion order: market movement and concentration; head-brand causes; growth brands; core competitors; entrants and true-new-vs-sample-entry status; company brand when known; then actions.

Use a brand-level lead followed by separate material-parent paragraphs, with more space for the core competitor. Preserve decisive dates, action sequences, child switches and counterevidence; do not force an entire multi-parent section into two numbers or one short paragraph. Save the authored text in `narrative` and its supporting `evidence_ids`; the builder must not invent or summarize conclusions. Detailed observations and research follow-ups stay in evidence sheets. Distinguish observed facts, supported mechanisms and unresolved hypotheses.

### 8. Convert findings into operating choices

Strategies retain action, target, timing, reason, trigger, risk and success metric in structured fields, but the main panel uses an authored `narrative` explaining the operating choice naturally. Put research tasks in `research_followups`, not in place of operating strategies. Tie competitor tactics to an observed company gap. Without margin/inventory evidence, offer conditional tests, not invented budgets or profit-safe prices. Seasonal tactics require category-level demand evidence.

Order actions by business priority and dependencies. The company section must conclude what to expand, repair, maintain or defer where supported; the strategy section converts that choice into a sequence with a continue/stop condition. Missing budget data limits amounts, not the ability to prioritize. Do not force every report into the same set of actions or seasonal calendar.

No sample presence or missing self-ASIN is not evidence to stop, defer, maintain or reduce actual campaigns. Ask for the missing identifier once and continue independent market findings; use `not_applicable` to mean 'this report makes no company-specific operating recommendation', not 'the company has no business'. Never require a fixed number of strategies or observation weeks; choose interventions and measurement windows from the actual decision and available baseline.

### 9. Build and verify

Use the Spreadsheets skill and `@oai/artifact-tool`. Resolve the bundled runtime with the workspace dependency loader. Copy this skill's scripts and the selected reference workbook into a writable task work directory, create that directory's `node_modules` junction to the loader-provided package directory, convert the inspected data into the job schema in [references/input-contract.md](references/input-contract.md), and run:

```text
node build_market_report.mjs --job <job.json> --out <report.xlsx> --preview-dir <qa-directory>
node validate_market_report.mjs --file <report.xlsx> --reference <reference.xlsx> --job <job.json> --preview-dir <qa-directory>
```

The builder and validator share `report_contract.mjs`: unconfirmed configuration, missing required sections and unsupported completion claims fail before export. Read [references/qa-checklist.md](references/qa-checklist.md) before delivery. Render reference/output at the same scale; inspect the ENTIRE conclusion panel including its last line, not just headers. The row estimator is a conservative guard, not a substitute for visual QA. Fix clipping by allocating more ordinary-height rows, never truncating prose or shrinking fonts. A structural PASS does not certify causal quality or exact visual matching.

For skill regression testing, first replay the reference's own data/evidence, then test another category. Record remaining discrepancies honestly. Synthetic fixtures test code only and must never be delivered as market findings. Return only the requested workbook and a brief test finding unless the user asks for intermediates.

Keep mechanical validation and editorial review separate. Record concrete text/evidence findings using `conclusion-review.md`; neither a structural PASS nor a self-assigned score proves decision quality or faithful reproduction of a reference.
