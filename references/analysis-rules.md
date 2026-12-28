# Analysis and calculation rules

## Metric definitions

| Metric | Rule |
|---|---|
| Analysis monthly sales | selected child- or parent-grain sales after documented exceptions |
| Daily sales | analysis monthly sales ÷ period days |
| Daily revenue | raw monthly revenue ÷ period days; if absent, price snapshot × analysis monthly sales ÷ period days and label as estimate |
| Distinct parent count | distinct non-empty historical source parent per brand and period |
| Sales share | brand daily sales ÷ all included brands' daily sales |
| Revenue share | brand daily revenue ÷ all included brands' daily revenue |
| Unit price proxy | brand daily revenue ÷ brand daily sales; label as proxy unless true ASP is supplied |
| Rank | descending current daily sales |
| Contribution | brand sales change ÷ total absolute brand sales change |
| Concentration | Top1/2/3/5/10 sales share and HHI = sum of squared percentage shares |

Never let a Top-N display range become the share denominator. Reconcile included rows to brand totals and brand totals to market totals.

### User-requested alternative market totals

When the user requests excluding named brands/entities from aggregate market analysis, retain the original source and corrected full-sample calculation. Add a labeled subset total using the same normalized exclusion set and metric definition in the previous, current and YoY periods. Derive it from included analysis sales, after existing correction/deduplication rules, not from raw duplicated estimates. Document excluded entities, period totals and formulas.

Show subset daily totals, absolute change and percentage change; use actual period-day rules. YoY requires an available comparable baseline. Keep the original aggregate visible unless removal was requested. Use formula links to auditable source/brand totals so input changes propagate.

If the user selects the subset as the market-summary basis, rewrite the market lead and contributor explanation using that subset. Excluded-brand movement is not a contributor to the subset. Shares/concentration must either be recalculated on the same subset or explicitly labeled full-sample measures. Adding a subset total does not silently change all brand-table denominators, remove source rows or delete the excluded brand's separately useful analysis. Scope any broader change to the user's request.

## Required drill-down sequence

For every material brand movement, work in this order:

1. Reconcile all listed ASINs and all historical source parents in both periods.
2. Test whether ASIN count, parent count, sample entry, exit, or anomaly correction explains the change.
3. Decompose the brand change into continuing-link/parent contribution, entrants, exits, and mapping effects.
4. Rank material parents by contribution and analyze more than one when the movement is distributed.
5. Within each material parent, identify the main traffic/sales children and any main-child switch.
6. Test price, Deal/Coupon, page, variation, natural traffic, SP/SB/SBV/SOR, named keywords, BSR/orders, and monthly promotion rhythm.
7. Return to the brand level and decide whether the movement reflects demand growth, promotion, product-line expansion, internal child rotation, sample movement, or unresolved estimation noise.
8. Extract only transferable tactics that fit the company brand's product, margin, inventory, and timing.

For the company brand, separately report continuing-parent growth, new-parent/product-line contribution, entering/exiting-link effects, paid-traffic contribution, and natural-traffic retention. Do not describe all new sample sales as organic growth, but do not dismiss a validated product-line expansion as mere sample noise.

Do not start with a favorite child ASIN and generalize upward.

## Parent and child continuity

Build separate historical parent maps for each source period. Classify `持续父体`, `新增父体`, `退出父体`, `子体替换`, `父体冲突`, `样本切换`, or `无法判断`.

Current Xiyou variation relationships describe the current state only. Never use them to rewrite a previous period or merge two historical parents. When the two sources disagree, show the conflict and stop causal merging.

Explain brand movement as continuing-parent change + new-parent contribution − exited-parent loss + child/sample/mapping effects. Do not attribute total brand change to one representative link unless it accounts for a material share and evidence supports extrapolation.

## Data-quality gates

Test product scope, required-field completeness, sales grain, period comparability, outliers, duplicates, parent conflicts, price/revenue definitions, and sampling changes before causal analysis. If a gate fails, keep the report but reduce confidence and state the effect in the data notes.

