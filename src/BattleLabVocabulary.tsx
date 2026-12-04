import "./vocabulary-page.css";

export default function BattleLabVocabulary() {
  return (
    <div className="content narrow lugat-page">
      <div className="lugat-head">
        <small className="limeText">LUG‘AT · CEFR A1–C2 · IELTS</small>
        <h1>Lug‘at va so‘z boyligi</h1>
        <p className="sub">
          So‘zlarni mavzu va daraja bo‘yicha o‘rganing, talaffuzini tinglang va takrorlash bilan mustahkamlang.
        </p>
      </div>

      <div className="lugat-stage">
        <div className="lugat-loading" role="status" aria-live="polite">
          <span className="lugat-spinner" aria-hidden="true" />
          <b>Lug‘at ochilmoqda…</b>
          <small>So‘zlar bazasi birinchi ochilishda yuklanadi, bir necha soniya kuting.</small>
        </div>

        <iframe
          title="Lug‘at — so‘z o‘rganish"
          src="/apps/lugat.html"
          className="lugat-frame"
          loading="eager"
        />
      </div>
    </div>
  );
}
