# Learner-first AI learning system

Status: architecture baseline for implementation. This document does not change production behavior.

## Product outcome

The AI must help a learner make measurable progress in English, not merely answer open-ended questions. Every AI interaction should connect to a learning objective, the learner's demonstrated level, evidence from completed work, and a useful next action.

The learner should be able to answer:
- What should I study today, and why?
- What do I already know reliably?
- Which errors keep recurring?
- What is the next smallest useful exercise?
- How can I tell whether I have improved?

## Current baseline observed in main

- `src/AITutor.tsx` offers a generic task selector and one prompt/answer interaction.
- It queries up to five lowest-scoring completed `lesson_progress` rows in the browser and sends those as plain text context.
- `supabase/functions/path-to-greatness-ai/index.ts` verifies the bearer token, accepts task/prompt/context, calls Gemini, and returns free-form text.
- The current AI endpoint has no typed learning-intent contract, no structured learner snapshot, no persisted conversation/learning-plan lifecycle in this function, and no explicit evidence contract tying recommendations to server-verified attempts.
- AI feedback must never be treated as an official IELTS/CEFR score. Existing assessment and exam scoring paths remain authoritative.
- PR #53 is still open/draft and states that its migrations and Edge Function changes have not been deployed. Its changes must be reviewed and integrated deliberately; they are not assumed to be in production.

## Design principles

1. **Evidence before personalization.** Use server-authoritative assessment and progress data. Distinguish measured evidence, learner self-report, and missing data.
2. **Teach, then test.** Explain a concept in accessible Uzbek, show accurate English examples, check understanding with a short new question, and adapt based on the response.
3. **One next step at a time.** Plans must fit the learner's selected study time and available days. Avoid overwhelming task lists.
4. **Four skills stay distinct.** Vocabulary and grammar support Reading, Listening, Writing, and Speaking; they do not replace skill-specific practice.
5. **No invented results.** If evidence is insufficient, say so. Never fabricate completed lessons, scores, exam outcomes, citations, or learner weaknesses.
6. **Protect learner data.** Fetch private progress on the server for the authenticated user. Do not trust client-supplied scores or learner IDs. Minimize data sent to the model.
7. **AI is a coach, not the source of truth.** Existing answer keys, exam timers, scoring rules, completion gates, and official-format constraints remain authoritative.
8. **Reliable and affordable.** Validate inputs, rate-limit atomically, bound output tokens/time, log safe operational metadata only, and provide graceful retry behavior.
9. **Age-appropriate learning.** Keep explanations respectful and suitable for school-age learners. No manipulative streak pressure or shame.
10. **Accessibility and localization.** Uzbek Latin explanations by default, English practice content, clear language switching, mobile-first UI.

## Target AI capabilities

### A. Learner profile and evidence snapshot
A server-built snapshot for the signed-in learner:
- selected goal/track and available weekly study time;
- latest verified placement/assessment evidence, with date and source;
- recent completed lesson/attempt summaries by skill and topic;
- recurring error categories only when supported by multiple attempts;
- due revision items, if the revision system has reliable history;
- explicit unknowns where evidence is missing.

The snapshot must be versioned and compact. Do not pass raw private records or unrelated profile fields to the model.

### B. AI Learning Coach
Modes:
- Explain: teach a concept at the learner's demonstrated level.
- Diagnose: analyze a supplied answer and identify evidence-backed gaps.
- Practice: create a short exercise with a validated answer key and explanation.
- Review: retrieve due material and explain why it is due.
- Plan: recommend today's learning sequence from verified evidence and time budget.
- Reflect: summarize progress without claiming causality or certainty beyond the data.

### C. Adaptive daily learning plan
A plan is a small set of actionable tasks with:
- skill/topic, objective, estimated minutes, prerequisite, and reason;
- source module route or existing lesson ID where available;
- completion evidence and outcome;
- fallback if the learner has less time.

The planner must prefer existing quality-controlled content. AI-generated tasks must be labeled as generated and validated before they can affect mastery or formal scores.

### D. Error intelligence
Track normalized error categories from submitted work (for example, verb tense, articles, word choice, cohesion). Keep:
- source attempt and task;
- learner answer and corrected form where appropriate;
- confidence and evidence count;
- whether the learner later demonstrated correction.

Do not infer a persistent weakness from one mistake.

### E. Smart revision
Use an evidence-based schedule only after answer history and item identity are reliable. Record retrieval attempts and outcomes. Revision is integrated into Vocabulary/Grammar and the learner's daily plan; do not create a separate generic Review navigation section.

### F. Skill-specific feedback
- Grammar: rule, why the selected answer works/doesn't, contrastive examples, then a fresh check question.
- Vocabulary: meaning in context, collocations, word family/register, retrieval practice.
- Reading/Listening: evidence from the passage/audio and trusted answer key; flag ambiguity instead of changing the key.
- Writing: rubric-aligned feedback with quoted evidence, task coverage, organization, vocabulary and grammar; cautious estimated score only when supported.
- Speaking: evaluate audio only when authenticated audio is actually present; otherwise explicitly limit feedback to transcript content.
- Full exams: never modify formal scoring or exam state; AI may provide post-result explanations only after authoritative results exist.

## Implementation sequence

### Phase 0 — baseline and safety (first)
- Review all open AI-related PRs, migrations, Edge Functions, database policies, and current AI entry points.
- Confirm which migrations/functions are deployed; do not infer deployment from repository presence.
- Map every AI call, secret, model fallback, quota, and client-supplied field.
- Add regression tests for authentication, cross-user isolation, malformed/oversized input, quota failure, provider failure, and no-evidence behavior.
- Preserve current production and do not deploy.

### Phase 1 — trusted learner context
- Add a server-side learner-context builder using the authenticated user only.
- Return a typed, minimal snapshot with provenance and timestamps.
- Remove reliance on client-generated weakness summaries for consequential personalization.
- Test ownership/RLS and data minimization.

### Phase 2 — structured coaching contract
- Define request modes and response schema (lesson, explanation, evidence, practice check, next action, uncertainty).
- Validate model output before rendering or saving.
- Keep the current chat as a presentation surface while migrating to structured responses.
- Persist learner-visible sessions and recover safely after reload.

### Phase 3 — daily plan
- Build a deterministic plan assembler that prioritizes existing content and learner time constraints.
- Use AI only for explanation/rationale and optional supplementary practice.
- Persist plan versions and completion evidence; avoid duplicate tasks.

### Phase 4 — skill coaching and error intelligence
- Integrate one module at a time, beginning with the most reliable existing data.
- Require source-linked evidence and tests for every skill-specific feedback path.
- Add teacher/admin review for generated content before it enters shared banks.

### Phase 5 — revision and progress analytics
- Implement item-level retrieval history and revision scheduling.
- Show progress trends with sample size, date range, and evidence source.
- Never turn estimated AI scores into official progress or certificates.

## Acceptance gates

No phase is complete until:
- TypeScript/build and relevant validators pass;
- unit/integration tests cover normal, failure, and security cases;
- a signed-in learner can complete the full flow and reload without losing state;
- a second learner cannot read or mutate the first learner's data;
- model output is schema-validated and unsupported claims are rejected or clearly qualified;
- token, latency, quota, and provider-failure behavior are measured;
- mobile layout and keyboard/accessibility behavior are checked;
- no production deployment occurs without explicit user approval.

## First implementation target

Build Phase 1 first: a server-authoritative learner context snapshot and typed contract. Do not add more AI features until the existing AI request path is demonstrably secure, testable, and grounded in verified learner evidence.
