# Input contract and autonomous mapping

## Source discovery

Inspect all supplied `.xlsx`, `.xls`, `.csv`, and `.tsv` files. An ASIN-level sheet normally contains equivalents of brand, ASIN, and a sales measure. Prefer the sheet with the greatest count of recognized fields; use an existing summary only as a reconciliation reference.

Infer site, category, period, period type, snapshot date, currency, sales grain, and sampling rule. Use explicit fields before sheet name, filename, URL/currency clues, or marketplace defaults. Do not infer a company brand from prominence or spelling.

Treat each period's source `parent_asin` as historical evidence for that period. A current Xiyou parent belongs in evidence fields and must never overwrite the historical source parent.

## Field aliases

Match case-insensitively after trimming spaces and punctuation.

| Canonical field | Typical source headers |
|---|---|
| `period` | 数据期间, 日期, 抓取日期, Data Period |
| `asin` | ASIN, 子ASIN, Child ASIN |
| `parent_asin` | 父ASIN, Parent ASIN |
| `sku` | SKU, 变体, Variation |
| `brand` | 品牌, Brand |
| `title` | 商品标题, 标题, Product Title |
| `category_path` | 类目路径, Category Path |
| `leaf_category` | 小类目, Leaf Category, Subcategory |
| `monthly_sales` | 月销量, 近30天销量, Monthly Sales |
| `child_sales` | 子体销量, Child Sales |
| `monthly_revenue` | 月销售额, 月销售额($), Monthly Revenue |
| `price` | 价格, 价格($), 售价, Price |
| `bsr` | 大类BSR, BSR, Best Sellers Rank |
| `sub_bsr` | 小类BSR, Subcategory BSR |
| `rating` | 评分, 星级, Rating |
| `rating_count` | 评分数, Ratings, Review Count |
| `new_rating_count` | 月新增评分数, New Ratings |
| `listing_date` | 上架时间, Date First Available, Launch Date |
| `detail_parameters` | 详细参数, Product Details, Fabric Type |
| `bullet_points` | 产品卖点, Bullet Points |
| `detail_url` | 商品详情页链接, Product URL |
| `sp_flag` | SP广告, Sponsored Products |
| `sb_flag` | 品牌广告, SB广告, Sponsored Brands |
| `deal_flag` | 秒杀, Deal |
| `coupon` | Coupon, 优惠券 |

When multiple columns map to one field, choose the most specific non-empty field and record the choice in `mapping_notes`.

## Cleaning decisions

- Preserve identifiers as text.
- Trim brands, collapse repeated spaces, compare case-insensitively, and retain the most frequent display spelling.
- Parse commas, currency symbols, percent signs, and parenthesized negatives without converting missing or sentinel strings to zero.
- Use `parent_asin || asin` only as a labeled analysis fallback. Never claim parent continuity from fallback identifiers.
- Prefer child sales when populated and clearly child-level; otherwise use monthly sales.
- Flag repeated identical parent-level estimates under distinct children before aggregation.
- Filter primarily by leaf category/category path; use title/material text as supporting scope evidence.
- Preserve raw anomaly values. Store any replacement in `monthly_sales_analysis`, with a reproducible method and impact note.
- 西柚补查后仍缺量或额，逐项请用户补录或确认仅按匹配范围继续。默认留空，禁止把缺失当零、用邻位均值或卡价乘销量代填。仅在用户明确要求时另列估算情景，保留原值、方法与影响，不混入主口径。
- If raw revenue conflicts with a sales correction, retain the source and resolve the discrepancy before including the row.

## Builder job JSON

```json
{
  "meta": {
    "site": "US",
    "market": "inferred category",
    "previous_period": "YYYY-MM",
    "current_period": "YYYY-MM",
    "previous_label": "上期",
    "current_label": "本期",
    "previous_period_type": "rolling_30_days",
    "current_period_type": "snapshot",
    "previous_days": 30,
    "current_days": 30,
    "currency_symbol": "$",
    "sampling_rule": "documented rule or unknown",
    "yoy_baseline": null,
    "company_brands": [],
    "source_notes": [],
    "reference_workbook_path": "path to user final workbook or assets/canonical-market-report-template.xlsx",
    "reference_mode": "canonical|user_supplied|generic_fallback",
    "xiyou_requested": true,
    "xiyou_available": true,
    "xiyou_completed": false,
    "xiyou_status_note": "",
    "create_separate_conclusion_sheet": false
  },
  "previous": [{
    "asin": "identifier",
    "parent_asin": "historical source parent for this period",
    "brand": "dynamic brand",
    "title": "source title",
    "leaf_category": "source category",
    "monthly_sales_raw": 0,
    "monthly_sales_analysis": 0,
    "monthly_revenue_raw": 0,
    "price_snapshot": 0,
    "bsr": null,
    "sub_bsr": null,
    "rating": null,
    "rating_count": null,
    "listing_date": null,
    "included": true,
    "exception": "",
    "raw": {}
  }],
  "current": [],
  "brand_roles": [{
    "brand": "dynamic brand",
    "role": "公司品牌|竞品品牌|飙升品牌|新进品牌"
  }],
  "parent_evidence": [],
  "root_cause_evidence": [],
  "xiyou_call_manifest": [{
    "tool": "get_asin_traffic_trends",
    "asin": "masked-or-full identifier in local job only",
    "period": "YYYY-MM-DD..YYYY-MM-DD",
    "status": "success|failed|unavailable",
    "evidence_rows": 0
  }],
  "analysis": {
    "market_summary": [],
    "head_brands": [],
    "growth_brands": [],
    "core_competitors": [],
    "entrants": [],
    "company_brand": [],
    "strategies": [],
    "caveats": []
  },
  "mapping_notes": [],
  "exceptions": []
}
```

