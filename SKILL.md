---
name: amazon-market-research-report
description: Collect Amazon Best Sellers rankings via independent US public pages or the optional SellerSprite browser extension (卖家精灵插件抓榜、BSR Top100、榜单导出) or import historical ranking snapshots. Turn Amazon category exports and optional competitor evidence into a formula-driven Chinese monthly market-research workbook, including source cleaning, brand and parent-ASIN reconciliation, root-cause analysis, executive conclusions, and next-month actions. Use for reusable category/monthly reports; do not use for a single-ASIN lookup or non-Amazon research.
---

# Amazon Market Research Report

## 月报开场先说明差别，再让用户选

新版月报先按下文静默检查版本。首次对话回复开头先展示以下区别，再提问。用户已指定时简述所选模式后直接执行。同一报告续做不重复问。单独抓榜、补数、修表或版本维护跳过选择。

> **A 精细版**，适合正式月报和团队复核。重点品牌、主要父体分别拆解，选中父体要覆盖至少 70% 的销量毛变动（各款增减量取绝对值后合计）。中高风险缺口都会问，可能需要更多资料。
>
> **B 灵活版**，适合日常复盘和专项研究。聚焦影响决策的变化，同因多款可合写，70% 是参考目标。次要缺口说明影响后继续，重大缺口仍会问。
>
> 两版都核对数据、交付完整分析，确认定稿后出同版式 Excel。回复「A」或「B」即可，也可以直接写版本名。

把必要的站点、类目和期间问题合到同一轮。等用户选择后再启动业务采集，不从消息长短猜版本。用户明确委托选择时，正式复核选 A，日常复盘选 B，并说明理由。只写“继续”且未选时简短追问。版本选择不等于审数或定稿。

读取 [双版本执行规则](references/report-modes.md)。将真实选择记入本批 meta.report_mode（strict 或 flexible）。以下各处的固定章节、逐款分段、70%选样下限和逐字披露等写作细则按 A 执行，B 以双版本规则为准。数据真实性、证据边界和用户确认要求始终有效。

## 父体流量口径（强制）

涉及品牌归因、流量、价格或广告时先执行 [父体流量核验](references/parent-traffic.md)。所有流量判断先查父体全变体三期同窗数据，再用子体解释差异。单子体不得代表父体或品牌。本规则优先于旧示例。

## 月报交付入口

先读[简短引导](references/interaction-guide.md)与[证据缺口](references/evidence-gap-review.md)。正常只在必要配置、审数和审稿时等待。每次结尾提供一两句可直接复制的回复。先自动补查、合并已知缺口，说清缺什么、会误判什么、补什么和可否跳过；重大缺口等真实选择，已跳过的不反复问。核对本机依赖及授权连接，缺工具说明受影响的步骤并利用现有资料。打开规则不代表用户授权产生额外费用或外发。

审数通过后必须读[各节分析深度](references/analysis-depth.md)、[脱敏范文](references/writing-examples.md)和[审稿验收](references/manuscript-qa.md)。一次性审稿只减少等待次数。即使前面已有详细过程，仍交付独立可读的完整正文。禁止将“最终市场总结”或管理层摘要冒充正文。品牌独立成段，主要父体逐款说明贡献和反证，有自有与核心竞品时单列差距。按用户要求只给摘要时标为简版，不标为已审定的完整稿。

## 固定母表版式（交付必检）

此规则适用于后续所有正式市调 Excel，优先于旧模板、旧生成器及分段合并示例。仅用户本次明确指定其他版式时变更。沿用已确认的 2026 年 12 月拳击裤母表版布局，不携带历史业务数据。

1. 左侧 A:I 放历史榜，J:R 放本期榜，分别按销量降序。S:Y 按品牌匹配，禁止直接拿同排不同品牌比较。依次为销量增幅、销售额增幅、ASIN 数量差、名次提升、客单价美元差、销量份额差、销售额份额差。Z 为品牌情况。保留母表标题、顶部三期汇总、列宽、行高、分区颜色、条件格式、总计及角色标色。缺失基数不补零。
2. 环比页 AA6:AF6 放指标分析标题。正文从 AA7 至 AF 末行，只允许一个大合并单元格。将审定全文用可编辑富文本写入 AA7，板块标题加粗分色，段内换行。根据全文长度扩展合并行数，不挤高左表、不按段落或板块拆格、不截图替代正文。同比页保留品牌对比，不重复放分析。
3. AG 列起为独立辅助图区。随正文顺序自上而下放置对应的可读截图、图表或数据表图片。不得遮挡正文或左表。动态调整图高、间距和宽度，核查无裁切重叠。
4. 修改数据后同步刷新所有关联源表、透视、排名、同环比、汇总、正文数字和判断，重新生成关联截图。历史原值另存，禁止把单次纠偏自动推广至其他期。
5. 必须对最终交付文件运行 python scripts/validate_brand_layout.py 文件路径，并复核左右分榜排序、同品牌差值、正文完整性及图像位置。失败则修复并复测。旧生成器如输出多块合并区，必须在交付前修正。


