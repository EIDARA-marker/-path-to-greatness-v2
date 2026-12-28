export type GrammarQuizQuestion = {
  question: string;
  options: string[];
  answer: string;
  explanationUz: string;
};

export type GrammarTestQuestion = {
  question: string;
  options: string[];
  explanationUz: string;
};

type GrammarExample = { en?: string; uz?: string };
type GrammarTopic = {
  id?: number | string;
  title?: string;
  level?: string;
  explanationUz?: string;
  structure?: string;
  whenToUse?: string;
  examples?: GrammarExample[];
  quiz?: GrammarTestQuestion[];
  commonMistakes?: string[];
};

const clean = (value: unknown) => String(value ?? "").trim();
const unique = (values: string[]) => [...new Set(values.map(clean).filter(Boolean))];

function stableOrder(values: string[], seed: string): string[] {
  const hash = (value: string) => {
    let result = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      result ^= value.charCodeAt(i);
      result = Math.imul(result, 16777619);
    }
    return result >>> 0;
  };
  return [...values].sort((a, b) => hash(seed + a) - hash(seed + b));
}

function otherExamplesFor(topic: GrammarTopic, topics: GrammarTopic[], topicIndex: number): string[] {
  return topics
    .filter((item, index) => index !== topicIndex && item.level === topic.level)
    .flatMap((item) => (item.examples ?? []).map((example) => clean(example.en)))
    .filter(Boolean);
}

function makeQuestion(
  question: string,
  answer: string,
  pool: string[],
  explanationUz: string,
  seed: string,
): GrammarQuizQuestion | null {
  const alternatives = stableOrder(unique(pool).filter((item) => item !== answer), seed).slice(0, 3);
  if (!answer || alternatives.length < 3) return null;
  const options = stableOrder([answer, ...alternatives], seed + ":options");
  return { question, options, answer, explanationUz };
}

export function buildGrammarTestQuiz(topics: GrammarTopic[], topicIndex: number): GrammarTestQuestion[] {
  const topic = topics[topicIndex];
  if (!topic || !Array.isArray(topic.quiz)) return [];
  const questions = topic.quiz.map((item) => ({
    question: clean(item.question),
    options: unique(item.options ?? []),
    explanationUz: clean(item.explanationUz),
  }));
  if (
    questions.length !== 20 ||
    questions.some((item) => !item.question || item.options.length !== 4 || !item.explanationUz)
  ) return [];
  return questions;
}

