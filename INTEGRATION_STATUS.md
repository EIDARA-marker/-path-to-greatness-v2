# Integration Status — Path to Greatness

Updated: 2026-11-30

## Completed in this branch
- Added the first V2-native DTM database migration: 90-question exam assembly, 3-hour deadline, autosave, server-side scoring (maximum 189), owner-scoped attempts, and admin-only question-bank writes. Correct-answer keys are not returned by the start RPC.
- Approved integration decisions documented in INTEGRATION_DECISIONS.md.
- Dedicated branch created: integration/battlelab-merge.
- Battle Lab multiplayer Elo rating port added in `supabase/migrations/20261130133000_battle_multiplayer_elo.sql`: room participants are compared pairwise using pre-match rating snapshots, with K-factor normalized by opponent count. The existing `battle_finish_room` RPC and UI contract are preserved.
- Added V2-native quick 1v1 matchmaking in `supabase/migrations/20261130143000_battle_quick_match.sql` and a “Tezkor raqib topish” entry point in `src/Battle.tsx`. Queue matching requires identical mode, selected units/topics, question count and match duration; abandoned queue entries expire after 5 minutes. When both players are ready, the room host starts the match automatically.
- Portable Battle Lab rules added in src/lib/battleLabRules.ts:
  - answer scoring and Elo/rating calculations;
  - CEFR estimation and deterministic question shuffling;
  - answer timeout calculation;
  - DTM subject blocks and weighted score calculation.
  - This is a reusable logic port only; it is not yet wired to the V2 Battle UI or DTM screens.
- Review scheduler improved in src/lib/review.ts:
  - adaptive intervals based on Again/Hard/Good/Easy ratings;
  - ease factor retained and adjusted;
  - one-year interval cap;
  - authenticated-user ownership check before updating a review row;
  - uses existing review_queue columns (no schema change required).
- Replaced the earlier partial Vocabulary port with the full Battle Lab standalone Vocabulary application flow in `public/apps/vocabulary.html`, including its main screens, navigation, learning/review sessions, flashcards, tests, typing/listening, spaced-repetition filters, learned/difficult words, matching/memory/timed/scramble games, daily goals, XP/streak/statistics, word/unit CRUD, search, and JSON/text import/export. The UI is adapted to V2 styling and data integration.
- Connected the full port to V2's 1,000 vocabulary entries (Uzbek translation, English definition, pronunciation, bilingual examples) and the existing IELTS/Speaking/Writing phrase collection. Core words are grouped into CEFR levels; phrases are grouped by category. Imports are deduplicated and existing local learning progress is preserved. Battle Lab book/PDF-derived seed lists are excluded pending reuse-rights verification.
- Audited current V2 Messenger, Battle, Admin, vocabulary, grammar, Reading/Speaking, Writing, Shop, Auth and progress modules.
- Content audit added in CONTENT_MERGE_AUDIT.md: Battle Lab has 4,381 vocabulary-question rows and 432 grammar-question rows; V2 has 1,000 vocabulary cards and 141 grammar topics. The audit found 2,305 distinct normalized Battle Lab vocabulary word forms, 399 exact headword overlaps with V2, and 357 distinct Battle Lab grammar prompts after exact prompt deduplication. No content was copied; book-derived material is held pending provenance/rights review.

## Findings that affect the merge
- V2 already contains a substantial Messenger module: direct/group/channel conversations, search, unread counts, message editing, replies, reactions, attachments, stories, online/typing state and profile views. Telegram-like UI refinement should extend this implementation rather than replace it.
- V2 already has Battle, Admin, Grammar content, Reading/Speaking practice, Writing practice, Shop, Supabase auth and progress. Vocabulary now opens the ported Battle Lab learning experience, populated from V2's vocabulary and IELTS phrase data.
- QuestLingo Battle Lab uses a different application stack (TanStack Start/Router, React 19, Vite 8, server routes, Drizzle and Lovable Cloud auth). V2 uses React 18, Vite 6 and Supabase client-side modules. Its source cannot safely be copied wholesale without adapting routing, auth, database access, server functions and dependencies.
- Battle Lab README describes its battle, AI, DTM and admin requirements, but does not define a standalone review scheduler. The new review scheduler therefore needs to be developed as a unified feature; V2's review UI/content can be retained as data/UI inputs, not as the governing algorithm.
- Both projects use Supabase Auth and have overlapping profiles, roles, chat and battle concepts, but their SQL models differ. V2 already has its own secure battle room/player/question/answer/rating tables and RPC flow; Battle Lab's `battle_players`/`question_index` model must not be layered on top as a duplicate schema. Reuse selected pure rules and port only missing behavior after checking the existing V2 RPC contracts.
- Battle Lab's `drizzle/schema.ts` is intentionally blank; its actual database contract is expressed in `drizzle/migrations/*.sql`. Its DTM tables (`dtm_questions`, `dtm_attempts`) are distinct from V2's current migrations and are a viable next feature to port, but the DTM server functions and UI still need a V2-compatible implementation.
- Battle Lab chat migrations overlap V2 Messenger's existing conversation system. Do not create a second parallel chat schema; adapt UI/UX and missing behavior to V2's existing tables instead.
- Battle Lab has a committed root .env file according to its repository tree. It was deliberately not fetched or copied. Treat any committed credentials as potentially exposed and rotate them; exclude .env and secrets from integration.

