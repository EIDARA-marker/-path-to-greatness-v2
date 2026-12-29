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

const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export function hasGrammarTopicPrerequisites(
  topicTitle: string,
  previousKeyRows: unknown,
  topicCatalog: unknown,
  completedLessonIds: ReadonlySet<string>,
  currentTopicAlreadyCompleted: boolean,
  placementLevel = "A1",
): boolean {
  if (currentTopicAlreadyCompleted) return true;
  if (!Array.isArray(previousKeyRows) || !Array.isArray(topicCatalog)) {
    throw new Error("Grammar topic prerequisite data is invalid.");
  }

  const levelPrefix = topicTitle.split(":")[0]?.trim();
  const targetLevelIndex = CEFR_LEVELS.indexOf(levelPrefix as typeof CEFR_LEVELS[number]);
  const placementLevelIndex = CEFR_LEVELS.indexOf(placementLevel as typeof CEFR_LEVELS[number]);
  if (targetLevelIndex < 0 || placementLevelIndex < 0) {
    throw new Error("The Grammar placement or topic level is invalid.");
  }

  // A learner starts at their assessed placement level. Earlier levels are
  // intentionally skipped, but every topic from that level onward must be
  // completed in order before entering the next CEFR level.
  if (targetLevelIndex < placementLevelIndex) return false;

  const previousTitles = previousKeyRows
    .filter((row: any) => {
      if (typeof row?.topic_title !== "string") return false;
      const previousLevel = row.topic_title.split(":")[0]?.trim();
      const previousLevelIndex = CEFR_LEVELS.indexOf(previousLevel as typeof CEFR_LEVELS[number]);
      return previousLevelIndex >= placementLevelIndex && previousLevelIndex <= targetLevelIndex;
    })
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
