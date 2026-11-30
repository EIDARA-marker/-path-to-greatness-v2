type ReadingQuestionProps = {
  question: any;
  index: number;
  value: any;
  disabled?: boolean;
  showResult?: boolean;
  onChange: (value: any) => void;
};

const normalize = (value: unknown) => String(value ?? "").toLowerCase().trim().replace(/[’']/g, "'").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ");
const formatName = (format: string) => ({
  multiple_choice: "MULTIPLE CHOICE",
  multi_select: "CHOOSE MORE THAN ONE",
  true_false_not_given: "TRUE / FALSE / NOT GIVEN",
  yes_no_not_given: "YES / NO / NOT GIVEN",
  matching_headings: "MATCHING HEADINGS",
  matching_information: "MATCHING INFORMATION",
  matching_features: "MATCHING FEATURES",
  matching_sentence_endings: "MATCHING SENTENCE ENDINGS",
  matching_names: "MATCHING NAMES",
  matching_paragraph_information: "MATCHING PARAGRAPH INFORMATION",
  diagram_label_completion: "DIAGRAM LABEL COMPLETION",
  map_label_completion: "MAP LABEL COMPLETION",
  sentence_completion: "SENTENCE COMPLETION",
  summary_completion: "SUMMARY COMPLETION",
  note_completion: "NOTE COMPLETION",
  table_completion: "TABLE COMPLETION",
  flow_chart_completion: "FLOW-CHART COMPLETION",
  short_answer: "SHORT ANSWER QUESTIONS"
} as Record<string,string>)[format] || "QUESTION";

export function isReadingAnswerCorrect(q: any, value: any): boolean {
  const format = q.format || q.type || "multiple_choice";
  if (Array.isArray(q.items)) {
    return q.items.every((item: any, i: number) => normalize(value?.[i]) === normalize(item.answer));
  }
  if (format === "multi_select") {
    const expected = (q.answers || []).map((x: any) => String(x)).sort();
    const actual = (Array.isArray(value) ? value : []).map((x: any) => String(x)).sort();
    return expected.length === actual.length && expected.every((x: string, i: number) => x === actual[i]);
  }
  const accepted = q.acceptedAnswers || q.answers || [q.answer];
  const rawValue = format === "multiple_choice" && String(value ?? "").startsWith("text:") ? String(value).slice(5) : value;
  const actual = format === "multiple_choice" ? (String(value ?? "").startsWith("text:") ? normalize(rawValue) : String(rawValue)) : normalize(rawValue);
  return accepted.some((answer: any) => {
    const expected = format === "multiple_choice" ? (String(value ?? "").startsWith("text:") ? normalize(q.choices?.[Number(answer)] ?? answer) : String(answer)) : normalize(answer);
    return actual === expected;
  });
}

export default function ReadingQuestion({ question: q, index, value, disabled, showResult, onChange }: ReadingQuestionProps) {
  const format = q.format || q.type || "multiple_choice";
  const options = q.choices || q.options || (format === "true_false_not_given"
    ? ["True", "False", "Not Given"]
    : format === "yes_no_not_given" ? ["Yes", "No", "Not Given"] : []);
  const correct = isReadingAnswerCorrect(q, value);
  const singleChoice = ["multiple_choice", "true_false_not_given", "yes_no_not_given"].includes(format);
  const textFormats = ["sentence_completion", "summary_completion", "note_completion", "table_completion", "flow_chart_completion", "short_answer", "diagram_label_completion", "map_label_completion"];
  return <div className="reading-question">
    <small>{formatName(format)} · QUESTION {index + 1}</small>
    <h3>{q.q || q.instruction || q.title || "Complete the task"}</h3>
    {q.context && <p className="reading-context">{q.context}</p>}
    {singleChoice && <div className="reading-options">{options.map((choice: string, j: number) =>
      <button type="button" key={j} disabled={disabled} className={String(value) === String(format === "multiple_choice" ? j : choice) ? "chosen" : ""}
        onClick={() => onChange(format === "multiple_choice" ? String(j) : choice)}>
        <span>{format === "multiple_choice" ? String.fromCharCode(65 + j) : j + 1}</span>{choice}
      </button>)}</div>}
    {format === "multi_select" && <div className="reading-options">{options.map((choice: string, j: number) => {
      const selected = Array.isArray(value) && value.includes(String(j));
      return <button type="button" key={j} disabled={disabled} className={selected ? "chosen" : ""}
        onClick={() => onChange(selected ? value.filter((x: string) => x !== String(j)) : [...(value || []), String(j)])}>
        <span>{selected ? "✓" : "□"}</span>{choice}
      </button>;
    })}</div>}
    {Array.isArray(q.items) && <div className="reading-matching">{q.items.map((item: any, i: number) =>
      <label key={i} className="reading-type-answer"><b>{item.label || item.q || item.text}</b>
        <select disabled={disabled} value={value?.[i] || ""} onChange={e => onChange({ ...(value || {}), [i]: e.target.value })}>
          <option value="">Javobni tanlang</option>{(q.options || q.headings || []).map((option: string, j: number) => <option key={j} value={option}>{option}</option>)}
        </select>
      </label>)}</div>}
    {textFormats.includes(format) && <label className="reading-type-answer">Javobingiz
      <input disabled={disabled} value={value || ""} onChange={e => onChange(e.target.value)} placeholder={q.wordLimit ? `Maximum ${q.wordLimit} words` : "Javobni yozing..."}/>
    </label>}
    {format === "multiple_choice" && <label className="reading-type-answer">Yoki javobni yozing
      <input disabled={disabled} value={typeof value === "string" && value.startsWith("text:") ? value.slice(5) : ""} onChange={e => onChange("text:" + e.target.value)} placeholder="Javobingizni ingliz tilida yozing..."/>
    </label>}
    {showResult && <div className="answer-explanation">
      <b>{correct ? "To‘g‘ri javob" : "Javobni qayta ko‘rib chiqing"}</b>
      {q.explanationUz && <p>{q.explanationUz}</p>}
      {!correct && <p>To‘g‘ri javob: {Array.isArray(q.items) ? q.items.map((x: any) => x.answer).join(", ") : (q.choices && typeof q.answer === "number" ? q.choices[q.answer] : (q.acceptedAnswers || q.answers || [q.answer]).join(", "))}</p>}
    </div>}
  </div>;
}