export function buildGrammarQuiz(topics: GrammarTopic[], topicIndex: number): GrammarQuizQuestion[] {
  const topic = topics[topicIndex];
  if (!topic) return [];
  const title = clean(topic.title) || "Ushbu grammatika mavzusi";
  const examples = (topic.examples ?? []).filter((example) => clean(example.en) && clean(example.uz));
  // Distractors must come from the same CEFR band. Mixing A1 answers with C1/C2
  // explanations makes beginner tests artificially easy and pedagogically invalid.
  const otherTopics = topics.filter((item, index) => index !== topicIndex && item.level === topic.level);
  const allExamples = otherTopics.flatMap((item) => item.examples ?? []);
  const otherTitles = otherTopics.map((item) => clean(item.title)).filter(Boolean);
  const otherStructures = otherTopics.map((item) => clean(item.structure)).filter(Boolean);
  const otherUses = otherTopics.map((item) => clean(item.whenToUse)).filter(Boolean);
  const otherExplanations = otherTopics.map((item) => clean(item.explanationUz)).filter(Boolean);
  const quiz: GrammarQuizQuestion[] = [];
  const seen = new Set<string>();
  const add = (item: GrammarQuizQuestion | null) => {
    if (!item || quiz.length >= 20) return;
    const question = clean(item.question);
    const answer = clean(item.answer);
    const options = unique(item.options ?? []);
    const explanationUz = clean(item.explanationUz);
    if (!question || seen.has(question) || options.length !== 4) return;
    if (options.filter((option) => option === answer).length !== 1 || !explanationUz) return;
    seen.add(question);
    quiz.push({ question, options, answer, explanationUz });
  };

  examples.forEach((example, index) => {
    const en = clean(example.en);
    const uz = clean(example.uz);
    const englishDistractors = allExamples.map((item) => clean(item.en)).filter(Boolean);
    const uzbekDistractors = allExamples.map((item) => clean(item.uz)).filter(Boolean);
    add(makeQuestion(
      `“${uz}” tarjimasiga mos inglizcha gapni tanlang.`,
      en,
      englishDistractors,
      `To‘g‘ri javob: “${en}”. Bu misol “${title}” mavzusini ko‘rsatadi.`,
      `${topic.id}:en-uz:${index}`,
    ));
    add(makeQuestion(
      `“${en}” gapining to‘g‘ri o‘zbekcha tarjimasini tanlang.`,
      uz,
      uzbekDistractors,
      `“${en}” — “${uz}”.`,
      `${topic.id}:uz-en:${index}`,
    ));
    add(makeQuestion(
      `Qaysi gap “${title}” grammatik mavzusiga misol bo‘ladi?`,
      en,
      englishDistractors,
      `Bu gap “${title}” qoidasining amaliy misolidir.`,
      `${topic.id}:example:${index}`,
    ));
    add(makeQuestion(
      `“${en}” gapida qaysi grammatika mavzusi qo‘llangan?`,
      title,
      otherTitles,
      `Gapdagi qoida: “${title}”.`,
      `${topic.id}:identify:${index}`,
    ));
  });

  if (clean(topic.structure)) {
    add(makeQuestion(
      `“${title}” mavzusining to‘g‘ri grammatik qolipini tanlang.`,
      clean(topic.structure),
      otherStructures,
      `“${title}” uchun asosiy qolip: ${clean(topic.structure)}`,
      `${topic.id}:structure`,
    ));
    add(makeQuestion(
      `Darsdagi “${title}” qoidasiga mos tuzilma qaysi?`,
      clean(topic.structure),
      otherStructures,
      `Ushbu mavzuda quyidagi tuzilma ishlatiladi: ${clean(topic.structure)}`,
      `${topic.id}:structure-2`,
    ));
  }
  if (clean(topic.whenToUse)) {
    add(makeQuestion(
      `“${title}” qoidasi qaysi vaziyatda ishlatiladi?`,
      clean(topic.whenToUse),
      otherUses,
      clean(topic.whenToUse),
      `${topic.id}:usage`,
    ));
    add(makeQuestion(
      `Qaysi izoh “${title}” mavzusining qo‘llanishini to‘g‘ri tushuntiradi?`,
      clean(topic.whenToUse),
      otherUses,
      clean(topic.whenToUse),
      `${topic.id}:usage-2`,
    ));
  }
  if (clean(topic.explanationUz)) {
    add(makeQuestion(
      `“${title}” mavzusining to‘g‘ri izohini tanlang.`,
      clean(topic.explanationUz),
      otherExplanations,
      clean(topic.explanationUz),
      `${topic.id}:explanation`,
    ));
  }

  // Practice questions are generated from lesson examples and explanations.
  // The separate test bank contains no client-side answer keys.
  examples.forEach((example, index) => {
    const en = clean(example.en);
    const uz = clean(example.uz);
    const englishDistractors = allExamples.map((item) => clean(item.en)).filter(Boolean);
    add(makeQuestion(
      `“${uz}” mazmunini ifodalovchi to‘g‘ri inglizcha gap qaysi?`,
      en,
      englishDistractors,
      `“${en}” — “${uz}”. Ushbu misol “${title}” qoidasini ko‘rsatadi.`,
      `${topic.id}:meaning-check:${index}`,
    ));
    add(makeQuestion(
      `Quyidagi o‘zbekcha gapga mos inglizcha variantni tanlang: “${uz}”.`,
      en,
      englishDistractors,
      `“${uz}” mazmunini “${en}” ifodalaydi.`,
      `${topic.id}:translation-check:${index}`,
    ));
    add(makeQuestion(
      `“${uz}” mazmuni qaysi inglizcha gapda to‘g‘ri berilgan?`,
      en,
      englishDistractors,
      `To‘g‘ri variant: “${en}”.`,
      `${topic.id}:meaning-choice:${index}`,
    ));
  });

  // Use the topic's own examples and common mistakes to produce additional
  // checks, rather than borrowing unrelated explanations from other CEFR levels.
  (topic.commonMistakes ?? []).forEach((mistake, index) => {
    const text = clean(mistake);
    const correctMatch = text.match(/(?:to‘g‘risi|to'g'risi|to‘g‘ri|correct(?: form)?\s*[:—-])\s*([^;.)]+)/i);
    const answer = clean(correctMatch?.[1]);
    if (!answer) return;
    add(makeQuestion(
      `Quyidagi xatoni “${title}” qoidasiga muvofiq qanday tuzatish kerak? ${text}`,
      answer,
      examples.map((item) => clean(item.en)).filter(Boolean).concat(otherExamplesFor(topic, topics, topicIndex)),
      `To‘g‘ri shakl: ${answer}. ${text}`,
      `${topic.id}:mistake:${index}`,
    ));
  });

  return quiz.slice(0, 20);
}
