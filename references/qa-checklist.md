# Final QA checklist

## Source and scope

- 核对已确认业务范围、当期审数版本、缺口补录或用户接受的分析范围、一次提交的完整结论和定稿记录。若有用户明确变更流程的指示，按该指示验收。
- 按最新确认稿逐段回读导出文件，核对核心数字、同比环比方向、标题、图文顺序、图片数和锚点。正文被缩写、旧稿回流、缺图或遮挡时修复并复测。

- All files and relevant sheets inspected.
- Original source values preserved.
- For rank-based sales imputations, raw sales remain blank, only confirmed cross-category rank missingness is eligible, and both same-leaf observed neighbors, their ranks/ASINs/raw sales, arithmetic mean and affected-total reconciliation are disclosed.
- Site, category, periods, snapshots, period type/days, currency, sampling, and sales grain visible.
- Every exclusion/correction has a reason and raw value.
- Product-type rules applied consistently to both periods.
- Historical source parents remain period-specific; current Xiyou parents did not rewrite history.

## Reconciliation

- Included analysis sales sum to source-period totals.
- Brand totals sum to market totals.
- Shares sum to approximately 100% after rounding.
- Distinct parents reconcile with parent rows.
- Child replacements are not treated as new parents.
- Continuing/new/exited parent contributions reconcile to brand change.
- Same-ASIN contribution + entering-link sales − exiting-link sales reconciles to every selected brand's change.
- YoY appears only with a documented baseline.
- Revenue/price caveats are visible when values are snapshot estimates.
- Top concentration metrics use the full included denominator and are interpreted separately from long-tail fragmentation.

## Evidence and writing

- Run `test_report_contract.mjs` and `test_decision_review.mjs`; replay an actual adverse example against saved raw responses. A successful build is not evidence that the recommendation is sound.
- Require `decision_review` even for partial reports. Challenge each recommendation with the strongest observed counterexample; absence from Top100 is not authority to pause operations, and child-level zero organic traffic is not parent-level absence.

- `validate_report_job.mjs` passes; each successful call has its own raw response/request; both comparison windows are aligned, and current/partial snapshots are not mislabeled monthly.
- Per-brand coverage uses gross historical-parent movement, not net brand change. A partial report must not claim completed root-cause analysis.
- Core competitors and company brands match confirmed choices and have dedicated sections. Main text has parent-level mechanisms where supported, not only summaries and research tasks.

- Every material cause links to a parent/ASIN evidence row.
- Every material brand is checked across all links before representative parents/children are chosen.
- Ad analysis names type/position and keywords when available.
- For core/company and material ad/traffic movers, the deep-dive review records ad-lane changes, newly observed campaigns, paid/organic keyword coverage, decisive-term rank AND traffic history, and response/retention, or a specific evidence limitation. Traffic shares alone are not a completed advertising analysis.
- Ad-share denominators and provider position definitions are explicit. Higher paid share is not automatically paid growth; SOR is not automatically verified ASIN targeting; observed campaign additions do not prove campaign removals or spend changes.
- No spend/conversion backend metrics or profitable bidding claims were invented from visibility data. Single current snapshots were not turned into fictitious historical category comparisons.
- When Xiyou is requested or available, the job contains successful Xiyou calls and evidence rows; source-table flags and placeholder prose are not counted.
- Every selected head/core/company parent has traffic direction, ad-lane detail, named keywords, and an independent BSR/order check, or is explicitly marked incomplete.
- Promotion-led causes include the monthly rhythm and post-Deal carryover check when data is available.
- Contradictions are disclosed.
- Entrants are sample entry, true new listing, or unresolved.
- Conclusions follow the mandated order and remain compact.
- The market summary was rewritten after completing brand and parent analysis.
- The substantive review in `conclusion-review.md` was performed and its actual passages, evidence and unresolved gaps recorded internally; schema PASS was not presented as editorial approval.
- Core tactical sequences explain action, response and retention where observed; decisive terms/page changes are specific and sourced, not inserted for appearance.
- Company findings close with a supported priority judgment; strategy order expresses dependencies and continue/stop conditions, not only repeated small tests.
- Other material brands and entrant routes are either explained or locally marked unresolved, not hidden by a deep core section.
- Every colored surge or entrant has a matching priority-registry row and named growth/entrant conclusion; highlighted growth brands with retained Xiyou evidence cite and interpret it rather than stopping at source sales and BSR.
- For each priority brand, selected historical parents cover at least 70% of gross movement. The prose leads with a scoped judgment, uses decisive parent contributions/operations to explain it, and gives the business meaning and material boundary.
- Governing judgment and supporting reasons form an argument rather than a sequence of source summaries. Headings/first sentences communicate the main findings when read alone.
- A target's priority and its proposed intervention are separately justified. Missing economics limits amounts and profitability claims; missing causal discrimination limits intervention choice, not every supported description.
- Whole-window means were not used as evidence of promotion-stage response; decisive daily timelines were checked when available.
- User-requested subset totals apply exclusions consistently across periods after existing data corrections. The summary uses the selected basis; contributions and concentration/share labels do not mix populations.
- Reading review records what can actually be understood and whether the reviewer was the author or independent; a ready label is not a reader test.
- Read the executive panel once in isolation and remove repetitive “不能 / 不是 / 而不是” contrast scaffolds while keeping specific material uncertainty.
- Executive text avoids evidence dumps and repeated correction/mapping language.
- Strategies specify action, target, scope, timing, trigger, risk, and success metric.
- No brand is permanently privileged by the workflow.

## Workbook engineering

- Required sheets exist in order; a separate conclusion sheet appears only when requested/reference-backed.
- Derived metrics use bounded, quoted cross-sheet formulas.
- No `#REF!`, `#DIV/0!`, `#VALUE!`, `#NAME?`, or unexpected `#N/A`.
- Totals include all and only data rows.
- Formats, conditional formatting, filters, and freeze panes are present.
- `数据展示` contains side-by-side period tables, comparison metrics, colored brand roles, and the right-side executive narrative.
- Every sheet rendered and visually checked.
- Reference and output `数据展示` were rendered at the same scale and compared side by side.
- Critical template anchors match: title, market section, period bands, comparison band, role column, conclusion header/body, total row, fonts, fills, borders, number formats, freeze panes, and merged ranges.
- Column widths and ordinary data-row heights follow the reference; no sheet-wide autofit was used.
- The conclusion panel spans the reference's multi-column block. A single extremely wide `AA` column is a failure.
- Conclusion prose is placed in exactly one merged area from AA7 through AF on the last narrative row; it does not inflate normal market-table rows or create large white gaps between brands.
- Titles, headers, numbers, URLs, and narrative are not clipped.
- Read the last line of EVERY conclusion section in rendered output. The `.layout.json` text/height check is only a guard, not visual certification. Test long Chinese text and multi-paragraph sections.
- Regression: old unconfirmed jobs, missing company sections, partial windows marked complete, invalid evidence IDs and over-short narrative blocks must fail. Same-data reference replay evaluates content; another-category run evaluates transfer, not identical findings.
- No blank default sheet or overlapping object remains.

- 强制执行 scripts/validate_brand_layout.py。左侧 A:Z 品牌对比，AA7:AF末行仅一块可编辑合并正文，AG 起辅助截图。逐条核对正文及截图与修订后的数据一致。
