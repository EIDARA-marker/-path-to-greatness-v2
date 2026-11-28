import {supabaseClient} from "./supabase";

export type LessonKind = "vocabulary" | "grammar";
export type LessonStatus = "started" | "completed";

export async function saveLessonProgress(
  lessonKind: LessonKind,
  lessonId: string,
  status: LessonStatus,
  score?: number,
): Promise<void> {
  const numericLessonId = Number(lessonId);
  if (!supabaseClient || !Number.isSafeInteger(numericLessonId) || numericLessonId <= 0) return;
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) return;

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
    const { data: reviewItem, error: reviewLookupError } = await supabaseClient
      .from("review_queue")
      .select("id")
      .eq("user_id", user.id)
      .eq("item_type", lessonKind)
      .eq("item_id", numericLessonId)
      .maybeSingle();
    if (reviewLookupError) throw reviewLookupError;
    const reviewPayload = {
      user_id: user.id,
      item_type: lessonKind,
      item_id: numericLessonId,
      due_at: new Date().toISOString(),
      interval_days: 0,
      repetitions: 0,
      ease_factor: 2.5,
    };
    if (!reviewItem) {
      const { error: insertError } = await supabaseClient.from("review_queue").insert(reviewPayload);
      if (insertError) throw insertError;
    }
  }
}

export async function saveWritingSubmission(taskId: number, responseText: string): Promise<number> {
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
  return Number(data.id);
}

export async function saveSpeakingSubmission(promptId:number|null,promptTitle:string,responseText:string):Promise<number>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)throw new Error("Speaking javobini saqlash uchun tizimga kiring.");
  const cleanText=responseText.trim();
  if(!cleanText)throw new Error("Avval javobingizni yozing.");
  const {data,error}=await supabaseClient.from("speaking_submissions").insert({user_id:user.id,prompt_id:promptId,prompt_title:promptTitle,response_text:cleanText}).select("id").single();
  if(error)throw error;
  return Number(data.id);
}

export async function requestWritingFeedback(submissionId:number,taskPrompt:string,responseText:string):Promise<string>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Writing feedback",prompt:`Evaluate this learner's English writing. Give a CEFR estimate (A1-C2), strengths, grammar and vocabulary errors with corrections, coherence feedback, and 3 actionable improvements. Be supportive. Do not rewrite the whole essay.

Task: ${taskPrompt}

Learner response:
${responseText}`}});
  if(error)throw error;
  const feedback=String(data?.answer??"").trim();
  if(!feedback)throw new Error("AI tekshiruv javob qaytarmadi.");
  const {error:updateError}=await supabaseClient.from("writing_submissions").update({feedback:{text:feedback,checked_at:new Date().toISOString()}}).eq("id",submissionId);
  if(updateError)throw updateError;
  return feedback;
}

export async function requestSpeakingFeedback(submissionId:number,prompt:string,responseText:string):Promise<string>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Speaking feedback",prompt:`Evaluate this English speaking response as a structured learner diagnostic. Give (1) cautious CEFR estimate A1-C2 and explain why, (2) prompt coverage: what was answered and what was missed, (3) grammar errors in a table-like list with the learner phrase, corrected version, and short explanation, (4) vocabulary audit: repeated/basic words, precise or topic-relevant words used correctly, misused words, and 3 useful topic words/phrases the learner could add, (5) discourse: clarity, linking, repetition, filler words, and a text-based fluency estimate, (6) a corrected natural version that preserves the learner’s meaning, and (7) 3 specific next-practice goals. Do not invent exact word-frequency statistics unless you calculate them from the response. IMPORTANT: This is a text transcript only; do not claim to score pronunciation, phonemes, accent, stress, intonation, or audio quality. Be clear that pronunciation requires direct audio analysis.\n\nSpeaking prompt: ${prompt}\n\nLearner transcript:\n${responseText}` }});
  if(error)throw error;
  const feedback=String(data?.answer??"").trim();
  if(!feedback)throw new Error("AI Speaking tekshiruvi javob qaytarmadi.");
  return feedback;
}
