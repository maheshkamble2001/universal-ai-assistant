# Feature Modules
Each feature owns its API, application, domain, and infrastructure layers.
```
<feature>/
  api/             # routes, controllers, request/response schemas
  application/     # use cases and orchestration
  domain/          # entities, value objects, policies, repository ports
  infrastructure/  # database, provider, queue and external adapters
```
Dependencies point inward: API -> application -> domain. Infrastructure implements ports and is wired in the composition root. Modules must not import another module's private files.
