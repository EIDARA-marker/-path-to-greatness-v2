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
}

export type ReadingAttemptResult = {
  success: true;
  score: { correct: number; total: number; percent: number };
  perPart: Array<{ part: number; correct: number; total: number }>;
  answers: Record<string, { correct: boolean; answer: string; explanation_uz?: string }>;
};

export async function submitReadingAttempt(
  taskId: string,
  answers: Record<number, string>,
): Promise<ReadingAttemptResult> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan.");
  const cleanTaskId = taskId.trim();
  if (!cleanTaskId || cleanTaskId.length > 80) throw new Error("Reading test ID raqami noto‘g‘ri.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Reading natijasini saqlash uchun tizimga kiring.");

  const cleanAnswers: Record<string, string> = {};
  for (const [rawNumber, rawValue] of Object.entries(answers)) {
    const questionNumber = Number(rawNumber);
    if (!Number.isSafeInteger(questionNumber) || questionNumber <= 0) {
      throw new Error("Reading savol raqami noto‘g‘ri.");
    }
    if (typeof rawValue !== "string" || rawValue.length > 300) {
      throw new Error("Reading javobi ruxsat etilgan hajmdan katta.");
    }
    if (rawValue.trim()) cleanAnswers[String(questionNumber)] = rawValue.trim();
  }

  const { data, error } = await supabaseClient.functions.invoke("reading-score-submit", {
    body: { task_id: cleanTaskId, answers: cleanAnswers },
  });
  if (error) throw error;
  if (
    data?.success !== true ||
    !Number.isInteger(data?.score?.correct) ||
    !Number.isInteger(data?.score?.total) ||
    !Number.isInteger(data?.score?.percent) ||
    !Array.isArray(data?.perPart) ||
    !data?.answers ||
    typeof data.answers !== "object"
  ) {
    throw new Error("Reading server noto‘g‘ri natija qaytardi.");
  }
  return data as ReadingAttemptResult;
}


export type GrammarAttemptResult = {
  success: true;
  topic_id: number;
  lesson_id: number;
  passed: boolean;
  score: { correct: number; total: 20; percent: number };
};

export async function submitGrammarAttempt(
  topicId: number,
  answers: Record<number, string>,
): Promise<GrammarAttemptResult> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan.");
  if (!Number.isSafeInteger(topicId) || topicId <= 0) throw new Error("Grammar mavzu ID raqami noto‘g‘ri.");
  const cleanAnswers: Record<string, string> = {};
  for (let index = 0; index < 20; index += 1) {
    const value = answers[index];
    if (typeof value !== "string" || !value.trim() || value.length > 500) {
      throw new Error("20 ta javobning barchasi to‘liq bo‘lishi kerak.");
    }
    cleanAnswers[String(index)] = value;
  }
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Grammar natijasini tekshirish uchun tizimga kiring.");
  const { data, error } = await supabaseClient.functions.invoke("grammar-score-submit", {
    body: { topic_id: topicId, answers: cleanAnswers },
  });
  if (error) {
    let message = error.message || "Grammar test serverida xatolik yuz berdi.";
    const response = (error as any)?.context;
    if (response && typeof response.clone === "function") {
      try {
        const payload = await response.clone().json();
        if (typeof payload?.error === "string" && payload.error.trim()) message = payload.error;
      } catch {
        // Keep the original Functions error when the response is not JSON.
      }
    }
    throw new Error(message);
  }
  if (
    data?.success !== true ||
    data?.topic_id !== topicId ||
    !Number.isSafeInteger(data?.lesson_id) || data.lesson_id <= 0 ||
    typeof data?.passed !== "boolean" ||
    !Number.isInteger(data?.score?.correct) || data.score.correct < 0 || data.score.correct > 20 ||
    data?.score?.total !== 20 ||
    !Number.isInteger(data?.score?.percent) || data.score.percent < 0 || data.score.percent > 100 ||
    Object.keys(data ?? {}).some((key) => !["success", "topic_id", "lesson_id", "passed", "score"].includes(key)) ||
    Object.keys(data?.score ?? {}).some((key) => !["correct", "total", "percent"].includes(key)) ||
    data.score.percent !== Math.round((data.score.correct / 20) * 100) ||
    data.passed !== (data.score.correct >= 16)
  ) {
    throw new Error("Grammar server noto‘g‘ri natija qaytardi.");
  }
  return data as GrammarAttemptResult;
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

