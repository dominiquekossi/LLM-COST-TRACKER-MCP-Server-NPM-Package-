# Design Document

## Overview

The LLM Cost Tracker is architected as a modular TypeScript package with clear separation of concerns. The system consists of four core components: the Cost Tracker (calculation and recording), Price Registry (pricing configuration), Budget Manager (limit enforcement), and Storage Provider (persistence abstraction). An MCP Server layer wraps these components to expose HTTP endpoints for external integration.

The design prioritizes extensibility through interfaces, type safety through TypeScript, and simplicity through minimal dependencies. The package can run as a standalone microservice or be embedded as a library in existing applications.

## Architecture

### High-Level Component Diagram

```mermaid
graph TB
    Client[Client Application]
    MCP[MCP Server / REST API]
    CT[Cost Tracker]
    PR[Price Registry]
    BM[Budget Manager]
    SP[Storage Provider]

    Client -->|HTTP Requests| MCP
    MCP -->|track/summary/reset| CT
    MCP -->|set/status| BM
    CT -->|calculate cost| PR
    CT -->|save events| SP
    CT -->|check budget| BM
    BM -->|get total cost| SP

    subgraph Storage Implementations
        IMS[InMemoryStorage]
        Future[JSON/SQLite/Redis]
    end

    SP -.->|implements| IMS
    SP -.->|future| Future
```

### Data Flow

1. **Cost Tracking Flow:**

   - Client sends tracking request to MCP Server
   - MCP Server validates input and calls CostTracker.track()
   - CostTracker queries PriceRegistry for pricing
   - CostTracker calculates cost and creates CostEvent
   - CostTracker saves CostEvent to StorageProvider
   - CostTracker checks BudgetManager for threshold/limit violations
   - BudgetManager triggers callbacks if thresholds exceeded
   - CostTracker returns CostEvent to client

2. **Budget Check Flow:**
   - BudgetManager queries StorageProvider for all events
   - BudgetManager sums total cost
   - BudgetManager compares against limit and threshold
   - BudgetManager invokes callbacks if necessary

## Components and Interfaces

### 1. CostEvent Interface

```typescript
interface CostEvent {
  id: string; // UUID v4
  timestamp: Date; // ISO 8601 timestamp
  provider: string; // e.g., "openai", "anthropic"
  model: string; // e.g., "gpt-4o", "claude-3-opus"
  inputTokens: number; // Number of input tokens
  outputTokens: number; // Number of output tokens
  inputCostUSD: number; // Cost for input tokens
  outputCostUSD: number; // Cost for output tokens
  totalCostUSD: number; // Total cost (input + output)
  namespace?: string; // Optional budget namespace
}
```

### 2. StorageProvider Interface

```typescript
interface StorageProvider {
  /**
   * Persist a cost event
   */
  save(event: CostEvent): Promise<void>;

  /**
   * Load all cost events, optionally filtered by namespace
   */
  loadAll(namespace?: string): Promise<CostEvent[]>;

  /**
   * Clear all cost events, optionally for a specific namespace
   */
  reset(namespace?: string): Promise<void>;
}
```

**InMemoryStorage Implementation:**

- Uses a simple array to store events in memory
- Filters by namespace when provided
- Fast but non-persistent (data lost on restart)
- Suitable for development and testing

### 3. PriceRegistry Class

```typescript
interface ModelPricing {
  inputPricePerThousand: number; // USD per 1K input tokens
  outputPricePerThousand: number; // USD per 1K output tokens
}

class PriceRegistry {
  private prices: Map<string, ModelPricing>;
  private defaultPricing: ModelPricing;

  /**
   * Register or update pricing for a provider/model
   */
  register(provider: string, model: string, pricing: ModelPricing): void;

  /**
   * Get pricing for a provider/model, returns default if not found
   */
  getPricing(provider: string, model: string): ModelPricing;

  /**
   * Calculate cost for given tokens and pricing
   */
  calculateCost(tokens: number, pricePerThousand: number): number;
}
```

