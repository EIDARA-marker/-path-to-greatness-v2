export type ListeningVerifiedAnswer = { correct: boolean; answer: string; explanation_uz: string };
export type ListeningEvaluation = {
  score: { correct: number; total: number; percent: number };
  answers: Record<string, ListeningVerifiedAnswer>;
  mistakes: Array<{ question: string; picked: string; answer: string; explanationUz: string }>;
};
const normalize = (value: unknown) => String(value ?? "").toLowerCase().trim().replace(/[.,!?;:'"()]/g, "").replace(/\s+/g, " ");

export function evaluateListeningAnswers(questions: any[], submitted: Record<string, unknown>): ListeningEvaluation {
  if (!Array.isArray(questions) || questions.length === 0 || !submitted || typeof submitted !== "object" || Array.isArray(submitted)) {
    throw new Error("Listening test data is invalid.");
  }
  const keys = Object.keys(submitted);
  if (keys.length !== questions.length || questions.some((_, index) => !Object.prototype.hasOwnProperty.call(submitted, String(index)))) {
    throw new Error("All Listening questions must be answered.");
  }
  let correct = 0;
  const answers: Record<string, ListeningVerifiedAnswer> = {};
  const mistakes: ListeningEvaluation["mistakes"] = [];
  for (let index = 0; index < questions.length; index++) {
    const question = questions[index];
    const choices = Array.isArray(question?.choices) ? question.choices : [];
    const raw = submitted[String(index)];
    let isCorrect = false;
    let answerLabel = "";
    let pickedLabel = "";
    if (choices.length) {
      const picked = Number(raw);
      const answer = Number(question.answer);
      if (!Number.isInteger(picked) || picked < 0 || picked >= choices.length || !Number.isInteger(answer) || answer < 0 || answer >= choices.length) {
        throw new Error("A Listening multiple-choice answer is invalid.");
      }
      isCorrect = picked === answer;
      answerLabel = String(choices[answer]);
      pickedLabel = String(choices[picked]);
    } else {
      if (typeof raw !== "string" || raw.trim().length === 0 || raw.length > 300) throw new Error("A Listening text answer is invalid.");
      const accepted = Array.isArray(question.answer) ? question.answer.map(String) : [String(question.answer ?? "")];
      if (!accepted.length || accepted.some((answer: string) => !answer.trim())) throw new Error("A Listening answer key is invalid.");
      isCorrect = accepted.some((answer: string) => normalize(answer) === normalize(raw));
      answerLabel = accepted[0] ?? "";
      pickedLabel = raw.trim();
    }
    if (isCorrect) correct++;
    const explanation = String(question.explanationUz ?? "Javob audio mazmuniga asoslanadi.");
    answers[String(index)] = { correct: isCorrect, answer: answerLabel, explanation_uz: explanation };
    if (!isCorrect) mistakes.push({ question: String(question.q ?? question.question ?? ""), picked: pickedLabel, answer: answerLabel, explanationUz: explanation });
  }
  const total = questions.length;
  return { score: { correct, total, percent: Math.round(correct / total * 100) }, answers, mistakes };
}
