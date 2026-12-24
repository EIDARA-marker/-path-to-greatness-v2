# Path to Greatness v2 / LvlUp — Uzbekistan English Learning Product Master Plan

**Date:** 2026-12-24  
**Status:** Approved product direction; implementation baseline is the existing `main` branch.  
**Market for first release:** Uzbekistan  
**Learning scope:** English from A0 to C1, including Uzbekistan's national CEFR/multilevel certification and IELTS.  
**Out of scope for this product:** DTM preparation and unrelated subject courses.

## 1. Product promise

The app answers one question every day:

> What should I do today to move towards my English-learning goal?

A learner selects a goal, available study time and deadline. The app assesses the learner (except a true A0 beginner who may skip placement), creates a realistic study plan, delivers daily learning, measures progress and updates the plan when results or circumstances change.

The product must not promise guaranteed exam scores. Forecasts and AI assessments are estimates and must be labelled accordingly.

## 2. Learner journey

1. **Goal selection:** university admission, national CEFR certificate, IELTS target band, or general English.
2. **Schedule:** target date, 15/30/60 minutes per day, and study days per week.
3. **Placement:** estimate current CEFR level and skill gaps. A0 learners can skip placement and begin the foundation path.
4. **Honest forecast:** show an estimated target date and confidence/assumptions. Explain when the deadline is unrealistic.
5. **Daily plan:** one prioritized set of activities sized to the learner's available time.
6. **Weekly review:** check completion, retention and skill progress; adapt the next week.
7. **Monthly mock exam:** full or appropriately staged exam simulation with a clear estimated result.
8. **Plan adaptation:** missed sessions, changing availability, new deadlines and assessment results update the plan without shaming the learner.

## 3. Curriculum and progression

| Stage | Expected ability | Core learning | Gate to progress |
|---|---|---|---|
| A0 / Start | Recognize letters and core sounds; read simple words | Alphabet, phonics, pronunciation, survival vocabulary | Read and understand simple sentences |
| A1 | Introduce self and handle simple exchanges | Core grammar, vocabulary, short dialogues | Level assessment |
| A2 | Communicate about everyday topics | Tenses, listening, short messages and letters | Level assessment |
| B1 | Explain opinions and experiences | Longer texts, paragraphs, 2-minute speaking | Mock assessment |
| B2 | Understand complex texts and arguments | Essays, discussion, exam strategies | Mock assessment |
| C1 | Express ideas accurately and fluently | Academic writing, lectures, nuanced language | Goal-specific assessment |

A planning estimate of roughly 200 guided learning hours per CEFR level may be used only as a starting assumption, not as a guarantee. Actual forecasts must be recalculated from learner performance, attendance, retention and diagnostic results. At 30 minutes per day, 200 hours is about 400 study days.

## 4. Adaptive attendance and recovery policy

Principle: no blame, no punishment through accumulated workload, and no hiding the effect on the forecast.

| Missed time | Recovery behaviour |
|---|---|
| 1 day | Preserve the streak within one weekly rest day; move or reprioritize the task |
| 2–3 days | Select essential tasks and redistribute them; added workload must not exceed 20% of normal daily study time |
| 4–7 days | Offer a 5-minute return lesson and a short retention check |
| More than 7 days | Run a short re-diagnostic and generate a fresh plan |

When the plan slips, offer: a small increase in daily time; moving the target date when possible; or prioritizing the highest-value skills/topics when the date cannot move. Always show how the forecast changes.

Additional learner safeguards:
- Exam-week mode: minimum 5-minute maintenance tasks.
- At most one reminder per day, at a learner-selected time.
- Neutral, encouraging language.
- Ask the reason for missed study with one tap (no time, too difficult, boring, other) and adapt the plan.
- Friend study is optional.
- Parent reports are off by default and require learner consent and an age-appropriate privacy review.

## 5. Exam products

### IELTS

