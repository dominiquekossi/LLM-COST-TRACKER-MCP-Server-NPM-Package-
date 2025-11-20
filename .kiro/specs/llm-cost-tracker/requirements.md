# Requirements Document

## Introduction

The LLM Cost Tracker is a professional NPM package that provides comprehensive cost tracking, budget management, and monitoring capabilities for Large Language Model (LLM) API usage. The system tracks token consumption across multiple providers (OpenAI, Anthropic, etc.), calculates costs in USD, manages budgets with threshold alerts, and exposes both MCP Server actions and REST API endpoints. The package is designed to be extensible with pluggable storage drivers, customizable pricing, and callback-based alerting.

## Glossary

- **Cost Tracker**: The core system component responsible for calculating and recording LLM usage costs
- **Budget Manager**: The component that monitors spending against defined limits and triggers alerts
- **Storage Provider**: A pluggable interface for persisting cost events to different backends
- **Price Registry**: A configurable registry mapping provider/model combinations to token pricing
- **Cost Event**: A recorded instance of LLM usage containing tokens, cost, timestamp, and metadata
- **MCP Server**: Model Context Protocol server exposing actions via HTTP endpoints
- **Threshold**: A percentage-based warning level (e.g., 80%) that triggers alerts before budget limit is reached
- **Provider**: An LLM service provider (e.g., "openai", "anthropic", "google")
- **Namespace**: An isolated budget scope (e.g., per user, per application, per client)

## Requirements

### Requirement 1: Cost Tracking System

**User Story:** As a developer integrating LLM APIs, I want to track the cost of each API call, so that I can monitor and control my spending across different models and providers.

#### Acceptance Criteria

1. WHEN the Cost Tracker receives a tracking request with provider, model, inputTokens, and outputTokens, THE Cost Tracker SHALL calculate the cost in USD based on the Price Registry
2. WHEN the Cost Tracker calculates cost, THE Cost Tracker SHALL return a Cost Event containing id, timestamp, costUSD, inputCost, outputCost, inputTokens, and outputTokens
3. WHEN the Cost Tracker processes a tracking request, THE Cost Tracker SHALL persist the Cost Event to the configured Storage Provider
4. WHEN the Cost Tracker receives invalid input parameters, THE Cost Tracker SHALL reject the request with a descriptive error message
5. WHEN the Cost Tracker is requested to simulate cost without persisting, THE Cost Tracker SHALL return calculated cost data without saving to storage

### Requirement 2: Multi-Provider Support

**User Story:** As a developer using multiple LLM providers, I want to register custom pricing for different models, so that I can accurately track costs across all providers I use.

#### Acceptance Criteria

1. WHEN a new provider and model combination is registered with pricing, THE Price Registry SHALL store the input and output token prices
2. WHEN the Price Registry is queried for a registered model, THE Price Registry SHALL return the configured pricing
3. WHEN the Price Registry is queried for an unregistered model, THE Price Registry SHALL return a default fallback price
4. WHEN existing pricing is overridden for a provider/model, THE Price Registry SHALL use the new pricing for subsequent calculations
5. WHEN token cost is calculated, THE Price Registry SHALL apply the formula: (tokens / 1000) \* pricePerThousandTokens

### Requirement 3: Budget Management

**User Story:** As a product manager, I want to set spending limits with threshold alerts, so that I can prevent unexpected costs and receive warnings before exceeding my budget.

#### Acceptance Criteria

1. WHEN a budget limit is set in USD, THE Budget Manager SHALL store the limit value
2. WHEN spending reaches the configured threshold percentage, THE Budget Manager SHALL invoke the onThreshold callback with current summary
3. WHEN spending exceeds the budget limit, THE Budget Manager SHALL invoke the onExceeded callback with current summary
4. WHEN budget status is requested, THE Budget Manager SHALL return limit, used amount, percentage used, and time until reset
5. WHERE a namespace is specified, THE Budget Manager SHALL track budget independently per namespace
6. WHEN budget reset is triggered, THE Budget Manager SHALL reset the used amount to zero while preserving the limit configuration

### Requirement 4: Pluggable Storage System

**User Story:** As a system architect, I want to use different storage backends for cost events, so that I can choose the persistence layer that fits my infrastructure.

#### Acceptance Criteria

1. THE Storage Provider interface SHALL define methods: save, loadAll, and reset
2. THE Cost Tracker SHALL accept any Storage Provider implementation that conforms to the interface
3. WHEN no Storage Provider is specified, THE Cost Tracker SHALL use InMemoryStorage as the default
4. WHEN a Cost Event is saved, THE Storage Provider SHALL persist the event and return a Promise
5. WHEN all events are loaded, THE Storage Provider SHALL return an array of all persisted Cost Events

### Requirement 5: MCP Server and REST API

**User Story:** As an application developer, I want to interact with the cost tracker via HTTP endpoints, so that I can integrate cost tracking into any application regardless of language or platform.

#### Acceptance Criteria

1. WHEN the MCP Server receives a POST request to /cost.track with provider, model, inputTokens, and outputTokens, THE MCP Server SHALL return the calculated Cost Event with HTTP 200
2. WHEN the MCP Server receives a GET request to /cost.summary, THE MCP Server SHALL return total cost, total tokens, and breakdowns by provider and model
3. WHEN the MCP Server receives a POST request to /cost.reset, THE MCP Server SHALL clear all cost history and return HTTP 200
4. WHEN the MCP Server receives a POST request to /budget.set with a limit value, THE MCP Server SHALL configure the budget limit and return HTTP 200
5. WHEN the MCP Server receives a GET request to /budget.status, THE MCP Server SHALL return limit, used, percentage, and timeUntilReset
6. WHEN the MCP Server receives malformed requests, THE MCP Server SHALL return appropriate HTTP error codes with descriptive messages

### Requirement 6: Testing and Quality

**User Story:** As a package maintainer, I want comprehensive test coverage, so that I can ensure reliability and prevent regressions.

#### Acceptance Criteria

1. THE test suite SHALL verify correct cost calculation for multiple provider/model combinations
2. THE test suite SHALL verify that Cost Events are correctly saved and retrieved from storage
3. THE test suite SHALL verify that cost summary aggregates data correctly by provider and model
4. THE test suite SHALL verify that threshold callbacks are invoked at the correct spending levels
5. THE test suite SHALL verify that exceeded callbacks are invoked when budget limit is surpassed
6. THE test suite SHALL verify that multiple providers can coexist with independent pricing

### Requirement 7: TypeScript and Type Safety

**User Story:** As a TypeScript developer, I want full type definitions and type safety, so that I can catch errors at compile time and have excellent IDE support.

#### Acceptance Criteria

1. THE package SHALL be written entirely in TypeScript with strict type checking enabled
2. THE package SHALL export all public interfaces, types, and classes
3. THE package SHALL include generated type definition files (.d.ts) in the published package
4. WHEN the package is imported, THE consuming application SHALL receive full type inference and autocomplete support
5. THE package SHALL have zero TypeScript compilation errors or warnings

### Requirement 8: Package Distribution

**User Story:** As a developer, I want to install and use the package via npm, so that I can easily integrate it into my projects.

#### Acceptance Criteria

1. THE package SHALL include a package.json with correct metadata, dependencies, and scripts
2. THE package SHALL include a comprehensive README.md with installation, usage examples, and API documentation
3. THE package SHALL compile TypeScript to JavaScript with source maps
4. THE package SHALL define a clear entry point in package.json
5. THE package SHALL include only necessary files in the published package (exclude tests, source TypeScript)
