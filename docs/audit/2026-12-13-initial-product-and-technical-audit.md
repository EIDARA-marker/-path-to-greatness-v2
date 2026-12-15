# Path to Greatness V2 — Initial Product & Technical Audit

**Audit date:** 2026-12-13  
**Audited baseline:** `main` at `f039c80497725a10f304b52fb00ee9a9af5e6d41`  
**Production:** Vercel Production was reported READY for the main baseline at the time of this audit.  
**Purpose:** prepare the product for a judged competition by proving that each feature works, persists data, connects to the rest of the ecosystem, and produces measurable learner value.

## Product decision

Path to Greatness is a unified English-learning ecosystem, not a collection of unrelated mini-apps.

Its learning loop is:

1. Learn (Vocabulary, Grammar, Reading, Listening).
2. Practise (Speaking, Writing, targeted exercises).
3. Diagnose (mistake analysis and AI feedback).
4. Review (spaced repetition).
5. Compete (Battle and tournaments).
6. Measure (Profile and skill progress).
7. Improve (personal next-step recommendations).

DTM is out of scope. Do not merge the old `integration/battlelab-merge` branch: it contains a DTM foundation and is heavily diverged from main. Season Pass, character/collection mechanics and random mini-games are not core product features; hide or remove them from the primary product flow without deleting user data.

## Verified baseline facts

- The repository is `EIDARA-marker/-path-to-greatness-v2`.
- Main currently builds successfully in both configured GitHub Actions build workflows.
- The repository has no automated unit/integration test files and no `test` script.
- The app uses React, TypeScript, Vite and Supabase.
- The production app's current main navigation includes Vocabulary, Grammar, Reading, Listening, Speaking, Writing, Review, Battle, Shop and Profile, plus secondary Passport/Cards/Pass/World/Achievements/Champions/Shadowing features.
- Main does not include a DTM tab.
- The current database contains (snapshot counts, not target content guarantees):
  - 1,057 `vocab_words` across 20 `vocab_units`.
  - 141 `grammar_topics`.
  - 525 `quiz_questions`.
  - 7 `reading_materials`.
  - 7 `speaking_prompts`.
  - 6 `writing_tasks`.
  - 20 `lesson_progress` rows and 15 `review_queue` rows.
  - 1 `reading_attempts`, 2 `writing_submissions`, 2 `speaking_submissions`.
  - 3 `battle_season_ratings` rows and 83 `shop_items`.
- Battle uses server RPCs for room creation, answer submission and match completion. The live `battle_finish_room` function updates season ratings and records rating history.
- Shop uses server RPCs for purchase/equip/unequip and stores wallet/inventory records. The catalogue is currently profile cosmetics (avatars, frames, badges, banners, effects, themes and titles); it does not yet provide a meaningful learning benefit.
- The live database has more applied migration records than are represented by migration files on main. Do not run a blind `db push`, replay migrations, or apply destructive schema changes until the migration ledger and repository files are reconciled.
- Open PR #9 contains a QC/DC Shop wallet fix and RPC permission hardening. It is mergeable but based on an older main history; do not merge blindly.
- Open PR #10 contains Writing persistence and Profile leaderboard fixes but currently has merge conflicts. Apply and test the useful changes on the current branch rather than merging it blindly.

## Findings by module

### Vocabulary — Critical integration gap

The user-facing Vocabulary route loads `/apps/lugat.html` in an iframe. That standalone app stores its learning state under the browser `localStorage` key `lq1`; it has its own XP, streak and review behaviour. It does not use the authenticated Supabase progress service. The main database separately contains 1,057 words in 20 units. Therefore vocabulary progress is not currently a reliable cross-device, account-level source of truth and does not feed the central Profile/Review system.

The separate React `VocabularyAcademy.tsx` is not the component currently rendered by the Vocabulary route. Avoid maintaining two competing implementations.

The standalone app's speech selection is browser-dependent and defaults to an English voice rather than guaranteeing British English. The product requirement is British English pronunciation where a suitable voice is available, with a clear fallback.

### Grammar — Partially integrated

Grammar topics are loaded from Supabase with local fallback, and topic progress is written through `saveLessonProgress`. The generic `lesson_progress` and `review_queue` services currently support Vocabulary/Grammar-style numeric content IDs. Verify every test/answer path, not only the topic-complete button, before calling Grammar fully integrated.

### Reading — Partially integrated

The main Reading exam uses local JSON mock tests. Its submit effect logs wrong answers to the local mistake store and calls `saveReadingAttempt`, so an attempt score is saved in Supabase. The separate SkillsPractice Reading path also writes to `reading_attempts`. The current table upsert stores the latest score per user/task rather than a full attempt history. The database's editable `reading_materials` content is not the source of truth for the main exam flow.

### Listening — Not integrated with account progress

