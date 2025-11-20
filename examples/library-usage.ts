/**
 * Example: Using LLM Cost Tracker as an embedded library
 *
 * This example demonstrates how to integrate the cost tracker directly
 * into your application code for tracking LLM API usage.
 */

import {
  CostTracker,
  PriceRegistry,
  BudgetManager,
  InMemoryStorage,
} from "../src/index";

async function main() {
  // 1. Set up storage (in-memory for this example)
  const storage = new InMemoryStorage();

  // 2. Set up price registry with default pricing
  const priceRegistry = new PriceRegistry();

  // 3. Set up budget manager with a $100 limit and 80% threshold
  const budgetManager = new BudgetManager(storage, {
    limitUSD: 100,
    thresholdPercent: 80,
  });

  // 4. Create cost tracker
  const tracker = new CostTracker(storage, priceRegistry, budgetManager);

  console.log("=== LLM Cost Tracker - Library Usage Example ===\n");

  // Example 1: Track a GPT-4o API call
  console.log("1. Tracking GPT-4o API call...");
  const event1 = await tracker.track({
    provider: "openai",
    model: "gpt-4o",
    inputTokens: 1000,
    outputTokens: 500,
  });
  console.log(`   Cost: $${event1.totalCostUSD.toFixed(6)}`);
  console.log(
    `   Input: ${event1.inputTokens} tokens ($${event1.inputCostUSD.toFixed(
      6
    )})`
  );
  console.log(
    `   Output: ${event1.outputTokens} tokens ($${event1.outputCostUSD.toFixed(
      6
    )})`
  );
  console.log();

  // Example 2: Track a Claude API call
  console.log("2. Tracking Claude 3 Opus API call...");
  const event2 = await tracker.track({
    provider: "anthropic",
    model: "claude-3-opus",
    inputTokens: 2000,
    outputTokens: 1000,
  });
  console.log(`   Cost: $${event2.totalCostUSD.toFixed(6)}`);
  console.log();

  // Example 3: Simulate cost without tracking
  console.log("3. Simulating cost for Gemini Pro (not saved)...");
  const simulation = tracker.simulateCost({
    provider: "google",
    model: "gemini-pro",
    inputTokens: 5000,
    outputTokens: 2000,
  });
  console.log(`   Simulated cost: $${simulation.totalCostUSD.toFixed(6)}`);
  console.log();

  // Example 4: Get cost summary
  console.log("4. Getting cost summary...");
  const summary = await tracker.getSummary();
  console.log(`   Total cost: $${summary.totalCostUSD.toFixed(6)}`);
  console.log(`   Total events: ${summary.eventCount}`);
  console.log(`   Total input tokens: ${summary.totalInputTokens}`);
  console.log(`   Total output tokens: ${summary.totalOutputTokens}`);
  console.log();

  // Example 5: View breakdown by provider
  console.log("5. Cost breakdown by provider:");
  for (const [provider, stats] of Object.entries(summary.byProvider)) {
    console.log(`   ${provider}:`);
    console.log(`     Cost: $${stats.totalCostUSD.toFixed(6)}`);
    console.log(`     Events: ${stats.eventCount}`);
  }
  console.log();

  // Example 6: View breakdown by model
  console.log("6. Cost breakdown by model:");
  for (const [model, stats] of Object.entries(summary.byModel)) {
    console.log(`   ${model}:`);
    console.log(`     Cost: $${stats.totalCostUSD.toFixed(6)}`);
    console.log(`     Events: ${stats.eventCount}`);
  }
  console.log();

  // Example 7: Check budget status
  console.log("7. Checking budget status...");
  const status = await budgetManager.getStatus();
  console.log(`   Limit: $${status.limitUSD.toFixed(2)}`);
  console.log(`   Used: $${status.usedUSD.toFixed(6)}`);
  console.log(`   Remaining: $${status.remainingUSD.toFixed(6)}`);
  console.log(`   Percent used: ${status.percentUsed.toFixed(2)}%`);
  console.log(`   Threshold reached: ${status.thresholdReached}`);
  console.log(`   Limit exceeded: ${status.limitExceeded}`);
  console.log();

  // Example 8: Using namespaces for multi-tenant tracking
  console.log("8. Tracking with namespaces (multi-tenant)...");
  await tracker.track({
    provider: "openai",
    model: "gpt-4o-mini",
    inputTokens: 500,
    outputTokens: 250,
    namespace: "user-123",
  });
  await tracker.track({
    provider: "openai",
    model: "gpt-4o-mini",
    inputTokens: 800,
    outputTokens: 400,
    namespace: "user-456",
  });

  const user123Summary = await tracker.getSummary("user-123");
  console.log(
    `   User 123 total cost: $${user123Summary.totalCostUSD.toFixed(6)}`
  );

  const user456Summary = await tracker.getSummary("user-456");
  console.log(
    `   User 456 total cost: $${user456Summary.totalCostUSD.toFixed(6)}`
  );
  console.log();

  // Example 9: Reset tracking data
  console.log("9. Resetting all tracking data...");
  await tracker.reset();
  const afterReset = await tracker.getSummary();
  console.log(`   Events after reset: ${afterReset.eventCount}`);
  console.log();

  console.log("=== Example Complete ===");
}

// Run the example
main().catch(console.error);
