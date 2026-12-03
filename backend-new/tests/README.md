# Tests
- unit/: isolated business and utility tests
- integration/: adapters, database and HTTP integration tests
- architecture/: dependency direction and module boundary tests
Tests must use isolated fixtures and must never connect to production services or mutate the active backend database.
