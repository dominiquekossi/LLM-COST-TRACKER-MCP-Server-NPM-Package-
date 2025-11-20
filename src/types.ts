/**
 * Core interfaces and types for LLM Cost Tracker
 */

/**
 * A recorded instance of LLM usage containing tokens, cost, timestamp, and metadata
 */
export interface CostEvent {
  /** Unique identifier (UUID v4) */
  id: string;
  /** ISO 8601 timestamp */
  timestamp: Date;
  /** LLM service provider (e.g., "openai", "anthropic") */
  provider: string;
  /** Model name (e.g., "gpt-4o", "claude-3-opus") */
  model: string;
  /** Number of input tokens */
  inputTokens: number;
  /** Number of output tokens */
  outputTokens: number;
  /** Cost for input tokens in USD */
  inputCostUSD: number;
  /** Cost for output tokens in USD */
  outputCostUSD: number;
  /** Total cost (input + output) in USD */
  totalCostUSD: number;
  /** Optional budget namespace for isolation */
  namespace?: string;
}

/**
 * A pluggable interface for persisting cost events to different backends
 */
export interface StorageProvider {
  /**
   * Persist a cost event
   * @param event - The cost event to save
   */
  save(event: CostEvent): Promise<void>;

  /**
   * Load all cost events, optionally filtered by namespace
   * @param namespace - Optional namespace to filter events
   * @returns Array of all persisted cost events
   */
  loadAll(namespace?: string): Promise<CostEvent[]>;

  /**
   * Clear all cost events, optionally for a specific namespace
   * @param namespace - Optional namespace to filter reset
   */
  reset(namespace?: string): Promise<void>;
}

/**
 * Pricing information for a specific model
 */
export interface ModelPricing {
  /** USD per 1,000 input tokens */
  inputPricePerThousand: number;
  /** USD per 1,000 output tokens */
  outputPricePerThousand: number;
}

/**
 * Request to track LLM API usage
 */
export interface TrackingRequest {
  /** LLM service provider */
  provider: string;
  /** Model name */
  model: string;
  /** Number of input tokens */
  inputTokens: number;
  /** Number of output tokens */
  outputTokens: number;
  /** Optional budget namespace */
  namespace?: string;
}

/**
 * Summary of costs by provider
 */
export interface ProviderSummary {
  /** Total cost for this provider in USD */
  totalCostUSD: number;
  /** Total input tokens for this provider */
  totalInputTokens: number;
  /** Total output tokens for this provider */
  totalOutputTokens: number;
  /** Number of events for this provider */
  eventCount: number;
}

/**
 * Summary of costs by model
 */
export interface ModelSummary {
  /** Total cost for this model in USD */
  totalCostUSD: number;
  /** Total input tokens for this model */
  totalInputTokens: number;
  /** Total output tokens for this model */
  totalOutputTokens: number;
  /** Number of events for this model */
  eventCount: number;
  /** Provider for this model */
  provider: string;
}

/**
 * Aggregated summary of all tracked costs
 */
export interface CostSummary {
  /** Total cost across all providers and models in USD */
  totalCostUSD: number;
  /** Total input tokens across all events */
  totalInputTokens: number;
  /** Total output tokens across all events */
  totalOutputTokens: number;
  /** Total number of events tracked */
  eventCount: number;
  /** Cost breakdown by provider */
  byProvider: Record<string, ProviderSummary>;
  /** Cost breakdown by model */
  byModel: Record<string, ModelSummary>;
}

/**
 * Budget configuration
 */
export interface BudgetConfig {
  /** Maximum spending limit in USD */
  limitUSD: number;
  /** Warning threshold as percentage (0-100) */
  thresholdPercent: number;
  /** Budget reset interval */
  resetInterval?: "manual" | "daily" | "weekly" | "monthly";
  /** Optional namespace for budget isolation */
  namespace?: string;
}

/**
 * Current budget status
 */
export interface BudgetStatus {
  /** Budget limit in USD */
  limitUSD: number;
  /** Amount used in USD */
  usedUSD: number;
  /** Percentage of budget used (0-100) */
  percentUsed: number;
  /** Remaining budget in USD */
  remainingUSD: number;
  /** Whether threshold has been reached */
  thresholdReached: boolean;
  /** Whether limit has been exceeded */
  limitExceeded: boolean;
  /** Reset interval setting */
  resetInterval: string;
  /** Next reset date (if applicable) */
  nextResetDate?: Date;
}

/**
 * Callback function for budget alerts
 */
export type BudgetCallback = (status: BudgetStatus) => void;
