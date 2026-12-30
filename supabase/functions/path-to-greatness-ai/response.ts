export type TutorConfidence = "high" | "medium" | "low";

export type StructuredTutorResponse = {
  answer: string;
  confidence: TutorConfidence;
  evidenceUsed: string[];
  uncertainty: string;
};

export function parseTutorResponse(raw: string): StructuredTutorResponse | null {
  let value: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    value = parsed as Record<string, unknown>;
  } catch {
    return null;
  }

  if (
    typeof value.answer !== "string" || !value.answer.trim() ||
    !["high", "medium", "low"].includes(String(value.confidence)) ||
    !Array.isArray(value.evidenceUsed) ||
    !value.evidenceUsed.every((item) => typeof item === "string") ||
    typeof value.uncertainty !== "string"
  ) return null;

  return {
    answer: value.answer.trim(),
    confidence: value.confidence as TutorConfidence,
    evidenceUsed: (value.evidenceUsed as string[]).slice(0, 8),
    uncertainty: value.uncertainty.slice(0, 1000),
  };
}