Listening content is currently bundled in local code/data and audio is generated with browser speech synthesis from a transcript. On submit, wrong answers are sent to the local mistake store. No persistent Listening attempt is written to Supabase, and there is no dedicated Listening content table or Admin section. This is a real gap, not merely a missing Profile widget.

### Speaking — Partially integrated

The Speaking practice can request microphone access, record audio in the browser and produce a transcript where browser speech recognition is supported. The recording is held as a temporary object URL; it is not uploaded to Supabase Storage. The submission stores transcript text and AI feedback in `speaking_submissions`. The current AI prompt explicitly limits assessment to transcript text and does not claim to assess pronunciation, pace or audio quality. Keep that distinction honest until audio analysis is implemented and tested.

### Writing — Persistence gap

Writing tasks are currently sourced from local JSON. The database has six published CEFR tasks matching the four starter CEFR prompts plus two additional tasks. The current Writing component only saves when the local task ID is numeric, but the local CEFR task IDs are strings; the IELTS task IDs are also strings and there are no corresponding IELTS rows in `writing_tasks`. Feedback is displayed in component state, and update errors are not surfaced. Resolve tasks against published database records, persist both the response and feedback, and add database records for IELTS tasks before claiming full persistence.

### Review — Partially integrated

The spaced-repetition service reads the Supabase `review_queue`, which is currently tied to Vocabulary/Grammar item IDs. Reading and Listening errors are stored in a separate local mistake book. Speaking and Writing feedback are not automatically converted into reviewable learning items. There is no single cross-skill review queue yet.

### Battle — Server-backed, needs end-to-end verification

Battle uses `battle_create_room`, `battle_submit_answer` and `battle_finish_room` RPCs. The live finish function validates the host and match state, updates `battle_season_ratings`, and writes `battle_rating_history`. The current rating rule is a fixed +16/-16/0 outcome rule, not a dynamic Elo calculation. Test the full two-user flow, reconnect, timeout, tie, host departure and duplicate-submit cases before presenting it as competition-ready.

### Shop — Real transactions, limited learner value

Shop purchase/equip/unequip are backed by Supabase RPCs and wallet/inventory tables. QC and DC are separate in the schema and the purchase function selects the currency from the item price. However, the current catalogue is predominantly cosmetic. Explain cosmetics honestly or add optional learning-content products that do not create pay-to-win advantages. Verify the open PR #9 fix and reconcile its migration files with the live database before changing wallet logic.

### Profile — Progress dashboard incomplete

Profile currently loads XP/level/streak, profile equipment and leaderboards; it does not yet provide a reliable combined skill-progress view sourced from Vocabulary, Grammar, Reading, Listening, Speaking and Writing. The current global XP leaderboard query selects all `learner_stats` rows directly, while the live RLS policy allows a learner to read only their own row. A safe authenticated `ptg_global_leaderboard` RPC already exists in the database and should be used instead.

### Admin — CRUD exists, coverage is incomplete

The Admin panel checks `current_user_is_admin()` and provides CRUD for several database content tables, including Vocabulary units/words, Grammar, Reading, Speaking, Writing, quiz questions, Shop and competitions. There is no Listening content table/config. Some user-facing skills still use local JSON rather than the Admin-managed database content, so editing content in Admin does not reliably update what learners see.

## Security and database observations

- All inspected public tables have RLS enabled.
- Four tables have RLS enabled with no policies: `admin_users`, `ai_battle_questions`, `battle_question_history` and `chest_loot`. These may be intentionally server/RPC-only; verify table grants and function access before changing them.
- The live database currently allows the `anon` role to execute `shop_unequip_item` and `xp_award`. Both functions check `auth.uid()` and reject unauthenticated calls, but their grants should still be restricted to `authenticated`.
- Supabase advisors report mutable search-path warnings for `public.champion_tier` and `public._mission_period_key`. Review their definitions and qualify referenced objects before hardening them.
- Performance advisors report unindexed foreign keys. Do not add all indexes blindly; prioritise high-traffic foreign keys and validate query plans.
- The migration ledger on the live database and the migration files in Git are not aligned. This is a release blocker for schema work until reconciled.

## Priority

1. **Critical:** reconcile migration history; centralise learning progress; connect Vocabulary; fix Writing persistence; add Listening persistence; unify Review; fix Profile's leaderboard query.
2. **High:** connect Reading/Speaking/Writing/Listening content to Admin-managed Supabase content; persist speaking audio privately; add skill-level Profile reporting; verify Battle and Shop end-to-end.
3. **Medium:** add meaningful optional learning products to Shop; improve admin monitoring and content validation; add automated tests.
4. **Product cleanup:** remove/hide non-core Pass/collection/mini-game routes from the primary experience; keep DTM excluded.

## Acceptance principle

A module is only marked **verified** when a real user action has been executed, the expected database record is present, the record survives reload/re-login, the correct related module reflects it, and an automated or repeatable end-to-end test proves the flow. A successful build alone is not proof of feature correctness.
