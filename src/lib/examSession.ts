/**
 * Single-session exam configuration and progress helpers.
 *
 * This is the shared foundation for the CEFR Multilevel and IELTS exam runner.
 * Standalone skill-practice routes remain separate and must not be used as the
 * full-exam entry point.
 */

export type ExamTrack = "CEFR_MULTILEVEL" | "IELTS";
export type IeltsModule = "ACADEMIC" | "GENERAL_TRAINING";
export type ExamStage = "listening" | "reading" | "writing" | "speaking";
export type ExamSessionStatus = "in_progress" | "completed" | "expired";

export interface StageConfig {
  stage: ExamStage;
  title: string;
  durationSeconds: number;
  requiredResponses?: number;
  taskCount?: number;
}

export interface ExamConfig {
  track: ExamTrack;
  module?: IeltsModule;
  title: string;
  stages: readonly StageConfig[];
}

export interface ExamStageProgress {
  stage: ExamStage;
  status: "locked" | "active" | "completed";
  startedAt?: string;
  completedAt?: string;
  remainingSeconds: number;
  answers: Record<string, string>;
}

export interface ExamSessionProgress {
  version: 1;
  sessionId: string;
  track: ExamTrack;
  module?: IeltsModule;
  status: ExamSessionStatus;
  currentStage: ExamStage;
  startedAt: string;
  updatedAt: string;
  stages: Record<ExamStage, ExamStageProgress>;
}

const minute = 60;

export const EXAM_CONFIGS: {
  CEFR_MULTILEVEL: ExamConfig;
  IELTS_ACADEMIC: ExamConfig;
  IELTS_GENERAL_TRAINING: ExamConfig;
} = {
  CEFR_MULTILEVEL: {
    track: "CEFR_MULTILEVEL",
    title: "O‘zbekiston Multilevel",
    stages: [
      { stage: "listening", title: "Listening", durationSeconds: 45 * minute, requiredResponses: 35 },
      { stage: "reading", title: "Reading", durationSeconds: 60 * minute, requiredResponses: 35 },
      { stage: "writing", title: "Writing", durationSeconds: 60 * minute, taskCount: 2 },
      { stage: "speaking", title: "Speaking", durationSeconds: 15 * minute, taskCount: 4 },
    ],
  },
  IELTS_ACADEMIC: {
    track: "IELTS",
    module: "ACADEMIC",
    title: "IELTS Academic",
    stages: [
      { stage: "listening", title: "Listening", durationSeconds: 30 * minute, requiredResponses: 40 },
      { stage: "reading", title: "Reading", durationSeconds: 60 * minute, requiredResponses: 40 },
      { stage: "writing", title: "Writing", durationSeconds: 60 * minute, taskCount: 2 },
      { stage: "speaking", title: "Speaking", durationSeconds: 14 * minute, taskCount: 3 },
    ],
  },
  IELTS_GENERAL_TRAINING: {
    track: "IELTS",
    module: "GENERAL_TRAINING",
    title: "IELTS General Training",
    stages: [
      { stage: "listening", title: "Listening", durationSeconds: 30 * minute, requiredResponses: 40 },
      { stage: "reading", title: "Reading", durationSeconds: 60 * minute, requiredResponses: 40 },
      { stage: "writing", title: "Writing", durationSeconds: 60 * minute, taskCount: 2 },
      { stage: "speaking", title: "Speaking", durationSeconds: 14 * minute, taskCount: 3 },
    ],
  },
};

export const EXAM_STAGE_ORDER: readonly ExamStage[] = [
  "listening",
  "reading",
  "writing",
  "speaking",
];

export function getExamConfig(track: ExamTrack, module?: IeltsModule): ExamConfig {
  if (track === "CEFR_MULTILEVEL") return EXAM_CONFIGS.CEFR_MULTILEVEL;
  return module === "GENERAL_TRAINING"
    ? EXAM_CONFIGS.IELTS_GENERAL_TRAINING
    : EXAM_CONFIGS.IELTS_ACADEMIC;
}

export function getNextExamStage(stage: ExamStage): ExamStage | null {
  const index = EXAM_STAGE_ORDER.indexOf(stage);
  return index >= 0 && index < EXAM_STAGE_ORDER.length - 1
    ? EXAM_STAGE_ORDER[index + 1]
    : null;
}

export function createExamSession(
  config: ExamConfig,
  sessionId: string,
  now = new Date(),
): ExamSessionProgress {
  const timestamp = now.toISOString();
  const stages = Object.fromEntries(
    config.stages.map((stage, index) => [
      stage.stage,
      {
        stage: stage.stage,
        status: index === 0 ? "active" : "locked",
        ...(index === 0 ? { startedAt: timestamp } : {}),
        remainingSeconds: stage.durationSeconds,
        answers: {},
      },
    ]),
  ) as Record<ExamStage, ExamStageProgress>;

  return {
    version: 1,
    sessionId,
    track: config.track,
    ...(config.module ? { module: config.module } : {}),
    status: "in_progress",
    currentStage: "listening",
    startedAt: timestamp,
    updatedAt: timestamp,
    stages,
  };
}

/** Marks one stage complete and unlocks only the next stage in exam order. */
export function completeExamStage(
  progress: ExamSessionProgress,
  stage: ExamStage,
  now = new Date(),
): ExamSessionProgress {
  if (progress.status !== "in_progress" || progress.currentStage !== stage) {
    throw new Error("Faqat faol imtihon bosqichini yakunlash mumkin.");
  }

  const next = getNextExamStage(stage);
  const timestamp = now.toISOString();
  const stages = {
    ...progress.stages,
    [stage]: { ...progress.stages[stage], status: "completed" as const, completedAt: timestamp },
  };

  if (!next) {
    return { ...progress, stages, status: "completed", updatedAt: timestamp };
  }

  stages[next] = {
    ...stages[next],
    status: "active",
    startedAt: timestamp,
  };

  return { ...progress, stages, currentStage: next, updatedAt: timestamp };
}

/** Updates answers only for the currently active stage. */
export function saveStageAnswers(
  progress: ExamSessionProgress,
  stage: ExamStage,
  answers: Record<string, string>,
  now = new Date(),
): ExamSessionProgress {
  if (progress.status !== "in_progress" || progress.currentStage !== stage) {
    throw new Error("Javoblarni faqat faol bosqichda saqlash mumkin.");
  }
  return {
    ...progress,
    updatedAt: now.toISOString(),
    stages: {
      ...progress.stages,
      [stage]: { ...progress.stages[stage], answers: { ...answers } },
    },
  };
}
