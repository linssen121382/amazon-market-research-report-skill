# 市调范围与确认记录

同站点、同品类续做，沿用用户已明确的自有品牌、核心竞品、经营目的与最终母版。根据当期文件和榜单核对期间、来源、细分类目及单位。月份正常顺延时，直接在审数表中列出本次三期日期和来源。历史临时系数、异常剔除和变体合并需核实当期适用性。

站点、细分类目或期间存在会改变取数结果的歧义时，先解决该项。品牌归属、核心竞品、经营目的等还未确定时，先完成可独立核算的市场部分，在审数时一并询问缺项。用户可指定无自有品牌或由数据选择竞品。库存与利润未知时给有条件的建议。

记录实际用户回复及适用范围。配置确认、数据确认、板块认可和完整稿定稿分开追踪。同一句明确涵盖多项的回复可同时记入对应项。修订时只重审受影响范围。

`meta.configuration` records:
```json
{
  "status": "confirmed",
  "confirmed_at": "ISO date/time",
  "user_confirmation": "actual relevant reply, not an invented approval",
  "purpose": "user's decision purpose",
  "company_mode": "named|none",
  "competitor_mode": "named|data_selected",
  "limitations": ["Known limits accepted for this run"],
  "scope": {
    "site": "US", "market": "category", "previous_period": "YYYY-MM", "current_period": "YYYY-MM",
    "company_brands": [], "core_competitors": [],
    "source_paths": ["absolute source path"], "reference_workbook_path": "absolute reference path"
  }
}
```
The scope must equal current `meta` fields. For named modes arrays must be non-empty. `meta.source_paths` must identify existing files; `meta.core_competitors` identifies user-selected priorities (may be empty only for explicitly data-selected mode). No hardcoded user brands belong in the skill.

Run configuration validation on a meta-only job after data review and before section analysis. A subsequent scope change invalidates the confirmation; ask about changed fields only. A configuration validator cannot prove human consent: the conversation remains the authority.

When reusing an old job, inspect `exceptions`, `mapping_notes`, roles and status notes for superseded assumptions. Remove obsolete authored assumptions (not original source data), such as “company unspecified” after the user confirms a company. Never carry old evidence-completion status into a newly configured run.
