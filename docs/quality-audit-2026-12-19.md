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

## Live Supabase cross-check

The connected `path-to-greatness` database was inspected read-only. Its published IELTS Academic v50 bank has 40 Listening questions and four populated audio scripts, but the question-to-audio mapping is wrong:

- Part 1 audio is about enrolling on a photography course; its linked questions ask about university accommodation, a conference, and a research library.
- Part 2 audio is a tour of a sculpture park; its linked questions ask about a coastal field study, a research placement, and conference administration.
- Part 3 audio is a community-garden research discussion; its linked questions refer to professional-development sessions and conference presentations.
- Part 4 audio is a lecture about urban trees; its linked questions refer to a museum research project.

The same v50 IELTS Listening bank stores all 40 questions as multiple choice even though the audio instructions call for form completion, map labelling, and note completion in several parts. This is a content integrity blocker: the audio and question set cannot be treated as one valid test.

The published CEFR v50 Listening set was also inspected. Its six audio parts and 35 questions were coherent on the reviewed question/script mapping, with short-dialogue MCQ, note completion, speaker matching, facilities matching, and lecture notes.

IELTS Academic Reading v50 has 40 questions across three passages. The passages contain approximately 766, 792, and 774 words (about 2,332 total), and the bank includes varied reading task types. This passes the broad official total-length and task-variety checks, but a full answer-evidence editorial pass is still required.

Official IELTS format reference: https://www.ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening

## IELTS Listening v51 correction prepared

- Added `supabase/seed_data/ielts_academic_listening_v51.json` with 40 questions aligned to the existing four IELTS audio scripts.
- New Listening distribution: Part 1 form completion (10); Part 2 map labelling (5) plus multiple choice (5); Part 3 multiple choice (10); Part 4 note completion (10).
- Every objective answer includes a private evidence phrase in its scoring rubric. The migration verifies that evidence occurs in the corresponding audio script before publishing.
- Added a migration that clones the already-reviewed Reading/Writing/Speaking sections from v50, inserts the corrected Listening section, validates the 85-record structure and publishes v51.
- Updated `start_full_exam` so CEFR continues to use v50 while IELTS uses v51, and updated the frontend variant counter accordingly.
- Added accepted-answer alias support for short-answer fields and order-independent multi-select scoring.

The two new migrations were executed inside a single explicit database transaction and rolled back. The dry run returned `DRY_RUN_OK`; no v51 bank or schema change was left in the live database. Production remains on its existing state until the branch is reviewed, CI passes, and the frontend is ready to ship with the database migration.

### Further implementation in progress

- Added a script-aware admin import RPC. It accepts Listening scripts with speaker turns, permits TTS-only playback when no uploaded audio file exists, validates each Listening answer against its part transcript, and supports the task types rendered by the exam UI.
- Updated the admin paper template so Listening/Reading question distributions follow the configured part counts and use varied task types instead of generating every question as multiple choice.
- Updated exam variant selection to rotate through every published version from the track's baseline (CEFR v50+, IELTS v51+) rather than permanently pinning the app to one version.
- Added a Speaking completion guard: the exam cannot finish while a recording is active or a transcript/recording has not been saved for every Speaking task.
- The admin import RPC was exercised in a rolled-back transaction using the v50 non-Listening sections plus the corrected v51 Listening data. It created and validated a temporary 85-record IELTS variant; the transaction was rolled back afterward.

## Supabase RPC security review

The live database linter reported 26 `SECURITY DEFINER` functions executable by `anon`. Inspection showed that most are user-specific mutations, admin actions, or internal trigger/helper functions; several already check `auth.uid()`, but exposing them as anonymous RPC endpoints is unnecessary.

Added `20261219000400_restrict_anon_security_definer_rpcs.sql`:
- Revokes direct API execution from internal trigger/helper functions.
- Restricts user-specific and admin RPCs to authenticated callers, preserving their existing in-function ownership/admin checks.
- Keeps only four read-only endpoints public: current season, leaderboard, season board, and certificate verification.
- A transaction-only check confirmed the anonymous SECURITY DEFINER list falls from 26 to those four public read endpoints. The transaction was rolled back; the live database permissions are unchanged.

