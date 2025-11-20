# Implementation Plan

- [x] 1. Initialize project structure and configuration

  - Create package.json with metadata, scripts, and dependencies (express, uuid)
  - Create tsconfig.json with strict TypeScript configuration
  - Create .gitignore for node_modules, dist, and IDE files
  - Set up directory structure: src/, test/, with subdirectories for providers, storage, server
  - _Requirements: 8.1, 8.4, 7.1_

- [x] 2. Implement core interfaces and types

  - [x] 2.1 Create CostEvent interface with all required fields

    - Define TypeScript interface in src/types.ts
    - Include id, timestamp, provider, model, tokens, costs, namespace
    - _Requirements: 1.2, 7.2_

  - [x] 2.2 Create StorageProvider interface

    - Define save, loadAll, and reset methods with Promise return types
    - Add namespace parameter support for filtering
    - _Requirements: 4.1, 7.2_

  - [x] 2.3 Create ModelPricing and related interfaces

    - Define ModelPricing with input/output price fields
    - Create TrackingRequest, CostSummary, BudgetConfig, BudgetStatus interfaces
    - _Requirements: 2.1, 3.1, 7.2_

- [x] 3. Implement PriceRegistry class

  - [x] 3.1 Create PriceRegistry class with Map-based storage

    - Implement constructor with default pricing
    - Create private Map for storing provider:model → pricing mappings
    - _Requirements: 2.1, 2.2_

  - [x] 3.2 Implement register and getPricing methods

    - Write register() to add/update pricing with composite key
    - Write getPricing() with fallback to default pricing
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 3.3 Implement calculateCost method and pre-populate pricing

    - Write calculateCost() using formula: (tokens / 1000) \* pricePerThousand
    - Pre-populate Map with OpenAI, Anthropic, Google model pricing

    - _Requirements: 2.5, 2.1_

  - [x] 3.4 Write unit tests for PriceRegistry

    - Test register, getPricing, calculateCost methods
    - Test fallback pricing for unknown models
    - Test pre-populated models are accessible
    - _Requirements: 6.6, 6.1_

- [x] 4. Implement InMemoryStorage

  - [x] 4.1 Create InMemoryStorage class implementing StorageProvider

    - Implement save() to append events to array
    - Implement loadAll() with optional namespace filtering
    - Implement reset() with optional namespace filtering
    - _Requirements: 4.2, 4.3, 4.4, 4.5_

  - [x] 4.2 Write unit tests for InMemoryStorage

    - Test save and loadAll operations

    - Test namespace filtering
    - Test reset functionality
    - _Requirements: 6.2_

- [x] 5. Implement CostTracker class

  - [x] 5.1 Create CostTracker constructor and validation

    - Accept storage, priceRegistry, and optional budgetManager
    - Create input validation helper for TrackingRequest
    - _Requirements: 1.1, 1.4_

  - [x] 5.2 Implement track() method

    - Validate input parameters
    - Query PriceRegistry for pricing
    - Calculate input/output/total costs
    - Generate UUID and timestamp
    - Create CostEvent object
    - Save to storage
    - Check budget if budgetManager exists
    - Return CostEvent
    - _Requirements: 1.1, 1.2, 1.3_

  - [x] 5.3 Implement simulateCost() method

    - Reuse cost calculation logic without saving
    - Return CostEvent without persisting
    - _Requirements: 1.5_

  - [x] 5.4 Implement getSummary() method

    - Load all events from storage
    - Aggregate by provider and model
    - Calculate totals for cost and tokens
    - Return CostSummary object
    - _Requirements: 5.2_

  - [x] 5.5 Implement reset() method

    - Call storage.reset() with optional namespace
    - _Requirements: 5.3_

  - [x] 5.6 Write unit tests for CostTracker

    - Test cost calculation accuracy
    - Test event persistence
    - Test validation errors
    - Test simulateCost vs track behavior
    - Test summary aggregation
    - _Requirements: 6.1, 6.2, 6.3_