The example above shows source fields only. New builds require schema v3 below; legacy jobs must be migrated explicitly after configuration confirmation, never automatically marked confirmed.

Analysis items contain `subject`, authored `narrative`, `claim_type` (`source|causal|hypothesis|scope`), `evidence_ids`, and optional `parent_asin`, `parent_rank`, `asin`, `confidence`, `next_check`. Use `scope` only for true scope/not-applicable statements, not to bypass evidence. `analysis.executive_summary` is the short final market judgment; section bodies contain separate brand/parent paragraphs.

Strategies contain `kind` (`operating|conditional_test|not_applicable`), authored `narrative`, `evidence_ids`, `action`, `reason`, `owner_or_scope`, `time_horizon`, `trigger`, `risk`, and `success_metric`. Research work goes in `analysis.research_followups`.

Every build also requires `analysis.decision_review` version 1 as defined in [decision-review-contract.md](decision-review-contract.md). `validateFiles` enforces this even when root-cause status is incomplete. It is not permission to mark unsupported evidence as complete.

Parent evidence contains `brand`, `parent_asin`, `previous_sales`, `current_sales`, `sales_change`, `parent_rank`, `child_changes`, `continuity`, `source_conflict`, `evidence_summary`, `judgment`, `confidence`.

Root-cause evidence contains `brand`, `parent_asin`, `parent_rank`, `asin`, `current_parent_asin`, `price_promo`, `promotion_rhythm`, `traffic_structure`, `ad_types_positions`, `keywords`, `bsr_orders`, `page_timing`, `judgment`, `confidence`, `next_check`, and `source_url`.

`xiyou_completed` is true only when actual Xiyou MCP responses were received for the selected material parents and converted into `root_cause_evidence`. Source-table advertising flags, title text, BSR snapshots, or manually written placeholders do not satisfy this field. When `xiyou_requested` or `xiyou_available` is true and `xiyou_completed` is false, the report must be labeled `根因分析未完成` and must not be delivered as a completed causal/competitor report.

`brand_roles` controls the display legend and cell color and must agree with `priority_brands`. The builder never infers `飙升品牌` or `新进品牌` from a percentage alone. Every displayed surge or entrant must appear in the corresponding conclusion section.

## Schema v3 additions

- `meta.schema_version=3`; `meta.configuration` and confirmed `meta.source_paths`, `meta.core_competitors` as defined in `configuration.md`.
- `source_evidence`: `{id, sheet, range, description}` source/reconciliation references; do not fabricate range locators.
- `selected_brands`: material brands selected after full contribution reconciliation.
- `priority_brands`: one registry row per material brand with `{brand,display_role,conclusion_section,reason,selected_parents}`; selected historical parents cover at least 70% of brand gross parent movement. See `priority-brand-contract.md`.
- `meta.evidence_windows`: `{previous:{start,end},current:{start,end}}`, actual comparable source/evidence dates, not guessed from labels.
- Call manifest: `{id,tool,asin,status,raw_path}`; one tool name, one real call per row. The relative path is resolved against the job directory. Raw JSON stores `{call_id,tool,request,response}`; file and IDs must match. Calls from a previous session without retained raw evidence are legacy context, not newly verified evidence.
- Each root evidence row additionally has `{id,status,call_ids,observations,events,alternatives_checked}`. `status=complete` requires aligned observation summaries for each period in `price_promotion`, `traffic_ads`, `bsr_or_orders`, `keywords`; otherwise `partial`.
- Observation: `{id,dimension,period,start,end,coverage,summary,call_ids}`. `coverage=aligned` means this statistic actually uses the stated comparable window; add valid-day counts and metric method in summary. Sparse or mismatched data is partial, not zero-filled.
- Event: `{date,action,child_asins,observation_ids}`. Date and causal language must be supported by raw responses. No observed event is an empty array, not an invented promotion.
- `alternatives_checked`: results of concrete grain/window/child/availability/independent-signal checks, not merely future work.

`xiyou_completed` is a computed eligibility claim, not a switch to force through the builder. All selected brands must meet complete-evidence coverage. With insufficient evidence, keep factual analysis and available evidence, set `root_cause_status=incomplete`, `xiyou_completed=false`, and an explicit scope note. Partial reports still need confirmed configuration and all narrative sections.

## 数据与生成器边界

- Node 需能解析 @oai/artifact-tool。Python 3.10+ 需 openpyxl 3.1.5、Pillow 10+、lxml，可用 MARKET_PYTHON 指向解释器。以 assets/canonical-market-report-template.xlsx 为基础样式，最终布局由 finish_layout.py 生成。原始样式模板不可直接交付。
- 生成器处理两个可比期间，纳入行要求量额均为非负数值。缺一项先补录或经用户同意另建量额齐全的交集，保留排除行并披露各项覆盖。不得为通过校验自行缩小样本。按当期父体去重，链接数另核对。仅有一个时点时不用双期生成器。
- meta.yoy_baseline 只接收同期日均销量，不能代替同比明细。有明细时设置 job.yoy = {period,days,source,comparable:true,rows}。period 是去年同期标识，source 是可交付的来源描述，rows 同 current 结构。两期纳入行先按父体唯一去重并核对同站同类同窗、币种及天数。自动追加同比数据展示静态快照，按品牌匹配，未上榜留空。修改源表必须重新生成。无明细时省略 yoy，不建虚假同比页。详见 manuscript-qa.md。
- job.auxiliary_images 为按正文顺序排列的本地图片路径数组，相对 job.json 解析。未提供时仅自动生成本期按排名的日销量图，不能替代承诺的专项截图。数据更新后重建排序、图表、文案并核实末行。校验通过不代表内容、业务归因或截图正确。
