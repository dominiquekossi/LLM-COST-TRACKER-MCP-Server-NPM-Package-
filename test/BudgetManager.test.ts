import { describe, it, expect, beforeEach, vi } from "vitest";
import { BudgetManager } from "../src/BudgetManager";
import { InMemoryStorage } from "../src/storage/InMemoryStorage";
import { BudgetConfig, BudgetStatus, CostEvent } from "../src/types";

describe("BudgetManager", () => {
  let storage: InMemoryStorage;
  let budgetManager: BudgetManager;

  beforeEach(() => {
    storage = new InMemoryStorage();
  });

  describe("constructor and basic functionality", () => {
    it("should initialize with budget config", () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };

      budgetManager = new BudgetManager(storage, config);

      expect(budgetManager).toBeDefined();
    });
  });

  describe("getStatus()", () => {
    it("should return correct status with no usage", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      const status = await budgetManager.getStatus();

      expect(status.limitUSD).toBe(100);
      expect(status.usedUSD).toBe(0);
      expect(status.percentUsed).toBe(0);
      expect(status.remainingUSD).toBe(100);
      expect(status.thresholdReached).toBe(false);
      expect(status.limitExceeded).toBe(false);
      expect(status.resetInterval).toBe("manual");
    });

    it("should calculate status correctly with usage", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      // Add some cost events
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 2.5,
        outputCostUSD: 5.0,
        totalCostUSD: 7.5,
      };
      await storage.save(event);

      const status = await budgetManager.getStatus();

      expect(status.limitUSD).toBe(100);
      expect(status.usedUSD).toBe(7.5);
      expect(status.percentUsed).toBe(7.5);
      expect(status.remainingUSD).toBe(92.5);
      expect(status.thresholdReached).toBe(false);
      expect(status.limitExceeded).toBe(false);
    });

    it("should indicate threshold reached", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      // Add events totaling 85 USD (85%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 40,
        outputCostUSD: 45,
        totalCostUSD: 85,
      };
      await storage.save(event);

      const status = await budgetManager.getStatus();

      expect(status.percentUsed).toBe(85);
      expect(status.thresholdReached).toBe(true);
      expect(status.limitExceeded).toBe(false);
    });

    it("should indicate limit exceeded", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      // Add events totaling 110 USD (110%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 50,
        outputCostUSD: 60,
        totalCostUSD: 110,
      };
      await storage.save(event);

      const status = await budgetManager.getStatus();

      expect(status.percentUsed).toBeCloseTo(110, 5);
      expect(status.thresholdReached).toBe(true);
      expect(status.limitExceeded).toBe(true);
      expect(status.remainingUSD).toBe(0);
    });
  });

  describe("checkBudget() with callbacks", () => {
    it("should trigger threshold callback when threshold is reached", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      const thresholdCallback = vi.fn();
      budgetManager.onThreshold(thresholdCallback);

      // Add events totaling 85 USD (85%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 40,
        outputCostUSD: 45,
        totalCostUSD: 85,
      };
      await storage.save(event);

      await budgetManager.checkBudget();

      expect(thresholdCallback).toHaveBeenCalledTimes(1);
      expect(thresholdCallback).toHaveBeenCalledWith(
        expect.objectContaining({
          thresholdReached: true,
          limitExceeded: false,
        })
      );
    });

    it("should trigger exceeded callback when limit is exceeded", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      const exceededCallback = vi.fn();
      budgetManager.onExceeded(exceededCallback);

      // Add events totaling 110 USD (110%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 50,
        outputCostUSD: 60,
        totalCostUSD: 110,
      };
      await storage.save(event);

      await budgetManager.checkBudget();

      expect(exceededCallback).toHaveBeenCalledTimes(1);
      expect(exceededCallback).toHaveBeenCalledWith(
        expect.objectContaining({
          thresholdReached: true,
          limitExceeded: true,
        })
      );
    });

    it("should not trigger callbacks multiple times (deduplication)", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      const thresholdCallback = vi.fn();
      budgetManager.onThreshold(thresholdCallback);

      // Add events totaling 85 USD (85%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 40,
        outputCostUSD: 45,
        totalCostUSD: 85,
      };
      await storage.save(event);

      // Check budget multiple times
      await budgetManager.checkBudget();
      await budgetManager.checkBudget();
      await budgetManager.checkBudget();

      // Callback should only be called once
      expect(thresholdCallback).toHaveBeenCalledTimes(1);
    });

    it("should not trigger exceeded callback multiple times", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      const exceededCallback = vi.fn();
      budgetManager.onExceeded(exceededCallback);

      // Add events totaling 110 USD (110%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 50,
        outputCostUSD: 60,
        totalCostUSD: 110,
      };
      await storage.save(event);

      // Check budget multiple times
      await budgetManager.checkBudget();
      await budgetManager.checkBudget();

      // Callback should only be called once
      expect(exceededCallback).toHaveBeenCalledTimes(1);
    });

    it("should not trigger callbacks when conditions not met", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      const thresholdCallback = vi.fn();
      const exceededCallback = vi.fn();
      budgetManager.onThreshold(thresholdCallback);
      budgetManager.onExceeded(exceededCallback);

      // Add events totaling 50 USD (50%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 20,
        outputCostUSD: 30,
        totalCostUSD: 50,
      };
      await storage.save(event);

      await budgetManager.checkBudget();

      expect(thresholdCallback).not.toHaveBeenCalled();
      expect(exceededCallback).not.toHaveBeenCalled();
    });

    it("should handle callback errors gracefully", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      const errorCallback = vi.fn(() => {
        throw new Error("Callback error");
      });
      budgetManager.onThreshold(errorCallback);

      // Add events totaling 85 USD (85%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 40,
        outputCostUSD: 45,
        totalCostUSD: 85,
      };
      await storage.save(event);

      // Should not throw
      await expect(budgetManager.checkBudget()).resolves.toBeDefined();
      expect(errorCallback).toHaveBeenCalled();
    });
  });

  describe("updateConfig()", () => {
    it("should update budget limit", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      budgetManager.updateConfig({ limitUSD: 200 });

      const status = await budgetManager.getStatus();
      expect(status.limitUSD).toBe(200);
    });

    it("should update threshold percent", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      budgetManager.updateConfig({ thresholdPercent: 90 });

      // Add events totaling 85 USD (85%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 40,
        outputCostUSD: 45,
        totalCostUSD: 85,
      };
      await storage.save(event);

      const status = await budgetManager.getStatus();
      expect(status.thresholdReached).toBe(false); // 85% < 90%
    });
  });

  describe("reset()", () => {
    it("should clear usage data", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      // Add some events
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 40,
        outputCostUSD: 45,
        totalCostUSD: 85,
      };
      await storage.save(event);

      await budgetManager.reset();

      const status = await budgetManager.getStatus();
      expect(status.usedUSD).toBe(0);
      expect(status.percentUsed).toBe(0);
    });

    it("should reset callback flags", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      const thresholdCallback = vi.fn();
      budgetManager.onThreshold(thresholdCallback);

      // Add events totaling 85 USD (85%)
      const event: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 40,
        outputCostUSD: 45,
        totalCostUSD: 85,
      };
      await storage.save(event);

      await budgetManager.checkBudget();
      expect(thresholdCallback).toHaveBeenCalledTimes(1);

      // Reset and add events again
      await budgetManager.reset();
      await storage.save(event);

      await budgetManager.checkBudget();
      // Callback should be triggered again after reset
      expect(thresholdCallback).toHaveBeenCalledTimes(2);
    });

    it("should preserve budget configuration", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
      };
      budgetManager = new BudgetManager(storage, config);

      await budgetManager.reset();

      const status = await budgetManager.getStatus();
      expect(status.limitUSD).toBe(100);
    });
  });

  describe("namespace support", () => {
    it("should track budget per namespace", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
        namespace: "namespace1",
      };
      budgetManager = new BudgetManager(storage, config);

      // Add events to namespace1
      const event1: CostEvent = {
        id: "test-1",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 40,
        outputCostUSD: 45,
        totalCostUSD: 85,
        namespace: "namespace1",
      };
      await storage.save(event1);

      // Add events to namespace2
      const event2: CostEvent = {
        id: "test-2",
        timestamp: new Date(),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        inputCostUSD: 10,
        outputCostUSD: 10,
        totalCostUSD: 20,
        namespace: "namespace2",
      };
      await storage.save(event2);

      const status = await budgetManager.getStatus();
      expect(status.usedUSD).toBe(85); // Only namespace1 events
    });
  });

  describe("reset interval", () => {
    it("should calculate next reset date for daily interval", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
        resetInterval: "daily",
      };
      budgetManager = new BudgetManager(storage, config);

      const status = await budgetManager.getStatus();

      expect(status.resetInterval).toBe("daily");
      expect(status.nextResetDate).toBeDefined();
      expect(status.nextResetDate).toBeInstanceOf(Date);
    });

    it("should calculate next reset date for weekly interval", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
        resetInterval: "weekly",
      };
      budgetManager = new BudgetManager(storage, config);

      const status = await budgetManager.getStatus();

      expect(status.resetInterval).toBe("weekly");
      expect(status.nextResetDate).toBeDefined();
    });

    it("should calculate next reset date for monthly interval", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
        resetInterval: "monthly",
      };
      budgetManager = new BudgetManager(storage, config);

      const status = await budgetManager.getStatus();

      expect(status.resetInterval).toBe("monthly");
      expect(status.nextResetDate).toBeDefined();
    });

    it("should not set next reset date for manual interval", async () => {
      const config: BudgetConfig = {
        limitUSD: 100,
        thresholdPercent: 80,
        resetInterval: "manual",
      };
      budgetManager = new BudgetManager(storage, config);

      const status = await budgetManager.getStatus();

      expect(status.resetInterval).toBe("manual");
      expect(status.nextResetDate).toBeUndefined();
    });
  });
});
