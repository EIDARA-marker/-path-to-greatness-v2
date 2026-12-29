import {
  calculateGrammarScore,
  hasGrammarTopicPrerequisites,
  validateGrammarSubmission,
} from "./logic.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function expectThrow(callback: () => unknown): void {
  let didThrow = false;
  try {
    callback();
  } catch {
    didThrow = true;
  }
  assert(didThrow, "Expected the function to throw.");
}

function makeAnswers(correctCount: number): Record<string, string> {
  return Object.fromEntries(
    Array.from({ length: 20 }, (_, index) => [
      String(index),
      index < correctCount ? `answer-${index}` : `wrong-${index}`,
    ]),
  );
}

const accepted = Array.from({ length: 20 }, (_, index) => `answer-${index}`);

Deno.test("Grammar submission requires exactly 20 non-empty numbered answers", () => {
  const valid = validateGrammarSubmission(makeAnswers(20));
  assert(Object.keys(valid).length === 20, "Expected all 20 answers.");
  const missing = makeAnswers(20);
  delete missing["19"];
  expectThrow(() => validateGrammarSubmission(missing));
  expectThrow(() => validateGrammarSubmission({ ...makeAnswers(20), extra: "x" }));
  expectThrow(() => validateGrammarSubmission({ ...makeAnswers(20), "0": "   " }));
  expectThrow(() => validateGrammarSubmission({ ...makeAnswers(20), "0": "x".repeat(501) }));
  expectThrow(() => validateGrammarSubmission([]));
});

Deno.test("Grammar scoring passes at 16/20 and fails at 15/20", () => {
  const pass = calculateGrammarScore(accepted, validateGrammarSubmission(makeAnswers(16)));
  assert(pass.correct === 16 && pass.percent === 80 && pass.passed, "16/20 must pass at 80%.");
  const fail = calculateGrammarScore(accepted, validateGrammarSubmission(makeAnswers(15)));
  assert(fail.correct === 15 && fail.percent === 75 && !fail.passed, "15/20 must fail at 75%.");
  expectThrow(() => calculateGrammarScore(accepted.slice(0, 19), validateGrammarSubmission(makeAnswers(20))));
});

Deno.test("Grammar sequence respects placement and requires prior CEFR levels", () => {
  const previousKeys = [
    { topic_title: "A1: Topic 1" },
    { topic_title: "A1: Topic 2" },
    { topic_title: "A2: Topic 1" },
    { topic_title: "B1: Topic 1" },
    { topic_title: "B1: Topic 2" },
  ];
  const catalog = [
    { id: 101, title: "A1: Topic 1" },
    { id: 102, title: "A1: Topic 2" },
    { id: 201, title: "A2: Topic 1" },
    { id: 301, title: "B1: Topic 1" },
    { id: 302, title: "B1: Topic 2" },
    { id: 401, title: "B2: Topic 1" },
  ];

  assert(
    hasGrammarTopicPrerequisites("B1: Topic 1", previousKeys, catalog, new Set(), false, "B1"),
    "The first topic at the assessed placement level should be available.",
  );
  assert(
    !hasGrammarTopicPrerequisites("A2: Topic 1", previousKeys, catalog, new Set(), false, "B1"),
    "Topics below the assessed placement level must remain locked.",
  );
  assert(
    !hasGrammarTopicPrerequisites("B1: Topic 2", previousKeys, catalog, new Set(["301"]), false, "B1"),
    "An incomplete earlier topic within the placement level must keep the next topic locked.",
  );
  assert(
    hasGrammarTopicPrerequisites("B1: Topic 2", previousKeys, catalog, new Set(["301"]), false, "B1") === false,
    "A B1 topic must not unlock before its previous B1 topic is completed.",
  );
  assert(
    !hasGrammarTopicPrerequisites("B2: Topic 1", previousKeys, catalog, new Set(["301"]), false, "B1"),
    "The next CEFR level must stay locked until all B1 topics are completed.",
  );
  assert(
    hasGrammarTopicPrerequisites("B2: Topic 1", previousKeys, catalog, new Set(["301", "302"]), false, "B1"),
    "Completing all B1 topics should unlock the first B2 topic.",
  );
  assert(
    hasGrammarTopicPrerequisites("B1: Topic 2", previousKeys, catalog, new Set(), false, "B1") === false,
    "The second B1 topic must remain locked when the first is incomplete.",
  );
  assert(
    hasGrammarTopicPrerequisites("A1: Topic 1", previousKeys, catalog, new Set(), true, "B1"),
    "Previously completed topics must remain available for retakes.",
  );
});

Deno.test("Grammar topic sequence fails closed for ambiguous mappings", () => {
  expectThrow(() =>
    hasGrammarTopicPrerequisites(
      "A1: Topic 3",
      [{ topic_title: "A1: Topic 1" }],
      [
        { id: 101, title: "A1: Topic 1" },
        { id: 111, title: "A1: Topic 1" },
      ],
      new Set(),
      false,
    ),
  );
});
