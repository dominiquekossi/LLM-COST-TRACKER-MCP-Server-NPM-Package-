/**
 * Example: Custom pricing configuration
 *
 * This example demonstrates how to register custom pricing for models,
 * override default pricing, and handle custom/proprietary LLM providers.
 */

import {
  CostTracker,
  PriceRegistry,
  InMemoryStorage,
  ModelPricing,
} from "../src/index";

async function main() {
  console.log("=== LLM Cost Tracker - Custom Pricing Example ===\n");

  // 1. Set up storage and price registry
  const storage = new InMemoryStorage();
  const priceRegistry = new PriceRegistry();

  // 2. Create cost tracker
  const tracker = new CostTracker(storage, priceRegistry);

  // Example 1: Using default pricing for known models
  console.log("1. Using default pricing for GPT-4o:");
  const defaultPricing = priceRegistry.getPricing("openai", "gpt-4o");
  console.log(`   Input: $${defaultPricing.inputPricePerThousand}/1K tokens`);
  console.log(`   Output: $${defaultPricing.outputPricePerThousand}/1K tokens`);

  const event1 = await tracker.track({
    provider: "openai",
    model: "gpt-4o",
    inputTokens: 1000,
    outputTokens: 500,
  });
  console.log(
    `   Cost for 1K input + 500 output: $${event1.totalCostUSD.toFixed(6)}`
  );
  console.log();

  // Example 2: Register custom pricing for a new model
  console.log("2. Registering custom pricing for a new model:");
  const customModelPricing: ModelPricing = {
    inputPricePerThousand: 0.005, // $0.005 per 1K input tokens
    outputPricePerThousand: 0.015, // $0.015 per 1K output tokens
  };

  priceRegistry.register("openai", "gpt-5-turbo", customModelPricing);
  console.log("   Registered: openai/gpt-5-turbo");
  console.log(
    `   Input: $${customModelPricing.inputPricePerThousand}/1K tokens`
  );
  console.log(
    `   Output: $${customModelPricing.outputPricePerThousand}/1K tokens`
  );

  const event2 = await tracker.track({
    provider: "openai",
    model: "gpt-5-turbo",
    inputTokens: 2000,
    outputTokens: 1000,
  });
  console.log(
    `   Cost for 2K input + 1K output: $${event2.totalCostUSD.toFixed(6)}`
  );
  console.log();

  // Example 3: Register pricing for a custom/proprietary provider
  console.log("3. Registering custom provider (internal LLM):");
  priceRegistry.register("internal", "company-llm-v1", {
    inputPricePerThousand: 0.0001, // Very cheap internal model
    outputPricePerThousand: 0.0002,
  });
  console.log("   Registered: internal/company-llm-v1");

  const event3 = await tracker.track({
    provider: "internal",
    model: "company-llm-v1",
    inputTokens: 10000,
    outputTokens: 5000,
  });
  console.log(
    `   Cost for 10K input + 5K output: $${event3.totalCostUSD.toFixed(6)}`
  );
  console.log();

  // Example 4: Override existing pricing (e.g., negotiated rates)
  console.log("4. Overriding existing pricing with negotiated rates:");
  console.log("   Original Claude 3 Opus pricing:");
  const originalPricing = priceRegistry.getPricing(
    "anthropic",
    "claude-3-opus"
  );
  console.log(
    `     Input: $${originalPricing.inputPricePerThousand}/1K tokens`
  );
  console.log(
    `     Output: $${originalPricing.outputPricePerThousand}/1K tokens`
  );

  // Override with negotiated rates (20% discount)
  priceRegistry.register("anthropic", "claude-3-opus", {
    inputPricePerThousand: originalPricing.inputPricePerThousand * 0.8,
    outputPricePerThousand: originalPricing.outputPricePerThousand * 0.8,
  });

  const newPricing = priceRegistry.getPricing("anthropic", "claude-3-opus");
  console.log("   New negotiated pricing (20% discount):");
  console.log(`     Input: $${newPricing.inputPricePerThousand}/1K tokens`);
  console.log(`     Output: $${newPricing.outputPricePerThousand}/1K tokens`);

  const event4 = await tracker.track({
    provider: "anthropic",
    model: "claude-3-opus",
    inputTokens: 1000,
    outputTokens: 500,
  });
  console.log(`   Cost with discount: $${event4.totalCostUSD.toFixed(6)}`);
  console.log();

  // Example 5: Handling unknown models (fallback pricing)
  console.log("5. Tracking unknown model (uses fallback pricing):");
  const event5 = await tracker.track({
    provider: "unknown-provider",
    model: "unknown-model",
    inputTokens: 1000,
    outputTokens: 500,
  });
  console.log(
    `   Cost with fallback pricing: $${event5.totalCostUSD.toFixed(6)}`
  );
  console.log("   Note: Unknown models use default fallback pricing");
  console.log();

  // Example 6: Bulk registration for multiple models
  console.log("6. Bulk registration for multiple models:");
  const modelsToRegister = [
    {
      provider: "cohere",
      model: "command",
      pricing: { inputPricePerThousand: 0.001, outputPricePerThousand: 0.002 },
    },
    {
      provider: "cohere",
      model: "command-light",
      pricing: { inputPricePerThousand: 0.0005, outputPricePerThousand: 0.001 },
    },
    {
      provider: "mistral",
      model: "mistral-large",
      pricing: { inputPricePerThousand: 0.004, outputPricePerThousand: 0.012 },
    },
    {
      provider: "mistral",
      model: "mistral-medium",
      pricing: {
        inputPricePerThousand: 0.0027,
        outputPricePerThousand: 0.0081,
      },
    },
  ];

  for (const { provider, model, pricing } of modelsToRegister) {
    priceRegistry.register(provider, model, pricing);
    console.log(`   ✓ Registered: ${provider}/${model}`);
  }
  console.log();

  // Example 7: Cost comparison across providers
  console.log("7. Cost comparison for same workload across providers:");
  const workload = { inputTokens: 5000, outputTokens: 2000 };

  const providers = [
    { provider: "openai", model: "gpt-4o" },
    { provider: "anthropic", model: "claude-3-opus" },
    { provider: "google", model: "gemini-pro" },
    { provider: "cohere", model: "command" },
    { provider: "mistral", model: "mistral-large" },
  ];

  console.log(
    `   Workload: ${workload.inputTokens} input + ${workload.outputTokens} output tokens\n`
  );

  for (const { provider, model } of providers) {
    const simulation = tracker.simulateCost({
      provider,
      model,
      ...workload,
    });
    console.log(`   ${provider}/${model}:`);
    console.log(`     Total: $${simulation.totalCostUSD.toFixed(6)}`);
    console.log(`     Input: $${simulation.inputCostUSD.toFixed(6)}`);
    console.log(`     Output: $${simulation.outputCostUSD.toFixed(6)}`);
  }
  console.log();

  // Example 8: View final summary
  console.log("8. Final cost summary:");
  const summary = await tracker.getSummary();
  console.log(`   Total tracked cost: $${summary.totalCostUSD.toFixed(6)}`);
  console.log(`   Total events: ${summary.eventCount}`);
  console.log(`   Providers used: ${Object.keys(summary.byProvider).length}`);
  console.log(`   Models used: ${Object.keys(summary.byModel).length}`);
  console.log();

  console.log("=== Example Complete ===");
}

// Run the example
main().catch(console.error);
