# Mandatory preflight conversation

This is the first step of each new report. Ask in the user's language, in one concise dialogue if possible. Do not request technical mappings the agent can inspect. Do not infer company ownership or copy business identities from the reference.

Show a proposed configuration:
- Source file(s), site/category, comparison periods and final-reference filename. Source-inferred settings are proposals, not user confirmations.
- Company brand(s): named brands, or explicitly `无自有品牌`. An unanswered/empty value is unresolved.
- Core competitors: named priorities, or explicitly `由数据选择`. Main competitors are not silently replaced by whichever links have convenient evidence.
- Decision purpose: existing-product operations, new-product development, or another stated purpose.
- Decision-critical constraints: inventory/margin/product scope only where needed for the requested advice. Permit `未知；不做具体预算/利润建议`.

Example question (adapt known values):
“生成前请确认：使用［文件］分析［站点/品类/期间］，参考［母版］；自有品牌是什么（或无自有品牌）？核心竞品有哪些（或由数据选择）？本次主要用于运营还是新品开发？利润和库存未提供时，我会只给有条件的测试建议，可以吗？”

Wait for explicit answers. In an async UI, maintenance or read-only identification may continue, but report analysis/generation must wait. Save supplied answers incrementally; only mark confirmed when all required choices are resolved. On resumption, ask only unanswered items. When all were explicitly confirmed in the current user request, acknowledge the resolved settings instead of a redundant round-trip.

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

Run configuration validation on a meta-only job before calculations. A subsequent scope change invalidates the confirmation; ask about changed fields only. A configuration validator cannot prove human consent: the conversation remains the authority.

When reusing an old job, inspect `exceptions`, `mapping_notes`, roles and status notes for superseded assumptions. Remove obsolete authored assumptions (not original source data), such as “company unspecified” after the user confirms a company. Never carry old evidence-completion status into a newly configured run.
