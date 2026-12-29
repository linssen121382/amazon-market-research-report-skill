# Workbook presentation specification

This format is fixed unless the user supplies a newer reference workbook. The bundled canonical reference is [../assets/canonical-market-report-template.xlsx](../assets/canonical-market-report-template.xlsx). When a final user-edited workbook exists, match its sheet order, headers, colors, merged ranges, column widths, row heights, and conclusion placement before applying these defaults.

## Template-preservation rule

Do not interpret “match the template” as using approximately similar greens. Render the reference before authoring and preserve these layout classes:

- title, market summary, section bands, table headers, data body, total row, role cells, conclusion headers, conclusion bodies;
- merged ranges and the number of columns used by each block;
- exact column-width pattern and normal-row height rhythm;
- font family, size, weight, alignment, wrap, borders, and number formats;
- sheet order, freeze panes, filters, gridline visibility, legend placement, and conclusion-panel anchor.

In the canonical template, `数据展示` uses a compact table at `A:Y`, role cells at `Z`, and a multi-column conclusion panel beginning at `AA`. Never replace that panel with one `AA` column widened to hold all prose. Merge the conclusion cells horizontally across the reference panel and vertically across a controlled block of ordinary-height rows so conclusion text does not inflate the market table rows.

## Visual system

- Hide gridlines on presentation and evidence sheets.
- Main title and section system should match the reference. Without one, use pale green title/section bands, black bold text, and the compact monthly-report style.
- Period-table headers: green family fills; comparison headers: light gold; evidence headers: light gold.
- Positive: pale green with dark green text. Negative: pale red with dark red text.
- Brand-role cells: company brand blue, competitor green, surge yellow, entrant orange; include a visible legend.
- Body: readable 9–10 pt, thin dark table borders, frozen headers and identifiers.
- Percentages `0.0%`; counts `#,##0`; daily sales `#,##0.0`; currency uses the inferred symbol and `#,##0.0`.
- Wrap prose, but avoid excessively tall data rows. Use intentional blank rows between executive sections.

## Required sheet order

1. previous-period source data
2. current-period source data
3. `数据说明`
4. `品牌透视表`
5. `品牌链接拆解`
6. `西柚根因证据`
7. `数据展示`

Create `结论分析` only when explicitly requested or required by a newer reference.

## Period source sheets

Use dynamic names such as `7月源数据` or `2026-07源数据`. Preserve original columns first. Append `标准品牌`, `分析父ASIN`, `纳入标记`, `排除/异常原因`, `原始月销量`, `分析月销量`, `日销量(估算)`, `日销售额(估算)`, `父ASIN去重标记`, and `数据粒度`.

Use tables, filters, frozen headers and identifier columns. Raw values stay unchanged; derived columns use formulas.

## `数据说明`

Use two-column blocks covering source files, site/category, periods/snapshots, period type/days, sampling, scope, sales grain, revenue caveat, historical-parent rule, Xiyou-current-parent limitation, price evidence, YoY availability, every exclusion/correction, and workbook structure.

## `品牌透视表`

Columns:

`本期排名`, `品牌`, `上期父ASIN数`, `上期日销量`, `上期日销售额`, `上期客单价代理`, `上期销量份额`, `上期销售额份额`, `本期父ASIN数`, `本期日销量`, `本期日销售额`, `本期客单价代理`, `本期销量份额`, `本期销售额份额`, `日销量变化`, `日销量变化率`, `日销售额变化`, `日销售额变化率`, `父ASIN数变化`, `排名变化(正=上升)`, `数据状态`.

Add a formula-driven total row, conditional formatting, and concentration outputs when used in the conclusions.

## `品牌链接拆解`

First section: one row per brand with current rank, ASIN counts, historical source parent counts, changes, previous/current daily sales, same-ASIN contribution, entering-link sales, exiting-link sales, and structural judgment.

Second section: one row per material parent with brand, parent ASIN, previous/current daily sales, change, parent BSR, child changes, continuity, source conflict, evidence summary, judgment, and confidence.

Third section when useful: ASIN-level rows containing each period's historical source parent, daily sales, link status, rank, price snapshot, product type, and title summary. This sheet is the reconciliation layer; the executive text must not carry all of these numbers.

## `西柚根因证据`

Use one row per selected parent/representative child with:

`品牌`, `父ASIN`, `父体/小类BSR`, `ASIN`, `价格与促销`, `月内推广节奏`, `自然/广告结构`, `SP/SB/SBV/SOR`, `关键流量词`, `BSR/订单`, `页面/变体`, `根因判断`, `置信度`, `下期复核`, `来源URL`.

For a multi-parent core competitor, add a parent-contribution block before the general brand-evidence block. Do not use screenshots as the only evidence.

## `数据展示`

Follow the compact monthly-report layout:

1. merged title and period/YoY summary at the top;
2. a full-width section band `一、市场体量情况分析` before the two period tables;
3. previous-period brand table at `A:I` and current-period brand table at `J:R`, each with rank, brand, ASIN/parent count, daily sales, daily revenue estimate, unit-price proxy, ASIN share, sales share, and revenue share;
4. comparison metrics at `S:Y`: sales change rate, revenue change rate, ASIN change, rank change, unit-price change, sales-share change, revenue-share change;
5. brand-role label at `Z` with role color and a small legend;
6. executive conclusions in a right-side narrative panel beginning at `AA`, ordered as market, head brands, growth brands, core competitor, entrants/exits, company brand, and strategy.

Use a brand lead followed by material-parent paragraphs, separated by short line breaks. Allocate merged ordinary-height rows from text width and explicit line breaks without a fixed maximum row count. Never shorten conclusions to satisfy geometry. The narrative panel contains decision-relevant evidence; supporting detail remains in `品牌链接拆解` and `西柚根因证据`.

Use finding-led section headings and first sentences, with visible separation between judgment and evidence. Keep the analytical brand-to-parent reconciliation complete while avoiding a metric-by-metric narrative checklist. Do not place literal Markdown emphasis markers in Excel cells; use supported formatting or separate ordinary-height title/body blocks.

When a user requests a second market-total basis, place a clearly labeled formula-driven summary beside or below the existing total as requested. Include comparable-period totals and changes, preserve adjacent legends and the narrative anchor, and validate merged ranges before writing into an apparently blank row. The selected basis must be stated in the market conclusion; full-sample and subset values stay distinguishable.

`reference_layout.mjs` imports the selected reference and samples real role/header/body styles and widths; it does not copy old reference findings. Its supported layout is A:Y tables with AA:AF conclusions. A differently structured user reference requires adapting the builder and validator before generation, not silent generic fallback. Keep the generated `.layout.json` beside the workbook for internal validation; it is not a requested user deliverable.

Canonical `数据展示` geometry to preserve when no newer reference exists:

- column widths `A:AA`: `8,17,8,9,11,8,8,8,9,8,17,8,9,11,8,8,8,9,7,7,7,8,8,8,8,12,18`; continuation columns used by the merged conclusion panel follow `AA`'s width;
- title row height `24`, main section row `20`, period section row `24`, table header row `31`, ordinary data rows `18`, conclusion section rows about `22`;
- title fill `#C7E4B3`; previous-period band `#F8CDAB`; current-period band `#E3F1D9`; comparison band `#FCF1CC`; conclusion band `#A9D18E`; body border `#1F2329`;
- positive/negative fills and role colors retain the canonical workbook values.

If the number of brands differs, extend or contract the data area by copying the nearest styled data row pattern. Do not autofit the whole sheet. Keep ordinary data-row heights stable and let merged conclusion blocks span additional rows when necessary.

## Optional `结论分析`

If requested, use analytical rows with `对象`, `结论`, `关键证据`, `父体/ASIN`, `置信度`, `下期复核`, followed by strategy rows with `动作`, `原因`, `范围`, `时限`, `触发条件`, `风险`, and `成功指标`.

## 固定母表版式（交付必检）

此规则适用于后续所有正式市调 Excel，优先于旧模板、旧生成器及分段合并示例。仅用户本次明确指定其他版式时变更。沿用已确认的 2026 年 12 月拳击裤母表版布局，不携带历史业务数据。

1. 左侧 A:I 放历史榜，J:R 放本期榜，分别按销量降序。S:Y 按品牌匹配，禁止直接拿同排不同品牌比较。依次为销量增幅、销售额增幅、ASIN 数量差、名次提升、客单价美元差、销量份额差、销售额份额差。Z 为品牌情况。保留母表标题、顶部三期汇总、列宽、行高、分区颜色、条件格式、总计及角色标色。缺失基数不补零。
2. 环比页 AA6:AF6 放指标分析标题。正文从 AA7 至 AF 末行，只允许一个大合并单元格。将审定全文用可编辑富文本写入 AA7，板块标题加粗分色，段内换行。根据全文长度扩展合并行数，不挤高左表、不按段落或板块拆格、不截图替代正文。同比页保留品牌对比，不重复放分析。
3. AG 列起为独立辅助图区。随正文顺序自上而下放置对应的可读截图、图表或数据表图片。不得遮挡正文或左表。动态调整图高、间距和宽度，核查无裁切重叠。
4. 修改数据后同步刷新所有关联源表、透视、排名、同环比、汇总、正文数字和判断，重新生成关联截图。历史原值另存，禁止把单次纠偏自动推广至其他期。
5. 必须对最终交付文件运行 python scripts/validate_brand_layout.py 文件路径，并复核左右分榜排序、同品牌差值、正文完整性及图像位置。失败则修复并复测。旧生成器如输出多块合并区，必须在交付前修正。
