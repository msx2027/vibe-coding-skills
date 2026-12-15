# Release Routes

Use this file for deployment-route decisions, release readiness, handoff, and the internal drift-control gate.

## Contents

- `部署路线`
- `发布准备`
- `上下文交接`
- Internal `防漂移` gate

## Programming-Owned Production Security

Release safety in this skill covers engineering and runtime boundaries only.

Check these boundaries when applicable:

- Development and production isolation: separate environments, credentials, databases, storage, callbacks, provider modes, and data. Test data must not silently become production data.
- Production debug mode: debug pages, verbose stack traces, dev tools, sample accounts, seed routes, API explorers, and unsafe diagnostics are disabled or access-controlled.
- Database and cache exposure: databases, Redis/cache, queues, admin panels, internal APIs, storage management, and metrics endpoints are not broadly exposed to the public internet. If exposure is required, document the access-control owner and evidence.
- Secrets and logs: production secrets come from the approved configuration owner; logs, traces, errors, exports, and screenshots are redacted.
- Data change safety: migrations have backup/restore/rollback and data-loss notes; important multi-table or money/status changes have transaction and idempotency evidence.
- Public surface: preview links, admin paths, uploads, generated files, buckets, API docs, source maps, internal docs, health/metrics endpoints, and search indexing match the intended audience.
- Resource protection: request/body/upload limits, timeouts, retries, quotas, expensive jobs, and provider cost ceilings match the real traffic risk.
- Runtime change discipline: do not patch production files or databases manually as the primary release process. Use versioned source, migrations, deployment commands, and post-release verification.

Host-specific firewall, SSH, operating-system, container, or cloud controls belong in a deployment adapter for the real platform. Do not turn one server setup into a universal project rule. Never promise that application code alone prevents infrastructure attacks.

## `部署路线`

Goal: choose one deployment route before the agent changes external state or treats a preview URL as production.

Use this when the user asks where to deploy, wants a public URL, plans to hand off to a client/team, or has a stack but no production route.

Procedure:

1. Confirm the release target: local self-use, internal team, private beta, client delivery, public production, or demo only.
2. Read current stack, framework docs, package scripts, backend/database/storage/auth/provider needs, and deployment files.
3. Classify the app form: static frontend, SPA, full-stack web, API backend, serverless function, worker, mobile app, mini program, desktop/local tool, or automation script.
4. Compare deployment options and choose one primary route. Prefer managed, mainstream, official or framework-recommended routes for non-technical users when they fit.
5. Check Development and production isolation, env vars, secret storage, production owner, placeholder docs, and whether Production debug mode is disabled.
6. Check database, storage, migration, backup, restore, rollback, and seed data needs.
7. Check public/private exposure and Database and cache exposure: app privacy setting, admin path, upload files, internal docs, generated assets, preview URLs, database/cache/internal-service access, and search-engine indexing risk.
8. Check domain, HTTPS, CORS, OAuth redirect URI, webhook URL, callback verification, and provider console settings.
9. Check monitoring/logs, health check, support owner, cost/quota/billing owner, and provider lock-in.
10. Recommend one route. Reuse precise approvals for this version, audience, channel, cost, downtime, data operations and recovery. Ask only about missing or changed decisions.

Output:

- Recommended deployment route.
- Why it fits this project.
- Rejected routes and why.
- Required accounts and services.
- Env/secret plan.
- Data/migration/backup/rollback plan.
- Public/private exposure decision.
- Cost/quota notes.
- Pre-release blockers.
- User approval needed.

Invalid:

- Saying "just deploy to Vercel/Netlify/Render" without stack and backend/data evidence.
- Skipping privacy settings for public URLs.
- Treating preview deployment as production readiness.

## `发布准备`

Goal: check a usable product at a delivery milestone, including local self-use and free software. Reuse the current version's development evidence. Internal work and prototype feedback alone do not establish product quality.

Do not deploy first and explain later. Produce a release readiness report before changing external state.

Check:

- Release target: local handoff, internal team, private beta, public production, or client delivery.
- Environment separation: local, test/staging, production.
- Build/run commands and exact artifacts.
- Environment variables, secret storage, `.env.example`, key rotation needs, and production secret ownership.
- Domain, callback URLs, OAuth redirect URIs, webhook URLs, CORS, HTTPS, storage bucket, email/SMS/payment/provider console settings when relevant.
- Database migration plan, seed data, backup, restore, rollback, and data-loss risk.
- Third-party production/sandbox switch, quota, billing, rate limits, webhook signature, idempotency, and failure handling.
- Security/privacy: sensitive data, logs, admin accounts, password reset, access control, and dependency/license compatibility when it directly affects build or distribution.
- Monitoring and support: health check, error logs, request logs, alert owner, support path, known unverified items.
- Cost and resource limits: hosting, database, storage, provider API, email/SMS/payment fees, expected first-month risk.
- Public surface: README or handoff notes, user instructions, admin instructions, not internal truth docs.
- Fake-done check: no mock data, fake success state, unconnected backend, skipped migration, or sample-provider path is being presented as real production behavior.
- Git/release checkpoint: branch, commit, tag or release note when appropriate.

Output:

- Report the exact audience, funds mode and verdict below. Keep engineering readiness, user acceptance and action authorization separate.
- Blocking issues.
- Pre-release checklist.
- Deployment steps.
- Rollback steps.
- Post-release verification.
- Known risks and owners.
- User confirmations required.

For real users, verify applicable rollback, secret handling, migrations, production settings and monitoring. Record why a control is inapplicable to this target.

### Executable release verdict

Verify the versioned artifact locally or in an explicitly authorized isolated environment first. Record the outcome before distribution. Package-only work ends locally. For delivery, clear relevant manual acceptance items and verify authorization for this artifact, audience, channel, impact and recovery. Check destination state, perform only the approved action once, then verify actual version, access and business outcome. A trial has zero production actions. Tags, additional channels, installs and rollback need their own scope. Reconcile unknown results before retrying.

Set `schema` to `sliver-release-readiness/v3`. Bind `artifact_identity` (64 lowercase hex characters, SHA-256 of the artifact or its deterministic file manifest), `source_revision`, `target`, `funds_mode` (none/sandbox/real), `risk_lanes`, `evidence_planes` and `protected_controls` to corresponding host fields prefixed with `expected_`, including `expected_target` and `expected_funds_mode`. The coordinator takes these from the agreed scope and independently checked records for this revision, never by copying the candidate. Verify the referenced results before validation. The validator checks structure and agreement, not the contents of referenced files.

For each ready verdict include nonempty `spec_trace` and `expected_spec_trace` lists. Derive the expected criteria and permitted methods from the approved milestone before comparing the implementation. Complete the expected rows from independently inspected source, run logs and acceptance results. Reuse existing records by reference. Keep partial results for a hold or package-only verdict (empty lists allowed).

- One row per stable `criterion` (e.g. REQ-001/SCN-002, add the case ID for distinct assertions). Include `spec_revision`, `spec_review_ref` (original intent and counterexample), `implementation_ref`, `test_ref`, `before_ref`, `after_ref`, `acceptance_plane` (`product_journey` or `product_recovery`), `acceptance_ref` from that plane, `status` (`passed`) and `method`. Supply nonempty strings and distinct run references. Match every field regardless of row order.
- Use `tdd` for new or changed behavior and fixes. Include `red_reason` for the observed failure against the expected result, then verify the same test passed after implementation. A tooling failure or planned test is insufficient. Verify the chronology and actual assertions. A test and run pair can support multiple criteria only with the same outcome.
- For other methods replace `red_reason` with `basis_ref`. Use `preserved` for unchanged behavior with passing baseline and retest, `visual` for a bounded visual adjustment with before/after checks, or `approved_exception` with prior explicit approval and `exception_kind` (`prototype`, `generated`, `config`), alternative verification and recovery evidence. Enforce mandatory risk controls. Check the actual scope of approval before accepting any exception.
- Reconcile against current requirements and reviewed changes. Preserve historical results, recheck affected items and report any missing, stale or conflicting proof as a blocker. An old implementation may demonstrate preservation today. Missing RED for this change cannot be relabeled as preservation.

