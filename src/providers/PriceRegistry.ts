import { ModelPricing } from "../types";

/**
 * A configurable registry mapping provider/model combinations to pricing information
 */
export class PriceRegistry {
  private pricingMap: Map<string, ModelPricing>;
  private defaultPricing: ModelPricing;

  /**
   * Creates a new PriceRegistry with default pricing
   * @param defaultPricing - Default pricing to use when model pricing is not found
   */
  constructor(
    defaultPricing: ModelPricing = {
      inputPricePerThousand: 0.01,
      outputPricePerThousand: 0.03,
    }
  ) {
    this.defaultPricing = defaultPricing;
    this.pricingMap = new Map<string, ModelPricing>();
    this.prePopulatePricing();
  }

  /**
   * Creates a composite key from provider and model
   * @param provider - The LLM provider
   * @param model - The model name
   * @returns Composite key in format "provider:model"
   */
  private createKey(provider: string, model: string): string {
    return `${provider}:${model}`;
  }

  /**
   * Register or update pricing for a specific provider/model combination
   * @param provider - The LLM provider
   * @param model - The model name
   * @param pricing - The pricing information
   */
  register(provider: string, model: string, pricing: ModelPricing): void {
    const key = this.createKey(provider, model);
    this.pricingMap.set(key, pricing);
  }

  /**
   * Get pricing for a specific provider/model combination
   * Falls back to default pricing if not found
   * @param provider - The LLM provider
   * @param model - The model name
   * @returns The pricing information
   */
  getPricing(provider: string, model: string): ModelPricing {
    const key = this.createKey(provider, model);
    return this.pricingMap.get(key) || this.defaultPricing;
  }

  /**
   * Calculate cost based on token usage and pricing
   * @param tokens - Number of tokens
   * @param pricePerThousand - Price per 1000 tokens in USD
   * @returns Cost in USD
   */
  calculateCost(tokens: number, pricePerThousand: number): number {
    return (tokens / 1000) * pricePerThousand;
  }

  /**
   * Pre-populate the registry with known model pricing
   * Pricing data as of November 2024
   */
  private prePopulatePricing(): void {
    // OpenAI models
    this.register("openai", "gpt-4o", {
      inputPricePerThousand: 0.0025,
      outputPricePerThousand: 0.01,
    });
    this.register("openai", "gpt-4o-mini", {
      inputPricePerThousand: 0.00015,
      outputPricePerThousand: 0.0006,
    });
    this.register("openai", "gpt-4-turbo", {
      inputPricePerThousand: 0.01,
      outputPricePerThousand: 0.03,
    });
    this.register("openai", "gpt-3.5-turbo", {
      inputPricePerThousand: 0.0005,
      outputPricePerThousand: 0.0015,
    });

    // Anthropic models
    this.register("anthropic", "claude-3-opus-20240229", {
      inputPricePerThousand: 0.015,
      outputPricePerThousand: 0.075,
    });
    this.register("anthropic", "claude-3-sonnet-20240229", {
      inputPricePerThousand: 0.003,
      outputPricePerThousand: 0.015,
    });
    this.register("anthropic", "claude-3-haiku-20240307", {
      inputPricePerThousand: 0.00025,
      outputPricePerThousand: 0.00125,
    });

    // Google models
    this.register("google", "gemini-1.5-pro", {
      inputPricePerThousand: 0.00125,
      outputPricePerThousand: 0.005,
    });
    this.register("google", "gemini-1.5-flash", {
      inputPricePerThousand: 0.000075,
      outputPricePerThousand: 0.0003,
    });
  }
}
