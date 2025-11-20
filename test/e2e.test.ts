import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { CostTracker } from "../src/CostTracker";
import { InMemoryStorage } from "../src/storage/InMemoryStorage";
import { BudgetManager } from "../src/BudgetManager";
import { PriceRegistry } from "../src/providers/PriceRegistry";
import { MCPServer } from "../src/server/MCPServer";

describe("End-to-End Integration Tests", () => {
  describe("Complete Cost Tracking Flow", () => {
    let tracker: CostTracker;
    let storage: InMemoryStorage;
    let budgetManager: BudgetManager;
    let priceRegistry: PriceRegistry;

    beforeEach(() => {
      storage = new InMemoryStorage();
      priceRegistry = new PriceRegistry();
      budgetManager = new BudgetManager(storage, {
        limitUSD: 10.0,
        thresholdPercent: 80,
      });
      tracker = new CostTracker(storage, priceRegistry, budgetManager);
    });

    it("should track costs across multiple providers and manage budget", async () => {
      // Configurar callbacks de budget
      let thresholdReached = false;
      let budgetExceeded = false;

      budgetManager.onThreshold(() => {
        thresholdReached = true;
      });
      budgetManager.onExceeded(() => {
        budgetExceeded = true;
      });

      // Rastrear custos do OpenAI
      const event1 = await tracker.track({
        provider: "openai",
        model: "gpt-4",
        inputTokens: 1000,
        outputTokens: 500,
      });

      expect(event1.totalCostUSD).toBeGreaterThan(0);
      expect(thresholdReached).toBe(false);
      expect(budgetExceeded).toBe(false);

      // Rastrear mais custos - aproximando do threshold (80% de $10 = $8)
      // Cada chamada custa ~$0.025, então precisamos de ~320 chamadas para $8
      for (let i = 0; i < 320; i++) {
        await tracker.track({
          provider: "openai",
          model: "gpt-4",
          inputTokens: 1000,
          outputTokens: 500,
        });
      }

      // Verificar status do budget após atingir threshold
      let status = await budgetManager.getStatus();
      expect(status.thresholdReached).toBe(true);
      expect(status.limitExceeded).toBe(false);
      expect(thresholdReached).toBe(true);
      expect(budgetExceeded).toBe(false);

      // Rastrear custos do Anthropic
      const event2 = await tracker.track({
        provider: "anthropic",
        model: "claude-3-opus",
        inputTokens: 2000,
        outputTokens: 1000,
      });

      expect(event2.totalCostUSD).toBeGreaterThan(0);

      // Continuar até exceder o budget ($10)
      // Precisamos de mais ~80 chamadas para exceder
      for (let i = 0; i < 100; i++) {
        await tracker.track({
          provider: "anthropic",
          model: "claude-3-opus",
          inputTokens: 2000,
          outputTokens: 1000,
        });
      }

      // Verificar que budget foi excedido
      status = await budgetManager.getStatus();
      expect(status.limitExceeded).toBe(true);
      expect(budgetExceeded).toBe(true);

      // Obter resumo completo
      const summary = await tracker.getSummary();

      expect(summary.totalCostUSD).toBeGreaterThan(10.0);
      expect(summary.eventCount).toBeGreaterThan(200);
      expect(summary.byProvider).toHaveProperty("openai");
      expect(summary.byProvider).toHaveProperty("anthropic");

      // Verificar custos por provider
      expect(summary.byProvider.openai.totalCostUSD).toBeGreaterThan(0);
      expect(summary.byProvider.anthropic.totalCostUSD).toBeGreaterThan(0);

      // Verificar status do budget
      const budgetStatus = await budgetManager.getStatus();
      expect(budgetStatus.limitUSD).toBe(10.0);
      expect(budgetStatus.usedUSD).toBeGreaterThan(10.0);
      expect(budgetStatus.percentUsed).toBeGreaterThan(100);
      expect(budgetStatus.limitExceeded).toBe(true);
    });

    it("should handle custom pricing and multiple models", async () => {
      // Adicionar preço customizado
      priceRegistry.register("openai", "gpt-4-custom", {
        inputPricePerThousand: 0.05,
        outputPricePerThousand: 0.1,
      });

      // Rastrear com modelo customizado
      const event = await tracker.track({
        provider: "openai",
        model: "gpt-4-custom",
        inputTokens: 10000,
        outputTokens: 5000,
      });

      expect(event.totalCostUSD).toBeCloseTo(1.0, 2);

      // Rastrear múltiplos modelos
      await tracker.track({
        provider: "openai",
        model: "gpt-3.5-turbo",
        inputTokens: 1000,
        outputTokens: 500,
      });

      await tracker.track({
        provider: "anthropic",
        model: "claude-3-sonnet",
        inputTokens: 1000,
        outputTokens: 500,
      });

      await tracker.track({
        provider: "google",
        model: "gemini-pro",
        inputTokens: 1000,
        outputTokens: 500,
      });

      const summary = await tracker.getSummary();

      // Verificar que todos os providers foram rastreados
      expect(Object.keys(summary.byProvider)).toHaveLength(3);
      expect(summary.byModel).toHaveProperty("openai:gpt-4-custom");
      expect(summary.byModel).toHaveProperty("openai:gpt-3.5-turbo");
      expect(summary.byModel).toHaveProperty("anthropic:claude-3-sonnet");
      expect(summary.byModel).toHaveProperty("google:gemini-pro");
    });

    it("should reset all data correctly", async () => {
      // Rastrear custos
      await tracker.track({
        provider: "openai",
        model: "gpt-4",
        inputTokens: 1000,
        outputTokens: 500,
      });

      let summary = await tracker.getSummary();
      expect(summary.eventCount).toBe(1);
      expect(summary.totalCostUSD).toBeGreaterThan(0);

      // Reset
      await tracker.reset();

      // Verificar que tudo foi resetado
      summary = await tracker.getSummary();
      expect(summary.eventCount).toBe(0);
      expect(summary.totalCostUSD).toBe(0);
      expect(Object.keys(summary.byProvider)).toHaveLength(0);

      const budgetStatus = await budgetManager.getStatus();
      expect(budgetStatus.usedUSD).toBe(0);
      expect(budgetStatus.percentUsed).toBe(0);
    });
  });

  describe("MCP Server Integration", () => {
    let server: MCPServer;
    let storage: InMemoryStorage;
    let priceRegistry: PriceRegistry;
    let budgetManager: BudgetManager;
    let tracker: CostTracker;
    const port = 3003;

    beforeEach(async () => {
      storage = new InMemoryStorage();
      priceRegistry = new PriceRegistry();
      budgetManager = new BudgetManager(storage, {
        limitUSD: 1.0,
        thresholdPercent: 75,
      });
      tracker = new CostTracker(storage, priceRegistry, budgetManager);

      server = new MCPServer({
        port,
        host: "localhost",
        costTracker: tracker,
        budgetManager,
      });

      await server.start();
    });

    afterEach(async () => {
      await server.stop();
    });

    it("should handle complete workflow via HTTP API", async () => {
      const baseUrl = `http://localhost:${port}`;

      // 1. Configurar budget
      let response = await fetch(`${baseUrl}/budget.set`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limitUSD: 1.0,
          thresholdPercent: 75,
        }),
      });

      expect(response.status).toBe(200);
      let data = await response.json();
      expect(data.success).toBe(true);

      // 2. Rastrear custos
      response = await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "openai",
          model: "gpt-4",
          inputTokens: 1000,
          outputTokens: 500,
        }),
      });

      expect(response.status).toBe(200);
      data = await response.json();
      expect(data.provider).toBe("openai");
      expect(data.totalCostUSD).toBeGreaterThan(0);

      // 3. Rastrear mais custos de diferentes providers
      await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "anthropic",
          model: "claude-3-opus",
          inputTokens: 2000,
          outputTokens: 1000,
        }),
      });

      await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          model: "gemini-pro",
          inputTokens: 1500,
          outputTokens: 750,
        }),
      });

      // 4. Obter resumo
      response = await fetch(`${baseUrl}/cost.summary`);
      expect(response.status).toBe(200);
      data = await response.json();

      expect(data.eventCount).toBe(3);
      expect(data.totalCostUSD).toBeGreaterThan(0);
      expect(Object.keys(data.byProvider)).toHaveLength(3);
      expect(data.byProvider).toHaveProperty("openai");
      expect(data.byProvider).toHaveProperty("anthropic");
      expect(data.byProvider).toHaveProperty("google");

      // 5. Verificar status do budget
      response = await fetch(`${baseUrl}/budget.status`);
      expect(response.status).toBe(200);
      data = await response.json();

      expect(data.limitUSD).toBe(1.0);
      expect(data.usedUSD).toBeGreaterThan(0);
      expect(data.percentUsed).toBeGreaterThan(0);

      // 6. Reset
      response = await fetch(`${baseUrl}/cost.reset`, {
        method: "POST",
      });
      expect(response.status).toBe(200);

      // 7. Verificar que foi resetado
      response = await fetch(`${baseUrl}/cost.summary`);
      data = await response.json();
      expect(data.eventCount).toBe(0);
      expect(data.totalCostUSD).toBe(0);
    });

    it("should validate input and return proper errors", async () => {
      const baseUrl = `http://localhost:${port}`;

      // Tentar rastrear sem provider
      let response = await fetch(`${baseUrl}/cost.track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4",
          inputTokens: 1000,
          outputTokens: 500,
        }),
      });

      expect(response.status).toBe(400);
      let data = await response.json();
      expect(data.error).toBeDefined();

      // Tentar configurar budget com valor inválido
      response = await fetch(`${baseUrl}/budget.set`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limitUSD: -10,
        }),
      });

      expect(response.status).toBe(400);
      data = await response.json();
      expect(data.error).toBeDefined();

      // Tentar configurar threshold inválido
      response = await fetch(`${baseUrl}/budget.set`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limitUSD: 10,
          thresholdPercent: 150,
        }),
      });

      expect(response.status).toBe(400);
      data = await response.json();
      expect(data.error).toBeDefined();
    });
  });

  describe("Real-world Scenario: Multi-user Application", () => {
    it("should track costs for multiple users with budget alerts", async () => {
      const storage = new InMemoryStorage();
      const priceRegistry = new PriceRegistry();
      const budgetManager = new BudgetManager(storage, {
        limitUSD: 50.0,
        thresholdPercent: 80,
      });
      const tracker = new CostTracker(storage, priceRegistry, budgetManager);

      // Configurar callbacks de budget
      const alerts: string[] = [];
      budgetManager.onThreshold(() => {
        alerts.push("WARNING: 80% of budget reached!");
      });
      budgetManager.onExceeded(() => {
        alerts.push("CRITICAL: Budget exceeded!");
      });

      // Simular uso de múltiplos usuários
      const providers = ["openai", "anthropic", "google"];
      const models = {
        openai: ["gpt-4", "gpt-3.5-turbo"],
        anthropic: ["claude-3-opus", "claude-3-sonnet"],
        google: ["gemini-pro"],
      };

      // Simular 2000 requisições para garantir que exceda o budget de $50
      for (let i = 0; i < 2000; i++) {
        const provider = providers[i % providers.length] as
          | "openai"
          | "anthropic"
          | "google";
        const modelList = models[provider];
        const model = modelList[i % modelList.length];

        await tracker.track({
          provider,
          model,
          inputTokens: Math.floor(Math.random() * 2000) + 500,
          outputTokens: Math.floor(Math.random() * 1000) + 200,
        });
      }

      // Verificar resultados
      const summary = await tracker.getSummary();
      const budgetStatus = await budgetManager.getStatus();

      expect(summary.eventCount).toBe(2000);
      expect(summary.totalCostUSD).toBeGreaterThan(0);

      // Verificar que o budget foi excedido (o que deve ter disparado os callbacks)
      expect(budgetStatus.limitExceeded).toBe(true);
      expect(budgetStatus.thresholdReached).toBe(true);
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts).toContain("WARNING: 80% of budget reached!");

      // Verificar distribuição por provider
      expect(summary.byProvider.openai).toBeDefined();
      expect(summary.byProvider.anthropic).toBeDefined();
      expect(summary.byProvider.google).toBeDefined();

      // Verificar que cada provider tem múltiplos modelos
      const openaiModels = Object.keys(summary.byModel).filter((k) =>
        k.startsWith("openai:")
      );
      const anthropicModels = Object.keys(summary.byModel).filter((k) =>
        k.startsWith("anthropic:")
      );

      expect(openaiModels.length).toBeGreaterThan(1);
      expect(anthropicModels.length).toBeGreaterThan(1);

      console.log("\n=== Multi-user Application Summary ===");
      console.log(`Total Events: ${summary.eventCount}`);
      console.log(`Total Cost: $${summary.totalCostUSD.toFixed(4)}`);
      console.log(`Alerts Generated: ${alerts.length}`);
      console.log(`Providers Used: ${Object.keys(summary.byProvider).length}`);
      console.log("=====================================\n");
    });
  });
});
