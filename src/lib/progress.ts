import {supabaseClient} from "./supabase";

export type LessonKind = "vocabulary" | "grammar";
export type LessonStatus = "started" | "completed";

export async function saveLessonProgress(
  lessonKind: LessonKind,
  lessonId: string,
  status: LessonStatus,
  score?: number,
  durationSeconds?: number,
): Promise<void> {
  const numericLessonId = Number(lessonId);
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan. Natija saqlanmadi.");
  if (!Number.isSafeInteger(numericLessonId) || numericLessonId <= 0) {
    throw new Error("Dars ID raqamli emas. Natijani serverga yozib bo‘lmadi.");
  }
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Natijani saqlash uchun tizimga kiring.");

  const { data: existing, error: lookupError } = await supabaseClient
    .from("lesson_progress")
    .select("status,score,completed_at")
    .eq("user_id", user.id)
    .eq("lesson_kind", lessonKind)
    .eq("lesson_id", numericLessonId)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (status === "started" && existing?.status === "completed") return;

  const now = new Date().toISOString();
  const payload = {
    user_id: user.id,
    lesson_kind: lessonKind,
    lesson_id: numericLessonId,
    status,
    score: typeof score === "number" ? Math.max(0, Math.min(100, Math.round(score))) : existing?.score ?? null,
    last_seen_at: now,
    completed_at: status === "completed" ? existing?.completed_at ?? now : existing?.completed_at ?? null,
  };
  const { error } = await supabaseClient
    .from("lesson_progress")
    .upsert(payload, { onConflict: "user_id,lesson_kind,lesson_id" });
  if (error) throw error;
  if (status === "completed") {
    await saveLearningAttempt({
      skill: lessonKind,
      sourceId: String(numericLessonId),
      score: typeof score === "number" ? score : null,
      durationSeconds,
      metadata: { lessonId: numericLessonId, activity: "lesson_completion" },
    });
    const lessonResult = lessonKind === "vocabulary"
      ? await supabaseClient.from("vocab_words").select("word,translation_uz,example_en").eq("id", numericLessonId).maybeSingle()
      : await supabaseClient.from("grammar_topics").select("title,explanation_uz").eq("id", numericLessonId).maybeSingle();
    if (lessonResult.error) throw lessonResult.error;
    const lesson: any = lessonResult.data;
    if (lesson) {
      const prompt = lessonKind === "vocabulary" ? String(lesson.word ?? "") : String(lesson.title ?? "");
      const answer = lessonKind === "vocabulary" ? String(lesson.translation_uz ?? "") : String(lesson.explanation_uz ?? "");
      const explanation = lessonKind === "vocabulary" ? String(lesson.example_en ?? "") : "";
      if (prompt.trim() && answer.trim()) {
        await upsertLearningReviewItem({
          skill: lessonKind, sourceId: String(numericLessonId), prompt, answer, explanation,
          metadata: { lessonId: numericLessonId, activity: "lesson_completion" },
        });
      }
    }
  }
}

export async function saveReadingAttempt(
  taskId: string,
  score: number,
  details?: {
    correctCount?: number;
    questionCount?: number;
    response?: Record<string, unknown>;
    mistakes?: unknown[];
    metadata?: Record<string, unknown>;
    durationSeconds?: number;
  },
): Promise<void> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan. Natija saqlanmadi.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Natijani saqlash uchun tizimga kiring.");
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const { error } = await supabaseClient.from("reading_attempts").upsert({
    user_id: user.id,
    task_id: taskId,
    score: safeScore,
  }, { onConflict: "user_id,task_id" });
  if (error) throw error;
  await saveLearningAttempt({
    skill: "reading",
    sourceId: String(taskId),
    score: safeScore,
    correctCount: details?.correctCount ?? null,
    questionCount: details?.questionCount ?? null,
    response: details?.response ?? {},
    mistakes: details?.mistakes ?? [],
    durationSeconds: details?.durationSeconds,
    metadata: { taskId, ...(details?.metadata ?? {}) },
  });
}

export async function saveWritingSubmission(taskId: number, responseText: string, durationSeconds?: number): Promise<number> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Yozuvni saqlash uchun tizimga kiring.");
  const cleanText = responseText.trim();
  if (!cleanText) throw new Error("Avval javob matnini yozing.");
  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
  const { data, error } = await supabaseClient.from("writing_submissions").insert({
    user_id: user.id,
    task_id: taskId,
    response_text: cleanText,
    word_count: wordCount,
  }).select("id").single();
  if (error) throw error;
  const submissionId = Number(data.id);
  try {
    await saveLearningAttempt({ skill: "writing", sourceId: String(submissionId), response: { responseText: cleanText }, durationSeconds, metadata: { taskId, wordCount } });
  } catch (progressError) {
    console.warn("Writing progress event could not be saved", progressError);
  }
  return submissionId;
}

