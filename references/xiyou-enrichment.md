# Xiyou evidence enrichment

Read when Xiyou Insight MCP tools are available or competitor/advertising/root-cause analysis is requested. In those cases, enrichment is mandatory for a completed causal report.

Read `advertising-deep-dive.md` for the required ad/traffic investigation. Discover current tool schemas and provider guidance before calls; current tool definitions take precedence over outdated skill examples. In particular, ad-change observations do not establish campaign removal, and traffic scores do not reveal budgets. If a tool requires the category-insight workflow resource, read that resource first. Follow current `user_task` and `intent_summary` requirements without sending credentials or private account details.

## Completion gate

- Record `xiyou_requested`, `xiyou_available`, `xiyou_completed`, and a call manifest in the job.
- `xiyou_completed=true` requires successful MCP responses converted into evidence rows. A source-table `广告=Y`, a keyword copied from a title, or prose saying `待补充西柚` is not Xiyou evidence.
- Cover at least 70% of each selected brand's gross parent movement: sum(abs(selected parent daily-sales delta))/sum(abs(all parent daily-sales deltas)). Do not divide by abs(net brand delta). For zero movement, cover main parent sales instead. Retain meaningful positive/negative offsets and core/company main parents.
- Use a full evidence profile for head brands, the core competitor, and the company brand. A lighter profile is acceptable for minor entrants, but must still verify listing age, parent/variation state, BSR/orders, and traffic direction.
- If tools are callable but no calls were made, stop before final delivery and complete the calls. If tools are unavailable or repeatedly fail, mark `根因分析未完成`, preserve the calculation workbook, and clearly separate verified source movement from unresolved causes.

## Selection and sequence

Enrich only material parents/ASINs selected after the full brand link pool and parent contributions have been reconciled. For each material parent, inspect the current traffic-leading children and add historical main children when traffic, Deal, price, or sample leadership switched.

Plan evidence collection around unresolved decisions, not equal call counts per ASIN. First obtain a comparable baseline for all material brands supporting the market judgment, then deepen the core/company cases. Keep an internal list of each material subject, reconciled contribution, supported mechanism and decisive missing question. Reuse aligned cached raw calls. A deep core section does not compensate for unexplained major market contributors.

1. `get_asin_info` and `get_asin_variations`: product type, current parent mapping, listing facts, price, rating, review count.
2. `get_asin_info_trends`: period-average non-empty price, daily price path, Deal/Coupon days, and promotion start/end timing.
3. `get_asin_order_trends` and `get_asin_bsr_trends`: check whether source-sales direction agrees with orders/BSR.
4. `get_asin_traffic_trends`: split natural and advertising traffic and placements/types for the material children, then roll the evidence back to the parent.
5. `get_asin_ad_change_trends`: newly observed advertising activities and timing. It cannot prove that campaigns stopped, were removed, or remained active.
6. `get_asin_keywords` or monthly history: high-contribution natural and paid keywords.
7. `get_asin_keyword_rank_trends` and `get_asin_keyword_traffic_trends`: verify decisive keyword positions and traffic before, during, and after promotion.
8. Reconstruct the monthly rhythm: baseline → Deal/BD → post-Deal historical-low-price or Coupon → cooling period → next main-child switch. State whether natural traffic and BSR were retained after each paid/promotion phase.

For traffic conclusions, do not stop at total traffic. Name the changed lane (`自然`, `SP`, `SB`, `SBV`, `SOR/商品投放`), the time window, the representative child, and the decisive keywords. Then check whether BSR/orders moved in the same direction and whether the lift survived after the promotion or advertising change.

Top-N keyword snapshots are discovery, not a complete attribution. Select the actual terms most relevant to the observed change and verify their available history before claiming a natural-rank or paid-route mechanism. For a claimed page intervention, seek dated before/after page evidence; current wording or review counts alone cannot establish a historical change or its causal effect. If an endpoint cannot supply that history, record the gap instead of filling a required narrative slot.

Use hourly rank only when supported and daypart evidence is necessary.

When the user requests next-month strategy or seasonality, also inspect category keyword demand rather than only competitor ASIN keywords. Compare core category terms, material/fit terms, and scenario terms across periods; use search volume/click trend, competition or CPC when available, and dominant natural/paid brands to decide promotion timing, page-message changes, and target-product coverage. Do not infer category seasonality from one competitor's traffic.

## Required evidence

Record site, historical source parent, current Xiyou parent, child, data window/freshness, mapping conflicts, average-price method, promotion days, main-child switch dates, natural traffic, SP/SB/SBV/SOR, named-keyword natural/paid rank and traffic, parent/category BSR and orders, observable page/variation changes, promotion rhythm, provenance, judgment, confidence, and next check.

Each final causal statement must be traceable to a successful call and an evidence row. Persist EACH raw MCP response and its exact request before summarizing, with one call ID per actual tool invocation. Keep all dated observations; summaries must not discard a timeline needed to explain action/response. Follow schema v3 in `input-contract.md`.

## Period alignment and contradiction checks

Request both comparison windows in full. For rolling-30-day source exports, identify the actual snapshot and rolling window; if unknown, distinguish calendar-month evidence from source snapshots and mark that causal comparison partial. A July 31–August 30 query does NOT provide July monthly averages. Calculate non-empty daily-price averages, true Deal/Coupon days and valid-observation coverage separately for each aligned window; strikethrough-price days are not Deal days. No returned row is not a measured zero.

Keep current snapshots separately dated. Never substitute current rank, first/last values or first/last seven-day averages for a monthly comparison. On child switches, investigate old and new leaders before extrapolating to the parent. A source/API discrepancy triggers the targeted checks in `conclusion-writing.md`; it does not automatically prove child absorption.

## Limits

- Traffic score is not sales; advertising presence is not spend.
- Do not infer budget amounts from traffic alone.
- Current parent mapping cannot rewrite historical mapping without evidence.
- Current variation membership is not proof that two children belonged to one historical parent in the earlier period.
- An ASIN can improve while its parent or brand declines.
- A main-child switch can redistribute traffic without creating equivalent parent-level growth; compare the full parent before attributing lift.
- More observed campaigns do not prove higher spend; separate campaign count, traffic amount, placement, and timing.
- No detected page change means `未发现`, not `确认无变化`.
- When source sales conflict with BSR, orders, and traffic, disclose the conflict instead of forcing a cause.


强制执行 [父体流量核验](parent-traffic.md)。逐项核实父体ID、全变体覆盖、日期、拆并、父子方向及结论图文一致性。禁止以单子体推断父体流量。