## 启用时检查版本

每次实际使用本技能时，在处理业务前运行一次 `node "<本技能绝对目录>/scripts/check-update.mjs"`，用当前加载的 SKILL.md 所在目录替换占位符。Windows 找不到 node 时可使用 Codex 自带的 Node。仅访问本技能的公开 GitHub 仓库，不传业务数据。不要修改网络设置或绕过权限。

- `updated` 表示已备份并安装。记录返回的备份路径，重新读取本目录 SKILL.md 和这次所需的参考资料，继续原任务。本次不重复检查。
- `current` 直接继续。遇到断网、权限受限、缺少 Git 或 Node、`skipped`、`local_changes_or_unknown_version` 时简短说明未更新，保留本地版继续任务。不要强制覆盖。
- `busy` 时稍后复查目录是否可用，勿删除其他进程的锁。仅在 `restore_required` 时暂停，提示从返回的 backup 路径恢复到 root。
- 此检查适用于独立安装在 skills 目录内的完整技能包。维护源码、审查代码和检查安装状态时无需执行。旧版本按时间保存在 skills 同级的 skill-backups/amazon-market-research-report/ 下。

优先复用同站同节点同期的已核验快照。缺当前美国榜时按[独立读取与父体量额](references/bsr-parent-sales.md)抓榜。仅在用户指定插件或导入插件历史表时走[卖家精灵流程](references/sellersprite-bsr.md)。仅抓榜时交付原始快照、核验结果和缺口后结束。

Follow the four review stages below for every monthly report. Generate the final workbook only after the user approves the complete manuscript. Infer technical column mappings yourself; do not ask the user to calculate metrics or draft conclusions. Treat a user-supplied final workbook as authority for layout and writing style, never as evidence for another category/month. Otherwise use [assets/canonical-market-report-template.xlsx](assets/canonical-market-report-template.xlsx).

## Final deliverable after approval

Return one `.xlsx` workbook containing, in this order: previous-period source data, current-period source data, `数据说明`, `品牌透视表`, `品牌链接拆解`, `西柚根因证据`, and `数据展示`. Append 同比数据展示 when comparable prior-year details are supplied. Put the entire approved manuscript in the right-side panel of `数据展示`; create a separate `结论分析` sheet only when the user requests it or the supplied reference uses one.

Keep brands, category, ASINs, periods, site, company identity, keywords, price bands, and seasonality dynamic. Never encode a particular market example as a permanent rule.

第三阶段展示前先在工作目录运行 node scripts/validate_manuscript.mjs job.json 并进行实质审查。运行环境不可用时按同一清单手审并披露，禁止声称脚本已通过。不得让用户制作任务文件。

The operating grain is `market → brand → historical parent → child ASIN`. A representative child can explain a parent only after the full brand and parent contribution has been reconciled.

## 默认流程 · 先核对缺口与数据，一次给全结论，定稿后出表

下列四阶段控制执行时机，后文编号是各阶段使用的技术步骤。新报表、续做、换源重算和按旧母版制作均适用。用户当次明确指定的其他交付方式优先，仅对当次有效。

### 第一阶段　采集和计算（技术步骤 1–4）

默认按[榜单与父体量额采集](references/bsr-parent-sales.md)执行。用各期独立 BSR 快照确定在榜链接，优先复用合格的亚马逊实抓记录或历史原表，已有合格榜单无需安装插件，接西柚 MCP 核对父子关系并拉取商品组销量与销售额。先出审数结果。用户要看源表时，可在定稿前交付可编辑的原始明细。

先读取 [配置规则](references/configuration.md)，复用同一业务已确认的设置与有效缓存。只追问影响取数的关键歧义。自动抓取或读入本期、上期、去年同期，先算可比的环比和同比。此时只准备数据底稿，品牌归因、策略写作和成品排版留到后续阶段。

### 第二阶段　用户审数据

在对话里直接展示可核对的表格，市场合计在前，品牌明细随后。默认列为「指标或品牌｜上期｜去年同期｜本期｜环比｜同比」。列明日期、覆盖和统计单位，至少覆盖可取得的销量、销售额、链接数、均价、份额及重点品牌。份额变化用百分点。不可比处标原因，缺数保留空缺，滚动订单与自然月销量分开。明细多时分组展示，重点列明可疑 ASIN、原值、拟处理方法和对总量的影响。

