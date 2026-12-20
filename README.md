# QuestHubE — English learning and competitive growth platform

Mobile-first English-learning and competition platform built with Vite, React, and TypeScript. Dark navy/purple interface with lime accents.

## Product mission: champion culture and long-term engagement

QuestHubE's goal is to build a genuine champion culture and give people meaningful reasons to keep learning, competing, improving, and returning over the long term. It is more than an English-learning app: it is a progression-based community where effort, skill, fair competition, achievement, and sportsmanship are recognized.

### Product principles
- **Earned achievement:** ranks, titles, badges, frames, and champion status must reflect real progress or verified results—not empty participation.
- **Meaningful seasons:** each season has its own identity, goals, competitions, and rewards. Previous-season achievements remain part of a user's permanent history.
- **A champion legacy:** tournament winners should be celebrated in a Hall of Fame / champion history and be able to display verified achievements on their profiles.
- **A reason to return:** daily and weekly missions, learning streaks, practice/review cycles, scheduled competitions, and season milestones create a healthy long-term rhythm.
- **Fair competition:** clear rules, transparent scoring, reliable results, and anti-abuse protections matter more than flashy rewards.
- **Progress beyond winning:** learners who do not win should still see their improvement, personal records, and next achievable milestones.
- **Useful rewards:** digital rewards and real-world rewards should recognize effort and achievement without making learning progress pay-to-win.
- **Community and sportsmanship:** celebrate champions while respecting every participant; encourage rematches, teamwork, and continuous improvement.

### Long-term experience
A user should be able to learn, practice, enter competitions, improve their standing, earn season rewards, build a visible achievement history, and begin the next season with fresh goals. Seasonal cosmetics and titles can change, but verified past achievements should remain preserved.

## Run locally
- Node.js 20+
- `npm install`
- `npm run dev`
- Production build: `npm run build\n- Grammar curriculum check: `npm run validate:grammar``

## Frontend
- Home dashboard (currently demo stats)
- Vocabulary card view (1000-item dataset)
- Grammar catalog (141 complete Uzbek lessons across A1–C2; each includes explanation, structure, usage, examples, common mistakes, and a 20-question generated test)
- Reading, Speaking, Writing practice pages (original practice material)
- Review schedule preview (interval policy only; personal queue not wired yet)
- Shop catalog (25 cosmetic/virtual items; no purchase flow yet)
- Admin preview (no real content management UI yet)
- AuthGate uses Supabase Auth email/password; requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`

## Supabase database status (seeded)
- Vocabulary: 10 units / 1000 words
- Grammar: all 141 topics published; all 141 have Uzbek explanations and at least three bilingual examples; 520 authored grammar quiz questions are stored in the database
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
- Grammar practice now uses interactive questions with immediate feedback; the 20-question lesson test requires at least 16 correct answers
- Latest CI build for the newest commits is not confirmed yet

## Data provenance
Vocabulary data is frequency-focused; CEFR levels are provisional and require editorial review. The practice Reading/Speaking/Writing prompts are original exam-style tasks, not copied official past papers.
