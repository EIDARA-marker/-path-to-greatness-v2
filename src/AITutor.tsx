import { useState } from "react";
import { supabaseClient } from "./lib/supabase";
import { Sparkles, X, Send, LoaderCircle } from "lucide-react";

const tasks = [
  { value: "English tutor", label: "Umumiy ingliz tili" },
  { value: "Vocabulary coach", label: "Vocabulary / Lug'at" },
  { value: "Grammar coach", label: "Grammar / Grammatika" },
  { value: "Reading coach", label: "Reading / O'qish" },
  { value: "Writing feedback", label: "Writing / Yozish tahlili" },
  { value: "Speaking coach", label: "Speaking / Gapirish" },
];

export default function AITutor() {
  const [open, setOpen] = useState(false);
  const [task, setTask] = useState(tasks[0].value);
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask() {
    const question = prompt.trim();
    if (!question || busy) return;
    if (!supabaseClient) {
      setError("Supabase ulanishi sozlanmagan.");
      return;
    }
    setBusy(true);
    setError("");
    setAnswer("");
    try {
      let learnerContext = "";
      try {
        const { data: auth } = await supabaseClient.auth.getUser();
        if (auth?.user) {
          const { data: weak } = await supabaseClient
            .from("lesson_progress")
            .select("lesson_kind,lesson_id,score")
            .eq("user_id", auth.user.id)
            .eq("status", "completed")
            .order("score", { ascending: true })
            .limit(5);
          if (weak && weak.length) {
            learnerContext =
              "The learner's weakest completed lessons (kind, id, score): " +
              weak.map((row: any) => `${row.lesson_kind} #${row.lesson_id} (${row.score ?? "n/a"})`).join("; ") +
              ". If relevant, explain these weak areas first and give a short practice tip.\n\n";
          }
        }
      } catch {}
      const { data, error: invokeError } = await supabaseClient.functions.invoke("path-to-greatness-ai", {
        body: { task, prompt: learnerContext + question },
      });
      if (invokeError) throw invokeError;
      if (!data?.answer) throw new Error("AI javobi kelmadi.");
      setAnswer(String(data.answer));
      setPrompt("");
    } catch (e: any) {
      setError(e?.message || "AI bilan bog'lanishda xatolik. Billing yoki API sozlamalarini tekshiring.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ position: "fixed", left: 16, bottom: 172, zIndex: 80, fontFamily: "inherit", maxWidth: "calc(100vw - 32px)" }}>
      {!open ? (
        <button onClick={() => setOpen(true)} aria-label="Open AI tutor" style={{ border: 0, borderRadius: 999, padding: "12px 16px", display: "flex", gap: 8, alignItems: "center", background: "#c7f36a", color: "#111", fontWeight: 700, boxShadow: "0 6px 24px #0004", cursor: "pointer" }}>
          <Sparkles size={18} /> AI Tutor
        </button>
      ) : (
        <div style={{ width: "min(360px, calc(100vw - 28px))", maxHeight: "70vh", display: "flex", flexDirection: "column", background: "#171a21", color: "#f4f4f4", border: "1px solid #373b45", borderRadius: 18, boxShadow: "0 12px 36px #0007", overflow: "hidden" }}>
          <header style={{ padding: 14, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #30343c" }}>
            <strong style={{ display: "flex", gap: 8, alignItems: "center" }}><Sparkles size={18} /> Path to Greatness AI</strong>
            <button onClick={() => setOpen(false)} aria-label="Close AI tutor" style={{ background: "transparent", border: 0, color: "#ddd", cursor: "pointer" }}><X size={18} /></button>
          </header>
          <div style={{ padding: 14, overflowY: "auto" }}>
            <label style={{ display: "block", fontSize: 12, marginBottom: 6, opacity: .8 }}>Yordam turi</label>
            <select value={task} onChange={e => setTask(e.target.value)} style={{ width: "100%", padding: 10, marginBottom: 10, borderRadius: 10, background: "#252a33", color: "#fff", border: "1px solid #424753" }}>
              {tasks.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            {answer && <div style={{ whiteSpace: "pre-wrap", padding: 12, marginBottom: 10, borderRadius: 12, background: "#252a33", lineHeight: 1.5 }}>{answer}</div>}
            {error && <div role="alert" style={{ color: "#ffb4b4", marginBottom: 10 }}>{error}</div>}
            <textarea value={prompt} onChange={e => setPrompt(e.target.value)} maxLength={6000} rows={4} placeholder="Savolingizni yozing..." style={{ boxSizing: "border-box", width: "100%", resize: "vertical", padding: 11, borderRadius: 10, color: "#fff", background: "#20242c", border: "1px solid #424753" }} />
            <button onClick={ask} disabled={busy || !prompt.trim()} style={{ width: "100%", marginTop: 8, border: 0, borderRadius: 10, padding: 12, background: "#c7f36a", color: "#111", fontWeight: 700, display: "flex", justifyContent: "center", alignItems: "center", gap: 8, cursor: busy ? "wait" : "pointer", opacity: busy || !prompt.trim() ? .6 : 1 }}>
              {busy ? <LoaderCircle size={16} /> : <Send size={16} />} {busy ? "Javob tayyorlanmoqda…" : "AI ga yuborish"}
            </button>
            <small style={{ display: "block", opacity: .65, marginTop: 8 }}>AI javoblarini tekshirib foydalaning. API xarajatlari billing sozlamalariga bog'liq.</small>
          </div>
        </div>
      )}
    </div>
  );
}