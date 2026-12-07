export interface Chunk {
  id: string;
  type: 'article' | 'judgment' | 'amendment' | 'statute' | 'law-change' | 'right' | 'term';
  title: string;
  text: string;
  ref: string;
  source: string;
  url: string;
  status?: string;
  legalFlag?: { kind: string; note: string } | null;
  date?: string;
  articles?: string[];
}

export interface Citation {
  id: string;
  title: string;
  type: Chunk['type'];
  quote: string;
  source: string;
  url: string;
}

export interface SaysPoint { id: string; quote: string; point: string; title?: string; url?: string; source?: string }
export interface StructuredAnswer {
  directAnswer: string;
  provisions: SaysPoint[];
  explanation: string;
  judicial: SaysPoint[];
  limitations: string;
}
export type AnswerMode = 'ai-grounded' | 'sources-only' | 'refused';

export interface AskResponse {
  mode: AnswerMode;
  answer: string;
  citations: Citation[];
  notices: string[];
  disclaimer: string;
  structured?: StructuredAnswer;
  lang?: 'en' | 'hi';
  provider?: string;
}

export interface AiRunner {
  run(model: string, input: { messages: { role: string; content: string }[]; max_tokens?: number; temperature?: number }): Promise<unknown>;
}