## Not yet completed
- Hardened the DTM finish RPC: direct final-answer payloads now receive the same strict index/type/range validation as autosaves before scoring. Also repaired the DTM migration's function delimiters and removed duplicated/truncated SQL introduced during the previous edit. SQL has been structurally inspected but still needs execution against a disposable Supabase database.
- DTM user interface, attempt resume/history summary, server-side result display, and protected admin question-bank CRUD are now wired. The migration has not yet been applied to Supabase, and the question bank still needs approved content.
- Full source-level merge/adaptation of Battle Lab solo mode, advanced question-bank filters/catalog, admin and AI/server functions. Quick matchmaking is now ported, but needs runtime verification.
- Telegram-like Messenger UI refinement on top of V2's existing conversation schema.
- Vocabulary progress, custom units/words and review scheduling currently persist in browser localStorage within the embedded module; they still need per-user Supabase persistence and cross-device sync.
- Imported Battle Lab's complete vocabulary-only dataset from `data/battle-bank/bank_01.json` through `bank_06.json`: 4,306 translation questions plus 75 synonym questions were normalized into 2,309 unique English headwords/expressions with Uzbek meanings, CEFR labels, source-book/unit references and synonyms. Existing V2 headwords are merged rather than duplicated. The original multiple-choice question wording/options and book text are not copied; only compact vocabulary entries and metadata are imported. The data is available in `src/data/battleLabVocabulary.json` and is loaded by the Vocabulary Academy.
- Telegram-like Messenger UI refinement and end-to-end realtime verification.
- Unified XP/rank event ledger is now implemented for Grammar, Review, Writing, Speaking, Battle and DTM with idempotent server-side awards and a Home dashboard overview. Shop QC wallet remains a separate existing system; linking QC rewards and inventory progression is still pending.
- Latest full build for the Battle Lab vocabulary import passed on commit `2eb677231d79b048aa1f589d93c9005dbff8337e` (GitHub Actions run `46372937490`); embedded Vocabulary JavaScript syntax validation also passed. The integration branch is tracked by PR #2; check the live compare view for current ahead/behind counts. Lint, automated tests and end-to-end Android verification remain pending.
- Production Supabase migration review and end-to-end verification.
- Repository visibility change to Private. The available GitHub actions expose repository metadata but not a visibility-update operation.

## Safety and release gates
Do not merge this branch to main or mark the project production-ready until the code merge, migrations, secret rotation, build, lint, tests and end-to-end checks pass. Keep both source repositories unchanged during integration.


## Latest continuation — DTM application wiring
- Added `src/DtmExam.tsx`: user-facing DTM start screen, two main-subject selection, 90-question exam flow, 3-hour countdown, answer autosave through `dtm_save`, resume through `dtm_load`, server-scored completion through `dtm_finish`, and recent-attempt list.
- Connected DTM to the main application tab and the Challenge hub.
- Added DTM question-bank CRUD to the protected Admin panel using the existing `dtm_questions` RLS policy.
- Added responsive DTM exam styling in `src/styles.css`.
- The DTM migration still must be applied to Supabase, and administrators must seed enough approved questions for each selected subject/block before an exam can start. No production data or `main` branch was changed.

## Latest continuation — shared progression
- Added `user_progression` and `user_progression_events` with per-user RLS and unique source-event keys to prevent duplicate XP awards.
- XP awards are server-verified against completed lesson records, owned writing/speaking submissions and reviewed queue items; Battle and DTM completion use database triggers.
- Added `src/ProgressOverview.tsx` to display total XP and rank on Home.
- Shop QC wallet and inventory still use their existing tables/RPCs; a unified QC-to-XP reward economy has not yet been implemented.

## Latest continuation — admin-managed competitions
- Added `battle_tournaments` and `battle_tournament_participants` with RLS. Only admins can create, edit, publish or cancel competitions; signed-in users can register or leave during the allowed window through RPCs.
- Added `src/Tournaments.tsx` and connected it to the Challenge hub. Added a Tournaments section to AdminPanel.
- Tournament SQL migration must be applied to Supabase before the registration screen can load real events.