审数时一并交付[西柚缺口补录清单](references/bsr-parent-sales.md)。先自动补查，再逐条列出仍需用户提供或裁决的项，直接请用户补录、提供源表或明确同意按已匹配范围继续。不能只报缺几条。补数后合并、去重并重算，回显修订结果。没有缺口时不增加补录步骤。

**在这里停下，等用户审数。** 有纠正就保留原始值，重算受影响的量额、分母、排名、份额和两种增幅，给出调整前后差异及修订表。用户明确认可这一版数据后才进入第三阶段。仅提出修改、询问原因或未回复都不算认可。核准数据时一并记录已解决的业务配置。

### 第三阶段　一次性交付全部结论（技术步骤 5–8）

审数通过后，在同一轮完成所有适用板块的证据核查、撰写和交叉复核，一次展示可直接入表的完整结论，保留分节标题和分析深度。默认顺序为市场格局、头部品牌、飙升品牌、核心竞品、新进与退出、自有品牌、自有与核心竞品对比（适用时）、下月策略。按本期证据选择适用板块。按需补查各板块证据，复用前面已查内容，直接写出准备入表的中文正文，展示配图或证据位置。环比、同比在同一板块解释，讲清谁贡献变化、具体动作、时间和业务含义，保留足以改变判断的反证。

不逐节暂停或逐品牌索要批准。内部先核对品牌拆解与市场总判断是否一致，完整稿中列出重要反证和未决限制。用户修订后同步更新相关段落及总判断，直接呈现修订整稿。保留用户定稿原文、强调、图文顺序和原图。若新证据改变审定数据，先回到第二阶段重审变更数据。

### 第四阶段　确认完整稿，再生成 Excel（技术步骤 9）

第三阶段交付的整稿只需一次确认，无需再拼稿或重复展示。用户明确确认该版或要求按该版出表后生成 Excel。开始任务时要求做市调或脚本校验通过均不代表定稿。定稿前可交付审数和补录底稿。

在本批底稿记录当前阶段、三期来源与数据版本、用户实际反馈、完整结论稿及证据和图片对应关系、待审项、最终确认所对应的版本。中断后恢复最近已确认的数据和整稿版本。内容或数据变化使旧的整稿确认失效，纯排版修复可直接复测。将确认稿作为唯一入表文案，逐段写入 narrative，禁止另写摘要替代。成品按用户母版与格式规范制作，导出后逐段比对正文和图片、复算关键数据，再交付。

## Technical steps

### 1. Resolve scope

Read [references/configuration.md](references/configuration.md). Save actual user decisions in `meta.configuration`. Validate the confirmed scope with `node validate_report_job.mjs --job <job.json> --stage configuration` before section analysis. Unresolved budget or inventory limits the advice that can be given. Never manufacture confirmation.

### 2. Inspect and map

Read [references/input-contract.md](references/input-contract.md). Inspect every supplied sheet and infer site, category, periods, snapshot dates, units, sales grain, field mappings, and whether each period is a full month, rolling window, or point-in-time estimate. Preserve every original column and row in the period source tabs.

Before building, render the reference workbook's `数据展示` and inspect its sheet order, used ranges, merged ranges, title/section anchors, fills, fonts, borders, number formats, row heights, column widths, freeze panes, legend, and conclusion panel. Save the selected reference path in the job. Do not claim template matching from colors alone.

Resolve any newly discovered material ambiguity before proceeding. If the confirmed choice is no company brand, retain a short `自有品牌：本次不适用` section; do not guess ownership or silently remove it.

### 3. Audit before calculating

Normalize brands, ASINs, historical parent ASINs, dates, currencies, percentages, and numeric text. Add analysis columns beside raw values. Log out-of-scope products, duplicates, repeated parent estimates, missing parents, sentinel values, schema drift, source conflicts, incomplete periods, and different sampling rules.

Exclude only with a reproducible rule and explicit reason. Never silently repair an anomaly. Preserve the raw value, put the correction in a separate analysis field, and document the method and effect on totals. Keep correction detail in `数据说明`; do not repeatedly foreground correction history in the executive narrative.

西柚补查后仍缺量或额，逐项请用户补录或确认仅按匹配范围继续。默认留空，禁止把缺失当零、用邻位均值或卡价乘销量代填。仅在用户明确要求时另列估算情景，保留原值、方法与影响，不混入主口径。