The simulator must support the four skills in authentic order and timing, in a computer-delivered interface. Academic and General Training must be selected only where the modules differ; the learner should not be forced through irrelevant subtype choices.

| Skill | Target format | Product behaviour |
|---|---|---|
| Listening | 4 parts, 40 questions, about 30 minutes | Audio playback controls match the selected exam mode; transcript hidden during the attempt and available for post-test review |
| Reading | 3 passages, 40 questions, 60 minutes | Timer, varied task types and post-test evidence review |
| Writing | 2 tasks, 60 minutes | AI feedback against the four public assessment criteria; clearly labelled estimated score |
| Speaking | 3 parts, 11–14 minutes | Recording, conversational prompts and AI feedback; allow deferred submission where the exam workflow supports it |

Academic and General Training have different Reading and Writing content. The product must reproduce the appropriate computer-based workflow. The real Speaking test is conducted with an examiner; the app's AI conversation is practice, not a claim of official equivalence.

### Uzbekistan national CEFR / Multilevel

The working product brief specifies Listening 35 tasks, Reading 35 tasks / 60 minutes, Writing 2 tasks / 60 minutes, and Speaking 3 task types / about 15 minutes. It also specifies a 75-point skill scale and provisional average bands: B1 38–50, B2 51–64, C1 65–75.

These values are **pending verification** against the current official specification before publication or implementation as scoring rules. Store the source, version, effective date and last-checked date with every official-format rule. Do not present provisional mappings as official until verified.

### Content integrity and scoring

- Use original teacher-reviewed questions or properly licensed materials only. Do not copy leaked exam questions or unlicensed book tests.
- Keep exam banks separate from shared practice banks; never change a shared bank without checking all consumers.
- Every objective answer needs a validated answer key and, where appropriate, passage/audio evidence.
- AI Writing/Speaking scores are estimates. Store rubric feedback, model/version metadata, submission status and score provenance.
- Missing AI scores must be shown as incomplete, never silently converted to zero.
- Support deferred Speaking submissions and durable audio upload where the learner chooses to submit later.
- Keep a versioned, auditable exam bank and scoring specification.

## 6. Uzbekistan university and career guidance

### Universities

Initial seed coverage: O‘zDJTU (Tashkent) and SamDChTI (Samarkand), with expansion to all state universities after the data workflow is reliable.

Each university/program record should include:
- region, university and programme;
- entrance subjects;
- grant and contract cutoff scores, with admission year and source;
- contract price and dormitory information where verified;
- official website;
- last verified date and source URL.

The values in the supplied 2026 working brief are unverified aggregator data and must not be published as official until checked against official admission/mandate sources. Certificate-to-admission score rules must also be verified for the relevant admission year.

### Careers

Initial career profiles: English teacher, translator, tour guide/interpreter, international relations specialist, and content/localization specialist.

Each profile includes responsibilities, skills, typical workplaces, a realistic day-in-the-life story, a short expert video when licensed/available, and a small sample task. An interest quiz recommends possibilities; the learner makes the decision.

## 7. Monetization

- **Free:** placement, core lessons, university/career information and recovery planning.
- **Premium monthly:** full mock exams, AI Writing/Speaking feedback and detailed analytics.
- **Learning centres:** cohort/group workspace and learner progress reporting.

Do not set permanent prices before testing 2–3 price points. AI calls require per-user and per-plan monthly limits, usage visibility and cost controls. No guaranteed score claims.

## 8. Architecture and data principles

Keep the current React + TypeScript + Vite + Supabase architecture unless a measured technical reason requires a change.

Build the product as connected modules:
1. learner goals and study availability;
2. placement and skill profile;
3. curriculum and content catalogue;
4. adaptive plan and study calendar;
5. lesson activity and retention/review;
6. exam sessions, versioned banks and results;
7. AI feedback and submission lifecycle;
8. university and career catalogue;
9. subscription, quotas and centre workspace;
10. admin/editorial review and source provenance.