export async function saveSpeakingSubmission(promptId:number|null,promptTitle:string,responseText:string,durationSeconds?:number):Promise<number>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)throw new Error("Speaking javobini saqlash uchun tizimga kiring.");
  const cleanText=responseText.trim();
  if(!cleanText)throw new Error("Avval javobingizni yozing.");
  const {data,error}=await supabaseClient.from("speaking_submissions").insert({user_id:user.id,prompt_id:promptId,prompt_title:promptTitle,response_text:cleanText}).select("id").single();
  if(error)throw error;
  const submissionId = Number(data.id);
  try {
    await saveLearningAttempt({ skill: "speaking", sourceId: String(submissionId), response: { transcript: cleanText }, durationSeconds, metadata: { promptId, promptTitle } });
  } catch (progressError) {
    console.warn("Speaking progress event could not be saved", progressError);
  }
  return submissionId;
}

export async function requestWritingFeedback(submissionId:number,taskPrompt:string,responseText:string,taskType="IELTS Writing"):Promise<string>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const isCefr = taskType.toLowerCase().includes("cefr") || taskType.toLowerCase().includes("multilevel");
  const prompt = isCefr
    ? `Assess this CEFR Multilevel writing response using the current Uzbekistan Multilevel task expectations. Task type: ${taskType}.
Give evidence-based feedback on task achievement, register/communicative appropriacy, organisation/cohesion, vocabulary range, and grammatical range/accuracy. Check the relevant word limit. Do not invent an official 0–75 score or claim an official CEFR level. Give a cautious practice estimate only when evidence is sufficient, explain why, identify concrete language errors with corrections, and give 3 priority improvements. Do not rewrite the full response.

Task prompt:
${taskPrompt}

Learner response:
${responseText}`
    : `Assess this learner's response using the public IELTS Writing band-descriptor criteria. Task type: ${taskType}.
Give four separate estimated criterion bands from 0 to 9, each supported by evidence:
1. Task Achievement (Task 1) OR Task Response (Task 2)
2. Coherence and Cohesion
3. Lexical Resource
4. Grammatical Range and Accuracy
Then give a cautious estimated overall band rounded to the nearest 0.5. Do not claim an official result. Explain task coverage, overview/position, idea development, vocabulary precision and repetition, and specific grammar errors with corrections. Check word count and explain if under-length. Give 3 priority improvements. Do not rewrite the full response.

Task prompt:
${taskPrompt}

Learner response:
${responseText}`;
  const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"IELTS Writing band-descriptor assessment",prompt}});
  if(error)throw error;
  const feedback=String(data?.answer??"").trim();
  if(!feedback)throw new Error("AI tekshiruv javob qaytarmadi.");
  const {error:updateError}=await supabaseClient.from("writing_submissions").update({feedback:{text:feedback,task_type:taskType,checked_at:new Date().toISOString()}}).eq("id",submissionId);
  if(updateError)throw updateError;
  return feedback;
}

export async function requestSpeakingFeedback(submissionId:number,prompt:string,responseText:string,audioPath?:string,examType="IELTS"):Promise<string>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const isCefr = examType.toLowerCase().includes("cefr") || examType.toLowerCase().includes("multilevel");
  const promptText = audioPath
    ? isCefr
      ? `Assess the attached English speaking audio as a CEFR Multilevel practice response. Evaluate task fulfilment, communicative effectiveness, fluency, lexical range, grammatical range/accuracy and pronunciation. Give evidence from the audio, note that official Multilevel scores use trained human examiners and calibrated scales, and do not invent an official 0–75 score or certificate level. Give a cautious practice-level estimate only if supported, concrete corrections, and 3 improvements. The transcript may be imperfect; do not infer identity or sensitive traits.

Speaking task:
${prompt}

Speech recognition transcript (may be imperfect):
${responseText}`
      : `Assess the attached actual English speaking audio using the four IELTS Speaking criteria: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, and Pronunciation. Give a cautious estimated band for each and an overall estimated band rounded to the nearest 0.5. Cite audible evidence for pronunciation and fluency. The transcript is supplementary and may contain speech-recognition errors. Do not infer identity or sensitive traits. Give specific corrections and 3 priority improvements.

Speaking task:
${prompt}

Speech recognition transcript (may be imperfect):
${responseText}`
    : `Assess this English speaking transcript only. Give a cautious CEFR estimate only if evidence is sufficient; assess task relevance, grammar, vocabulary, development and coherence. Identify specific errors with corrections and 3 practical improvements. Explicitly state that pronunciation, accent, pace and intonation were not assessed because no audio was supplied.

Speaking prompt: ${prompt}

Learner transcript:
${responseText}`;
  const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:audioPath?"IELTS Speaking audio assessment":"Speaking transcript feedback",prompt:promptText,...(audioPath?{audio_path:audioPath}:{})}});
  if(error)throw error;
  const feedback=String(data?.answer??"").trim();
  if(!feedback)throw new Error("AI Speaking tekshiruvi javob qaytarmadi.");
  const {error:updateError}=await supabaseClient.from("speaking_submissions")
    .update({feedback:{text:feedback,audio_assessed:Boolean(audioPath),checked_at:new Date().toISOString()}})
    .eq("id",submissionId);
  if(updateError)throw updateError;
  return feedback;
}