**Key Design Decisions:**

- Uses composite key `${provider}:${model}` for Map storage
- Provides sensible defaults (e.g., $0.01 per 1K tokens) for unknown models
- Immutable pricing lookups (returns copies, not references)
- Pre-populated with common models (GPT-4, Claude, Gemini, etc.)

### 4. CostTracker Class

```typescript
interface TrackingRequest {
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  namespace?: string;
}

interface CostSummary {
  totalCostUSD: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  eventCount: number;
  byProvider: Record<string, ProviderSummary>;
  byModel: Record<string, ModelSummary>;
}

class CostTracker {
  constructor(
    private storage: StorageProvider,
    private priceRegistry: PriceRegistry,
    private budgetManager?: BudgetManager
  );

  /**
   * Track a new LLM API call and return cost event
   */
  async track(request: TrackingRequest): Promise<CostEvent>;

  /**
   * Simulate cost calculation without persisting
   */
  simulateCost(request: TrackingRequest): CostEvent;

  /**
   * Get summary of all tracked costs
   */
  async getSummary(namespace?: string): Promise<CostSummary>;

  /**
   * Reset all tracking data
   */
  async reset(namespace?: string): Promise<void>;
}
```

**Implementation Details:**

- Validates all inputs (positive numbers, non-empty strings)
- Generates UUID v4 for each event
- Calculates costs using PriceRegistry
- Saves to storage before checking budget (ensures data integrity)
- Checks budget after saving (triggers callbacks if needed)
- Aggregates summary data by provider and model

### 5. BudgetManager Class

```typescript
interface BudgetConfig {
  limitUSD: number; // Maximum spending limit
  thresholdPercent: number; // Warning threshold (0-100)
  resetInterval?: "manual" | "daily" | "weekly" | "monthly";
  namespace?: string; // Optional namespace isolation
}

interface BudgetStatus {
  limitUSD: number;
  usedUSD: number;
  percentUsed: number;
  remainingUSD: number;
  thresholdReached: boolean;
  limitExceeded: boolean;
  resetInterval: string;
  nextResetDate?: Date;
}

type BudgetCallback = (status: BudgetStatus) => void;

class BudgetManager {
  constructor(private storage: StorageProvider, config: BudgetConfig);

  /**
   * Set callback for threshold warnings
   */
  onThreshold(callback: BudgetCallback): void;

  /**
   * Set callback for limit exceeded
   */
  onExceeded(callback: BudgetCallback): void;

  /**
   * Check current spending against budget
   */
  async checkBudget(): Promise<BudgetStatus>;

  /**
   * Update budget configuration
   */
  updateConfig(config: Partial<BudgetConfig>): void;

  /**
   * Manually reset budget usage
   */
  async reset(): Promise<void>;

  /**
   * Get current budget status
   */
  async getStatus(): Promise<BudgetStatus>;
}
```

**Implementation Details:**

- Tracks whether threshold/limit callbacks have been fired (prevents duplicate alerts)
- Calculates next reset date based on resetInterval
- Supports multiple namespaces (future: Map of namespace -> BudgetManager)
- Callbacks are optional (no-op if not set)
- Thread-safe callback invocation (async/await)

### 6. MCP Server

```typescript
interface ServerConfig {
  port: number;
  host: string;
  costTracker: CostTracker;
  budgetManager: BudgetManager;
}

class MCPServer {
  constructor(config: ServerConfig);

  /**
   * Start the HTTP server
   */
  async start(): Promise<void>;

  /**
   * Stop the HTTP server
   */
  async stop(): Promise<void>;
}
```

**Endpoints:**

| Method | Path           | Request Body                                                 | Response            |
| ------ | -------------- | ------------------------------------------------------------ | ------------------- |
| POST   | /cost.track    | `{ provider, model, inputTokens, outputTokens, namespace? }` | `CostEvent`         |
| GET    | /cost.summary  | Query: `?namespace=...`                                      | `CostSummary`       |
| POST   | /cost.reset    | `{ namespace? }`                                             | `{ success: true }` |
| POST   | /budget.set    | `{ limitUSD, thresholdPercent?, namespace? }`                | `{ success: true }` |
| GET    | /budget.status | Query: `?namespace=...`                                      | `BudgetStatus`      |