### 4. Calculate with the correct grain

Read [references/analysis-rules.md](references/analysis-rules.md). Reconcile every brand's full link pool, then compare historical parents before children. Use all included records as share denominators and keep derived workbook values formula-driven.

Use actual calendar days for calendar-month totals and 30 only for explicitly rolling-30-day exports. Treat third-party revenue derived from current price × estimated sales as a snapshot estimate; lead with sales volume. Do not estimate total market size from an undocumented coverage rate. Show YoY and seasonality only with comparable evidence. Calculate Top1/Top2/Top3/Top5/Top10 share and HHI when concentration affects the market or strategy interpretation.

### 5. Select subjects dynamically

Select head brands, largest positive/negative contributors, share movers and entrants/exits dynamically; always retain confirmed core competitors and company brands in their dedicated sections. Reconcile all historical parents first. For each material brand, select parents covering at least 70% of gross movement: sum(abs(selected parent daily-sales delta)) / sum(abs(ALL parent daily-sales deltas)), not abs(brand net delta). Keep meaningful positive/negative offsets. Stable core/company brands still require their main sales parents. Save selected brands/parents and coverage; do not use call count as coverage.

Create one `priority_brands` registry before assigning display colors or drafting conclusions. It is the single source for highlighted roles, `selected_brands`, evidence priority and required conclusion placement. A positive percentage by itself is insufficient for `飙升品牌`: inspect absolute daily-sales gain, current scale, share gain, sample/estimation sensitivity and parent continuity. Record the selection reason. If a brand is shown as `飙升品牌` in `数据展示`, the growth section must name it explicitly (only secondary, non-highlighted brands may be grouped); otherwise remove that highlight before export. A brand may appear in more than one section, but a core/company role remains the display priority. See [references/priority-brand-contract.md](references/priority-brand-contract.md).

### 6. Enrich causes

When Xiyou Insight tools are available or the user requests traffic, advertising, keyword, price/promotion, or competitor root-cause analysis, read [references/xiyou-enrichment.md](references/xiyou-enrichment.md) and actually call the relevant Xiyou MCP tools. Enrich selected parents and representative children with natural traffic, SP, SB, SBV, SOR/product placement, named keywords, parent/category BSR, price, Deal/Coupon, page changes, child-switch timing, and listing age. Reconstruct the promotion rhythm across the month when price or Deal is a material cause.

Advertising/traffic depth is required for the core competitor, company main parents and material ad/traffic movers, not satisfied by a natural/paid percentage or a few top keywords. Read [references/advertising-deep-dive.md](references/advertising-deep-dive.md) and execute its supported MCP queries after configuration confirmation. Save dated ad-lane, keyword and response evidence, then explicitly connect the findings to operating choices. Do not use extra call counts as a substitute for answering the business questions.

This is a completion gate, not an optional embellishment. If the tools are available, a final causal report must contain a Xiyou call manifest and non-placeholder evidence for the selected material parents. Do not create a populated `西柚根因证据` sheet from source columns alone. If the tools are unavailable or calls fail after a bounded retry, finish the calculation workbook only when useful, mark the report `根因分析未完成`, list the missing evidence and failed/unavailable tools, and do not present hypotheses as a completed competitor analysis. Never invent ad type, keyword, budget, price history, page change, or historical parent relationship.

### 7. Synthesize, then edit for business decisions

Read [references/conclusion-writing.md](references/conclusion-writing.md) and [references/workbook-format.md](references/workbook-format.md). Draft the market section only after data approval. Reconcile all brand findings internally before presenting one complete manuscript for approval.

Use the synthesis workflow in [references/conclusion-synthesis.md](references/conclusion-synthesis.md) before drafting. Identify the reader's decision, the governing finding, its supporting reasons and the strongest counterevidence. Organize across observations without losing brand, historical-parent, child, period or unit. After drafting, perform the substantive review in [references/conclusion-review.md](references/conclusion-review.md). Numbers and evidence IDs do not by themselves constitute an explained conclusion.

For every priority brand, reconcile net/gross movement, ranked parent contributions and coverage, then review price/promotion, page/variation, child traffic, ad lanes, keywords and BSR/orders internally. Record dimensions as `observed`, `unchanged with comparable evidence`, `unavailable`, or `not material`. Alongside this evidence inventory, write the actual interpretation: question → scoped judgment → discriminating evidence → strongest alternative → business consequence. A list of tools called is not this brief. In the main prose lead with the judgment; use parent contributions and operating signals to explain it. The analytical drill-down order does not prescribe the reader-facing sentence order.