export type LearningSkill = "vocabulary" | "grammar" | "reading" | "listening" | "speaking" | "writing";

export type LearningAttemptInput = {
  skill: LearningSkill;
  sourceId: string;
  score?: number | null;
  correctCount?: number | null;
  questionCount?: number | null;
  durationSeconds?: number | null;
  response?: Record<string, unknown>;
  mistakes?: unknown[];
  metadata?: Record<string, unknown>;
};

export async function saveLearningAttempt(input: LearningAttemptInput): Promise<number | null> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan. Urinish saqlanmadi.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Urinishni saqlash uchun tizimga kiring.");
  const score = typeof input.score === "number" && Number.isFinite(input.score)
    ? Math.max(0, Math.min(100, Math.round(input.score * 100) / 100))
    : null;
  const durationSeconds = typeof input.durationSeconds === "number" && Number.isFinite(input.durationSeconds)
    ? Math.max(0, Math.min(7_200, Math.floor(input.durationSeconds)))
    : null;
  const { data, error } = await supabaseClient.from("learning_attempts").insert({
    user_id: user.id,
    skill: input.skill,
    source_id: String(input.sourceId),
    score,
    correct_count: input.correctCount ?? null,
    question_count: input.questionCount ?? null,
    duration_seconds: durationSeconds,
    response: input.response ?? {},
    mistakes: input.mistakes ?? [],
    metadata: input.metadata ?? {},
  }).select("id").single();
  if (error) throw error;
  return Number(data.id);
}

export type LearningReviewItemInput = {
  skill: LearningSkill;
  sourceId: string;
  prompt: string;
  answer: string;
  explanation?: string;
  metadata?: Record<string, unknown>;
};

export async function upsertLearningReviewItem(input: LearningReviewItemInput): Promise<void> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan. Review saqlanmadi.");
  if (!input.prompt.trim() || !input.answer.trim()) throw new Error("Review savoli va javobi bo‘sh bo‘lmasligi kerak.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Review navbatini saqlash uchun tizimga kiring.");
  const now = new Date().toISOString();
  const sourceId = String(input.sourceId);
  const { data: existing, error: lookupError } = await supabaseClient.from("learning_review_items")
    .select("due_at,interval_days,repetitions,ease_factor,resolved_at")
    .eq("user_id", user.id).eq("skill", input.skill).eq("source_id", sourceId).maybeSingle();
  if (lookupError) throw lookupError;
  const activeSchedule = existing && !existing.resolved_at;
  const { error } = await supabaseClient.from("learning_review_items").upsert({
    user_id: user.id, skill: input.skill, source_id: sourceId,
    prompt: input.prompt.trim(), answer: input.answer.trim(),
    explanation: input.explanation ?? "", metadata: input.metadata ?? {},
    due_at: activeSchedule ? existing.due_at : now,
    interval_days: activeSchedule ? existing.interval_days : 0,
    repetitions: activeSchedule ? existing.repetitions : 0,
    ease_factor: activeSchedule ? existing.ease_factor : 2.5,
    resolved_at: null, updated_at: now,
  }, { onConflict: "user_id,skill,source_id" });
  if (error) throw error;
}

export async function resolveLearningReviewItem(skill: LearningSkill, sourceId: string): Promise<void> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan. Review holati yangilanmadi.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Review holatini yangilash uchun tizimga kiring.");
  const { error } = await supabaseClient.from("learning_review_items")
    .update({ resolved_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("user_id", user.id).eq("skill", skill).eq("source_id", String(sourceId));
  if (error) throw error;
}

export async function uploadSpeakingRecording(
  submissionId: number,
  blob: Blob,
  durationMs: number,
): Promise<string> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Audio yozuvni saqlash uchun tizimga kiring.");
  const mimeType = (blob.type || "audio/webm").split(";")[0];
  const extension = mimeType.includes("ogg") ? "ogg" : mimeType.includes("mp4") ? "mp4" : mimeType.includes("mpeg") ? "mp3" : "webm";
  const path = `${user.id}/${submissionId}-${Date.now()}.${extension}`;
  const { error: uploadError } = await supabaseClient.storage.from("speaking-recordings")
    .upload(path, blob, { contentType: mimeType, upsert: false });
  if (uploadError) throw uploadError;
  const { error: updateError } = await supabaseClient.from("speaking_submissions")
    .update({ audio_path: path, audio_mime_type: mimeType, audio_duration_ms: Math.max(0, Math.round(durationMs)) })
    .eq("id", submissionId).eq("user_id", user.id);
  if (updateError) {
    await supabaseClient.storage.from("speaking-recordings").remove([path]);
    throw updateError;
  }
  return path;
}
