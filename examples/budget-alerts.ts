/**
 * Example: Budget alerts and callbacks
 *
 * This example demonstrates how to set up budget limits with threshold
 * alerts and exceeded callbacks for proactive cost management.
 */

import {
  CostTracker,
  PriceRegistry,
  BudgetManager,
  InMemoryStorage,
  BudgetStatus,
} from "../src/index";

async function main() {
  console.log("=== LLM Cost Tracker - Budget Alerts Example ===\n");

  // 1. Set up storage and price registry
  const storage = new InMemoryStorage();
  const priceRegistry = new PriceRegistry();

  // 2. Set up budget manager with a low limit for demonstration
  const budgetManager = new BudgetManager(storage, {
    limitUSD: 0.1, // $0.10 limit for demo purposes
    thresholdPercent: 80, // Alert at 80% ($0.08)
    resetInterval: "daily",
  });

  console.log("Budget Configuration:");
  console.log(`  Limit: $0.10`);
  console.log(`  Threshold: 80% ($0.08)`);
  console.log(`  Reset: Daily`);
  console.log();

  // 3. Set up threshold callback
  budgetManager.onThreshold((status: BudgetStatus) => {
    console.log("\n" + "=".repeat(60));
    console.log("⚠️  THRESHOLD ALERT - 80% of budget reached!");
    console.log("=".repeat(60));
    console.log(`Budget Limit:     $${status.limitUSD.toFixed(4)}`);
    console.log(`Amount Used:      $${status.usedUSD.toFixed(4)}`);
    console.log(`Percent Used:     ${status.percentUsed.toFixed(2)}%`);
    console.log(`Remaining:        $${status.remainingUSD.toFixed(4)}`);
    console.log(
      `Next Reset:       ${status.nextResetDate?.toLocaleString() || "Manual"}`
    );
    console.log("=".repeat(60));
    console.log("Action: Consider reviewing usage or increasing budget");
    console.log("=".repeat(60) + "\n");

    // In a real application, you might:
    // - Send an email notification
    // - Post to Slack/Teams
    // - Trigger a webhook
    // - Log to monitoring system
    // - Update a dashboard
  });

  // 4. Set up exceeded callback
  budgetManager.onExceeded((status: BudgetStatus) => {
    console.log("\n" + "=".repeat(60));
    console.log("🚨 BUDGET EXCEEDED - Limit has been surpassed!");
    console.log("=".repeat(60));
    console.log(`Budget Limit:     $${status.limitUSD.toFixed(4)}`);
    console.log(`Amount Used:      $${status.usedUSD.toFixed(4)}`);
    console.log(
      `Over Budget By:   $${(status.usedUSD - status.limitUSD).toFixed(4)}`
    );
    console.log(`Percent Used:     ${status.percentUsed.toFixed(2)}%`);
    console.log(
      `Next Reset:       ${status.nextResetDate?.toLocaleString() || "Manual"}`
    );
    console.log("=".repeat(60));
    console.log("Action: URGENT - Immediate review required!");
    console.log("=".repeat(60) + "\n");

    // In a real application, you might:
    // - Disable API access temporarily
    // - Send urgent notifications
    // - Trigger incident response
    // - Auto-scale down services
    // - Switch to cheaper models
  });

  console.log("✓ Budget callbacks configured\n");

  // 5. Create cost tracker
  const tracker = new CostTracker(storage, priceRegistry, budgetManager);

  // 6. Simulate API usage that will trigger alerts
  console.log("Simulating LLM API usage...\n");

  // Track several API calls
  const calls = [
    {
      provider: "openai",
      model: "gpt-4o-mini",
      inputTokens: 1000,
      outputTokens: 500,
    },
    {
      provider: "openai",
      model: "gpt-4o-mini",
      inputTokens: 1500,
      outputTokens: 750,
    },
    {
      provider: "openai",
      model: "gpt-4o-mini",
      inputTokens: 2000,
      outputTokens: 1000,
    },
    {
      provider: "openai",
      model: "gpt-4o-mini",
      inputTokens: 2500,
      outputTokens: 1250,
    },
    {
      provider: "openai",
      model: "gpt-4o-mini",
      inputTokens: 3000,
      outputTokens: 1500,
    },
  ];

  for (let i = 0; i < calls.length; i++) {
    const call = calls[i];
    console.log(`API Call ${i + 1}/${calls.length}:`);
    console.log(`  Model: ${call.provider}/${call.model}`);
    console.log(
      `  Tokens: ${call.inputTokens} input, ${call.outputTokens} output`
    );

    const event = await tracker.track(call);
    console.log(`  Cost: $${event.totalCostUSD.toFixed(6)}`);

    const status = await budgetManager.getStatus();
    console.log(
      `  Running total: $${status.usedUSD.toFixed(
        6
      )} (${status.percentUsed.toFixed(2)}%)`
    );
    console.log();

    // Small delay for readability
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  // 7. Check final budget status
  console.log("\nFinal Budget Status:");
  const finalStatus = await budgetManager.getStatus();
  console.log(`  Limit: $${finalStatus.limitUSD.toFixed(4)}`);
  console.log(`  Used: $${finalStatus.usedUSD.toFixed(4)}`);
  console.log(`  Remaining: $${finalStatus.remainingUSD.toFixed(4)}`);
  console.log(`  Percent: ${finalStatus.percentUsed.toFixed(2)}%`);
  console.log(
    `  Threshold Reached: ${finalStatus.thresholdReached ? "YES" : "NO"}`
  );
  console.log(`  Limit Exceeded: ${finalStatus.limitExceeded ? "YES" : "NO"}`);
  console.log();

  // 8. Demonstrate budget update
  console.log("Updating budget configuration...");
  budgetManager.updateConfig({
    limitUSD: 0.2, // Increase to $0.20
    thresholdPercent: 75, // Lower threshold to 75%
  });
  console.log("  New limit: $0.20");
  console.log("  New threshold: 75%");
  console.log();

  const updatedStatus = await budgetManager.getStatus();
  console.log("Updated Budget Status:");
  console.log(`  Used: $${updatedStatus.usedUSD.toFixed(4)}`);
  console.log(`  Limit: $${updatedStatus.limitUSD.toFixed(4)}`);
  console.log(`  Percent: ${updatedStatus.percentUsed.toFixed(2)}%`);
  console.log(
    `  Threshold Reached: ${updatedStatus.thresholdReached ? "YES" : "NO"}`
  );
  console.log(
    `  Limit Exceeded: ${updatedStatus.limitExceeded ? "YES" : "NO"}`
  );
  console.log();

  // 9. Demonstrate budget reset
  console.log("Resetting budget...");
  await budgetManager.reset();
  const afterReset = await budgetManager.getStatus();
  console.log(`  Used after reset: $${afterReset.usedUSD.toFixed(4)}`);
  console.log(
    `  Callbacks reset: Threshold and exceeded alerts will fire again`
  );
  console.log();

  // 10. Demonstrate namespace-based budgets
  console.log("Demonstrating namespace-based budgets (multi-tenant):");
  console.log();

  // Create separate budget managers for different users
  const user1Budget = new BudgetManager(storage, {
    limitUSD: 0.05,
    thresholdPercent: 80,
    namespace: "user-1",
  });

  const user2Budget = new BudgetManager(storage, {
    limitUSD: 0.05,
    thresholdPercent: 80,
    namespace: "user-2",
  });

  user1Budget.onThreshold((status) => {
    console.log(
      `  ⚠️  User 1 threshold alert: ${status.percentUsed.toFixed(2)}% used`
    );
  });

  user2Budget.onThreshold((status) => {
    console.log(
      `  ⚠️  User 2 threshold alert: ${status.percentUsed.toFixed(2)}% used`
    );
  });

  const tracker1 = new CostTracker(storage, priceRegistry, user1Budget);
  const tracker2 = new CostTracker(storage, priceRegistry, user2Budget);

  console.log("User 1 usage:");
  await tracker1.track({
    provider: "openai",
    model: "gpt-4o-mini",
    inputTokens: 5000,
    outputTokens: 2500,
    namespace: "user-1",
  });
  const user1Status = await user1Budget.getStatus();
  console.log(`  Cost: $${user1Status.usedUSD.toFixed(6)}`);
  console.log();

  console.log("User 2 usage:");
  await tracker2.track({
    provider: "openai",
    model: "gpt-4o-mini",
    inputTokens: 8000,
    outputTokens: 4000,
    namespace: "user-2",
  });
  const user2Status = await user2Budget.getStatus();
  console.log(`  Cost: $${user2Status.usedUSD.toFixed(6)}`);
  console.log();

  console.log("=== Example Complete ===");
  console.log("\nKey Takeaways:");
  console.log("  • Threshold callbacks warn before budget is exceeded");
  console.log("  • Exceeded callbacks trigger when limit is surpassed");
  console.log("  • Callbacks fire only once until budget is reset");
  console.log("  • Budget configuration can be updated dynamically");
  console.log("  • Namespaces enable per-user/per-tenant budget tracking");
  console.log("  • Reset clears usage and re-enables callbacks");
}

// Run the example
main().catch(console.error);
