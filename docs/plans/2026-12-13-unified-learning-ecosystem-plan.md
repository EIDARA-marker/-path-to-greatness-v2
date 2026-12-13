# Implementation Plan — Unified Learning Ecosystem

**Branch:** `audit/unified-learning-ecosystem`  
**Baseline:** current `main`  
**Execution rule:** work in small, reviewable commits. Do not change production directly. Do not delete user data. Do not claim a feature is complete until the acceptance test passes.

## Phase 0 — Protect the baseline and reconcile database state

1. Record the main commit, current Vercel production deployment and existing open PRs.
2. Compare the repository migration files with the live Supabase migration ledger. Map each applied migration to its source file or identify it as dashboard/manual SQL. Do not run `supabase db push` while this is unresolved.
3. Review the four RLS-enabled/no-policy tables and verify grants before changing policies.
4. Restrict anonymous execution of `shop_unequip_item` and `xp_award` after verifying authenticated callers remain supported. Review mutable search-path functions.
5. Add a test runner and CI test step before implementing business-logic changes.

**Exit criteria:** database change process is safe; CI runs both build and tests; no migration is replayed.

## Phase 1 — One source of truth for learning activity

1. Define shared learning-attempt and review-item contracts for vocabulary, grammar, reading, listening, speaking and writing.
2. Use Supabase as the account-level source of truth. Keep local fallback content only for offline/read-only resilience; do not treat browser-only progress as authoritative.
3. Build a validated parent/iframe message bridge for the current Vocabulary app, or replace it with the React Vocabulary component after comparing feature parity. Persist word-level progress and review state under the authenticated user.
4. Make Reading attempts retain meaningful attempt history and record wrong-answer details.
5. Add Listening content/attempt persistence and an Admin-managed Listening content source. Preserve the existing speech-synthesis fallback, but clearly label it as generated voice rather than recorded native audio.
6. Persist Speaking transcripts, feedback and private audio recordings. Audio analysis must remain explicitly separate from transcript-only feedback until implemented.
7. Resolve Writing tasks against published Supabase task records. Add database records for IELTS tasks. Persist every submission and its feedback, and surface any persistence error.
8. Extend Review so wrong answers and due learning items from every supported skill can be reviewed in one place. Preserve existing Vocabulary/Grammar review data during migration.

**Exit criteria:** for every supported skill, a user can complete an activity, see a saved attempt, reload or sign in on another device, and find relevant progress/review data.

## Phase 2 — Unified Profile and recommendations

1. Use the safe leaderboard RPC rather than direct cross-user reads of `learner_stats`.
2. Add per-skill totals, recent scores, completion counts, due reviews and trends.
3. Keep raw scores and mastery estimates separate; document each calculation.
4. Build recommendations from actual weak-topic/error data, with an explanation for each recommendation.

**Exit criteria:** Profile reflects saved source records, and every displayed metric can be traced to its underlying data.

## Phase 3 — Content administration

1. Ensure Vocabulary, Grammar, Reading, Listening, Speaking and Writing consume published Supabase content first.
2. Add Listening content management and validation.
3. Add preview/publish states, required-field validation and safe ordering.
4. Verify Admin-only CRUD with a normal account and an admin account.

**Exit criteria:** an Admin content change appears in the learner module without a code deployment; normal users cannot write to Admin content.

## Phase 4 — Battle, Shop and incentives

1. Test Battle room creation, question selection, answer submission, scoring, rating, tie, timeout, reconnect and duplicate submission.
2. Confirm Free/PRO rating scopes remain separate and no Shop purchase can change Battle scoring.
3. Verify Shop purchases, QC/DC deductions, transaction history, inventory, equipment and unequip. Reconcile PR #9 changes rather than blindly merging its old branch.
4. Keep cosmetic products cosmetic. If useful learning products are added, make them optional content/organisation tools, never paid competitive advantage.
5. Show the user what each product does before purchase.

**Exit criteria:** no duplicate charges, no balance corruption, equipped products appear in their intended UI, and Battle remains knowledge-based.

## Phase 5 — Product simplification and competition readiness

1. Keep DTM excluded.
2. Remove/hide non-core Pass, character/collection and random mini-game routes from the primary navigation without deleting historical data.
3. Simplify the main navigation around Learn, Practice, Battle, Review and Profile.
4. Update README and add a judge-facing feature map, architecture diagram, test evidence and demo script.
5. Run mobile, accessibility, performance and end-to-end checks.
6. Verify Vercel Preview before any production release.

**Exit criteria:** a judge can follow one learner journey from learning through feedback, review, competition and measurable progress without encountering placeholder or disconnected features.

## First implementation slice

Start with the safest high-value fixes that use existing live schema:

- Profile: replace the RLS-blocked direct global leaderboard query with the existing authenticated `ptg_global_leaderboard` RPC.
- Writing: resolve CEFR tasks by published title/ID and fail visibly if submission or feedback persistence fails.
- Reading: verify the existing attempt-save path and add a repeatable test for it.
- Shop: carry forward the already-reviewed QC/DC wallet fix and correct daily reward messaging only after comparing the branch and live function.
- Security: prepare a small, reversible grant-hardening migration for anonymous execution of authenticated-only RPCs, after migration-ledger reconciliation.

Do not combine a broad UI redesign with these data-integrity fixes.
