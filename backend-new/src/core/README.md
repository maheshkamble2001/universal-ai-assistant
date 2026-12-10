# Core Foundation
Cross-cutting infrastructure shared by feature modules.
- config: validated runtime configuration
- errors: application errors and centralized HTTP error mapping
- http: request handlers and HTTP helpers
- logging: structured logger interface
- middleware: request context and cross-cutting middleware
- security: CORS and security helpers
- utils: framework-independent utilities
Feature business rules belong in feature modules, not core.
