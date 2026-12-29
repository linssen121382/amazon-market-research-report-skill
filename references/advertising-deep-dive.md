# Advertising and traffic investigation

Use after configuration confirmation for core competitors, company main parents, and material ad/traffic movers. The user expects real Xiyou MCP research, not a generic '广告占比高' summary. Read the available xiyou-insight skill for tool routing, but use live tool definitions and provider resources for semantics, availability and parameters. This is read-only research: no campaign, bid, budget or listing changes are authorized by a report request.

## Scope and periods

Reconcile brand/parent contribution first. Inspect current variations plus historical leaders when needed; do not assume the exported child is the advertising leader. Establish an aligned baseline for all selected material brands before spending the whole investigation on one parent. Deepen priority cases based on business impact, unexplained changes and actionable company gaps, not a fixed API-call quota.

For a current BSR Top100 export, confirm whether historical snapshots exist before promising category month-over-month change. If only one snapshot is available, ask whether to supply a comparable earlier file or proceed with a current-sample report and separately dated historical ASIN evidence. Never fabricate a previous source tab, duplicate the current sample as the prior period, or treat ASIN-history estimates as an earlier category census. The existing two-period builder must not be forced onto single-period input: obtain comparable input or adapt the task-local builder and validation to the confirmed single-period scope before generation.

Use complete comparable windows ending on the latest available data date. September-to-date is not a completed September month. Check provider dateRangeNotice/dataCoverageNotice; mark partial windows. Natural-month, weekly and rolling-window results are separate grains. Retrieve broad period evidence once, then use shorter daily windows around meaningful changes where available. Hourly rank is reserved for an actual daypart question.

## Required lines of investigation

For each priority case, complete the following where supported, or record a specific missing/failed/not-applicable reason linked to the relevant call. Prefer existing aligned raw evidence over repeat queries. A missing capability is not permission to invent the dimension.

| Question | MCP route (discover current schema) | Analysis required |
|---|---|---|
| Where did traffic change? | `get_asin_traffic_trends` or appropriate weekly/monthly history | Compare natural and paid levels, absolute change and mix. Break paid traffic into SP/SB/SBV and provider-defined recommendation traffic; state the denominator for each share. A higher ad share can result from organic decline even when ad traffic falls. |
| What advertising activity was newly observed, and when? | `get_asin_ad_change_trends` | Match newly observed campaign types/dates to ad-lane changes and price/Deal timing. Treat first observation as observation time, not proven campaign launch. Deduplicate campaign IDs where returned. No additions does not mean no advertising; the endpoint cannot prove pause, removal or continued running. |
| Which actual search terms explain the exposure? | `get_asin_keywords` plus monthly history where relevant | Inspect paid as well as organic leaders, brand/generic/material/scenario groups, new/lost coverage and concentration. Use pagination/sorting adequate for the question, not only the first five overall terms. Record returned coverage; terms absent from a truncated list are not proven absent. |
| Did paid visibility precede lasting organic improvement? | `get_asin_keyword_rank_trends` AND `get_asin_keyword_traffic_trends` for decisive terms | Select terms by contribution/change and company relevance; investigate before/during/after intervention. Begin with a small justified set and expand when attribution remains materially incomplete. Connect exact terms to position/type, dated paid and organic response, price/Deal, and independent BSR/orders. Separate temporal association from causal proof. |
| Where can the company compete? | `get_keyword_info`, `get_keyword_asin_analysis` or historical keyword competition | Compare relevant company and competitor products on the same terms/windows. Distinguish brand defense, generic acquisition, material/fit niches and relevant product-target candidates. Use material, pack count, per-unit price and product relevance; current keyword competition cannot prove historical competitors. |
| What persists after the intervention? | traffic/rank histories plus `get_asin_info_trends`, BSR/order history | Compare available pre/during/post windows, include duration and sample coverage. Distinguish promotion-driven response, paid-supported exposure, organic retention, and within-parent redistribution; retain alternative explanations. If the post-window has not elapsed, label retention pending. |

Position codes follow the provider: for example SOR may mean other advertising recommendation traffic, not verified seller-configured ASIN targeting. Do not rename it '商品定投' without evidence. Do not add overlapping position buckets or average share percentages into a purported total; reconcile same-unit components where the provider makes them additive, otherwise show them separately with a definition.

## From evidence to findings

Save each invocation's exact request/response and ID as required by the existing job contract. In `西柚根因证据`, retain the observed lane changes, exact keyword text, campaign observations, comparison windows, price/Deal context and response in the existing columns. If extra rows/detail blocks are needed, adapt the task-local renderer and validate them instead of hiding detail only in raw JSON.

In the main conclusion, include the decisive ad/traffic mechanism for each material core/company case, not every collected observation. Answer: which child/lane/terms matter, what changed, what evidence supports retention or dependence, and what the company should prioritize. If no advertising is observed with adequate coverage, explain the supported organic route; do not manufacture an ad tactic to fill the section.

Strategies should specify supported target parent/child, actual terms or product-selection criteria, placement/type where observed, priority, operational change and continue/stop condition. Competitor visibility suggests test candidates, not profitable bids. No spend/click/conversion backend means no actual CPC, CVR, ACOS, ROAS, incremental-sales attribution or budget claims; provider suggested bids are not actual costs. Keep causal claims conditional when price, seasonality or product changes co-occur.

## Completion and bounded research

In the internal conclusion review, record for each priority case: child/parent scope, aligned windows, investigated ad lanes, ad-change call or documented unavailability, keyword-list coverage, decisive-term rank/traffic histories, post-response evidence and remaining gap, with call/evidence IDs. 'Queried traffic + price' alone is insufficient to mark deep advertising analysis complete. Existing schema validation does not automatically enforce this semantic review.

Batch independent read queries when supported and keep bounded concurrency. Respect user limits and returned credits/rate-limit information. Stop expanding once the priority questions are answered with adequate coverage; do not enumerate every term for every Top100 ASIN. For transient failures use a bounded retry, and for insufficient credits/permissions state the gap rather than retrying indefinitely. After narrowing or exhausting in-scope alternatives, return useful supported findings with the incomplete status and a specific missing-evidence list.


强制执行 [父体流量核验](parent-traffic.md)。逐项核实父体ID、全变体覆盖、日期、拆并、父子方向及结论图文一致性。禁止以单子体推断父体流量。
