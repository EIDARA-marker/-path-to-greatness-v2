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
    const {error:xpError}=await supabaseClient.rpc("award_learning_xp",{p_source_type:lessonKind+"_lesson",p_source_id:String(numericLessonId)});
    if(xpError)console.warn("Learning XP could not be awarded; the idempotent award can be retried.",xpError);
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
  const submissionId=Number(data.id);
  const {error:xpError}=await supabaseClient.rpc("award_learning_xp",{p_source_type:"writing_submission",p_source_id:String(submissionId)});
  if(xpError)console.warn("Writing XP could not be awarded.",xpError);
  return submissionId;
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
  const submissionId=Number(data.id);
  const {error:xpError}=await supabaseClient.rpc("award_learning_xp",{p_source_type:"speaking_submission",p_source_id:String(submissionId)});
  if(xpError)console.warn("Speaking XP could not be awarded.",xpError);
  return submissionId;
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
  const isIelts=/IELTS/i.test(prompt);
  const instruction=isIelts
    ? "Assess this IELTS Speaking transcript cautiously. Give evidence-based estimates for Fluency and Coherence, Lexical Resource, and Grammatical Range and Accuracy, each as a tentative IELTS band from 0-9 with reasons. Mark Pronunciation as NOT ASSESSED because only a transcript is available; do not invent a pronunciation band. Give an overall indicative range only if evidence is sufficient, clearly state it is not an official IELTS score, quote errors and corrections, and give 3 priority improvements."
    : "Evaluate this English speaking transcript. Give a cautious CEFR estimate (A1-C2), task relevance, grammar accuracy, vocabulary range, coherence and idea development as inferred from text only. Identify specific errors with corrections and give 3 practical improvements. Do not claim to assess pronunciation, accent, pace or audio quality because this is a transcript, not audio. Be supportive and concise.";
  const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Speaking feedback",prompt:`${instruction}\n\nSpeaking prompt: ${prompt}\n\nLearner transcript:\n${responseText}` }});
  if(error)throw error;
  const feedback=String(data?.answer??"").trim();
  if(!feedback)throw new Error("AI Speaking tekshiruvi javob qaytarmadi.");
  const {error:updateError}=await supabaseClient.from("speaking_submissions").update({feedback:{text:feedback,checked_at:new Date().toISOString()}}).eq("id",submissionId);
  if(updateError)throw updateError;
  return feedback;
}
