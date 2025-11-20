import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryStorage } from "../src/storage/InMemoryStorage";
import { CostEvent } from "../src/types";

describe("InMemoryStorage", () => {
  let storage: InMemoryStorage;

  beforeEach(() => {
    storage = new InMemoryStorage();
  });

  describe("save and loadAll", () => {
    it("should save and load a single event", async () => {
      const event: CostEvent = {
        id: "test-id-1",
        timestamp: new Date("2024-01-01T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 50,
        inputCostUSD: 0.00025,
        outputCostUSD: 0.0005,
        totalCostUSD: 0.00075,
      };

      await storage.save(event);
      const events = await storage.loadAll();

      expect(events).toHaveLength(1);
      expect(events[0]).toEqual(event);
    });

    it("should save and load multiple events", async () => {
      const event1: CostEvent = {
        id: "test-id-1",
        timestamp: new Date("2024-01-01T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 50,
        inputCostUSD: 0.00025,
        outputCostUSD: 0.0005,
        totalCostUSD: 0.00075,
      };

      const event2: CostEvent = {
        id: "test-id-2",
        timestamp: new Date("2024-01-02T00:00:00Z"),
        provider: "anthropic",
        model: "claude-3-opus",
        inputTokens: 200,
        outputTokens: 100,
        inputCostUSD: 0.003,
        outputCostUSD: 0.0075,
        totalCostUSD: 0.0105,
      };

      await storage.save(event1);
      await storage.save(event2);
      const events = await storage.loadAll();

      expect(events).toHaveLength(2);
      expect(events[0]).toEqual(event1);
      expect(events[1]).toEqual(event2);
    });

    it("should return empty array when no events are saved", async () => {
      const events = await storage.loadAll();

      expect(events).toHaveLength(0);
      expect(events).toEqual([]);
    });
  });

  describe("namespace filtering", () => {
    it("should filter events by namespace", async () => {
      const event1: CostEvent = {
        id: "test-id-1",
        timestamp: new Date("2024-01-01T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 50,
        inputCostUSD: 0.00025,
        outputCostUSD: 0.0005,
        totalCostUSD: 0.00075,
        namespace: "user-1",
      };

      const event2: CostEvent = {
        id: "test-id-2",
        timestamp: new Date("2024-01-02T00:00:00Z"),
        provider: "anthropic",
        model: "claude-3-opus",
        inputTokens: 200,
        outputTokens: 100,
        inputCostUSD: 0.003,
        outputCostUSD: 0.0075,
        totalCostUSD: 0.0105,
        namespace: "user-2",
      };

      const event3: CostEvent = {
        id: "test-id-3",
        timestamp: new Date("2024-01-03T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o-mini",
        inputTokens: 150,
        outputTokens: 75,
        inputCostUSD: 0.00002,
        outputCostUSD: 0.00005,
        totalCostUSD: 0.00007,
        namespace: "user-1",
      };

      await storage.save(event1);
      await storage.save(event2);
      await storage.save(event3);

      const user1Events = await storage.loadAll("user-1");
      expect(user1Events).toHaveLength(2);
      expect(user1Events[0]).toEqual(event1);
      expect(user1Events[1]).toEqual(event3);

      const user2Events = await storage.loadAll("user-2");
      expect(user2Events).toHaveLength(1);
      expect(user2Events[0]).toEqual(event2);
    });

    it("should return empty array for non-existent namespace", async () => {
      const event: CostEvent = {
        id: "test-id-1",
        timestamp: new Date("2024-01-01T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 50,
        inputCostUSD: 0.00025,
        outputCostUSD: 0.0005,
        totalCostUSD: 0.00075,
        namespace: "user-1",
      };

      await storage.save(event);
      const events = await storage.loadAll("non-existent");

      expect(events).toHaveLength(0);
    });

    it("should return events without namespace when filtering by undefined", async () => {
      const event1: CostEvent = {
        id: "test-id-1",
        timestamp: new Date("2024-01-01T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 50,
        inputCostUSD: 0.00025,
        outputCostUSD: 0.0005,
        totalCostUSD: 0.00075,
      };

      const event2: CostEvent = {
        id: "test-id-2",
        timestamp: new Date("2024-01-02T00:00:00Z"),
        provider: "anthropic",
        model: "claude-3-opus",
        inputTokens: 200,
        outputTokens: 100,
        inputCostUSD: 0.003,
        outputCostUSD: 0.0075,
        totalCostUSD: 0.0105,
        namespace: "user-1",
      };

      await storage.save(event1);
      await storage.save(event2);

      const eventsWithoutNamespace = await storage.loadAll(undefined);
      expect(eventsWithoutNamespace).toHaveLength(2);
    });
  });

  describe("reset", () => {
    it("should clear all events when no namespace is specified", async () => {
      const event1: CostEvent = {
        id: "test-id-1",
        timestamp: new Date("2024-01-01T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 50,
        inputCostUSD: 0.00025,
        outputCostUSD: 0.0005,
        totalCostUSD: 0.00075,
      };

      const event2: CostEvent = {
        id: "test-id-2",
        timestamp: new Date("2024-01-02T00:00:00Z"),
        provider: "anthropic",
        model: "claude-3-opus",
        inputTokens: 200,
        outputTokens: 100,
        inputCostUSD: 0.003,
        outputCostUSD: 0.0075,
        totalCostUSD: 0.0105,
      };

      await storage.save(event1);
      await storage.save(event2);
      await storage.reset();

      const events = await storage.loadAll();
      expect(events).toHaveLength(0);
    });

    it("should clear only events for specified namespace", async () => {
      const event1: CostEvent = {
        id: "test-id-1",
        timestamp: new Date("2024-01-01T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 50,
        inputCostUSD: 0.00025,
        outputCostUSD: 0.0005,
        totalCostUSD: 0.00075,
        namespace: "user-1",
      };

      const event2: CostEvent = {
        id: "test-id-2",
        timestamp: new Date("2024-01-02T00:00:00Z"),
        provider: "anthropic",
        model: "claude-3-opus",
        inputTokens: 200,
        outputTokens: 100,
        inputCostUSD: 0.003,
        outputCostUSD: 0.0075,
        totalCostUSD: 0.0105,
        namespace: "user-2",
      };

      const event3: CostEvent = {
        id: "test-id-3",
        timestamp: new Date("2024-01-03T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o-mini",
        inputTokens: 150,
        outputTokens: 75,
        inputCostUSD: 0.00002,
        outputCostUSD: 0.00005,
        totalCostUSD: 0.00007,
        namespace: "user-1",
      };

      await storage.save(event1);
      await storage.save(event2);
      await storage.save(event3);
      await storage.reset("user-1");

      const allEvents = await storage.loadAll();
      expect(allEvents).toHaveLength(1);
      expect(allEvents[0]).toEqual(event2);

      const user1Events = await storage.loadAll("user-1");
      expect(user1Events).toHaveLength(0);

      const user2Events = await storage.loadAll("user-2");
      expect(user2Events).toHaveLength(1);
    });

    it("should not affect other namespaces when resetting specific namespace", async () => {
      const event1: CostEvent = {
        id: "test-id-1",
        timestamp: new Date("2024-01-01T00:00:00Z"),
        provider: "openai",
        model: "gpt-4o",
        inputTokens: 100,
        outputTokens: 50,
        inputCostUSD: 0.00025,
        outputCostUSD: 0.0005,
        totalCostUSD: 0.00075,
        namespace: "user-1",
      };

      const event2: CostEvent = {
        id: "test-id-2",
        timestamp: new Date("2024-01-02T00:00:00Z"),
        provider: "anthropic",
        model: "claude-3-opus",
        inputTokens: 200,
        outputTokens: 100,
        inputCostUSD: 0.003,
        outputCostUSD: 0.0075,
        totalCostUSD: 0.0105,
      };

      await storage.save(event1);
      await storage.save(event2);
      await storage.reset("user-1");

      const allEvents = await storage.loadAll();
      expect(allEvents).toHaveLength(1);
      expect(allEvents[0]).toEqual(event2);
    });
  });
});