## IELTS Academic v52 — Writing and Speaking corrections

The live v51 paper still had two format gaps: Writing Task 1 described a line graph without rendering one, and Speaking Parts 1 and 3 each presented only one broad prompt rather than a set of interview/discussion questions.

Prepared v52 as a new immutable paper:
- Writing Task 1 now has a rendered line graph with four commuter categories and two years; the chart renderer scales its vertical axis dynamically and displays the unit.
- Speaking Part 1 now contains two familiar-topic groups with six short interview questions.
- Speaking Part 2 now contains a full cue card with bullet prompts and the one-minute preparation / one-to-two-minute long-turn instruction.
- Speaking Part 3 now contains five follow-up discussion questions.
- Listening and Reading are copied unchanged from the validated v51 paper.
- The v52 migration was executed in a transaction and rolled back; the dry run confirmed 85 records (40 Listening, 40 Reading, 2 Writing, 3 Speaking) and one rendered Writing chart. Production remains on v51 until this follow-up is reviewed and deployed.

## Production release verification — 2026-12-19

Follow-up PR #20 was merged as `6248884d131835f0e3aefd1f0112cb5812f102c0`. Vercel Production deployment `dpl_6gJh52GQqTwzdUZMgur2K79gPTQi` reached `READY`; the production alias returned HTTP 200 and served the updated Full Exam bundle with the dynamic Writing chart renderer.

Supabase migration `20261219000500_publish_ielts_writing_speaking_v52.sql` is recorded as applied. Post-deploy database checks confirmed:
- IELTS Academic v52 is `published`.
- 85 records: 40 Listening, 40 Reading, 2 Writing, 3 Speaking.
- Four Listening scripts; no missing objective answer keys.
- One Writing Task 1 chart payload.
- The Full Exam start RPC selects IELTS v52.
- Only the four intended read-only SECURITY DEFINER RPCs remain executable by `anon`.

The v52 Speaking prompts were read back from the live database and confirmed: six Part 1 interview questions, a Part 2 cue card with 60-second preparation and 120-second response settings, and five Part 3 discussion questions.

This confirms deployment and database content, not a complete end-to-end authenticated learner test. Audio recording, upload, AI marking, certificate issuance, and mobile-browser playback still require signed-in user-path testing.

## Further Full Exam hardening — 2026-12-19

PR #21 added IELTS Writing minimum-length validation: Task 1 requires at least 150 words and Task 2 at least 250 words. The guard is bypassed only after the official section deadline so automatic submission cannot become stuck. Build and application validation passed; Production deployment `dpl_ESosBTXTHWRchR2b4yKnsMKPp83S` reached READY. The production Full Exam bundle was checked for the word-count guard and deadline bypass.

PR #22 added required Speaking audio persistence:
- A Speaking part cannot be saved without an audio recording or an already-saved audio path.
- The full Speaking stage cannot be completed until every part has both a saved recording and transcript.
- Recorder MIME selection now chooses a browser-supported WebM, MP4, or OGG type accepted by the private `speaking-recordings` bucket.
- The AI still assesses the transcript for language content only; pronunciation is not claimed to be scored from transcript text.

Build Check, application validation, and Vercel preview passed. Production deployment `dpl_DqwH42qbEGCBRc2iFqibKUTUHo75` reached READY; production returned HTTP 200 and the served Full Exam bundle contains both audio-save guards and the Writing minimum-length guard.

Still not end-to-end verified: a signed-in learner recording and uploading audio on a real Android browser, delayed Speaking submission across a later session, and the actual AI evaluation/score/certificate flow. These require a real test account and a real microphone session; database and bundle inspection alone cannot prove them.

## CEFR Multilevel Speaking v51 production correction — 2026-12-19

