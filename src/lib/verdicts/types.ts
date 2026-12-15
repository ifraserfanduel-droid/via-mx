import type { SourceType } from "@/lib/domain/types";

export type VerdictSentiment = "positive" | "mixed" | "neutral" | "negative";
export type VerdictConfidence = "high" | "medium" | "low";
export type VerdictStatus = "reviewed" | "unreadable";
export type VerdictEvidence =
  | "caption"
  | "transcript"
  | "article_text"
  | "google_reviews"
  | "saved_snippet"
  | "pasted_text"
  | "none";

export interface SourceVerdictRecord {
  id: string;
  mapId: string;
  placeId: string;
  sourceId: string;
  sentiment: VerdictSentiment;
  summary: string;
  highlights: string[];
  warnings: string[];
  confidence: VerdictConfidence;
  evidence: VerdictEvidence[];
  status: VerdictStatus;
  googleRating: number | null;
  googleReviewCount: number | null;
  checkedAt: string;
  checkedBy: string | null;
  checkedVia: "mcp" | "app";
  aiClientName: string | null;
  createdAt: string;
}

export interface VerdictDraft {
  sourceId: string;
  sentiment: VerdictSentiment;
  summary: string;
  highlights?: string[];
  warnings?: string[];
  confidence: VerdictConfidence;
  evidence?: VerdictEvidence[];
  status?: VerdictStatus;
  googleRating?: number | null;
  googleReviewCount?: number | null;
  checkedVia?: "mcp" | "app";
  aiClientName?: string | null;
}

export interface VerdictScoreBreakdown {
  /** Weighted average sentiment S in [-1, 1]. */
  s: number;
  /** Sum of weights W. */
  w: number;
  /** Planner term V = 6 × S × min(1, W). */
  v: number;
  warnings: string[];
  badge: string | null;
}

export interface ScoredVerdictInput {
  sourceType: SourceType;
  sentiment: VerdictSentiment;
  confidence: VerdictConfidence;
  status: VerdictStatus;
  checkedAt: string;
  canonicalUrl: string | null;
  authorHandle: string | null;
  sourceId: string;
  credibilityWeight: number;
}
