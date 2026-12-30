import { useEffect, useState } from "react";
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

export default function AITutor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [task, setTask] = useState(tasks[0].value);
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [confidence, setConfidence] = useState<"high" | "medium" | "low" | "">("");
  const [uncertainty, setUncertainty] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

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
    setConfidence("");
    setUncertainty("");
    try {
      let learnerContext = "";
      const { data: snapshot, error: snapshotError } = await supabaseClient.functions.invoke("learner-ai-context", {
        body: {},
      });
      if (!snapshotError && snapshot?.snapshotVersion === 1) {
        learnerContext =
          "Learner evidence snapshot (informational context; do not treat as an official assessment): " +
          JSON.stringify(snapshot) +
          "\n\n";
      } else {
        learnerContext =
          "No verified learner evidence snapshot is available for this request. Do not infer the learner's level or weaknesses; ask for relevant information when needed.\\n\\n";
      }
      const { data, error: invokeError } = await supabaseClient.functions.invoke("path-to-greatness-ai", {
        body: { task, prompt: learnerContext + question },
      });
      if (invokeError) throw invokeError;
      if (!data?.answer) throw new Error("AI javobi kelmadi.");
      setAnswer(String(data.answer));
      setConfidence(data.confidence === "high" || data.confidence === "medium" || data.confidence === "low" ? data.confidence : "");
      setUncertainty(typeof data.uncertainty === "string" ? data.uncertainty : "");
      setPrompt("");
    } catch (e: any) {
      setError(e?.message || "AI bilan bog'lanishda xatolik. Billing yoki API sozlamalarini tekshiring.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div
      role="presentation"
      onMouseDown={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 120, background: "#05070ccc", display: "flex", alignItems: "center", justifyContent: "center", padding: 14, fontFamily: "inherit" }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="AI Tutor"
        onMouseDown={(event) => event.stopPropagation()}
        style={{ width: "min(440px, 100%)", maxHeight: "84vh", display: "flex", flexDirection: "column", background: "#171a21", color: "#f4f4f4", border: "1px solid #373b45", borderRadius: 18, boxShadow: "0 12px 36px #0007", overflow: "hidden" }}
      >
        <header style={{ padding: 14, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #30343c" }}>
          <strong style={{ display: "flex", gap: 8, alignItems: "center" }}><Sparkles size={18} /> Path to Greatness AI</strong>
          <button onClick={onClose} aria-label="Yopish" style={{ background: "transparent", border: 0, color: "#ddd", cursor: "pointer" }}><X size={18} /></button>
        </header>
        <div style={{ padding: 14, overflowY: "auto" }}>
          <label style={{ display: "block", fontSize: 12, marginBottom: 6, opacity: .8 }}>Yordam turi</label>
          <select value={task} onChange={e => setTask(e.target.value)} style={{ width: "100%", padding: 10, marginBottom: 10, borderRadius: 10, background: "#252a33", color: "#fff", border: "1px solid #424753" }}>
            {tasks.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          {answer && <div style={{ whiteSpace: "pre-wrap", padding: 12, marginBottom: 10, borderRadius: 12, background: "#252a33", lineHeight: 1.5 }}>{answer}</div>}
          {answer && confidence && <small style={{ display: "block", marginBottom: 8, opacity: .7 }}>AI ishonchlilik bahosi: {confidence === "high" ? "yuqori" : confidence === "medium" ? "o‘rta" : "past"}. Bu rasmiy baho emas.</small>}
          {answer && uncertainty && <small style={{ display: "block", marginBottom: 10, color: "#f2cc8f" }}>Cheklov: {uncertainty}</small>}
          {error && <div role="alert" style={{ color: "#ffb4b4", marginBottom: 10 }}>{error}</div>}
          <textarea value={prompt} onChange={e => setPrompt(e.target.value)} maxLength={6000} rows={4} placeholder="Savolingizni yozing..." style={{ boxSizing: "border-box", width: "100%", resize: "vertical", padding: 11, borderRadius: 10, color: "#fff", background: "#20242c", border: "1px solid #424753" }} />
          <button onClick={ask} disabled={busy || !prompt.trim()} style={{ width: "100%", marginTop: 8, border: 0, borderRadius: 10, padding: 12, background: "#c7f36a", color: "#111", fontWeight: 700, display: "flex", justifyContent: "center", alignItems: "center", gap: 8, cursor: busy ? "wait" : "pointer", opacity: busy || !prompt.trim() ? .6 : 1 }}>
            {busy ? <LoaderCircle size={16} /> : <Send size={16} />} {busy ? "Javob tayyorlanmoqda…" : "AI ga yuborish"}
          </button>
          <small style={{ display: "block", opacity: .65, marginTop: 8 }}>AI javoblarini tekshirib foydalaning. API xarajatlari billing sozlamalariga bog'liq.</small>
        </div>
      </section>
    </div>
  );
}
