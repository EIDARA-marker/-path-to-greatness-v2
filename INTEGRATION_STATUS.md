# Integration Status — Path to Greatness

Updated: 2026-11-30

## Completed in this branch
- Approved integration decisions documented in INTEGRATION_DECISIONS.md.
- Dedicated branch created: integration/battlelab-merge.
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
- Audited current V2 Messenger, Battle, Admin, vocabulary, grammar, Reading/Speaking, Writing, Shop, Auth and progress modules.

## Findings that affect the merge
- V2 already contains a substantial Messenger module: direct/group/channel conversations, search, unread counts, message editing, replies, reactions, attachments, stories, online/typing state and profile views. Telegram-like UI refinement should extend this implementation rather than replace it.
- V2 already has Battle, Admin, Vocabulary Academy, Grammar content, Reading/Speaking practice, Writing practice, Shop, Supabase auth and progress.
- QuestLingo Battle Lab uses a different application stack (TanStack Start/Router, React 19, Vite 8, server routes, Drizzle and Lovable Cloud auth). V2 uses React 18, Vite 6 and Supabase client-side modules. Its source cannot safely be copied wholesale without adapting routing, auth, database access, server functions and dependencies.
- Battle Lab README describes its battle, AI, DTM and admin requirements, but does not define a standalone review scheduler. The new review scheduler therefore needs to be developed as a unified feature; V2's review UI/content can be retained as data/UI inputs, not as the governing algorithm.
- Battle Lab has a committed root .env file according to its repository tree. It was deliberately not fetched or copied. Treat any committed credentials as potentially exposed and rotate them; exclude .env and secrets from integration.

## Not yet completed
- Full source-level merge of Battle Lab battle functions, DTM screens/server functions, admin, AI/server functions and UI components. The portable battle/DTM rules are not a substitute for these integrations.
- Consolidation of both vocabulary and grammar datasets with deduplication and validation.
- Telegram-like Messenger UI refinement and end-to-end realtime verification.
- Unified XP/rank/wallet/reward data model and database migrations.
- Build, lint and automated test execution. The GitHub connector can edit repository files but this session has no checked-out Node workspace to run the project test commands.
- Production Supabase migration review and end-to-end verification.
- Repository visibility change to Private. The available GitHub actions expose repository metadata but not a visibility-update operation.

## Safety and release gates
Do not merge this branch to main or mark the project production-ready until the code merge, migrations, secret rotation, build, lint, tests and end-to-end checks pass. Keep both source repositories unchanged during integration.
