import { describe, it, expect, beforeEach } from "vitest";
import { CostTracker, ValidationError } from "../src/CostTracker";
import { InMemoryStorage } from "../src/storage/InMemoryStorage";
import { PriceRegistry } from "../src/providers/PriceRegistry";
import { TrackingRequest } from "../src/types";

describe("CostTracker", () => {
  let tracker: CostTracker;
  let storage: InMemoryStorage;
  let priceRegistry: PriceRegistry;

  beforeEach(() => {
    storage = new InMemoryStorage();
    priceRegistry = new PriceRegistry();
    tracker = new CostTracker(storage, priceRegistry);
  });

  describe("track()", () => {
    it("should calculate cost correctly for known models", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
      };

      const event = await tracker.track(request);

      // gpt-4o pricing: input $0.0025, output $0.01 per 1K tokens
      expect(event.inputCostUSD).toBe(0.0025);
      expect(event.outputCostUSD).toBe(0.005);
      expect(event.totalCostUSD).toBe(0.0075);
    });

    it("should calculate cost with fallback pricing for unknown models", async () => {
      const request: TrackingRequest = {
        provider: "unknown-provider",
        model: "unknown-model",
        inputTokens: 1000,
        outputTokens: 1000,
      };

      const event = await tracker.track(request);

      // Default pricing: input $0.01, output $0.03 per 1K tokens
      expect(event.inputCostUSD).toBe(0.01);
      expect(event.outputCostUSD).toBe(0.03);
      expect(event.totalCostUSD).toBe(0.04);
    });

    it("should save events to storage", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o-mini",
        inputTokens: 500,
        outputTokens: 250,
      };

      await tracker.track(request);
      const events = await storage.loadAll();

      expect(events).toHaveLength(1);
      expect(events[0].provider).toBe("openai");
      expect(events[0].model).toBe("gpt-4o-mini");
      expect(events[0].inputTokens).toBe(500);
      expect(events[0].outputTokens).toBe(250);
    });

    it("should generate unique IDs for each event", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 100,
      };

      const event1 = await tracker.track(request);
      const event2 = await tracker.track(request);

      expect(event1.id).not.toBe(event2.id);
      expect(event1.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
    });

    it("should include timestamp in event", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 100,
      };

      const before = new Date();
      const event = await tracker.track(request);
      const after = new Date();

      expect(event.timestamp).toBeInstanceOf(Date);
      expect(event.timestamp.getTime()).toBeGreaterThanOrEqual(
        before.getTime()
      );
      expect(event.timestamp.getTime()).toBeLessThanOrEqual(after.getTime());
    });

    it("should include namespace in event when provided", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 100,
        namespace: "test-namespace",
      };

      const event = await tracker.track(request);

      expect(event.namespace).toBe("test-namespace");
    });
  });

  describe("validation", () => {
    it("should throw ValidationError for empty provider", async () => {
      const request: TrackingRequest = {
        provider: "",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 100,
      };

      await expect(tracker.track(request)).rejects.toThrow(ValidationError);
      await expect(tracker.track(request)).rejects.toThrow(
        "Provider must be a non-empty string"
      );
    });

    it("should throw ValidationError for empty model", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "",
        inputTokens: 100,
        outputTokens: 100,
      };

      await expect(tracker.track(request)).rejects.toThrow(ValidationError);
      await expect(tracker.track(request)).rejects.toThrow(
        "Model must be a non-empty string"
      );
    });

    it("should throw ValidationError for negative input tokens", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: -100,
        outputTokens: 100,
      };

      await expect(tracker.track(request)).rejects.toThrow(ValidationError);
      await expect(tracker.track(request)).rejects.toThrow(
        "Input tokens must be a non-negative integer"
      );
    });

    it("should throw ValidationError for negative output tokens", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: -50,
      };

      await expect(tracker.track(request)).rejects.toThrow(ValidationError);
      await expect(tracker.track(request)).rejects.toThrow(
        "Output tokens must be a non-negative integer"
      );
    });

    it("should throw ValidationError for non-integer tokens", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100.5,
        outputTokens: 100,
      };

      await expect(tracker.track(request)).rejects.toThrow(ValidationError);
    });

    it("should throw ValidationError for empty namespace", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 100,
        namespace: "",
      };

      await expect(tracker.track(request)).rejects.toThrow(ValidationError);
      await expect(tracker.track(request)).rejects.toThrow(
        "Namespace must be a non-empty string if provided"
      );
    });
  });

  describe("simulateCost()", () => {
    it("should calculate cost without saving to storage", () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
      };

      const event = tracker.simulateCost(request);

      expect(event.inputCostUSD).toBe(0.0025);
      expect(event.outputCostUSD).toBe(0.005);
      expect(event.totalCostUSD).toBe(0.0075);
    });

    it("should not persist events to storage", async () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
      };

      tracker.simulateCost(request);
      const events = await storage.loadAll();

      expect(events).toHaveLength(0);
    });

    it("should generate unique IDs even without persisting", () => {
      const request: TrackingRequest = {
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 100,
      };

      const event1 = tracker.simulateCost(request);
      const event2 = tracker.simulateCost(request);

      expect(event1.id).not.toBe(event2.id);
    });

    it("should validate input parameters", () => {
      const request: TrackingRequest = {
        provider: "",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 100,
      };

      expect(() => tracker.simulateCost(request)).toThrow(ValidationError);
    });
  });

  describe("getSummary()", () => {
    it("should return empty summary when no events tracked", async () => {
      const summary = await tracker.getSummary();

      expect(summary.totalCostUSD).toBe(0);
      expect(summary.totalInputTokens).toBe(0);
      expect(summary.totalOutputTokens).toBe(0);
      expect(summary.eventCount).toBe(0);
      expect(summary.byProvider).toEqual({});
      expect(summary.byModel).toEqual({});
    });

    it("should aggregate costs by provider", async () => {
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
      });
      await tracker.track({
        provider: "openai",
        model: "gpt-4o-mini",
        inputTokens: 2000,
        outputTokens: 1000,
      });

      const summary = await tracker.getSummary();

      expect(summary.byProvider["openai"]).toBeDefined();
      expect(summary.byProvider["openai"].totalInputTokens).toBe(3000);
      expect(summary.byProvider["openai"].totalOutputTokens).toBe(1500);
      expect(summary.byProvider["openai"].eventCount).toBe(2);
    });

    it("should aggregate costs by model", async () => {
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
      });
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 500,
        outputTokens: 250,
      });

      const summary = await tracker.getSummary();

      expect(summary.byModel["openai:gpt-4o"]).toBeDefined();
      expect(summary.byModel["openai:gpt-4o"].totalInputTokens).toBe(1500);
      expect(summary.byModel["openai:gpt-4o"].totalOutputTokens).toBe(750);
      expect(summary.byModel["openai:gpt-4o"].eventCount).toBe(2);
      expect(summary.byModel["openai:gpt-4o"].provider).toBe("openai");
    });

    it("should calculate total costs correctly", async () => {
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
      });
      await tracker.track({
        provider: "anthropic",
        model: "claude-3-haiku-20240307",
        inputTokens: 2000,
        outputTokens: 1000,
      });

      const summary = await tracker.getSummary();

      // gpt-4o: (1000/1000 * 0.0025) + (500/1000 * 0.01) = 0.0025 + 0.005 = 0.0075
      // claude-3-haiku: (2000/1000 * 0.00025) + (1000/1000 * 0.00125) = 0.0005 + 0.00125 = 0.00175
      expect(summary.totalCostUSD).toBeCloseTo(0.00925, 5);
      expect(summary.totalInputTokens).toBe(3000);
      expect(summary.totalOutputTokens).toBe(1500);
      expect(summary.eventCount).toBe(2);
    });

    it("should filter by namespace when provided", async () => {
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        namespace: "namespace1",
      });
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 2000,
        outputTokens: 1000,
        namespace: "namespace2",
      });

      const summary = await tracker.getSummary("namespace1");

      expect(summary.eventCount).toBe(1);
      expect(summary.totalInputTokens).toBe(1000);
      expect(summary.totalOutputTokens).toBe(500);
    });
  });

  describe("reset()", () => {
    it("should clear all tracking data", async () => {
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
      });

      await tracker.reset();
      const events = await storage.loadAll();

      expect(events).toHaveLength(0);
    });

    it("should clear only specified namespace", async () => {
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 1000,
        outputTokens: 500,
        namespace: "namespace1",
      });
      await tracker.track({
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 2000,
        outputTokens: 1000,
        namespace: "namespace2",
      });

      await tracker.reset("namespace1");
      const events = await storage.loadAll();

      expect(events).toHaveLength(1);
      expect(events[0].namespace).toBe("namespace2");
    });
  });
});