Before tests, derive the host-only `expected_recovery_pairs` from the reviewed milestone. Map each core journey criterion (unique key without surrounding whitespace) to a nonempty list of its highest-loss recovery criteria, e.g. `{"book":["last-slot","lost-reply"]}`. Keep the pairing independent of both trace lists. Check every core promise actually in scope and all applicable cases at its first usable milestone, before any earlier real use or charging. Inspect the final data and user recovery outcome against the reviewed rules. Missing applicable proof requires a hold.

Every ready trace needs both planes with distinct result references (different anchors in one report work). Pairs must point to traced `product_journey` and `product_recovery` rows respectively. Production and `money_entitlement` readiness require this mapping even for older v3 inputs. Include it for any other material risk such as scarce capacity in a trial. Ordinary existing v3 contexts without that risk can still use the two-plane check. The host owns scope completeness.

Each plane and control has `status` and `evidence_refs`. Use `collected` only for a verified pass with nonempty references. Mark a failed or skipped check `failed` or `unverified` with empty references and list the gaps in `blockers`. Reuse the existing evidence, including native or equivalent manual checks with object, method and actual result.

- Product: `product_journey` proves a real task and the resulting data against agreed experience targets. `product_recovery` proves a representative failure, safe recovery and correct final state.
- Code: `code_review` covers independent review of responsibilities, reuse, error handling and resolved findings. `regression` covers changed behavior and affected existing paths.
- Documentation: verify `docs_index`, `docs_drift` and `docs_budget` separately. A zero exit with skipped checks is unverified.
- Also include `build`, `runtime`, `protected_boundary` and `external_current_state`. Use `not_applicable` with a nonempty `reason` and supporting references only for absent document requirements, no protected risks (protected plane), or no external dependency, funds or entitlement (external plane). Tool absence is not an exemption.
- A build alone never qualifies a real-funds test candidate. Sandbox or real funds require `money_entitlement` even if both declarations missed it. With this lane require `lifecycle_state_effect`, `idempotency_replay` and `failure_recovery` in `protected_controls`, plus verified protected and external planes. Use an empty object when no controls apply.

The `--kind release` command is the only executable release-verdict interface.

```bash
python3 -B scripts/runtime_governance_contract.py --kind release --record <record.json> --context <host-context.json>
```

Report `verdict` with its exact `target`. A valid record can also report a hold.

| Target | Verdict | Scope |
|---|---|---|
| local | artifact_only | 仅完成本地打包 · verified build, funds mode none |
| local | local_ready | 仅限本地自用 |
| demo / internal | sandbox_ready | 仅限指定演示 / 仅限团队内测 · state funds mode separately |
| production | release_ready | 可发布至指定正式渠道 · sandbox funds excluded |
| any | defer / block | 暂缓交付 / 禁止交付 · list blockers |

Ready and package-only records require empty blockers. Existing v1/v2 packaging and hold records retain their limited meanings. A ready decision requires a fresh v3 check.

If deployment or rollback exposes possible existing damage, follow Business recovery in `effect-recovery-gates.md` through the `--kind recovery` check in `routes-rescue.md`. Keep old-item reconciliation open across authorized repair releases. Include its status and outstanding exceptions in the handoff.

If release is not completed in the current window, or another agent/user will continue the release, run `上下文交接` before ending.

## `上下文交接`

`context-handoff.md` is the sole procedure owner. This route contributes only
release-specific inputs: release target, artifact identity, deploy/migration
state, rollback, monitoring, public exposure, and still-unverified release
planes. Do not copy the general handoff procedure here.

## Internal Gate: `防漂移`

`project-flow.md` is the sole trigger and procedure owner. This release route
contributes only release evidence that may have drifted: confirmed target,
artifact/source identity, migration/rollback/monitoring state, Git boundary,
and public exposure. Load `project-flow.md` when this gate activates; do not
maintain a second drift-control procedure here.