Persist important learner state server-side. Use authenticated ownership checks and least-privilege RLS/RPC policies. Treat audio and written submissions as private learner data. Collect the minimum personal information required. Review teen privacy, consent, retention and parent-report rules before launch.

Every changing external fact must carry a source URL, effective/admission year where relevant, last-checked timestamp and responsible editor.

## 9. Delivery roadmap

### Phase 0 — Baseline audit and safety
- Audit the current `main` branch, database schema/migrations, RLS/RPCs and all user flows.
- Establish a reproducible build and automated content validators.
- Identify duplicate, abandoned and divergent branches; do not merge them blindly.
- Produce a feature matrix: working, partial, broken, absent, and not verified.
- Preserve existing user data and working exam/practice banks.

### Phase 1 — Product foundation
- Goal, deadline, time-per-day and study-days onboarding.
- A0 skip-placement path and adaptive diagnostic for other learners.
- Persisted learner profile, skill baseline and plan version history.
- Home screen answers “What should I do today?” with a time-bounded task list.
- Honest forecast and rescheduling logic.

### Phase 2 — Core learning quality
- Complete A0–B2 curriculum first, then C1.
- Connect Vocabulary, Grammar, Reading, Listening, Writing and Speaking to one progress model.
- Weekly review, monthly mock, spaced repetition and mistake-driven practice.
- Teacher-reviewed content and answer keys.

### Phase 3 — Recovery and adaptation
- Missed-day rules, exam-week mode, reminders and reason-based plan changes.
- Verify no backlog explosion and no lost progress.
- Recalculate forecasts from actual learner data.

### Phase 4 — National CEFR exam
- Verify current official specification.
- Complete all four skills, timers, transitions, scoring and result persistence.
- Run editorial answer-evidence checks and deterministic scoring tests.

### Phase 5 — IELTS
- Correct Academic and General Training differences.
- Complete all four skills, audio, timers, deferred Speaking, AI feedback and result persistence.
- Validate against public official format descriptions without copying protected content.

### Phase 6 — Uzbekistan guidance
- Publish two verified university profiles first.
- Add source-controlled admission data and career exploration.
- Expand only after an update owner and review workflow exist.

### Phase 7 — Monetization and centres
- Add premium quotas, transparent usage and payment flow.
- Add learning-centre cohorts and consent-based reports.
- Test pricing and AI operating costs before scaling.

### Phase 8 — International expansion
- Separate locale, country-specific exams, admissions, sources and policy rules into country modules.
- Do not mix Uzbekistan-specific rules into the global English curriculum.

## 10. Research and validation

Before major build-out, interview 20–30 learners and 3–5 English teachers. Test the onboarding, daily task and missed-study recovery in a Telegram pilot. Measure whether learners return in week two and whether the planned daily workload is realistic.

Initial release should begin with A1–B2 learning, a verified CEFR mock flow and two university profiles. Expand to full IELTS after the core learning and assessment flows are reliable.

## 11. Definition of done

A feature is not complete because a screen exists or a build passes. It is complete only when:
- the learner can finish the entire flow on Android/mobile and desktop;
- data saves, reloads and remains owned by the correct learner;
- loading, empty, offline, permission-denied and failure states are handled;
- scoring is deterministic where objective and clearly estimated where AI-based;
- answer keys and content are reviewed;
- RLS/RPC/storage permissions are tested;
- automated build, validators and relevant integration tests pass;
- no critical errors, broken primary actions or lost learner progress remain;
- user-facing claims match the actual verified behaviour.

A successful TypeScript/Vite build is necessary but not sufficient for release.

## 12. Existing product features

Existing Battle, profile, messenger, shop and seasonal/gamification features may remain, but they are secondary to educational outcomes. They must not distract from the daily learning plan, distort learning scores or create pay-to-win progression. DTM is not part of this product plan.
