import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseTutorResponse } from "./response.ts";

Deno.test("accepts a complete structured tutor response", () => {
  assertEquals(parseTutorResponse(JSON.stringify({
    answer: "To‘g‘ri javob: has gone.",
    confidence: "high",
    evidenceUsed: ["Learner answer", "Provided lesson rule"],
    uncertainty: "",
  })), {
    answer: "To‘g‘ri javob: has gone.",
    confidence: "high",
    evidenceUsed: ["Learner answer", "Provided lesson rule"],
    uncertainty: "",
  });
});

Deno.test("rejects malformed or incomplete model output", () => {
  assertEquals(parseTutorResponse("not json"), null);
  assertEquals(parseTutorResponse(JSON.stringify({ answer: "Only answer" })), null);
  assertEquals(parseTutorResponse(JSON.stringify({
    answer: " ",
    confidence: "certain",
    evidenceUsed: [],
    uncertainty: "",
  })), null);
});

Deno.test("bounds evidence and uncertainty returned to the client", () => {
  const parsed = parseTutorResponse(JSON.stringify({
    answer: "Answer",
    confidence: "medium",
    evidenceUsed: Array.from({ length: 12 }, (_, i) => String(i)),
    uncertainty: "x".repeat(1200),
  }));
  assertEquals(parsed?.evidenceUsed.length, 8);
  assertEquals(parsed?.uncertainty.length, 1000);
});
