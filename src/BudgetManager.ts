import {
  StorageProvider,
  BudgetConfig,
  BudgetStatus,
  BudgetCallback,
} from "./types";

/**
 * Budget manager that monitors spending against defined limits and triggers alerts
 */
export class BudgetManager {
  private config: BudgetConfig;
  private thresholdCallback?: BudgetCallback;
  private exceededCallback?: BudgetCallback;
  private thresholdFired: boolean = false;
  private exceededFired: boolean = false;

  /**
   * Creates a new BudgetManager instance
   * @param storage - Storage provider for loading cost events
   * @param config - Budget configuration with limit and threshold
   */
  constructor(private storage: StorageProvider, config: BudgetConfig) {
    this.config = { ...config };
  }

  /**
   * Set callback for threshold warnings
   * @param callback - Function to call when threshold is reached
   */
  onThreshold(callback: BudgetCallback): void {
    this.thresholdCallback = callback;
  }

  /**
   * Set callback for limit exceeded
   * @param callback - Function to call when limit is exceeded
   */
  onExceeded(callback: BudgetCallback): void {
    this.exceededCallback = callback;
  }

  /**
   * Check current spending against budget
   * @returns Current budget status
   */
  async checkBudget(): Promise<BudgetStatus> {
    // Load all events from storage
    const events = await this.storage.loadAll(this.config.namespace);

    // Sum total cost
    const usedUSD = events.reduce((sum, event) => sum + event.totalCostUSD, 0);

    // Calculate percentage used
    const percentUsed = (usedUSD / this.config.limitUSD) * 100;

    // Calculate remaining
    const remainingUSD = Math.max(0, this.config.limitUSD - usedUSD);

    // Check threshold and limit
    const thresholdReached = percentUsed >= this.config.thresholdPercent;
    const limitExceeded = usedUSD >= this.config.limitUSD;

    // Calculate next reset date
    const nextResetDate = this.calculateNextResetDate();

    // Create status object
    const status: BudgetStatus = {
      limitUSD: this.config.limitUSD,
      usedUSD,
      percentUsed,
      remainingUSD,
      thresholdReached,
      limitExceeded,
      resetInterval: this.config.resetInterval || "manual",
      nextResetDate,
    };

    // Invoke callbacks if conditions met (and not already fired)
    if (thresholdReached && !this.thresholdFired && this.thresholdCallback) {
      try {
        this.thresholdCallback(status);
        this.thresholdFired = true;
      } catch (error) {
        console.error("Budget threshold callback error:", error);
      }
    }

    if (limitExceeded && !this.exceededFired && this.exceededCallback) {
      try {
        this.exceededCallback(status);
        this.exceededFired = true;
      } catch (error) {
        console.error("Budget exceeded callback error:", error);
      }
    }

    return status;
  }

  /**
   * Get current budget status without triggering callbacks
   * @returns Current budget status
   */
  async getStatus(): Promise<BudgetStatus> {
    // Load all events from storage
    const events = await this.storage.loadAll(this.config.namespace);

    // Sum total cost
    const usedUSD = events.reduce((sum, event) => sum + event.totalCostUSD, 0);

    // Calculate percentage used
    const percentUsed = (usedUSD / this.config.limitUSD) * 100;

    // Calculate remaining
    const remainingUSD = Math.max(0, this.config.limitUSD - usedUSD);

    // Check threshold and limit
    const thresholdReached = percentUsed >= this.config.thresholdPercent;
    const limitExceeded = usedUSD >= this.config.limitUSD;

    // Calculate next reset date
    const nextResetDate = this.calculateNextResetDate();

    // Create and return status object
    return {
      limitUSD: this.config.limitUSD,
      usedUSD,
      percentUsed,
      remainingUSD,
      thresholdReached,
      limitExceeded,
      resetInterval: this.config.resetInterval || "manual",
      nextResetDate,
    };
  }

  /**
   * Update budget configuration
   * @param config - Partial budget configuration to update
   */
  updateConfig(config: Partial<BudgetConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Manually reset budget usage
   */
  async reset(): Promise<void> {
    // Clear usage data
    await this.storage.reset(this.config.namespace);

    // Reset callback flags
    this.thresholdFired = false;
    this.exceededFired = false;
  }

  /**
   * Calculate the next reset date based on reset interval
   * @returns Next reset date or undefined for manual reset
   */
  private calculateNextResetDate(): Date | undefined {
    if (!this.config.resetInterval || this.config.resetInterval === "manual") {
      return undefined;
    }

    const now = new Date();
    const nextReset = new Date(now);

    switch (this.config.resetInterval) {
      case "daily":
        nextReset.setDate(nextReset.getDate() + 1);
        nextReset.setHours(0, 0, 0, 0);
        break;
      case "weekly":
        const daysUntilMonday = (8 - nextReset.getDay()) % 7 || 7;
        nextReset.setDate(nextReset.getDate() + daysUntilMonday);
        nextReset.setHours(0, 0, 0, 0);
        break;
      case "monthly":
        nextReset.setMonth(nextReset.getMonth() + 1);
        nextReset.setDate(1);
        nextReset.setHours(0, 0, 0, 0);
        break;
    }

    return nextReset;
  }
}
