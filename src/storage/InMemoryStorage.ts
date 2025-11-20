import { StorageProvider, CostEvent } from "../types";

/**
 * In-memory storage implementation for cost events.
 * Data is stored in memory and will be lost when the process terminates.
 * Suitable for development, testing, and temporary tracking.
 */
export class InMemoryStorage implements StorageProvider {
  private events: CostEvent[] = [];

  /**
   * Persist a cost event to memory
   * @param event - The cost event to save
   */
  async save(event: CostEvent): Promise<void> {
    this.events.push(event);
  }

  /**
   * Load all cost events, optionally filtered by namespace
   * @param namespace - Optional namespace to filter events
   * @returns Array of all persisted cost events
   */
  async loadAll(namespace?: string): Promise<CostEvent[]> {
    if (namespace === undefined) {
      return [...this.events];
    }

    return this.events.filter((event) => event.namespace === namespace);
  }

  /**
   * Clear all cost events, optionally for a specific namespace
   * @param namespace - Optional namespace to filter reset
   */
  async reset(namespace?: string): Promise<void> {
    if (namespace === undefined) {
      this.events = [];
    } else {
      this.events = this.events.filter(
        (event) => event.namespace !== namespace
      );
    }
  }
}