- [x] 6. Implement BudgetManager class

  - [x] 6.1 Create BudgetManager constructor and state

    - Accept storage and BudgetConfig
    - Initialize callback handlers (onThreshold, onExceeded)
    - Track whether callbacks have been fired
    - _Requirements: 3.1_

  - [x] 6.2 Implement checkBudget() method

    - Load all events from storage
    - Sum total cost
    - Calculate percentage used
    - Check threshold and limit
    - Invoke callbacks if conditions met (and not already fired)
    - Return BudgetStatus
    - _Requirements: 3.2, 3.3, 3.4_

  - [x] 6.3 Implement callback registration and status methods

    - Implement onThreshold() and onExceeded() callback setters
    - Implement getStatus() to return current BudgetStatus
    - Implement updateConfig() to modify budget settings
    - Implement reset() to clear usage and reset callback flags
    - _Requirements: 3.4, 3.6_

  - [x] 6.4 Write unit tests for BudgetManager

    - Test threshold callback triggering
    - Test exceeded callback triggering
    - Test callback deduplication (no double-firing)
    - Test status calculation
    - Test reset functionality
    - _Requirements: 6.4, 6.5_

- [x] 7. Implement MCP Server with REST API

  - [x] 7.1 Create MCPServer class with Express setup

    - Create constructor accepting ServerConfig
    - Initialize Express app
    - Set up JSON body parser middleware
    - Set up error handling middleware
    - _Requirements: 5.1_

  - [x] 7.2 Implement POST /cost.track endpoint

    - Validate request body
    - Call costTracker.track()
    - Return CostEvent with HTTP 200
    - Handle errors with appropriate status codes
    - _Requirements: 5.1, 5.6_

  - [x] 7.3 Implement GET /cost.summary endpoint

    - Extract namespace from query parameters
    - Call costTracker.getSummary()
    - Return CostSummary with HTTP 200
    - _Requirements: 5.2_

  - [x] 7.4 Implement POST /cost.reset endpoint

    - Extract namespace from request body
    - Call costTracker.reset()
    - Return success response
    - _Requirements: 5.3_

  - [x] 7.5 Implement POST /budget.set endpoint

    - Validate request body (limitUSD, thresholdPercent)
    - Call budgetManager.updateConfig()
    - Return success response
    - _Requirements: 5.4_

  - [x] 7.6 Implement GET /budget.status endpoint

    - Extract namespace from query parameters
    - Call budgetManager.getStatus()
    - Return BudgetStatus with HTTP 200
    - _Requirements: 5.5_

  - [x] 7.7 Implement start() and stop() methods

    - Create start() to begin listening on configured port
    - Create stop() to gracefully shutdown server
    - Add error handling for port conflicts
    - _Requirements: 5.1_

  - [x] 7.8 Write integration tests for MCP Server

    - Test all endpoints with valid requests
    - Test error responses for invalid requests
    - Test server start and stop
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [x] 8. Create package entry point and exports

  - [x] 8.1 Create src/index.ts with all exports

    - Export CostTracker, PriceRegistry, BudgetManager, MCPServer classes
    - Export all interfaces and types
    - Export InMemoryStorage
    - _Requirements: 7.2, 8.4_

  - [x] 8.2 Add build script and verify compilation

    - Add "build" script to package.json: "tsc"
    - Run build to generate dist/ with .js and .d.ts files
    - Verify no TypeScript errors
    - _Requirements: 7.5, 8.3_

- [x] 9. Create comprehensive README documentation

  - Write installation instructions
  - Add quick start examples for library usage
  - Add quick start examples for microservice usage
  - Document all public APIs with TypeScript signatures
  - Add examples for custom pricing registration
  - Add examples for budget callbacks
  - Document environment variables
  - Add troubleshooting section
  - _Requirements: 8.2_

- [x] 10. Add example usage files

  - Create examples/library-usage.ts showing embedded usage
  - Create examples/microservice.ts showing server usage
  - Create examples/custom-pricing.ts showing pricing customization
  - Create examples/budget-alerts.ts showing callback usage
  - _Requirements: 8.2_

- [x] 11. Run full test suite and verify coverage

  - Execute all tests with vitest
  - Generate coverage report
  - Verify 90%+ coverage achieved
  - Fix any failing tests
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

- [x] 12. Final package preparation

  - Add "files" field to package.json to include only dist/, README.md, LICENSE
  - Add "prepublishOnly" script to run build and tests
  - Verify package.json has correct entry points
  - Create LICENSE file (MIT recommended)
  - _Requirements: 8.5_
