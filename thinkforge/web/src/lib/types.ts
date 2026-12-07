export type QuestionType = 'mcq' | 'numerical';
export type MyStatus = 'solved' | 'incorrect' | 'unattempted';

export type ProblemSummary = {
  number: number;
  number_label: string;
  title: string;
  excerpt: string;
  category: { slug: string; name: string };
  difficulty: number;
  difficulty_label: string;
  question_type: QuestionType;
  published_at: string;
  featured: boolean;
  attempts: number;
  correct: number;
  success_rate: number | null;
  my_status?: MyStatus;
};

export type Paged<T> = { items: T[]; page: number; page_size: number; total: number; total_pages: number };

export type ProblemDetail = ProblemSummary & {
  statement: string;
  options: { key: string; text: string }[] | null;
  archived: boolean;
  assets: { key: string; alt: string; content_type: string }[];
  last_daily_date: string | null;
};

export type ProblemStats = {
  attempts: number;
  correct: number;
  incorrect: number;
  success_rate: number | null;
  timeline: { day: string; attempts: number; correct: number }[];
};

export type CorrectAnswer =
  | { type: 'mcq'; option: string; text: string }
  | { type: 'numerical'; value: string; tolerance_mode: 'exact' | 'absolute' | 'relative'; tolerance: number; tolerance_text: string };

export type Reveal = {
  result: { is_correct: boolean; submitted_answer: string; submitted_at: string; points: number };
  correct_answer: CorrectAnswer;
  explanation: string;
  stats: ProblemStats;
  answer_distribution: { answer: string; count: number }[];
  related: ProblemSummary[];
};

export type ProblemResponse = { problem: ProblemDetail; stats: ProblemStats; reveal: Reveal | null };

export type Category = {
  slug: string;
  name: string;
  description: string;
  problems: number;
  attempts: number;
  correct: number;
  success_rate: number | null;
};

export type Difficulty = { level: number; label: string; points: number };

export type PublicSettings = {
  daily_utc_offset_minutes: number;
  submissions_open: boolean;
  leaderboard_enabled: boolean;
  site_announcement: string;
};

export type Meta = { categories: Category[]; difficulties: Difficulty[]; settings: PublicSettings };

export type DailyToday = {
  date: string;
  resets_at: string;
  source: 'auto' | 'override' | null;
  problem: ProblemSummary | null;
  participation: { attempts: number; correct: number } | null;
};

export type ActivityPoint = { day: string; attempts: number; correct: number };

export type Totals = { problems: number; submissions: number; correct: number; participants: number; success_rate: number | null };

export type HomeData = {
  totals: Totals;
  daily: DailyToday;
  recent: ProblemSummary[];
  featured: ProblemSummary[];
  categories: Category[];
  activity: ActivityPoint[];
  settings: PublicSettings;
};

export type StatsData = {
  totals: Totals;
  categories: Category[];
  activity: ActivityPoint[];
  most_attempted: ProblemSummary[];
  most_difficult: ProblemSummary[];
  min_attempts_for_ranking: number;
  difficulty: { level: number; label: string; problems: number; attempts: number; correct: number; success_rate: number | null }[];
  question_types: { question_type: QuestionType; problems: number; attempts: number; correct: number; success_rate: number | null }[];
  recent_activity: { created_at: string; is_correct: boolean; number: number; title: string; difficulty: number; handle: string | null }[];
  recent_published: ProblemSummary[];
};

export type Standing = { attempts: number; solved: number; points: number; accuracy: number | null; rank: number | null };

export type Profile = {
  handle: string;
  show_on_leaderboard: boolean;
  created_at: string;
  standing: Standing;
  recent: { number: number; title: string; difficulty: number; is_correct: boolean; created_at: string }[];
};

export type LeaderboardData = {
  items: { handle: string; attempts: number; solved: number; points: number; accuracy: number; rank: number }[];
  total_ranked: number;
  scoring: Difficulty[];
  me: (Standing & { handle: string; show_on_leaderboard: boolean }) | null;
};

// ---- Admin -----------------------------------------------------------------
export type ProblemState = 'draft' | 'scheduled' | 'published' | 'archived';

export type AdminProblem = {
  id: number;
  number: number | null;
  number_label: string | null;
  title: string;
  statement: string;
  category_id: number;
  category: { slug: string; name: string };
  difficulty: number;
  question_type: QuestionType;
  options: { key: string; text: string }[];
  correct_option: string | null;
  numeric_answer: string | null;
  tolerance_mode: 'exact' | 'absolute' | 'relative';
  tolerance: number;
  explanation: string;
  featured: boolean;
  status: 'draft' | 'published' | 'archived';
  state: ProblemState;
  published_at: string | null;
  attempts: number;
  correct: number;
  success_rate: number | null;
  created_at: string;
  updated_at: string;
  assets: { id: string; r2_key: string; alt_text: string; content_type: string; original_name: string; url: string }[];
};

export type AdminProblemRow = Pick<
  AdminProblem,
  | 'id'
  | 'number'
  | 'number_label'
  | 'title'
  | 'category'
  | 'difficulty'
  | 'question_type'
  | 'state'
  | 'published_at'
  | 'featured'
  | 'attempts'
  | 'correct'
  | 'success_rate'
  | 'updated_at'
>;

export type AdminCategory = { id: number; slug: string; name: string; description: string; sort_order: number; problems: number };

export type Asset = {
  id: string;
  r2_key: string;
  original_name: string;
  content_type: string;
  size_bytes: number;
  alt_text: string;
  problem_id: number | null;
  created_at: string;
  url: string;
  markdown: string;
};

export type AdminSettings = Omit<PublicSettings, never> & { daily_auto_rotation: boolean; daily_repeat_window_days: number };
