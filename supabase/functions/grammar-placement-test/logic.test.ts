import { calculatePlacementLevel, toPublicPlacementQuestions } from "./logic.ts";

Deno.test("placement starts at A1 when A1 threshold is not met", () => {
  const scores = { A1: 2, A2: 5, B1: 5, B2: 5, C1: 5, C2: 5 };
  if (calculatePlacementLevel(scores) !== "A1") throw new Error("Expected A1");
});

Deno.test("placement advances only through consecutive passed levels", () => {
  const scores = { A1: 4, A2: 3, B1: 2, B2: 5, C1: 5, C2: 5 };
  if (calculatePlacementLevel(scores) !== "A2") throw new Error("Expected A2");
});

Deno.test("placement can reach C2 when every level meets threshold", () => {
  const scores = { A1: 3, A2: 4, B1: 5, B2: 3, C1: 4, C2: 5 };
  if (calculatePlacementLevel(scores) !== "C2") throw new Error("Expected C2");
});

Deno.test("placement threshold is exactly three out of five", () => {
  const passed = { A1: 3, A2: 3, B1: 3, B2: 3, C1: 3, C2: 3 };
  const failed = { A1: 3, A2: 2, B1: 5, B2: 5, C1: 5, C2: 5 };
  if (calculatePlacementLevel(passed) !== "C2") throw new Error("Expected C2");
  if (calculatePlacementLevel(failed) !== "A1") throw new Error("Expected A1");
});

Deno.test("public placement questions never expose the private correct option index", () => {
  const privateQuestions = Array.from({ length: 30 }, (_, index) => ({
    id: index + 1, level: "A1", question: "Question " + index, options: ["a", "b", "c", "d"], correct_option_index: 2,
  }));
  const publicQuestions = toPublicPlacementQuestions(privateQuestions);
  if (publicQuestions.length !== 30) throw new Error("Expected 30 public questions");
  if ("correct_option_index" in publicQuestions[0]) throw new Error("Private answer key leaked to client");
  if (JSON.stringify(Object.keys(publicQuestions[0]).sort()) !== JSON.stringify(["id", "level", "options", "question"])) throw new Error("Unexpected public question fields");
});