PR #23 was merged as `ddba08b957ed6da7c4a08a95ba5dcf0ef162c5ba`. The live CEFR v50 Speaking bank had unrelated stimuli in all three parts and literal escaped newline characters. The Full Exam prompt style also collapsed line breaks.

Migration `20261219000600_publish_cefr_speaking_v51.sql` is applied. Live database verification confirmed:
- CEFR Multilevel v51 is published.
- 76 records: 35 Listening, 35 Reading, 3 Writing, 3 Speaking.
- Six Listening scripts and no missing objective answer keys.
- All three Speaking prompts now have real line breaks and no unrelated stimulus.
- The Full Exam start RPC requires CEFR v51 while retaining IELTS v52.
- The frontend variant selector now uses CEFR v51 as its baseline.

Vercel Production deployment `dpl_FwiBN7ybRhFgyWXwddtKFRaXHJZD` reached READY; the production app returned HTTP 200 and its served CSS contains the prompt line-break rule.

## Next content-quality item identified

IELTS Academic Reading v52 has 40 objective questions with answer keys and explanations, but the private `scoring_rubric.evidence` field is empty for all 40. This does not mean the answer keys are absent; the live checks found zero missing keys and zero multiple-choice keys outside their options. It does mean that the bank lacks a separate source-evidence field for a question-by-question editorial audit. Add passage-grounded evidence only after checking each answer against its passage; do not fabricate evidence from the explanation alone.

## IELTS Academic Reading v53 production correction — 2026-12-19

PR #24 was merged as `c9363edb08ad17477a22536e65539a019752e949`. The v52 Reading bank had 40 answer keys and explanations, but no separate passage-evidence field. Editorial checking also found one unsupported answer: Part 3 Question 40 named water quality as an authority-measured indicator, while the passage listed waste volumes, employment stability, local purchasing and public attitudes.

Migration `20261219000700_publish_ielts_reading_evidence_v53.sql` is applied. Production checks confirmed:
- IELTS Academic v53 is published with 85 records: 40 Listening, 40 Reading, 2 Writing, 3 Speaking.
- All 40 Reading keys have a separate evidence phrase.
- Every evidence phrase is present in its corresponding passage; zero mismatches.
- No missing Listening/Reading answer keys.
- Part 3 Question 40 now accepts `waste volumes`.
- Full Exam start RPC requires CEFR v51 and IELTS v53.

Vercel Production deployment `dpl_GB5Xn289qU3SmZvGjpFC22ZHvom3` reached READY. The production app returned HTTP 200, and its served Full Exam bundle selects IELTS v53 and CEFR v51.

## CEFR Multilevel Reading v52 production correction — 2026-12-19

PR #25 was merged as `6afeda7fec271676f525665b5d5f06ee8bdb0580`. Editorial review of the Christopher Wren passage found three incorrect answer keys in v51: Q26, Q27 and Q28.

Migration `20261219000800_publish_cefr_reading_evidence_v52.sql` is applied. Production verification confirmed:
- CEFR Multilevel v52 is published with 76 records: 35 Listening, 35 Reading, 3 Writing, 3 Speaking.
- All 35 Reading answer keys have passage-grounded evidence; zero evidence mismatches and zero missing objective keys.
- Wren passage corrections: Q26 FALSE, Q27 TRUE, Q28 FALSE, with explanations.
- Full Exam start RPC now requires CEFR v52 while retaining IELTS v53.
- Vercel Production deployment `dpl_Fn1AbJCiXZbqWnaP2yGBtUM5E4HB` reached READY; production returned HTTP 200 and the served bundle selects CEFR v52 and IELTS v53.

## CEFR Multilevel Listening v53 production correction — 2026-12-19

PR #26 was merged as `06f100fb65726aa7910c2be189c6b234e810bb1f`. The CEFR v52 Listening bank had 35 answer keys across six coherent scripts, but no separate audio-evidence phrases.

