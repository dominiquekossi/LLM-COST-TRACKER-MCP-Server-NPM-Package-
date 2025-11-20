/**
 * Example: Running LLM Cost Tracker as a microservice
 *
 * This example demonstrates how to run the cost tracker as a standalone
 * HTTP server that can be accessed by any application via REST API.
 */

import {
  MCPServer,
  CostTracker,
  PriceRegistry,
  BudgetManager,
  InMemoryStorage,
} from "../src/index";

async function main() {
  console.log("=== LLM Cost Tracker - Microservice Example ===\n");

  // 1. Set up storage
  const storage = new InMemoryStorage();
  console.log("✓ Storage initialized (InMemoryStorage)");

  // 2. Set up price registry
  const priceRegistry = new PriceRegistry();
  console.log("✓ Price registry initialized with default pricing");

  // 3. Set up budget manager
  const budgetManager = new BudgetManager(storage, {
    limitUSD: 1000,
    thresholdPercent: 80,
    resetInterval: "monthly",
  });
  console.log("✓ Budget manager initialized ($1000 limit, 80% threshold)");

  // 4. Set up budget callbacks
  budgetManager.onThreshold((status) => {
    console.warn("\n⚠️  BUDGET THRESHOLD ALERT!");
    console.warn(`   ${status.percentUsed.toFixed(2)}% of budget used`);
    console.warn(
      `   $${status.usedUSD.toFixed(2)} / $${status.limitUSD.toFixed(2)}`
    );
    console.warn(`   Remaining: $${status.remainingUSD.toFixed(2)}\n`);
  });

  budgetManager.onExceeded((status) => {
    console.error("\n🚨 BUDGET LIMIT EXCEEDED!");
    console.error(`   Used: $${status.usedUSD.toFixed(2)}`);
    console.error(`   Limit: $${status.limitUSD.toFixed(2)}`);
    console.error(
      `   Over budget by: $${(status.usedUSD - status.limitUSD).toFixed(2)}\n`
    );
  });
  console.log("✓ Budget callbacks configured");

  // 5. Create cost tracker
  const tracker = new CostTracker(storage, priceRegistry, budgetManager);
  console.log("✓ Cost tracker initialized");

  // 6. Create and start MCP server
  const server = new MCPServer({
    port: parseInt(process.env.PORT || "3000"),
    host: process.env.HOST || "0.0.0.0",
    costTracker: tracker,
    budgetManager: budgetManager,
  });

  console.log("\nStarting MCP Server...");
  await server.start();

  console.log("\n=== Server Ready ===");
  console.log("\nAvailable endpoints:");
  console.log("  POST   /cost.track      - Track LLM API usage");
  console.log("  GET    /cost.summary    - Get cost summary");
  console.log("  POST   /cost.reset      - Reset tracking data");
  console.log("  POST   /budget.set      - Update budget configuration");
  console.log("  GET    /budget.status   - Get budget status");

  console.log("\nExample requests:");
  console.log(`
  # Track a GPT-4o API call
  curl -X POST http://localhost:3000/cost.track \\
    -H "Content-Type: application/json" \\
    -d '{
      "provider": "openai",
      "model": "gpt-4o",
      "inputTokens": 1000,
      "outputTokens": 500
    }'

  # Get cost summary
  curl http://localhost:3000/cost.summary

  # Get budget status
  curl http://localhost:3000/budget.status

  # Update budget limit
  curl -X POST http://localhost:3000/budget.set \\
    -H "Content-Type: application/json" \\
    -d '{
      "limitUSD": 2000,
      "thresholdPercent": 75
    }'

  # Track with namespace (multi-tenant)
  curl -X POST http://localhost:3000/cost.track \\
    -H "Content-Type: application/json" \\
    -d '{
      "provider": "anthropic",
      "model": "claude-3-opus",
      "inputTokens": 2000,
      "outputTokens": 1000,
      "namespace": "user-123"
    }'

  # Get summary for specific namespace
  curl http://localhost:3000/cost.summary?namespace=user-123

  # Reset all data
  curl -X POST http://localhost:3000/cost.reset \\
    -H "Content-Type: application/json" \\
    -d '{}'
  `);

  console.log("\nPress Ctrl+C to stop the server");

  // Handle graceful shutdown
  process.on("SIGINT", async () => {
    console.log("\n\nShutting down server...");
    await server.stop();
    console.log("Server stopped. Goodbye!");
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    console.log("\n\nShutting down server...");
    await server.stop();
    console.log("Server stopped. Goodbye!");
    process.exit(0);
  });
}

// Run the microservice
main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