**Error Handling:**

- 400 Bad Request: Invalid input parameters
- 500 Internal Server Error: Storage or calculation errors
- All errors return: `{ error: string, details?: any }`

## Data Models

### Pre-configured Pricing

The PriceRegistry will be pre-populated with current pricing (as of design date):

```typescript
const DEFAULT_PRICING = {
  "openai:gpt-4o": { input: 0.0025, output: 0.01 },
  "openai:gpt-4o-mini": { input: 0.00015, output: 0.0006 },
  "openai:gpt-4-turbo": { input: 0.01, output: 0.03 },
  "anthropic:claude-3-opus": { input: 0.015, output: 0.075 },
  "anthropic:claude-3-sonnet": { input: 0.003, output: 0.015 },
  "anthropic:claude-3-haiku": { input: 0.00025, output: 0.00125 },
  "google:gemini-pro": { input: 0.00025, output: 0.0005 },
  "google:gemini-ultra": { input: 0.001, output: 0.002 },
};
```

### Storage Schema

InMemoryStorage stores events as an array. Future implementations (JSON, SQLite) will use similar schemas:

```typescript
// In-memory
events: CostEvent[]

// JSON file (future)
{
  "version": "1.0",
  "events": [CostEvent, ...]
}

// SQLite (future)
CREATE TABLE cost_events (
  id TEXT PRIMARY KEY,
  timestamp TEXT,
  provider TEXT,
  model TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  input_cost_usd REAL,
  output_cost_usd REAL,
  total_cost_usd REAL,
  namespace TEXT
);
```

## Error Handling

### Validation Errors

All user inputs are validated before processing:

```typescript
class ValidationError extends Error {
  constructor(message: string, public field: string) {
    super(message);
    this.name = "ValidationError";
  }
}

// Validation rules:
// - provider: non-empty string
// - model: non-empty string
// - inputTokens: non-negative integer
// - outputTokens: non-negative integer
// - limitUSD: positive number
// - thresholdPercent: 0-100
```

### Storage Errors

Storage operations may fail (disk full, network issues):

```typescript
class StorageError extends Error {
  constructor(message: string, public cause?: Error) {
    super(message);
    this.name = "StorageError";
  }
}

// Retry strategy: none (fail fast)
// Caller responsibility to handle errors
```

### Budget Callback Errors

Callbacks should not throw, but if they do:

```typescript
// Errors in callbacks are caught and logged
// They do not prevent cost tracking from completing
try {
  callback(status);
} catch (error) {
  console.error("Budget callback error:", error);
}
```

## Testing Strategy

### Unit Tests (Vitest)

**CostTracker Tests:**

- ✓ Calculate cost correctly for known models
- ✓ Calculate cost with fallback pricing for unknown models
- ✓ Save events to storage
- ✓ Generate unique IDs for each event
- ✓ Validate input parameters
- ✓ Simulate cost without saving
- ✓ Generate accurate summaries by provider/model
- ✓ Reset clears all data

**PriceRegistry Tests:**

- ✓ Register new pricing
- ✓ Override existing pricing
- ✓ Return default for unknown models
- ✓ Calculate cost formula correctly
- ✓ Pre-populated models are accessible

**BudgetManager Tests:**

- ✓ Trigger threshold callback at correct percentage
- ✓ Trigger exceeded callback when limit surpassed
- ✓ Do not trigger callbacks multiple times
- ✓ Calculate status correctly
- ✓ Reset clears usage but preserves config
- ✓ Update config dynamically

**StorageProvider Tests:**

- ✓ InMemoryStorage saves and loads events
- ✓ InMemoryStorage filters by namespace
- ✓ InMemoryStorage reset clears data

