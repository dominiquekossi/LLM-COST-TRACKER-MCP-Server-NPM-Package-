# LLM Cost Tracker - Examples

This directory contains example usage files demonstrating different ways to use the LLM Cost Tracker package.

## Examples

### 1. Library Usage (`library-usage.ts`)

Demonstrates how to use the cost tracker as an embedded library in your application.

**Features shown:**

- Basic cost tracking for different providers (OpenAI, Anthropic, Google)
- Cost simulation without persistence
- Getting cost summaries and breakdowns
- Budget status checking
- Namespace-based tracking for multi-tenant applications
- Resetting tracking data

**Run:**

```bash
npx tsx examples/library-usage.ts
```

### 2. Microservice (`microservice.ts`)

Shows how to run the cost tracker as a standalone HTTP microservice.

**Features shown:**

- Setting up an MCP Server with REST API endpoints
- Configuring budget callbacks for alerts
- Graceful shutdown handling
- Example curl commands for all endpoints

**Run:**

```bash
npx tsx examples/microservice.ts
```

Then in another terminal, test the endpoints:

```bash
# Track usage
curl -X POST http://localhost:3000/cost.track \
  -H "Content-Type: application/json" \
  -d '{"provider":"openai","model":"gpt-4o","inputTokens":1000,"outputTokens":500}'

# Get summary
curl http://localhost:3000/cost.summary

# Get budget status
curl http://localhost:3000/budget.status
```

### 3. Custom Pricing (`custom-pricing.ts`)

Demonstrates how to register custom pricing for models and providers.

**Features shown:**

- Using default pricing for known models
- Registering custom pricing for new models
- Adding custom/proprietary providers
- Overriding existing pricing (e.g., negotiated rates)
- Handling unknown models with fallback pricing
- Bulk registration of multiple models
- Cost comparison across providers

**Run:**

```bash
npx tsx examples/custom-pricing.ts
```

### 4. Budget Alerts (`budget-alerts.ts`)

Shows how to set up budget limits with threshold alerts and callbacks.

**Features shown:**

- Configuring budget limits and thresholds
- Setting up threshold warning callbacks
- Setting up exceeded limit callbacks
- Simulating API usage that triggers alerts
- Updating budget configuration dynamically
- Resetting budgets
- Namespace-based budgets for multi-tenant scenarios

**Run:**

```bash
npx tsx examples/budget-alerts.ts
```

## Prerequisites

Make sure you have the dependencies installed:

```bash
npm install
```

## Notes

- These examples use relative imports (`../src/index`) for development purposes
- When using the published package, import from `"llm-cost-tracker"` instead
- The examples use `InMemoryStorage` which doesn't persist data between runs
- For production use, consider implementing a persistent storage provider (JSON, SQLite, Redis, etc.)

## Environment Variables

For the microservice example, you can configure:

```bash
PORT=3000        # Server port (default: 3000)
HOST=0.0.0.0     # Server host (default: 0.0.0.0)
```

## Next Steps

After reviewing these examples:

1. Choose the integration approach that fits your needs (library vs microservice)
2. Implement a persistent storage provider if needed
3. Configure pricing for your specific models
4. Set up budget alerts and monitoring
5. Integrate with your existing infrastructure (logging, monitoring, alerting)
