# 对话展示前与导出前分别验收

新月报先说明两版差别再选。以下细则按精细版列示，灵活版按[双版本执行规则](report-modes.md)调整。

工作底稿沿用 schema_version 3。Agent 以确认数据整理 job，旧任务重新检查，不能把旧摘要改名为整稿。先读 evidence-gap-review.md 的 job.gaps 约定。缺少可比历史、单期定性分析或只查榜单时，人工复核适用项，不伪造双期 job。

- priority_brands 的 conclusion_section 用 market_summary、head_brands、growth_brands、core_competitors、entrants 或 company_brand。每个重点品牌在归属节独立写一条 subject 等于标准品牌名的记录。正文第一行写品牌名和判断，下方每个 selected_parents 分别换行写真实父 ASIN 与量化贡献。仅次要非重点品牌可合写。不要为过检查虚构数字或删重点品牌。
- 已确认自有品牌与核心竞品在各自章节独立呈现。若样本无品牌，claim_type 用 scope，写品牌名、具体限制并关联对应 limited 缺口。两方明确时加 analysis.comparison 数组，每项同正文结构，含 subject、narrative、claim_type、evidence_ids。对比须点明双方名称、同窗指标和差距，不可比时写双方名称与原因，类型 scope。无自有品牌可省略对比。
- 运行 node scripts/validate_manuscript.mjs job.json。失败先补证据或修稿。通过只代表结构和引用等检查。逐段对照来源复算数据，防止只拿日期或型号冒充贡献。核对父体全变体、活动前中后、相反证据、经营动作触发条件及缺口回复的真实性。无证据只写限制。先按 conclusion-review.md 完成内容审查，再把同一份完整稿展示给用户。
- 修改局部只重查受影响结论及总判断。定稿后用同一 job 生成与验证。若有同比页，独立比对同期来源和期间，抽查换位、退出、新进和份额差。校验图片顺序与正文最后一行，静态表图不可当作实时更新。
