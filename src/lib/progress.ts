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
  if (lessonKind !== "vocabulary" && lessonKind !== "grammar") throw new Error("Dars turi noto‘g‘ri.");
  if (status !== "started" && status !== "completed") throw new Error("Dars holati noto‘g‘ri.");
  if (!Number.isSafeInteger(numericLessonId) || numericLessonId <= 0) throw new Error("Dars ID raqami noto‘g‘ri.");
  if (score !== undefined && !Number.isFinite(score)) throw new Error("Dars natijasi haqiqiy son bo‘lishi kerak.");
  if (!supabaseClient) return;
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

  // RLS only permits a new lesson_progress row to be inserted as "started".
  // Create that row first when a learner completes a word directly from a
  // quiz, then let the owner-only UPDATE policy promote it to "completed".
  if (status === "completed" && !existing) {
    const { error: startError } = await supabaseClient
      .from("lesson_progress")
      .upsert(
        {
          ...payload,
          status: "started",
          score: null,
          completed_at: null,
        },
        {
          onConflict: "user_id,lesson_kind,lesson_id",
          ignoreDuplicates: true,
        },
      );
    if (startError) throw startError;
  }

  const { error } = await supabaseClient
    .from("lesson_progress")
    .upsert(payload, { onConflict: "user_id,lesson_kind,lesson_id" });
  if (error) throw error;
  if (status === "completed") {
    // Atomic insert-if-absent avoids duplicate-key failures when multiple
    // completion events arrive at nearly the same time. Existing schedules
    // are deliberately left untouched.
    const reviewPayload = {
      user_id: user.id,
      item_type: lessonKind,
      item_id: numericLessonId,
      due_at: new Date().toISOString(),
      interval_days: 0,
      repetitions: 0,
      ease_factor: 2.5,
    };
    const { error: reviewError } = await supabaseClient
      .from("review_queue")
      .upsert(reviewPayload, {
        onConflict: "user_id,item_type,item_id",
        ignoreDuplicates: true,
      });
    if (reviewError) throw reviewError;
  }
}

export async function saveReadingAttempt(taskId: string, score: number): Promise<void> {
  if (!supabaseClient) return;
  if (!taskId.trim()) throw new Error("Reading topshirig‘i ID raqami bo‘sh.");
  if (!Number.isFinite(score)) throw new Error("Reading natijasi haqiqiy son bo‘lishi kerak.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) return;
  const { error } = await supabaseClient.from("reading_attempts").upsert({
    user_id: user.id,
    task_id: taskId.trim(),
    score: Math.max(0, Math.min(100, Math.round(score))),
  }, { onConflict: "user_id,task_id" });
  if (error) throw error;
}

export async function saveWritingSubmission(taskId: number, responseText: string): Promise<number> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Yozuvni saqlash uchun tizimga kiring.");
  if (!Number.isSafeInteger(taskId) || taskId <= 0) throw new Error("Writing topshirig‘i ID raqami noto‘g‘ri.");
  const cleanText = responseText.trim();
  if (!cleanText || cleanText.length > 20000) throw new Error("Writing javobi bo‘sh yoki ruxsat etilgan hajmdan katta.");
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
  if(promptId!==null&&(!Number.isSafeInteger(promptId)||promptId<=0))throw new Error("Speaking topshirig‘i ID raqami noto‘g‘ri.");
  if(!promptTitle.trim()||!cleanText||cleanText.length>12000)throw new Error("Speaking javobi bo‘sh yoki ruxsat etilgan hajmdan katta.");
  const {data,error}=await supabaseClient.from("speaking_submissions").insert({user_id:user.id,prompt_id:promptId,prompt_title:promptTitle,response_text:cleanText}).select("id").single();
  if(error)throw error;
  return Number(data.id);
}

export async function requestWritingFeedback(submissionId:number,taskPrompt:string,responseText:string):Promise<string>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  if(!Number.isSafeInteger(submissionId)||submissionId<=0)throw new Error("Writing javobi ID raqami noto‘g‘ri.");
  const cleanResponse=responseText.trim();
  if(!cleanResponse||cleanResponse.length>20000)throw new Error("Writing javobi bo‘sh yoki ruxsat etilgan hajmdan katta.");
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)throw new Error("Writing javobini tekshirish uchun tizimga kiring.");
  const {data:owned,error:lookupError}=await supabaseClient.from("writing_submissions").select("id").eq("id",submissionId).eq("user_id",user.id).maybeSingle();
  if(lookupError)throw lookupError;
  if(!owned)throw new Error("Writing javobi topilmadi yoki sizga tegishli emas.");
  const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Writing feedback",prompt:`Evaluate this learner's English writing. Give a CEFR estimate (A1-C2), strengths, grammar and vocabulary errors with corrections, coherence feedback, and 3 actionable improvements. Be supportive. Do not rewrite the whole essay.

Task: ${taskPrompt.slice(0,4000)}

Learner response:
${cleanResponse}`}});
  if(error)throw error;
  const feedback=String(data?.answer??"").trim();
  if(!feedback)throw new Error("AI tekshiruv javob qaytarmadi.");
  const {data:updated,error:updateError}=await supabaseClient.from("writing_submissions").update({feedback:{text:feedback,checked_at:new Date().toISOString()}}).eq("id",submissionId).eq("user_id",user.id).select("id").maybeSingle();
  if(updateError)throw updateError;
  if(!updated)throw new Error("AI bahosini saqlab bo‘lmadi.");
  return feedback;
}

export async function requestSpeakingFeedback(submissionId:number,prompt:string,responseText:string):Promise<string>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  if(!Number.isSafeInteger(submissionId)||submissionId<=0)throw new Error("Speaking javobi ID raqami noto‘g‘ri.");
  const cleanResponse=responseText.trim();
  if(!cleanResponse||cleanResponse.length>12000)throw new Error("Speaking transkripti bo‘sh yoki ruxsat etilgan hajmdan katta.");
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)throw new Error("Speaking javobini tekshirish uchun tizimga kiring.");
  const {data:owned,error:lookupError}=await supabaseClient.from("speaking_submissions").select("id").eq("id",submissionId).eq("user_id",user.id).maybeSingle();
  if(lookupError)throw lookupError;
  if(!owned)throw new Error("Speaking javobi topilmadi yoki sizga tegishli emas.");
  const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Speaking feedback",prompt:`Evaluate this English speaking transcript. Give a cautious CEFR estimate (A1-C2), task relevance, grammar accuracy, vocabulary range, and coherence. Discuss fluency only as inferred from the text. Identify specific errors with corrections and give 3 practical improvements. Do not claim to assess pronunciation, accent, pace or audio quality because this is a transcript, not audio. Be supportive and concise.

Speaking prompt: ${prompt.slice(0,3000)}

Learner transcript:
${cleanResponse}` }});
  if(error)throw error;
  const feedback=String(data?.answer??"").trim();
  if(!feedback)throw new Error("AI Speaking tekshiruvi javob qaytarmadi.");
  const {data:updated,error:updateError}=await supabaseClient.from("speaking_submissions").update({feedback:{text:feedback,checked_at:new Date().toISOString()}}).eq("id",submissionId).eq("user_id",user.id).select("id").maybeSingle();
  if(updateError)throw updateError;
  if(!updated)throw new Error("AI Speaking bahosini saqlab bo‘lmadi.");
  return feedback;
}
