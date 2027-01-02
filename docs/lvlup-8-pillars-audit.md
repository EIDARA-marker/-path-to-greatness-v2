# LVLUP English — Eight-pillar implementation audit

Audit snapshot: 2027-01-02  
Baseline: `main` at `15a02da769ca2fb15bfcd0e932bd01e2cee70f0e`

This is a source/PR/CI audit, not a live signed-in end-to-end audit. A passing GitHub build is not proof that Supabase migrations, Edge Functions, external AI, persistence, or user journeys work in the deployed environment.

## Findings

| Pillar | Evidence found | Status |
|---|---|---|
| Individual learning path | PR #54 adds an authenticated learner-evidence snapshot for Vocabulary/Grammar and connects it to the AI tutor. Its own description says Reading, Listening, Writing, Speaking evidence and formal CEFR/IELTS results are not included. | Partial; not complete |
| Verified knowledge base | PR #55 improves four repeated Core Vocabulary examples and adds a duplicate-example validator. PRs #56–#60 address progress matching, CEFR duplicate resolution, incomplete-set labels, synonym/phrase wording, and A-list translations. | Partial; broad editorial review remains |
| Effective AI Coach | PR #54 adds structured AI response fields and server-loaded learner evidence. PR #53 describes session persistence and quota protections, but it is still a draft and needs deployed signed-in E2E checks. | Partial; evidence coverage and E2E remain |
| CEFR/IELTS preparation | The repository contains substantial exam migrations and question banks. PR #12 explicitly lists a real test runner, autosave/resume, audio, AI scoring, final scoring, and E2E as unfinished in that branch. | Existing foundations; release readiness not established |
| Learning analytics | `src/Growth.tsx`, `src/OutcomeHub.tsx`, and progress libraries exist. Source presence alone does not establish that every displayed metric is based on verified persisted learning evidence. | Needs evidence and persistence audit |
| Healthy competition | Battle, tournament, ranking, and progression code/migrations exist. PR #2 and PR #36 describe additional integration and reliability work, including migrations and end-to-end checks that remain pending in their PR descriptions. | Partial; security and live-flow verification remain |
| Accessibility/reliability | Responsive CSS and reconnect/persistence work exist. PR #53 describes account-isolated Vocabulary sync, Battle reconnect, and saved practice/submissions, but those changes are not merged into `main`. | Partial; device/accessibility and E2E checks remain |
| Trust/privacy/fairness | Main contains numerous RLS, RPC, answer-key, exam-session, messenger-removal, and server-scoring migrations. This is useful evidence, but the complete effective schema and live policies still need a safe-environment verification. | Strong foundations; full verification remains |

## Immediate blockers observed

1. PR #59's first Validate application run failed at the Vocabulary IPA validator because the phrase `at the crack of dawn` had no matching IPA entry. The entry was added on the PR branch. The subsequent `Validate application` and `Build Check` runs both completed successfully for head `f713d969861fcb9d212e43756a88c3f72598075e`. This clears the automated validation blocker; editorial review and integration are still pending.
2. PRs #56–#60 each modify the same large `public/apps/lugat.html` file from the same `main` baseline. They must be integrated and regression-tested as a coordinated set; merging them blindly one by one risks conflicts or overwriting one another's edits.
3. Multiple substantial PRs are still drafts or have dirty merge states. Their existence does not mean their changes are part of `main`.
4. The README's feature/status description is inconsistent with the newer implementation and PR history; it needs a source-verified update after the implementation inventory is complete.
5. No production deployment is authorized by this audit. Supabase migrations/Edge Functions and Vercel production must remain unchanged unless explicitly approved by the owner.

## Recommended execution order

1. Resolve and integrate the Vocabulary PR group (#55–#60) on a dedicated integration branch; require both Build Check and Validate application to pass.
2. Review and integrate the learner-first AI foundation (#54), then expand the evidence snapshot to Reading, Listening, Writing, Speaking, and validated exam outcomes.
3. Review Grammar/practice and cross-skill persistence changes (#51, #53, #46, #36); resolve dirty branches and verify migrations/RPC contracts before integration.
4. Finish the CEFR/IELTS runner and scoring gaps identified in #12 without changing existing question banks unless a specific defect is proven.
5. Audit Growth/analytics calculations against persisted server-authoritative evidence.
6. Verify Battle/tournament anti-abuse, RLS, reconnect, and reward idempotency.
7. Run mobile/tablet/desktop accessibility, slow-network, refresh, reconnect, and signed-in cross-account tests.
8. Update product documentation and perform a final regression review.

## Completion rule

A pillar may be marked complete only after code review, automated checks, and the relevant end-to-end/security/content checks have passed. Draft PRs, source-only changes, and successful builds alone are not completion evidence.

## Execution update — 2027-01-02

- PR #59 automated checks now pass after adding the missing IPA entry: both `Validate application` and `Build Check` succeeded for the corrected head.
- PR #56–#60 have been consolidated into draft PR #62, `Integrate coordinated Vocabulary quality fixes (#56–#60)`, rather than being merged independently. The integration includes exact-unit progress matching, CEFR duplicate-level resolution, expected-count labels for the two sets with known expected counts, synonym/near-expression wording and data edits, A-list translation updates, and the missing IPA entry.
- PR #62's GitHub Actions validation was still running at the time of this update. Its Vercel status was a Preview deployment, not a production deployment. The PR remains draft and must not be merged until CI and editorial/regression checks pass.
- No production deployment and no Supabase migration/function deployment were performed.
