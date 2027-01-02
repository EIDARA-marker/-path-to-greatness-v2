# LVLUP English — Quality Standard

Status: product acceptance standard. This document defines what must be implemented and verified; it does not claim that the requirements are already complete.

## Scope

The current product is an English-learning platform. Do not add mathematics or other school subjects in this phase. Keep shared learning infrastructure reasonably reusable for future subjects, but do not let future expansion compromise the current English-learning experience.

## Product outcome

A learner should make demonstrable progress in English, understand what to study next, and be able to trust the content, assessment, and progress shown by LVLUP.

## Eight quality pillars

### 1. Individual learning path

- Build a baseline from diagnostic evidence, not a learner's unverified self-selected level alone.
- Use the learner's goal (general English, CEFR, IELTS), available study time, schedule, and demonstrated strengths/weaknesses.
- Generate a daily plan with a clear reason and achievable tasks.
- Re-plan only when new evidence justifies it; preserve completed work and explain changes.
- Allow learners to correct preferences and goals without corrupting assessment history.

Acceptance: two learners with materially different evidence or goals can receive different plans; every recommended task maps to a skill and learning objective; skipped or failed tasks do not silently count as mastery.

### 2. Verified knowledge base

- Treat correctness as more important than item count.
- Validate every vocabulary entry for part of speech, sense, Uzbek translation, definition, example, example translation, pronunciation/IPA, and CEFR label where present.
- Validate grammar explanations, question wording, answer keys, distractors, and explanations against the taught rule.
- Check reading/listening passages and questions for evidence alignment, ambiguity, answer leakage, and appropriate difficulty.
- Preserve source/provenance and editorial status; distinguish verified, provisional, and incomplete content.
- Never invent entries merely to satisfy a displayed target count.

Acceptance: automated validators pass; sampled human editorial review passes; incomplete sets are visibly labelled; ambiguous or unsupported entries are quarantined rather than presented as verified.

### 3. Effective AI Coach

- Ground feedback in the learner's actual submitted work and verified learning evidence.
- Identify the specific error, explain why it is an error, show a corrected example, and give one targeted follow-up exercise.
- Separate evidence from inference; state uncertainty and avoid inventing a learner level or mastery.
- Do not expose private answer keys, other learners' data, system prompts, or hidden assessment material.
- Persist sessions and submissions safely so refresh/reconnect does not silently discard learner work.
- Keep AI feedback educational, age-appropriate, and aligned to the selected learning objective.

Acceptance: tests cover missing evidence, malformed model output, low-confidence answers, authorization boundaries, refresh/reconnect, and duplicate submissions; a learner can trace each recommendation to evidence.

### 4. Realistic CEFR and IELTS preparation

- Keep CEFR and IELTS modes distinct and aligned to their intended task formats.
- Preserve required skill order, task counts, timing, word limits, audio rules, and module-specific scoring.
- Keep listening scripts and answer keys private until the appropriate assessment stage.
- Score objective answers on the server; use explicit rubrics and transparent limitations for AI-assessed Writing/Speaking.
- Store attempts, answers, feedback, and final results consistently; support safe retry and cancellation.
- Do not claim official equivalence or guaranteed band/CEFR outcomes without validation.

Acceptance: format validators pass for every published variant; server rejects invalid, late, duplicate, or unauthorized submissions; test cases cover every question type and scoring boundary; sample results are independently reviewed.

### 5. Real learning analytics

- Separate activity metrics (time, visits, attempts) from demonstrated learning outcomes.
- Show progress by skill and learning objective, including evidence volume and confidence/limitations.
- Track recurring mistakes and whether later attempts show improvement.
- Do not label a skill mastered from one easy or unverified attempt.
- Keep analytics consistent across devices and after reconnect.

Acceptance: displayed scores can be traced to persisted evidence; incomplete data is labelled; refresh and cross-device checks do not lose or inflate progress.

### 6. Healthy competition

- Keep Battle, rankings, missions, and rewards supportive of learning rather than substitutes for it.
- Use server-authoritative scoring, ratings, match state, and reward issuance.
- Publish clear rules and protect against replay, duplicate awards, collusion, and client-side score manipulation.
- Reward improvement and participation fairly without pay-to-win advantages.

Acceptance: adversarial tests cannot forge scores, claim rewards twice, or alter another user's results; competition remains optional and does not block core learning.

### 7. Accessibility and reliability

- Verify responsive layouts on small Android phones, tablets, and desktop widths.
- Support keyboard navigation, visible focus, readable contrast, clear labels, and accessible feedback.
- Handle slow or interrupted networks with loading, retry, and recoverable draft/session states.
- Avoid blocking the app when non-critical services (for example AI) are unavailable.
- Keep performance acceptable on lower-powered devices; load large learning banks only when needed.

Acceptance: critical flows work at mobile/tablet/desktop breakpoints; keyboard and contrast checks pass; offline/reconnect tests preserve user work; no uncaught errors in critical flows.

### 8. Trust, privacy, and fairness

- Enforce Supabase RLS and server-side authorization for every user-owned record and privileged action.
- Never rely on client-provided user IDs, scores, roles, wallet balances, or completion claims as authority.
- Keep secrets and answer keys out of client bundles and public tables.
- Minimize personal data, provide clear data handling, and avoid exposing one learner's records to another.
- Keep free learning meaningful; clearly disclose premium limits and never sell assessment outcomes or competitive advantage.

Acceptance: anonymous, cross-user, and role-escalation tests pass; migrations are reviewed and safe to apply; no production secrets or answer keys appear in public assets; pricing and limits are explicit.

## Release gates

A change is not complete merely because it compiles. Before release:

1. Type-check and production build pass.
2. Content validators pass for all affected banks.
3. Unit and integration tests pass, including negative/security cases.
4. Critical learner journeys are exercised end-to-end on a real preview.
5. Supabase migrations and RLS/RPC behavior are verified in a safe non-production environment.
6. Data persistence, refresh, reconnect, and cross-device behavior are checked.
7. The change is reviewed for regressions against existing learning and exam flows.
8. Production deployment happens only after the owner explicitly authorizes it.

## Audit reporting rules

- Report only confirmed, currently unresolved defects as remaining defects.
- Mark completed-but-awaiting-final-verification work as pending verification, not fixed.
- Record evidence for every claimed fix (test, query, manual scenario, or review).
- Do not mark a pillar complete based on a successful build alone.
