import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { MCPServer } from "../src/server/MCPServer";
import { CostTracker } from "../src/CostTracker";
import { PriceRegistry } from "../src/providers/PriceRegistry";
import { BudgetManager } from "../src/BudgetManager";
import { InMemoryStorage } from "../src/storage/InMemoryStorage";

describe("MCPServer", () => {
  let server: MCPServer;
  let storage: InMemoryStorage;
  let priceRegistry: PriceRegistry;
  let budgetManager: BudgetManager;
  let costTracker: CostTracker;
  const baseUrl = "http://localhost:3001";

  beforeEach(async () => {
    storage = new InMemoryStorage();
    priceRegistry = new PriceRegistry();
    budgetManager = new BudgetManager(storage, {
      limitUSD: 100,
      thresholdPercent: 80,
    });
    costTracker = new CostTracker(storage, priceRegistry, budgetManager);

    server = new MCPServer({
      port: 3001,
      host: "localhost",
      costTracker,
      budgetManager,
    });

    await server.start();
  });

  afterEach(async () => {
    await server.stop();
  });

  describe("POST /cost.track", () => {
    it("should track cost and return cost event", async () => {
      const response = await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "openai",
          model: "gpt-4o",
          inputTokens: 100,
          outputTokens: 50,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty("id");
      expect(data).toHaveProperty("timestamp");
      expect(data.provider).toBe("openai");
      expect(data.model).toBe("gpt-4o");
      expect(data.inputTokens).toBe(100);
      expect(data.outputTokens).toBe(50);
      expect(data.totalCostUSD).toBeGreaterThan(0);
    });

    it("should return 400 for missing provider", async () => {
      const response = await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4o",
          inputTokens: 100,
          outputTokens: 50,
        }),
      });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe("Bad Request");
    });

    it("should return 400 for invalid inputTokens", async () => {
      const response = await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "openai",
          model: "gpt-4o",
          inputTokens: -10,
          outputTokens: 50,
        }),
      });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe("Bad Request");
    });
  });

  describe("GET /cost.summary", () => {
    it("should return cost summary", async () => {
      // Track some costs first
      await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "openai",
          model: "gpt-4o",
          inputTokens: 100,
          outputTokens: 50,
        }),
      });

      const response = await fetch(`${baseUrl}/cost.summary`);
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty("totalCostUSD");
      expect(data).toHaveProperty("totalInputTokens");
      expect(data).toHaveProperty("totalOutputTokens");
      expect(data).toHaveProperty("eventCount");
      expect(data.eventCount).toBe(1);
    });

    it("should return empty summary when no events tracked", async () => {
      const response = await fetch(`${baseUrl}/cost.summary`);
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.eventCount).toBe(0);
      expect(data.totalCostUSD).toBe(0);
    });
  });

  describe("POST /cost.reset", () => {
    it("should reset all cost data", async () => {
      // Track a cost
      await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "openai",
          model: "gpt-4o",
          inputTokens: 100,
          outputTokens: 50,
        }),
      });

      // Reset
      const resetResponse = await fetch(`${baseUrl}/cost.reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      expect(resetResponse.status).toBe(200);
      const resetData = await resetResponse.json();
      expect(resetData.success).toBe(true);

      // Verify data is cleared
      const summaryResponse = await fetch(`${baseUrl}/cost.summary`);
      const summaryData = await summaryResponse.json();
      expect(summaryData.eventCount).toBe(0);
    });
  });

  describe("POST /budget.set", () => {
    it("should update budget configuration", async () => {
      const response = await fetch(`${baseUrl}/budget.set`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limitUSD: 200,
          thresholdPercent: 75,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.success).toBe(true);
    });

    it("should return 400 for invalid limitUSD", async () => {
      const response = await fetch(`${baseUrl}/budget.set`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limitUSD: -100,
          thresholdPercent: 80,
        }),
      });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe("Bad Request");
    });

    it("should return 400 for invalid thresholdPercent", async () => {
      const response = await fetch(`${baseUrl}/budget.set`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limitUSD: 100,
          thresholdPercent: 150,
        }),
      });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toBe("Bad Request");
    });
  });

  describe("GET /budget.status", () => {
    it("should return budget status", async () => {
      const response = await fetch(`${baseUrl}/budget.status`);
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty("limitUSD");
      expect(data).toHaveProperty("usedUSD");
      expect(data).toHaveProperty("percentUsed");
      expect(data).toHaveProperty("remainingUSD");
      expect(data).toHaveProperty("thresholdReached");
      expect(data).toHaveProperty("limitExceeded");
    });
  });

  describe("Server lifecycle", () => {
    it("should start and stop cleanly", async () => {
      // Server is already started in beforeEach
      // Just verify we can stop it
      await server.stop();

      // Start it again
      await server.start();
    });
  });
});