Separate supported descriptions/contributions, supported explanations, testable hypotheses and unknowns. Whole-report incompleteness does not erase useful local findings. Missing dates, missing historical membership and missing conversion data limit different claims; explain the affected scope rather than dissolving every judgment. After factual review, edit Chinese for judgment-first paragraphs and specific business meaning. Keep decisive numbers, dates, terms and caveats; move audit-only detail to supporting sheets. Remove repeated process commentary without increasing certainty.

Create the machine-checked `analysis.decision_review` described in [references/decision-review-contract.md](references/decision-review-contract.md). Re-read the underlying response lists and sibling membership for every priority keyword-gap claim; summaries alone can omit counterevidence. `validateFiles` now requires this review even for incomplete reports. Incomplete is a disclosure, not a bypass for unsupported operating advice.

Conclusion order: market movement and concentration; head-brand causes; growth brands; core competitors; entrants and true-new-vs-sample-entry status; company brand when known; comparable company vs competitor gaps; then actions.

Use a brand-level lead followed by separate material-parent paragraphs, with more space for the core competitor. Preserve decisive dates, action sequences, child switches and counterevidence; do not force an entire multi-parent section into two numbers or one short paragraph. Save the authored text in `narrative` and its supporting `evidence_ids`; the builder must not invent or summarize conclusions. Detailed observations and research follow-ups stay in evidence sheets. Distinguish observed facts, supported mechanisms and unresolved hypotheses.

### 8. Convert findings into operating choices

Strategies retain action, target, timing, reason, trigger, risk and success metric in structured fields, but the main panel uses an authored `narrative` explaining the operating choice naturally. Put research tasks in `research_followups`, not in place of operating strategies. Tie competitor tactics to an observed company gap. Without margin/inventory evidence, offer conditional tests, not invented budgets or profit-safe prices. Seasonal tactics require category-level demand evidence.

Order actions by business priority and dependencies. Distinguish which parent merits attention from which intervention is supported: a large loss can establish priority without identifying price or advertising as the cause. When alternatives remain, specify observable conditions selecting a single intervention, or give no intervention if none is supported. The company section explains the trade-off; strategies name target, change, conditions and continue/stop evidence. Missing budget data limits amounts, not every priority judgment. Do not force each paragraph to recommend an action or impose a fixed action count or measurement period.

No sample presence or missing self-ASIN is not evidence to stop, defer, maintain or reduce actual campaigns. Ask for the missing identifier once and continue independent market findings; use `not_applicable` to mean 'this report makes no company-specific operating recommendation', not 'the company has no business'. Never require a fixed number of strategies or observation weeks; choose interventions and measurement windows from the actual decision and available baseline.

### 9. Build and verify the approved manuscript

Use the Spreadsheets skill and `@oai/artifact-tool`. Resolve the bundled runtime with the workspace dependency loader. Copy this skill's scripts and the selected reference workbook into a writable task work directory, create that directory's `node_modules` junction to the loader-provided package directory, convert the inspected data into the job schema in [references/input-contract.md](references/input-contract.md), and run:

```text
node validate_manuscript.mjs <job.json>
node build_market_report.mjs --job <job.json> --out <report.xlsx> --preview-dir <qa-directory>
node validate_market_report.mjs --file <report.xlsx> --reference <reference.xlsx> --job <job.json> --preview-dir <qa-directory>
```

The builder and validator share `report_contract.mjs`: unconfirmed configuration, missing required sections and unsupported completion claims fail before export. Read [references/qa-checklist.md](references/qa-checklist.md) before delivery. Render reference/output at the same scale; inspect the ENTIRE conclusion panel including its last line, not just headers. The row estimator is a conservative guard, not a substitute for visual QA. Fix clipping by allocating more ordinary-height rows, never truncating prose or shrinking fonts. A structural PASS does not certify causal quality or exact visual matching.

For skill regression testing, first replay the reference's own data/evidence, then test another category. Record remaining discrepancies honestly. Synthetic fixtures test code only and must never be delivered as market findings. Return only the requested workbook and a brief test finding unless the user asks for intermediates.

Keep mechanical validation and editorial review separate. Record concrete text/evidence findings using `conclusion-review.md`; neither a structural PASS nor a self-assigned score proves decision quality or faithful reproduction of a reference.
母表品牌标色强制检查：环比、同比各自按该页 Z 列角色和 K 列品牌名，匹配该页 B 列同名品牌，不能按行号套色。两侧品牌同色，Z 使用母表角色标签色。飙升黄、公司蓝、竞品青、新进粉。上期无该品牌时只标本期。逐页校验实际填充色，漏色或错色须修复后交付。
