import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, CheckCircle2, RotateCcw, Trash2, XCircle } from "lucide-react";
import { clearMistakes, loadMistakes, markFixed, readMistakes, removeMistake, type Mistake } from "./lib/mistakes";
import "./mock-exam.css";

const shuffle = <T,>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const norm = (value: string) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[’‘ʻ`´]/g, "'")
    .replace(/[.,!?;:()[\]{}”']/g, "")
    .replace(/\s+/g, " ")
    .trim();

export default function MistakeBook({ onBack, onStartMock }: { onBack?: () => void; onStartMock?: () => void }) {
  const [items, setItems] = useState<Mistake[]>(() => readMistakes());
  useEffect(() => {
    let live = true;
    void loadMistakes().then((rows) => { if (live) setItems(rows); }).catch((error: any) => {
      if (live) setSyncNotice("Xatolar serverdan yuklanmadi: " + (error?.message || "xatolik"));
    });
    return () => { live = false; };
  }, []);
  const [practice, setPractice] = useState(false);
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState<"ok" | "bad" | null>(null);
  const [syncNotice, setSyncNotice] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);

  const open = useMemo(() => items.filter((item) => !item.fixed), [items]);
  const fixed = useMemo(() => items.filter((item) => item.fixed), [items]);

  const queue = useMemo(() => shuffle(open), [open, round]);
  const current = queue[Math.min(index, Math.max(0, queue.length - 1))];

  const advance = async (markDone: boolean) => {
    if (!current) return;
    if (markDone) {
      setSyncBusy(true);
      setSyncNotice("");
      try {
        await markFixed(current.id);
        setItems(await loadMistakes());
      } catch (error: any) {
        setSyncNotice("Xato serverda yangilanmadi. Internetni tekshirib qayta urinib ko‘ring: " + (error?.message || ""));
        setSyncBusy(false);
        return;
      }
      setSyncBusy(false);
    }
    if (index + 1 >= queue.length) {
      setPractice(false);
      setItems(readMistakes());
      setIndex(0);
      setPicked(null);
      setTyped("");
      setRevealed(false);
      setFeedback(null);
      return;
    }
    setIndex((value) => value + 1);
    setPicked(null);
    setTyped("");
    setRevealed(false);
    setFeedback(null);
  };

  const pick = (choice: number) => {
    if (feedback || !current?.options) return;
    setPicked(choice);
    const correct = norm(current.options[choice]) === norm(current.answer);
    setFeedback(correct ? "ok" : "bad");
  };

  const checkTyped = () => {
    if (!current) return;
    const correct = norm(typed) === norm(current.answer);
    setFeedback(correct ? "ok" : "bad");
    setRevealed(true);
  };

  if (practice && current) {
    return (
      <div className="mx-wrap">
        <div className="mx-top">
          <button className="back" onClick={() => setPractice(false)}>
            <ArrowLeft size={16} /> Daftarga qaytish
          </button>
          <div className="mx-timer">
            {index + 1}/{queue.length}
          </div>
        </div>
        {syncNotice && <div className="notice" role="status">{syncNotice}</div>}
      <div className="mx-card">
          <small style={{ letterSpacing: "0.08em", color: "#8a82a8" }}>{current.source.toUpperCase()}</small>
          <h2 style={{ marginTop: 8 }}>{current.question}</h2>
          {current.options?.length ? (
            <>
              {current.options.map((option, i) => {
                const isPicked = picked === i;
                const isAnswer = norm(option) === norm(current.answer);
                const cls = feedback && isAnswer ? " ok" : feedback === "bad" && isPicked ? " bad" : isPicked ? " sel" : "";
                return (
                  <button key={i} className={"mx-opt" + cls} onClick={() => pick(i)} disabled={feedback !== null}>
                    {option}
                  </button>
                );
              })}
            </>
          ) : (
            <>
              <textarea
                className="mx-input"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder="Javobingizni yozing…"
              />
              {!revealed && (
                <div className="mx-actions">
                  <button className="lime" onClick={checkTyped}>
                    Tekshirish
                  </button>
                  <button onClick={() => setRevealed(true)}>Javobni ko‘rish</button>
                </div>
              )}
              {revealed && (
                <div className="mx-meta" style={{ marginTop: 10, color: "#a5ff32" }}>
                  <span>To‘g‘ri javob: {current.answer}</span>
                </div>
              )}
            </>
          )}
          {feedback && (
            <div className="mx-meta" style={{ marginTop: 12, color: feedback === "ok" ? "#a5ff32" : "#ffb4b4" }}>
              {feedback === "ok" ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
              <span>{feedback === "ok" ? "To‘g‘ri! Bu xato daftardan o‘chadi." : `To‘g‘ri javob: ${current.answer}`}</span>
            </div>
          )}
          {current.explanationUz && <div className="mx-meta"><span>{current.explanationUz}</span></div>}
          <div className="mx-actions">
            {feedback === "ok" ? (
              <button className="lime" onClick={() => void advance(true)}>
                Keyingi savol
              </button>
            ) : (
              <>
                <button className="lime" onClick={() => void advance(revealed || feedback === "bad")}>
                  Tushundim, davom etish
                </button>
                <button onClick={() => void advance(false)}>Yana qoldirish</button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-wrap">
      <button className="back" onClick={onBack}>
        <ArrowLeft size={16} /> Bosh sahifa
      </button>
      <small className="limeText">XATOLAR DAFTARI</small>
      <h1>Xatolaringiz bir joyda</h1>
      <p className="sub">
        Daraja testi, mock imtihon, Reading va Listening’da noto‘g‘ri javob bergan savollaringiz avtomatik shu yerga tushadi.
        Ularni qayta ishlab, xatoni yopib qo‘ying.
      </p>

      <div className="mx-card">
        <div className="mx-grid2" style={{ marginTop: 0 }}>
          <div className="mx-kpi">
            <small>TAKRORLASH KERAK</small>
            <b>{open.length} savol</b>
          </div>
          <div className="mx-kpi">
            <small>TUZATILGAN</small>
            <b>{fixed.length} savol</b>
          </div>
        </div>
        <div className="mx-actions">
          <button
            className="lime"
            disabled={open.length === 0}
            onClick={() => {
              setRound((value) => value + 1);
              setIndex(0);
              setPicked(null);
              setTyped("");
              setRevealed(false);
              setFeedback(null);
              setPractice(true);
            }}
          >
            <RotateCcw size={15} /> Qayta mashq qilish ({open.length})
          </button>
          <button onClick={() => onStartMock?.()}>Mock imtihonni boshlash</button>
          {items.length > 0 && (
            <button
              disabled={syncBusy}
              onClick={async () => {
                setSyncBusy(true);
                setSyncNotice("");
                try {
                  await clearMistakes();
                  setItems([]);
                } catch (error: any) {
                  setSyncNotice("Daftar server bilan sinxronlanmadi. O‘chirish bekor qilindi: " + (error?.message || ""));
                } finally {
                  setSyncBusy(false);
                }
              }}
            >
              <Trash2 size={14} /> Daftarni tozalash
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mx-card">
          <div className="mx-empty">
            <BookOpen size={26} />
            <p style={{ marginTop: 10 }}>
              Hozircha xato yo‘q. Mock imtihon yoki daraja testini ishlang — noto‘g‘ri javoblar avtomatik shu yerga yoziladi.
            </p>
          </div>
        </div>
      ) : (
        <div className="mx-list">
          {items.map((item) => (
            <div className={"mx-row" + (item.fixed ? " fixed" : "")} key={item.id}>
              <small>
                {item.source}
                {item.level ? " · " + item.level : ""}
              </small>
              <b style={{ fontSize: 13.5 }}>{item.question}</b>
              <div className="mx-meta">
                {item.picked && <span>Sizning javob: {item.picked}</span>}
                <span style={{ color: "#a5ff32" }}>To‘g‘ri: {item.answer}</span>
              </div>
              {item.explanationUz && <div className="mx-meta"><span>{item.explanationUz}</span></div>}
              <div className="mx-meta">
                <button
                  disabled={syncBusy}
                  onClick={async () => {
                    setSyncBusy(true);
                    setSyncNotice("");
                    try {
                      await removeMistake(item.id);
                      setItems(readMistakes());
                    } catch (error: any) {
                      setSyncNotice("Xato serverda o‘chmadi: " + (error?.message || ""));
                    } finally {
                      setSyncBusy(false);
                    }
                  }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", color: "#9b93b8", cursor: "pointer", fontSize: 12 }}
                >
                  <Trash2 size={12} /> O‘chirish
                </button>
                {!item.fixed && (
                  <button
                    disabled={syncBusy}
                    onClick={async () => {
                      setSyncBusy(true);
                      setSyncNotice("");
                      try {
                        await markFixed(item.id);
                        setItems(readMistakes());
                      } catch (error: any) {
                        setSyncNotice("Xato serverda yangilanmadi: " + (error?.message || ""));
                      } finally {
                        setSyncBusy(false);
                      }
                    }}
                    style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", color: "#a5ff32", cursor: "pointer", fontSize: 12 }}
                  >
                    <CheckCircle2 size={12} /> Tuzatdim
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
