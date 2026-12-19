# LvlUp quality audit — 2026-12-19

## Scope and evidence

Repository: `EIDARA-marker/-path-to-greatness-v2`  
Audit branch: `audit/official-exam-compliance`

This document records only issues confirmed from repository files and the latest exam migration. It is not a claim that the application has been fully tested in a browser or against a live Supabase project.

## Confirmed product gaps

The current README explicitly records these as not implemented or not verified:

- Supabase content/progress is not fully wired to frontend screens.
- Profile creation, username editing, and real learner statistics are incomplete.
- Admin CRUD and server-side admin workflows are incomplete.
- Battle matchmaking and rating are incomplete.
- Persistent review scheduling and due queue are not wired.
- Shop purchases, wallet/transactions, inventory, and equip flow are incomplete.
- Writing submission persistence and scoring are incomplete.
- Speaking recording and evaluation are incomplete.
- AI features are planned, not implemented.
- Vocabulary has 1,000 entries; only 10 of 141 Grammar topics have full Uzbek lesson explanations.

These are release blockers for a production-ready learning platform, not cosmetic issues.

## Exam-mode findings

The latest migration `supabase/migrations/20261218000100_use_v50_exam_banks.sql` hard-codes these bank counts:

| Track | Listening | Reading | Writing | Speaking | Total records |
|---|---:|---:|---:|---:|---:|
| CEFR Multilevel | 35 | 35 | 3 | 3 | 76 |
| IELTS Academic | 40 | 40 | 2 | 3 | 85 |

The RPC also requires exact bank version 50, a fixed number of parts and listening scripts, answer keys for Listening/Reading, and non-empty Listening stimuli.

Important: these counts are question/task records, not necessarily official exam item counts. They must not be silently described as a 90-question exam. Product requirements must explicitly distinguish scored questions from Writing/Speaking tasks.

The same migration sets the initial session deadline to 45 minutes for CEFR and 30 minutes for IELTS. This is not sufficient evidence of the complete official exam timing; stage-specific timing, breaks/instructions, and transitions must be verified in the full session flow.

## Reading validation limitations

The repository includes `npm run validate:reading` and a validator at `tools/validate-reading.mjs`. The validator checks structure, counts, duplicate prompts, presence of answer keys, option counts, and word-count ranges. Those checks do not prove:

- that every answer is supported by the passage;
- that distractors are plausible but unambiguously wrong;
- that the CEFR/IELTS level is appropriate;
- that instructions and task types match the current official test specification;
- that the UI renders and grades each question type correctly.

Human editorial review and runtime tests remain necessary.

## Required implementation sequence

1. Inspect the full exam frontend, RPCs, schema, storage policies, and scoring functions together.
2. Resolve the product requirement for CEFR/IELTS task counts and official timing before changing bank counts.
3. Test Listening playback, hidden transcript behavior, answer persistence, and stage transitions.
4. Test Writing save/retry/evaluation and Speaking audio upload/deferred submission/evaluation end to end.
5. Verify final score calculations and result persistence with deterministic test cases.
6. Audit every Reading bank with both automated validation and editorial answer-evidence review; do not modify shared practice banks without checking their consumers.
7. Complete the core learning flows: Vocabulary, Grammar, Review, profile/progress, admin, Battle, and Shop.
8. Run build, validation, and integration tests; only then open a production release PR.

## Release policy

Do not merge this audit branch or deploy it as a production release until implementation and tests are complete. A successful TypeScript/Vite build alone is not proof of exam compliance or working persistence.

## Implementation progress

### Completed in this branch

- Added `supabase/migrations/20261219000100_fix_full_exam_result_scoring.sql`.
- Final exam results now include Listening, Reading, Writing, and Speaking scores, a four-skill score array, and an overall score when both AI-scored skills have valid machine-readable scores.
- Added the CEFR raw-score conversion and IELTS Listening/Reading band conversion on the database side, aligned with the existing FullExam frontend conversion tables.
- Added normalized answer matching for objective questions, including order-independent multi-select arrays.
- Missing or invalid AI scores are reported as an incomplete AI assessment rather than silently treated as zero.
- The PR remains a draft. The migration has not been applied to the live Supabase project, and browser-level exam tests are still outstanding.

### Verification still required for this change

- Apply the migration to a non-production Supabase environment and verify it compiles.
- Run deterministic cases for all four skill scores, missing AI feedback, CEFR conversion boundaries, IELTS band boundaries, and multi-select answer order.
- Complete a full CEFR and IELTS attempt in the browser and confirm that the persisted final result matches the visible report.
- Verify that certificate data uses the final four-skill result and never presents a platform estimate as an official certificate.
