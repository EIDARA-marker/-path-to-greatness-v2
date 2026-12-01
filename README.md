# QUESTHUBE — English learning platform

Mobile-first English-learning app built with Vite, React, and TypeScript. Dark navy/purple interface with lime accents.

## Run locally
- Node.js 20+
- `npm install`
- `npm run dev`
- Production build: `npm run build`

## Frontend
- Home dashboard (currently demo stats)
- Vocabulary Academy: V2's 1,000-word dataset, IELTS phrases, plus Battle Lab's 2,309 deduplicated vocabulary entries (4,306 translation prompts + 75 synonym prompts normalized to word cards), integrated into the full learning flow (flashcards, quiz, typing/listening review, spaced repetition, games, custom units/words, XP/streak, import/export; browser-local progress for now)
- Grammar catalog (141 topics; 10 have full Uzbek explanations)
- Reading, Speaking, Writing practice pages (original practice material)
- Cross-device Supabase sync for the embedded Vocabulary Academy's personal words and review history (not yet wired)
- Shop catalog (25 cosmetic/virtual items; no purchase flow yet)
- Admin preview (no real content management UI yet)
- AuthGate uses Supabase Auth email/password; requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`

## Supabase database status (seeded)
- Vocabulary: 10 units / 1000 words
- Grammar: 141 topics (10 published with lesson explanations)
- Reading: 4 passages with question data stored in `vocabulary_notes`
- Speaking: 4 prompts
- Writing: 4 tasks
- Profiles, learner stats, progress, missions, quizzes, submissions, and review tables exist; most app screens still do not read/write them yet.

## Security notes
- RLS is enabled across public tables.
- Quiz RPCs require signed-in users and check attempt ownership.
- Public execution was revoked for the quiz start/submit/finish RPCs and verified for `anon` (no execute) and `authenticated` (execute).
- `admin_users` has RLS enabled and no direct policies intentionally; admin checks use the private schema function.

## Not yet implemented / verified
- Frontend queries and persistence wired to Supabase content/progress
- Profile creation/username editing UI and real learner stats
- Admin CRUD and server-side admin workflows
- Battle/matchmaking and rating system
- Review queue scheduling persistence and due queue
- Shop purchases, wallet/transaction history, equip/inventory
- Writing submission persistence and scoring
- Speaking recording and evaluation
- AI features (planned after core system)
- Latest CI build for the newest commits is not confirmed yet

## Data provenance
Vocabulary data is frequency-focused; CEFR levels are provisional and require editorial review. The practice Reading/Speaking/Writing prompts are original exam-style tasks, not copied official past papers.


## DTM
- DTM exam interface is available from the Challenge hub and mobile navigation.
- Requires the `20261130120000_dtm_exam_foundation.sql` migration and an admin-populated question bank before users can start an exam.
- Exam attempts contain 90 questions, allow three hours, autosave answers, and are scored server-side.


## Shared progression
- Grammar lessons, spaced-review completions, Writing and Speaking submissions, completed Battle rooms and finished DTM exams award XP through an idempotent server-side progression ledger.
- The Home dashboard displays the learner's XP total and rank. Shop QC remains a separate wallet system for now.
- Apply `20261130150000_unified_learning_xp.sql` after the DTM foundation migration before XP awards become active.


## Admin-managed Battle tournaments
- Only admins can create and publish official tournaments from AdminPanel.
- Learners can view published events and join or leave while registration is open.
- Requires `20261130160000_admin_battle_tournaments.sql`.