**MCP Server Tests:**

- ✓ POST /cost.track returns cost event
- ✓ GET /cost.summary returns aggregated data
- ✓ POST /cost.reset clears data
- ✓ POST /budget.set updates budget
- ✓ GET /budget.status returns current status
- ✓ Invalid requests return 400 errors

### Integration Tests

- ✓ End-to-end flow: track → check budget → trigger callback
- ✓ Multiple providers tracked simultaneously
- ✓ Namespace isolation works correctly
- ✓ Server starts and stops cleanly

### Test Coverage Goals

- Minimum 90% code coverage
- 100% coverage of public APIs
- All error paths tested

## Dependencies

### Production Dependencies

```json
{
  "express": "^4.18.0", // HTTP server
  "uuid": "^9.0.0" // UUID generation
}
```

### Development Dependencies

```json
{
  "typescript": "^5.3.0",
  "vitest": "^1.0.0",
  "@types/express": "^4.17.0",
  "@types/uuid": "^9.0.0",
  "@types/node": "^20.0.0"
}
```

**Rationale:**

- Minimal dependencies reduce security surface and bundle size
- Express is battle-tested and widely understood
- UUID provides standard-compliant unique identifiers
- Vitest is fast and has excellent TypeScript support

## Configuration

### Package Entry Points

```json
{
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "require": "./dist/index.js",
      "types": "./dist/index.d.ts"
    }
  }
}
```

### TypeScript Configuration

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "test"]
}
```

## Deployment Considerations

### As a Library

```typescript
import {
  CostTracker,
  InMemoryStorage,
  PriceRegistry,
  BudgetManager,
} from "llm-cost-tracker";

const storage = new InMemoryStorage();
const priceRegistry = new PriceRegistry();
const budgetManager = new BudgetManager(storage, {
  limitUSD: 100,
  thresholdPercent: 80,
});

const tracker = new CostTracker(storage, priceRegistry, budgetManager);

const event = await tracker.track({
  provider: "openai",
  model: "gpt-4o",
  inputTokens: 100,
  outputTokens: 50,
});
```

### As a Microservice

```typescript
import {
  MCPServer,
  CostTracker,
  InMemoryStorage,
  PriceRegistry,
  BudgetManager,
} from "llm-cost-tracker";

const storage = new InMemoryStorage();
const priceRegistry = new PriceRegistry();
const budgetManager = new BudgetManager(storage, {
  limitUSD: 1000,
  thresholdPercent: 80,
});
const tracker = new CostTracker(storage, priceRegistry, budgetManager);

const server = new MCPServer({
  port: 3000,
  host: "0.0.0.0",
  costTracker: tracker,
  budgetManager: budgetManager,
});

await server.start();
console.log("MCP Server running on http://localhost:3000");
```

### Environment Variables

```bash
# Optional configuration via environment
LLM_COST_TRACKER_PORT=3000
LLM_COST_TRACKER_HOST=0.0.0.0
LLM_COST_TRACKER_BUDGET_LIMIT=1000
LLM_COST_TRACKER_BUDGET_THRESHOLD=80
```

## Future Enhancements

1. **Additional Storage Providers:**

   - JSONStorage (file-based persistence)
   - SQLiteStorage (embedded database)
   - RedisStorage (distributed caching)
   - PostgreSQLStorage (production database)

2. **Advanced Budget Features:**

   - Multiple concurrent budgets per namespace
   - Budget rollover (unused budget carries over)
   - Budget forecasting (predict when limit will be reached)
   - Budget alerts via email/Slack/webhook

3. **Analytics:**

   - Cost trends over time
   - Model performance comparison (cost per quality)
   - Provider cost comparison
   - Export to CSV/JSON for external analysis

4. **Authentication:**

   - API key authentication for MCP Server
   - JWT token support
   - Rate limiting per API key

5. **Monitoring:**
   - Prometheus metrics endpoint
   - Health check endpoint
   - Structured logging (JSON logs)
