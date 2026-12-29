# Priority brand registry and conclusion coverage

新月报先说明两版差别再选。以下细则按精细版列示，灵活版按[双版本执行规则](report-modes.md)调整。

Build the registry from reconciled brand and historical-parent data before writing or coloring. Use one row per chosen brand: `{brand, display_role, conclusion_section, reason, current_daily_sales, daily_sales_delta, share_delta, data_quality, selected_parents, gross_parent_coverage}`. `display_role` is one of `公司品牌`, `竞品品牌`, `飙升品牌`, `新进品牌`, or empty. `conclusion_section` is the section responsible for explaining the brand; core/company brands may also be mentioned in growth when their movement matters.

Selection is comparative within the category, not a universal 30% rule. Start with absolute contribution to market gain/loss, current scale, share movement, confirmed core/company brands and genuine entrants/exits. For a potential surge, check both relative and absolute gain, prior base, whether gain survives source correction or estimation sensitivity, and whether continuous parents explain it. Minor real growers may receive a grouped sentence without a display highlight. An estimate-driven surge may be highlighted only if the label and conclusion visibly state the estimation basis.

Invariants before export:

1. Every explicit display highlight has a registry row with the same role. The renderer does not infer additional surge/entrant labels from percentages.
2. Every `飙升品牌` row is named in `analysis.growth_brands`: an independent item with matching `subject`. Do not replace it with an item whose `covered_brands` explicitly contains it. Grouping must still give its own delta and reason/status, not only list a name.
3. Every `新进品牌` row is named in `analysis.entrants` by the same rule. Confirmed company/core brands remain in their dedicated sections.
4. `selected_brands` includes every highlighted brand and every brand driving the executive market judgment. Each registry row records `selected_parents`; their gross historical-parent movement coverage must reach 70% even when Xiyou evidence is incomplete. Separate parent selection, any-investigated and complete-evidence coverage; do not use incomplete status to hide a missing brand.
5. The main conclusion names material positive offsets as well as declines. If the market summary cites a brand as a driver, its section must explain its contribution or state the specific unresolved mechanism.

For each selected brand keep an internal parent brief, not a wall of prose in the workbook. Record parent daily-sales contribution and coverage first. Then inspect page/variation, price, promotion, child natural/paid traffic, SP/SB/SBV/SOR, principal keyword traffic and paid/natural rank, BSR/orders, timing and alternatives. Use comparable periods and the correct provider units. For every dimension, mark `observed`, `unchanged with comparable evidence`, `unavailable`, or `not material`. In the executive panel, include only decisive facts, then one synthesis sentence. If evidence is partial, state the local uncertainty after the supported finding.

If a highlighted growth brand has retained Xiyou evidence, its growth paragraph must cite at least one applicable root-evidence ID and explain the decisive observed signal. Source-only growth paragraphs remain valid when no Xiyou response exists, but should be identified as movement rather than an operating cause. The validator checks the citation linkage; the editor still checks whether the text actually interprets the evidence.
