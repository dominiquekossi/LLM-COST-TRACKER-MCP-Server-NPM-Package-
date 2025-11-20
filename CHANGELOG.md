# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2024-11-20

### Added

- Initial release of LLM Cost Tracker
- Core cost tracking functionality for LLM API calls
- Support for multiple providers:
  - OpenAI (GPT-4, GPT-4 Turbo, GPT-3.5 Turbo)
  - Anthropic (Claude 3 Opus, Sonnet, Haiku)
  - Google (Gemini Pro, Gemini Pro Vision)
- Budget management system with configurable limits
- Threshold alerts with customizable callbacks
- Budget exceeded notifications
- In-memory storage implementation
- Custom pricing registry for model pricing
- Ability to override default pricing
- Namespace support for multi-tenant applications
- Cost simulation without persistence
- Comprehensive cost summaries:
  - Aggregation by provider
  - Aggregation by model
  - Total cost and token tracking
- MCP Server (REST API) with endpoints:
  - POST /cost.track - Track new costs
  - GET /cost.summary - Get cost summaries
  - GET /budget.status - Get budget status
  - POST /budget.set - Update budget configuration
  - POST /cost.reset - Reset tracking data
- Full TypeScript support with type definitions
- Comprehensive test suite with 92%+ coverage
- End-to-end integration tests
- Detailed documentation and examples

### Features

- Zero-configuration setup with sensible defaults
- Extensible storage provider interface
- Validation for all input parameters
- Error handling with descriptive messages
- Automatic budget checking on cost tracking
- Support for daily, weekly, monthly, and manual budget resets
- Detailed cost breakdowns by input/output tokens
- UUID generation for cost events
- Timestamp tracking for all events

### Documentation

- Complete README with usage examples
- API reference documentation
- Type definitions and interfaces
- Example implementations:
  - Basic library usage
  - Budget alerts setup
  - Custom pricing configuration
  - Microservice deployment

[1.0.0]: https://github.com/kossidom/llm-cost-tracker/releases/tag/v1.0.0
