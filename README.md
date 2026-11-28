# LVLUP — English learning app

Mobile-first English-learning app built with Vite, React, and TypeScript. Dark navy/purple interface with lime accents.

## Run locally
- Node.js 20+
- `npm install`
- `npm run dev`
- Production build: `npm run build`

## Frontend
- Home dashboard (currently demo stats)
- Vocabulary card view (1000-item dataset)
- Grammar catalog (141 topics; 10 have full Uzbek explanations)
- Reading, Speaking, Writing practice pages (original practice material)
- Review schedule preview (interval policy only; personal queue not wired yet)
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


## Vocabulary module

The vocabulary bank contains 1,000 English entries across 10 published units (CEFR A1–C2). Each entry includes an Uzbek translation, an English definition, and an English example with its Uzbek translation. The app provides learning cards, browser-based English pronunciation, flashcards, matching, typing practice, quizzes, filters, and persisted learner progress with spaced repetition.