export async function saveSpeakingSubmission(promptId:number|null,promptTitle:string,responseText:string,audioPath:string|null=null,audioMimeType:string|null=null,audioDurationMs:number|null=null,promptText:string=""):Promise<number>{
  if(!supabaseClient)throw new Error("Supabase ulanishi sozlanmagan.");
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)throw new Error("Speaking javobini saqlash uchun tizimga kiring.");
  const cleanText=responseText.trim();
  if(promptId!==null&&(!Number.isSafeInteger(promptId)||promptId<=0))throw new Error("Speaking topshirig‘i ID raqami noto‘g‘ri.");
  if(!promptTitle.trim()||(!cleanText&&!audioPath)||cleanText.length>12000)throw new Error("Speaking uchun audio yoki transkript yuboring; matn 12 000 belgidan oshmasin.");
  if(audioPath&&(!audioPath.startsWith(user.id+"/")||audioPath.includes("..")||audioPath.startsWith("/")))throw new Error("Speaking audio yo‘li noto‘g‘ri.");const {data,error}=await supabaseClient.from("speaking_submissions").insert({user_id:user.id,prompt_id:promptId,prompt_title:promptTitle,prompt_text:promptText.trim().slice(0,4000),response_text:cleanText,audio_path:audioPath,audio_mime_type:audioMimeType,audio_duration_ms:audioDurationMs}).select("id").single();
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
  if(cleanResponse.length>12000)throw new Error("Speaking transkripti 12 000 belgidan oshmasin.");
  const {data:{user},error:userError}=await supabaseClient.auth.getUser();
  if(userError)throw userError;
  if(!user)throw new Error("Speaking javobini tekshirish uchun tizimga kiring.");
  const {data:owned,error:lookupError}=await supabaseClient.from("speaking_submissions").select("id,audio_path").eq("id",submissionId).eq("user_id",user.id).maybeSingle();
  if(lookupError)throw lookupError;
  if(!owned)throw new Error("Speaking javobi topilmadi yoki sizga tegishli emas.");
  const audioPath=typeof owned.audio_path==="string"?owned.audio_path:"";
  if(audioPath&&(!audioPath.startsWith(user.id+"/")||audioPath.includes("..")||audioPath.startsWith("/")))throw new Error("Speaking audio yo‘li noto‘g‘ri.");
  if(!audioPath&&!cleanResponse)throw new Error("Speaking uchun audio yoki transkript yuboring.");
  const instruction=audioPath
    ?"Evaluate the attached English speaking audio itself. Assess fluency and coherence, lexical resource, grammatical range and accuracy, and pronunciation with cautious CEFR feedback. Use the transcript as supporting evidence, not as a substitute for audio."
    :"Evaluate this English speaking transcript only. Give a cautious CEFR estimate (A1-C2), task relevance, grammar accuracy, vocabulary range, and coherence. Explicitly state that pronunciation, accent, pace and intonation could not be assessed because no audio was submitted.";
  const {data,error}=await supabaseClient.functions.invoke("path-to-greatness-ai",{body:{task:"Speaking feedback",audio_path:audioPath||undefined,prompt:instruction+"\\n\\nSpeaking prompt: "+prompt.slice(0,3000)+"\\n\\nLearner transcript:\\n"+cleanResponse}});
  if(error)throw error;
  const feedback=String(data?.answer??"").trim();
  if(!feedback)throw new Error("AI Speaking tekshiruvi javob qaytarmadi.");
  const {data:updated,error:updateError}=await supabaseClient.from("speaking_submissions").update({feedback:{text:feedback,checked_at:new Date().toISOString()}}).eq("id",submissionId).eq("user_id",user.id).select("id").maybeSingle();
  if(updateError)throw updateError;
  if(!updated)throw new Error("AI Speaking bahosini saqlab bo‘lmadi.");
  return feedback;
}
