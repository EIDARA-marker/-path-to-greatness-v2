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

  if (status === "started") {
    const { data: existing, error: lookupError } = await supabaseClient
      .from("lesson_progress")
      .select("status")
      .eq("user_id", user.id)
      .eq("lesson_kind", lessonKind)
      .eq("lesson_id", numericLessonId)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (existing?.status === "completed") return;
  }

  const payload = {
    user_id: user.id,
    lesson_kind: lessonKind,
    lesson_id: numericLessonId,
    status,
    score: typeof score === "number" ? Math.max(0, Math.min(100, Math.round(score))) : null,
    last_seen_at: new Date().toISOString(),
    completed_at: status === "completed" ? new Date().toISOString() : null,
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
    const result = reviewItem
      ? await supabaseClient.from("review_queue").update(reviewPayload).eq("id", reviewItem.id)
      : await supabaseClient.from("review_queue").insert(reviewPayload);
    if (result.error) throw result.error;
  }
}

export async function saveWritingSubmission(taskId: number, responseText: string): Promise<void> {
  if (!supabaseClient) throw new Error("Supabase ulanishi sozlanmagan.");
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Yozuvni saqlash uchun tizimga kiring.");
  const cleanText = responseText.trim();
  if (!cleanText) throw new Error("Avval javob matnini yozing.");
  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
  const { error } = await supabaseClient.from("writing_submissions").insert({
    user_id: user.id,
    task_id: taskId,
    response_text: cleanText,
    word_count: wordCount,
  });
  if (error) throw error;
}
