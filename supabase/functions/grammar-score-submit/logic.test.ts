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

Deno.test("Grammar topic sequence is enforced within a CEFR level only", () => {
  const previousKeys = [
    { topic_title: "A1: Topic 1" },
    { topic_title: "A1: Topic 2" },
  ];
  const catalog = [
    { id: 101, title: "A1: Topic 1" },
    { id: 102, title: "A1: Topic 2" },
    { id: 201, title: "A2: Topic 1" },
    { id: 103, title: "A1: Topic 3" },
  ];
  assert(
    hasGrammarTopicPrerequisites("A1: Topic 3", previousKeys, catalog, new Set(["101", "102"]), false),
    "Both earlier A1 topics should unlock the next A1 topic.",
  );
  assert(
    !hasGrammarTopicPrerequisites("A1: Topic 3", previousKeys, catalog, new Set(["101"]), false),
    "An incomplete earlier A1 topic must keep the next A1 topic locked.",
  );
  assert(
    hasGrammarTopicPrerequisites("A2: Topic 1", previousKeys, catalog, new Set(), false),
    "The first topic of a placement level should be available.",
  );
  assert(
    hasGrammarTopicPrerequisites("A1: Topic 3", previousKeys, catalog, new Set(), true),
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
