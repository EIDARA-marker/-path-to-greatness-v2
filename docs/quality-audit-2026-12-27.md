# LvlUp quality audit — 2026-12-27

## Scope

Repository: `EIDARA-marker/-path-to-greatness-v2`  
Branch: `main`  
Supabase project: connected Path to Greatness project  
Vercel project: `path-to-greatness-v2`

This report records confirmed defects, completed fixes, and outstanding verification items. A green build and static validators do not replace authenticated browser testing.

## Confirmed defects fixed

1. **IELTS AI assessment score parsing**
   - `supabase/functions/exam-ai-assessment/index.ts` used over-escaped regular expressions for IELTS Writing and Speaking criterion lines.
   - Corrected the regex literals so the parser reads whitespace, digits, and half-band values.
   - Also corrected the similarly over-escaped word-count regex. Previously, normal whitespace was not split, so Writing word limits could be calculated incorrectly.
   - Restored the necessary escaping in the dynamically constructed CEFR Speaking regex.
   - Deployed Edge Function `exam-ai-assessment` version 16.

2. **Full Exam Speaking countdown**
   - `src/FullExam.tsx` had duplicate interval effects for IELTS and CEFR Speaking timers.
   - Removed the duplicate countdown loops; the stage timer now has one active countdown loop per track.

3. **Messenger RLS performance**
   - Optimized the 13 flagged policies across `call_sessions`, `call_signals`, `message_attachments`, `message_pins`, `message_reactions`, `message_reads`, and `messages`.
   - Replaced per-row `auth.uid()` calls with scalar subqueries while preserving each policy's existing condition.
   - Supabase performance advisor now returns no performance findings for this issue.

## Verification completed

- Latest GitHub commit: `e8796d5d229954c5f09b3982ac23255766dd0a53`.
- GitHub build and application-validation workflows: **success**.
- Reading-bank, exam-format, Grammar curriculum, vocabulary IPA, and iframe-script validators: **success**.
- Vercel Production deployment: **READY** — https://path-to-greatness-v2-jccnnclkp-eidara-marker.vercel.app
- Supabase Edge Function `exam-ai-assessment`: **ACTIVE**, version 16.
- Vercel runtime error clusters for the last 24 hours: no runtime errors found.
- Grammar data: 141 topics, 20 authored questions per topic, no malformed questions, no duplicate prompts, and five correct answers in each A–D position per topic.
- Latest published exam structures:
  - CEFR Multilevel v64: 35 Listening records, 35 Reading records, 3 Writing tasks, 3 Speaking tasks, 6 Listening scripts, no missing Listening/Reading answer keys.
  - IELTS Academic v59: 40 Listening records, 40 Reading records, 2 Writing tasks, 3 Speaking tasks, 4 Listening scripts, no missing Listening/Reading answer keys.
  - IELTS General Training v61: 40 Listening records, 40 Reading records, 2 Writing tasks, 3 Speaking tasks, 4 Listening scripts, no missing Listening/Reading answer keys.

## Outstanding items

1. **Leaked-password protection is disabled in Supabase Auth.**
   - This is a confirmed security configuration weakness.
   - The available project tools do not expose the Auth password-security setting, so it was not changed automatically.
   - Enable it in Supabase Dashboard → Authentication → Settings → Password Security → Leaked Password Protection.

2. **IELTS General Training v61 Reading evidence is missing.**
   - All 40 Reading answer keys exist, but their `scoring_rubric.evidence` fields are empty.
   - This does not prove that the answer keys are wrong; it means passage-grounded evidence has not been recorded for the full question set. Complete an editorial evidence check before treating the bank as fully content-audited.

3. **End-to-end learner-path verification remains open.**
   - A real signed-in browser run is still needed for microphone recording/upload, delayed Speaking submission, TTS playback on Android, AI evaluation, final result persistence, and certificate display.
   - Static checks and deployment status do not prove these real-device flows.

## Findings not classified as defects

- The 85 unused-index notices are informational; no index was dropped without workload evidence.
- The four anonymous SECURITY DEFINER RPCs are the intended public read endpoints for current season, leaderboards, season board, and certificate verification.
- The 98 authenticated SECURITY DEFINER linter notices were not bulk-revoked: inspected routines include user-ownership or admin checks, and revoking them blindly would break application workflows. A separate function-by-function review is still required before claiming every routine is fully audited.
- No application feature was added as part of this defect pass.
