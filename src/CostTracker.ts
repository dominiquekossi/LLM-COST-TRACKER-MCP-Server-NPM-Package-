import { v4 as uuidv4 } from "uuid";
import {
  CostEvent,
  TrackingRequest,
  CostSummary,
  StorageProvider,
  ProviderSummary,
  ModelSummary,
} from "./types";
import { PriceRegistry } from "./providers/PriceRegistry";
import { BudgetManager } from "./BudgetManager";

/**
 * Validation error thrown when input parameters are invalid
 */
export class ValidationError extends Error {
  constructor(message: string, public field: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/**
 * Core cost tracking system that calculates and records LLM usage costs
 */
export class CostTracker {
  /**
   * Creates a new CostTracker instance
   * @param storage - Storage provider for persisting cost events
   * @param priceRegistry - Price registry for looking up model pricing
   * @param budgetManager - Optional budget manager for checking spending limits
   */
  constructor(
    private storage: StorageProvider,
    private priceRegistry: PriceRegistry,
    private budgetManager?: BudgetManager
  ) {}

  /**
   * Validates a tracking request
   * @param request - The tracking request to validate
   * @throws ValidationError if any field is invalid
   */
  private validateTrackingRequest(request: TrackingRequest): void {
    if (
      !request.provider ||
      typeof request.provider !== "string" ||
      request.provider.trim() === ""
    ) {
      throw new ValidationError(
        "Provider must be a non-empty string",
        "provider"
      );
    }

    if (
      !request.model ||
      typeof request.model !== "string" ||
      request.model.trim() === ""
    ) {
      throw new ValidationError("Model must be a non-empty string", "model");
    }

    if (
      typeof request.inputTokens !== "number" ||
      request.inputTokens < 0 ||
      !Number.isInteger(request.inputTokens)
    ) {
      throw new ValidationError(
        "Input tokens must be a non-negative integer",
        "inputTokens"
      );
    }

    if (
      typeof request.outputTokens !== "number" ||
      request.outputTokens < 0 ||
      !Number.isInteger(request.outputTokens)
    ) {
      throw new ValidationError(
        "Output tokens must be a non-negative integer",
        "outputTokens"
      );
    }

    if (
      request.namespace !== undefined &&
      (typeof request.namespace !== "string" || request.namespace.trim() === "")
    ) {
      throw new ValidationError(
        "Namespace must be a non-empty string if provided",
        "namespace"
      );
    }
  }

  /**
   * Track a new LLM API call and return cost event
   * @param request - The tracking request containing provider, model, and token counts
   * @returns The created cost event with calculated costs
   * @throws ValidationError if input parameters are invalid
   */
  async track(request: TrackingRequest): Promise<CostEvent> {
    // Validate input parameters
    this.validateTrackingRequest(request);

    // Query PriceRegistry for pricing
    const pricing = this.priceRegistry.getPricing(
      request.provider,
      request.model
    );

    // Calculate input/output/total costs
    const inputCostUSD = this.priceRegistry.calculateCost(
      request.inputTokens,
      pricing.inputPricePerThousand
    );
    const outputCostUSD = this.priceRegistry.calculateCost(
      request.outputTokens,
      pricing.outputPricePerThousand
    );
    const totalCostUSD = inputCostUSD + outputCostUSD;

    // Generate UUID and timestamp
    const id = uuidv4();
    const timestamp = new Date();

    // Create CostEvent object
    const costEvent: CostEvent = {
      id,
      timestamp,
      provider: request.provider,
      model: request.model,
      inputTokens: request.inputTokens,
      outputTokens: request.outputTokens,
      inputCostUSD,
      outputCostUSD,
      totalCostUSD,
      namespace: request.namespace,
    };

    // Save to storage
    await this.storage.save(costEvent);

    // Check budget if budgetManager exists
    if (this.budgetManager) {
      await this.budgetManager.checkBudget();
    }

    // Return CostEvent
    return costEvent;
  }

  /**
   * Simulate cost calculation without persisting to storage
   * @param request - The tracking request containing provider, model, and token counts
   * @returns The calculated cost event (not persisted)
   * @throws ValidationError if input parameters are invalid
   */
  simulateCost(request: TrackingRequest): CostEvent {
    // Validate input parameters
    this.validateTrackingRequest(request);

    // Query PriceRegistry for pricing
    const pricing = this.priceRegistry.getPricing(
      request.provider,
      request.model
    );

    // Calculate input/output/total costs
    const inputCostUSD = this.priceRegistry.calculateCost(
      request.inputTokens,
      pricing.inputPricePerThousand
    );
    const outputCostUSD = this.priceRegistry.calculateCost(
      request.outputTokens,
      pricing.outputPricePerThousand
    );
    const totalCostUSD = inputCostUSD + outputCostUSD;

    // Generate UUID and timestamp
    const id = uuidv4();
    const timestamp = new Date();

    // Create and return CostEvent object without persisting
    return {
      id,
      timestamp,
      provider: request.provider,
      model: request.model,
      inputTokens: request.inputTokens,
      outputTokens: request.outputTokens,
      inputCostUSD,
      outputCostUSD,
      totalCostUSD,
      namespace: request.namespace,
    };
  }

  /**
   * Get summary of all tracked costs
   * @param namespace - Optional namespace to filter events
   * @returns Aggregated cost summary with breakdowns by provider and model
   */
  async getSummary(namespace?: string): Promise<CostSummary> {
    // Load all events from storage
    const events = await this.storage.loadAll(namespace);

    // Initialize summary structure
    const summary: CostSummary = {
      totalCostUSD: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      eventCount: events.length,
      byProvider: {},
      byModel: {},
    };

    // Aggregate by provider and model
    for (const event of events) {
      // Update totals
      summary.totalCostUSD += event.totalCostUSD;
      summary.totalInputTokens += event.inputTokens;
      summary.totalOutputTokens += event.outputTokens;

      // Aggregate by provider
      if (!summary.byProvider[event.provider]) {
        summary.byProvider[event.provider] = {
          totalCostUSD: 0,
          totalInputTokens: 0,
          totalOutputTokens: 0,
          eventCount: 0,
        };
      }
      summary.byProvider[event.provider].totalCostUSD += event.totalCostUSD;
      summary.byProvider[event.provider].totalInputTokens += event.inputTokens;
      summary.byProvider[event.provider].totalOutputTokens +=
        event.outputTokens;
      summary.byProvider[event.provider].eventCount += 1;

      // Aggregate by model
      const modelKey = `${event.provider}:${event.model}`;
      if (!summary.byModel[modelKey]) {
        summary.byModel[modelKey] = {
          totalCostUSD: 0,
          totalInputTokens: 0,
          totalOutputTokens: 0,
          eventCount: 0,
          provider: event.provider,
        };
      }
      summary.byModel[modelKey].totalCostUSD += event.totalCostUSD;
      summary.byModel[modelKey].totalInputTokens += event.inputTokens;
      summary.byModel[modelKey].totalOutputTokens += event.outputTokens;
      summary.byModel[modelKey].eventCount += 1;
    }

    return summary;
  }

  /**
   * Reset all tracking data
   * @param namespace - Optional namespace to filter reset
   */
  async reset(namespace?: string): Promise<void> {
    await this.storage.reset(namespace);
  }
}
