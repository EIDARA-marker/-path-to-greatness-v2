export type GrammarSubmission = Record<string, string>;

export type GrammarScore = {
  correct: number;
  total: 20;
  percent: number;
  passed: boolean;
};

export function validateGrammarSubmission(value: unknown): GrammarSubmission {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Answers must be an object.");
  }

  const answers = value as Record<string, unknown>;
  const keys = Object.keys(answers);
  if (keys.length !== 20 || keys.some((key) => !/^(?:[0-9]|1[0-9])$/.test(key))) {
    throw new Error("Exactly 20 numbered answers are required.");
  }

  const clean: GrammarSubmission = {};
  for (let index = 0; index < 20; index += 1) {
    const answer = answers[String(index)];
    if (typeof answer !== "string" || !answer.trim() || answer.length > 500) {
      throw new Error("One or more answers are invalid.");
    }
    clean[String(index)] = answer;
  }
  return clean;
}

export function calculateGrammarScore(
  acceptedAnswers: unknown,
  submitted: GrammarSubmission,
): GrammarScore {
  if (
    !Array.isArray(acceptedAnswers) ||
    acceptedAnswers.length !== 20 ||
    acceptedAnswers.some((answer) => typeof answer !== "string" || !answer.trim())
  ) {
    throw new Error("This Grammar test does not have 20 valid answer keys.");
  }

  const correct = acceptedAnswers.reduce(
    (total: number, answer: string, index: number) =>
      total + (submitted[String(index)] === answer ? 1 : 0),
    0,
  );
  return {
    correct,
    total: 20,
    percent: Math.round((correct / 20) * 100),
    passed: correct >= 16,
  };
}

export function hasGrammarTopicPrerequisites(
  topicTitle: string,
  previousKeyRows: unknown,
  topicCatalog: unknown,
  completedLessonIds: ReadonlySet<string>,
  currentTopicAlreadyCompleted: boolean,
): boolean {
  if (currentTopicAlreadyCompleted) return true;
  if (!Array.isArray(previousKeyRows) || !Array.isArray(topicCatalog)) {
    throw new Error("Grammar topic prerequisite data is invalid.");
  }

  const levelPrefix = topicTitle.split(":")[0]?.trim();
  if (!levelPrefix) throw new Error("The Grammar topic level is invalid.");

  const previousTitles = previousKeyRows
    .filter((row: any) =>
      typeof row?.topic_title === "string" &&
      row.topic_title.startsWith(`${levelPrefix}:`)
    )
    .map((row: any) => row.topic_title);

  for (const previousTitle of previousTitles) {
    const matches = topicCatalog.filter((topic: any) => topic?.title === previousTitle);
    if (matches.length !== 1 || !Number.isSafeInteger(Number(matches[0]?.id))) {
      throw new Error("A previous Grammar topic mapping is missing or ambiguous.");
    }
    if (!completedLessonIds.has(String(Number(matches[0].id)))) return false;
  }

  return true;
}
