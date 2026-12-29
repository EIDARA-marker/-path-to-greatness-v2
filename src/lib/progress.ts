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

export type ReadingAttemptResult = {
  success: true;
  score: { correct: number; total: number; percent: number };
  perPart: Array<{ part: number; correct: number; total: number }>;
  answers: Record<string, { correct: boolean; answer: string }>;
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
  details: Array<{ question_index: number; correct: boolean; correct_answer: string; explanation_uz: string }>;
};

export type GrammarPracticeResult = {
  success: true;
  topic_id: number;
  question_index: number;
  correct: boolean;
  correct_answer: string;
  explanation_uz: string;
};

export async function submitGrammarPracticeAnswer(
  topicId: number,
  questionIndex: number,
  selectedAnswer: string,
): Promise<GrammarPracticeResult> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan.");
  if (!Number.isSafeInteger(topicId) || topicId <= 0) throw new Error("Grammar mavzu ID raqami noto‘g‘ri.");
  if (!Number.isSafeInteger(questionIndex) || questionIndex < 0 || questionIndex >= 20) throw new Error("Savol raqami noto‘g‘ri.");
  if (typeof selectedAnswer !== "string" || !selectedAnswer.trim() || selectedAnswer.length > 500) throw new Error("Javob noto‘g‘ri.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Mashq javobini tekshirish uchun tizimga kiring.");
  const { data, error } = await supabaseClient.functions.invoke("grammar-score-submit", {
    body: { mode: "practice", topic_id: topicId, question_index: questionIndex, answer: selectedAnswer },
  });
  if (error) throw error;
  if (data?.success !== true || data.topic_id !== topicId || data.question_index !== questionIndex ||
      typeof data.correct !== "boolean" || typeof data.correct_answer !== "string" ||
      typeof data.explanation_uz !== "string" || !data.explanation_uz.trim()) {
    throw new Error("Grammar server mashq uchun noto‘g‘ri natija qaytardi.");
  }
  return data as GrammarPracticeResult;
}

export async function submitGrammarAttempt(
  topicId: number,
  answers: Record<number, string>,
): Promise<GrammarAttemptResult> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan.");
  if (!Number.isSafeInteger(topicId) || topicId <= 0) throw new Error("Grammar mavzu ID raqami noto‘g‘ri.");
  const cleanAnswers: Record<string, string> = {};
  for (let index = 0; index < 20; index += 1) {
    const value = answers[index];
    if (typeof value !== "string" || value.length > 500) {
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
  if (error) throw error;
  if (
    data?.success !== true ||
    data?.topic_id !== topicId ||
    !Number.isSafeInteger(data?.lesson_id) || data.lesson_id <= 0 ||
    typeof data?.passed !== "boolean" ||
    !Number.isInteger(data?.score?.correct) ||
    data?.score?.total !== 20 ||
    !Number.isInteger(data?.score?.percent) ||
    !Array.isArray(data?.details) ||
    data.details.length !== 20 ||
    data.details.some((detail: any, index: number) =>
      detail?.question_index !== index ||
      typeof detail?.correct !== "boolean" ||
      typeof detail?.correct_answer !== "string" ||
      typeof detail?.explanation_uz !== "string" ||
      !detail.explanation_uz.trim()
    ) ||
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
