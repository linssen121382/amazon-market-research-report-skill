# Decision review contract

Required for all report builds, including partial ones. The existing schema_version remains 3; older jobs lack the new review and fail file validation until actually reviewed. Do not fabricate records or copy a generic approval. This is an internal JSON audit, not text to paste into the executive panel.

`analysis.decision_review = {version:1, strategies:[...], keyword_presence_checks:[...]}`.

One strategy review per zero-based strategy `index`:
- `action_mode`: `change`, `conditional_test`, or `no_recommendation`.
- `basis_kind`: `observed`, `sample_absence`, or `missing_data`. The latter two permit only `no_recommendation`; the authored strategy must then have `kind=not_applicable` and say the report cannot prescribe an action, not that actual operations should pause.
- `finding`, `scope`, `why_priority`, `alternative`: specific observed finding, its grain/period, comparative priority rationale and a genuine alternative explanation.
- `evidence_ids`: existing source/root IDs; `counterevidence`: nonempty list of `{evidence_id,finding}` recording actual contrary/contextual evidence inspected, not future checks.
- For actions: `target_verified:true`, actual `target_asins`, `intervention` (what changes), and `continue_stop` (measurement and decision rule). A verified target means known product identity, not proven profitability. Economic guardrails remain conditional. Data gathering alone is not an intervention.

For every inference that a keyword's natural traffic is missing at a child or parent, record a presence check:
`{query_call_id, keyword, scope:'child'|'parent', subject, claim:'none'|'observed'|'unknown', membership_call_id}`.
The query references a successful retained `get_keyword_asin_analysis` response. A parent check additionally references `get_asin_variations` and names its parent. Scan all returned matching children, not just the exported child. The validator rejects a `none` claim with positive sibling organic traffic or a truncated result list. Even a complete response supports only 'not observed by this provider/window', never zero sales, zero demand or zero conversion. `unknown` does not authorize absence wording. Current membership limits the check to current evidence, not historical membership.

This check does not prove prose semantics, optimal priorities or causal effects. Manually verify that the narrative agrees with the review fields. In particular, compare proposed priority terms against high-contribution terms already returned, distinguish child vs parent vs brand, and distinguish ASIN traffic scores from keyword traffic measures. Do not add or directly compare unlike units.

In the editorial review, compute source gross movement and report separately (a) any-investigated-parent coverage and (b) complete-evidence coverage. Missing coverage must remain visible even in partial reports. A single traffic call is 'investigated', not a completed mechanism. Include unresolved major parent contributions in the main brand synthesis without turning every gap into repeated disclaimer prose.

For market change with asymmetric missing sales, give original totals and a clearly labeled common-data sensitivity/comparable-parent view when it changes interpretation. Do not repair missing values to zero, relabel missing estimates as market exit, or call a sensitivity view the true market.

Regression: run `test_report_contract.mjs` and `test_decision_review.mjs`. Then run the new check against the actual previous bad claim and demonstrate rejection using retained raw evidence. Synthetic tests alone do not validate reproduction of a reference report.
