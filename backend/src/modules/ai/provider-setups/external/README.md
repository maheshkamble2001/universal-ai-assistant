# External AI Provider Setups

This directory is reserved for setup discovery and validation modules for externally hosted AI providers.

## Scope

- Detect provider SDK/package availability and environment configuration.
- Validate provider endpoint configuration without exposing secrets.
- Report setup status separately from live API connectivity.
- Keep provider-specific checks isolated so new external providers can be added independently.

## Security

- Never log or return API keys, tokens, or other secrets.
- Require HTTPS for external provider endpoints.
- Reject localhost, loopback, private, and otherwise disallowed network destinations for external providers.
- Do not make live provider requests during a scan unless an explicit test action is requested.

Provider-specific setup modules will be added here in separate subdirectories.
