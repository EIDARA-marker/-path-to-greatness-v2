export type GrammarQuizQuestion = {
  question: string;
  options: string[];
};

type GrammarTopic = {
  quiz?: Array<{
    question?: string;
    options?: string[];
  }>;
};

/**
 * Returns only public question text and options.
 * Correct answers and answer explanations stay on the server.
 */
export function buildGrammarQuiz(topics: GrammarTopic[], topicIndex: number): GrammarQuizQuestion[] {
  const authored = topics[topicIndex]?.quiz;
  if (!Array.isArray(authored) || authored.length !== 20) return [];

  const questions: GrammarQuizQuestion[] = [];
  const seen = new Set<string>();

  for (const item of authored) {
    const question = String(item?.question ?? "").trim();
    const options = Array.isArray(item?.options)
      ? item.options.map((option) => String(option ?? "").trim())
      : [];
    if (
      !question ||
      seen.has(question) ||
      options.length !== 4 ||
      options.some((option) => !option) ||
      new Set(options).size !== 4
    ) return [];
    seen.add(question);
    questions.push({ question, options });
  }
  return questions;
}
