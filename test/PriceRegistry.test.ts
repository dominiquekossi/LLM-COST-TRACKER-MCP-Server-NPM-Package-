import { describe, it, expect, beforeEach } from "vitest";
import { PriceRegistry } from "../src/providers/PriceRegistry";
import { ModelPricing } from "../src/types";

describe("PriceRegistry", () => {
  let registry: PriceRegistry;

  beforeEach(() => {
    registry = new PriceRegistry();
  });

  describe("register and getPricing", () => {
    it("should register and retrieve custom pricing", () => {
      const customPricing: ModelPricing = {
        inputPricePerThousand: 0.05,
        outputPricePerThousand: 0.15,
      };

      registry.register("custom-provider", "custom-model", customPricing);
      const retrieved = registry.getPricing("custom-provider", "custom-model");

      expect(retrieved).toEqual(customPricing);
    });

    it("should update existing pricing when registering same provider/model", () => {
      const initialPricing: ModelPricing = {
        inputPricePerThousand: 0.01,
        outputPricePerThousand: 0.03,
      };
      const updatedPricing: ModelPricing = {
        inputPricePerThousand: 0.02,
        outputPricePerThousand: 0.06,
      };

      registry.register("test-provider", "test-model", initialPricing);
      registry.register("test-provider", "test-model", updatedPricing);
      const retrieved = registry.getPricing("test-provider", "test-model");

      expect(retrieved).toEqual(updatedPricing);
    });

    it("should return default pricing for unknown models", () => {
      const defaultPricing: ModelPricing = {
        inputPricePerThousand: 0.01,
        outputPricePerThousand: 0.03,
      };
      const customRegistry = new PriceRegistry(defaultPricing);

      const retrieved = customRegistry.getPricing(
        "unknown-provider",
        "unknown-model"
      );

      expect(retrieved).toEqual(defaultPricing);
    });
  });

  describe("calculateCost", () => {
    it("should calculate cost correctly for given tokens and price", () => {
      const tokens = 1000;
      const pricePerThousand = 0.01;
      const cost = registry.calculateCost(tokens, pricePerThousand);

      expect(cost).toBe(0.01);
    });

    it("should calculate cost correctly for fractional tokens", () => {
      const tokens = 500;
      const pricePerThousand = 0.02;
      const cost = registry.calculateCost(tokens, pricePerThousand);

      expect(cost).toBe(0.01);
    });

    it("should calculate cost correctly for large token counts", () => {
      const tokens = 50000;
      const pricePerThousand = 0.015;
      const cost = registry.calculateCost(tokens, pricePerThousand);

      expect(cost).toBe(0.75);
    });
  });

  describe("pre-populated models", () => {
    it("should have OpenAI gpt-4o pricing", () => {
      const pricing = registry.getPricing("openai", "gpt-4o");

      expect(pricing.inputPricePerThousand).toBe(0.0025);
      expect(pricing.outputPricePerThousand).toBe(0.01);
    });

    it("should have Anthropic claude-3-opus pricing", () => {
      const pricing = registry.getPricing(
        "anthropic",
        "claude-3-opus-20240229"
      );

      expect(pricing.inputPricePerThousand).toBe(0.015);
      expect(pricing.outputPricePerThousand).toBe(0.075);
    });

    it("should have Google gemini-1.5-pro pricing", () => {
      const pricing = registry.getPricing("google", "gemini-1.5-pro");

      expect(pricing.inputPricePerThousand).toBe(0.00125);
      expect(pricing.outputPricePerThousand).toBe(0.005);
    });
  });
});