Migration `20261219000900_publish_cefr_listening_evidence_v53.sql` is applied. Live Supabase verification confirmed:
- CEFR Multilevel v53 is published with 76 records: 35 Listening, 35 Reading, 3 Writing, 3 Speaking.
- All 35 Listening answers have script-grounded evidence; all 35 Reading answers retain passage-grounded evidence.
- Zero missing objective answer keys.
- The Full Exam start RPC requires CEFR v53 and IELTS v53.
- Build Check and application validation passed; Vercel preview reached READY. Production deployment is being checked.

## Player profile identity improvements — 2026-12-19

PR #27 was merged as `69b38a8ab453f7c2e4fda1ace96de5f535da5e3a` and added an editable nickname field. It uses the existing authenticated-owner profile policy and the existing database trigger, which allows the first nickname free and charges 100 DC for later changes. Duplicate names and insufficient DC are surfaced to the user.

PR #28 was merged as `947d7e2560730543a355c8e60b85a8809361c5a4` and displays the permanent numeric Player ID on the profile with a copy action. The ID remains server-generated and immutable. Live database check found all nine existing profiles have valid numeric Player IDs.

Production deployment `dpl_F8E6xdBh8c9htncCSqFnzF89hTFN` reached READY; the production app returned HTTP 200 and the served profile bundle contains the nickname editor and Player ID display.

Remaining related gap: the database already contains reserved Admin Player IDs and Super Admin assignment RPCs, but the AdminUsers interface does not yet expose the assignment workflow.

## Reserved Player ID administration — 2026-12-19

PR #29 was merged as `8412bbded9a3ae73cd828d96e9f7c9b8336d99f0`.
- Added a Super Admin-only reserved Player ID assignment panel in AdminUsers.
- The panel loads the selected account's current Player ID, lists available reserved IDs, and calls the existing `admin_assign_player_id` RPC.
- Extended `admin_find_users` to match the numeric `profiles.player_number` field.
- The database search migration `20261219001000_admin_search_player_id.sql` is applied.

Validation: Build Check and application validation passed; Vercel preview and Production reached READY. A transaction-only test found one account by its numeric Player ID and successfully assigned a reserved ID using a Super Admin claim; the transaction was rolled back. The production AdminPanel bundle contains the reserved-ID panel and assignment action.

## Shop Player ID market — 2026-12-19

PR #30 was merged as `71a8e789ebb30c3c5d9627e0ab9f3c573930d4df`. The Shop now reads the available special IDs from `list_shop_player_ids`, displays DC prices and the current Player ID, and purchases through `shop_purchase_player_id`. A transaction-only purchase test returned success with the expected DC debit and was rolled back. Production deployment `dpl_4WKHF8mLEA7BJ8afJThK5sFF3fMe` reached READY; the production Shop bundle contains the marketplace and RPC calls.

## Writing Practice persistence — 2026-12-19

PR #31 was merged as `837629ed673634662728cfd1ddaa03ccfcb8eafd`. The old WritingPractice code only attempted to save CEFR tasks with numeric IDs, but current CEFR task IDs are strings; IELTS practice responses were not persisted. The new `writing_practice_submissions` table stores CEFR and IELTS task metadata, learner response, word count and AI feedback. The UI also shows the latest ten saved submissions.

PR #32 was merged as `15c4a7c995f037e65b06dc978df3608f6dddb424` to revoke `anon` and `public` table/sequence privileges. Live Supabase checks confirm anonymous SELECT/INSERT are false while authenticated SELECT/INSERT remain true. Both migrations are applied.

**Production deployment status:** the frontend change from PR #31 is not yet live. Vercel's deployment API returned HTTP 402 `api-deployments-free-per-day` with a 24-hour retry window after more than 100 deployments. The Vercel CLI fallback is not installed in the available runtime. No preview deployment was promoted because preview and production build-time environment variables may differ. The user must wait for the quota reset or resolve the Vercel plan/billing limit, then deploy main commit `15c4a7c995f037e65b06dc978df3608f6dddb424` to Production.
