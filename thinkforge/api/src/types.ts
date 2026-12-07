export type Bindings = {
  DB: D1Database;
  ASSETS_BUCKET: R2Bucket;
  ALLOWED_ORIGINS: string;
  ENVIRONMENT: string;
  ADMIN_PASSWORD_HASH?: string;
  SESSION_SECRET?: string;
};

export type ParticipantRow = {
  id: string;
  token_hash: string;
  handle: string;
  show_on_leaderboard: number;
  created_at: string;
  last_seen_at: string;
};

export type Variables = {
  participant: ParticipantRow | null;
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };

export type QuestionType = 'mcq' | 'numerical';
export type ToleranceMode = 'exact' | 'absolute' | 'relative';

export type McqOption = { key: string; text: string };

export type ProblemRow = {
  id: number;
  number: number | null;
  title: string;
  statement: string;
  category_id: number;
  category_slug: string;
  category_name: string;
  difficulty: number;
  question_type: QuestionType;
  options_json: string | null;
  explanation: string;
  status: 'draft' | 'published' | 'archived';
  published_at: string | null;
  featured: number;
  attempts: number;
  correct: number;
  created_at: string;
  updated_at: string;
};

export type AnswerKeyRow = {
  problem_id: number;
  correct_option: string | null;
  numeric_value: string | null;
  tolerance_mode: ToleranceMode | null;
  tolerance: number | null;
};