### Missing sales when the large-category rank is outside the measured category

If an in-scope listing has a valid rank in the target leaf/subcategory but its sales estimate is blank because its large-category rank belongs elsewhere (for example, a marketplace-owned brand), estimate its sales from the two nearest *observed* listings on the same leaf category's ranking list: the closest valid-sales rank above and below the target. Use their arithmetic mean. If the immediately adjacent rank is absent, use the nearest available valid-sales rank on that side and record the skipped rank gap. Never use another leaf category, the target listing's child sales, or another imputed value as a neighbor. Require one valid observed neighbor on each side; otherwise leave sales missing and report the limitation.

Preserve the source sales cell as missing. Store the estimate only in `monthly_sales_analysis`, mark the row included, and record the target ASIN, target leaf rank, both neighbor ranks/ASINs/raw sales, formula and estimated result in `exception`/`mapping_notes` and `数据说明`. Do not change source revenue; derived daily revenue may use the existing snapshot-price × analysis-sales estimate rule and must remain labeled estimated. Reconcile the market and brand totals, shares, rankings, parent movements and every affected narrative after the imputation. Describe the resulting changes as rank-based estimates, not observed sales. Apply the method only when the missingness reason is confirmed to be the unrelated large-category assignment; it is not a general way to fill arbitrary blanks.

Third-party revenue derived from point-in-time price × estimated monthly sales is not a true monthly revenue or ASP trend. Lead with sales volume and sales share; use Xiyou daily non-empty prices when price is part of the cause.

## Causal ladder

Investigate each material parent in this order:

1. measurement, sampling, or scope change;
2. historical parent/child mapping and sample change;
3. price and promotion days, including promotion start/end and main-child rotation;
4. BSR/orders and natural traffic;
5. paid traffic split into SP, SB, SBV, and SOR/product placement;
6. named-keyword natural and paid position/traffic changes;
7. title, main image, A+, video, review/rating, or variation architecture;
8. whole-month promotion rhythm and post-Deal carryover;
9. seasonality/category demand when independently supported.

State `原因` only when timing, direction, magnitude, and an alternative explanation have been checked. Otherwise use `较可能` or `待复核`. Advertising presence is not budget, and traffic is not sales.

## Confidence rubric

- `高`: comparable parent/ASIN, aligned sales plus at least one independent order/BSR/traffic signal, no material contradiction.
- `中高`: two evidence types support the direction but coverage is incomplete.
- `中`: plausible with material unresolved alternatives.
- `中低`: source movement conflicts with traffic/BSR/orders or rests on one weak signal.
- `低`: sample entry/exit, missing continuity, or no causal evidence.

## Market interpretation

After all brand analysis, rewrite the market summary. Separate:

- category growth/decline from share redistribution;
- Top1/Top2 weakening from genuine broad fragmentation;
- upper-waist concentration from long-tail expansion;
- monthly movement from YoY recovery and seasonality.

For example, falling Top2 with flat/rising Top10 means share moved into upper-waist brands, not that every small brand has an opportunity.

## Narrative rules

- Use the order: market → head brands → growth brands → core competitor → entrants/exits → company brand → strategy.
- Start each section with the judgment; preserve the decisive contribution, dated action and response evidence needed to explain it.
- Use a brand lead and separate material-parent paragraphs; give core competitors sufficient depth. Follow `conclusion-writing.md`, not a fixed per-section length cap.
- Reconcile parent contributions before child activity internally; in the narrative, lead with the scoped judgment and use those contributions to explain it.
- Append the current subcategory/parent BSR after a parent ASIN when available.
- For entrants, state product type/material and distinguish true launch, mature listing crossing the sample line, and temporary rank fluctuation.
- For advertising, name type/position, keyword, timing, and whether natural traffic or orders followed.
- Do not repeatedly narrate corrections or parent disputes in the executive text; disclose them once in the data/evidence sheets.
- Strategies specify action, target, timing, trigger, risk, and success metric.
- Do not recommend copying a competitor without tying the tactic to an observed company gap and testing guardrail.
