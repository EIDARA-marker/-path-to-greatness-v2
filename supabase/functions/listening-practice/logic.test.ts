import { evaluateListeningAnswers } from "./logic.ts";

Deno.test("scores multiple-choice answers by server-owned option index", () => {
  const result = evaluateListeningAnswers([{ q: "Q1", choices: ["A", "B"], answer: 1, explanationUz: "why" }], { "0": 1 });
  if (result.score.correct !== 1 || result.answers["0"].answer !== "B") throw new Error("MCQ score failed");
});

Deno.test("normalizes text answers and accepts alternative answer forms", () => {
  const result = evaluateListeningAnswers([{ q: "Q1", answer: ["By train", "train"], explanationUz: "why" }], { "0": "  BY TRAIN! " });
  if (result.score.correct !== 1) throw new Error("Text answer normalization failed");
});

Deno.test("returns mistake details for incorrect answers", () => {
  const result = evaluateListeningAnswers([{ q: "Q1", choices: ["A", "B"], answer: 0, explanationUz: "because" }], { "0": 1 });
  if (result.score.correct !== 0 || result.mistakes.length !== 1 || result.mistakes[0].answer !== "A") throw new Error("Mistake details failed");
});

Deno.test("rejects incomplete or invalid submissions", () => {
  let incomplete = false;
  let invalid = false;
  try { evaluateListeningAnswers([{ q: "Q1", choices: ["A", "B"], answer: 0 }], {}); } catch { incomplete = true; }
  try { evaluateListeningAnswers([{ q: "Q1", choices: ["A", "B"], answer: 0 }], { "0": 5 }); } catch { invalid = true; }
  if (!incomplete || !invalid) throw new Error("Invalid Listening submissions were accepted");
});
