# Universal AI Assistant + Master Admin Panel

## 1. Project Overview

**Goal:** ChatGPT सारखा Universal AI Assistant तयार करणे, ज्यामध्ये independent user workspaces, configurable AI features आणि Master Admin panel असेल.

## 2. Technology Stack

- Frontend: React + Vite + JavaScript
- Backend: Node.js + Express
- Initial database: SQLite
- Future database: PostgreSQL, गरज पडल्यास
- AI integration: Common provider interface for external AI APIs
- Future capabilities: RAG, voice assistant, authorized tools and browser automation

## 3. Core Requirements

### User
- स्वतःचा workspace आणि AI preferences वापरू शकेल.
- Authorized AI features configure करू शकेल.
- स्वतःच्या conversations आणि permitted documents वापरू शकेल.
- उपलब्ध नसलेल्या feature साठी Admin request करू शकेल.
- Protected source code, secrets, permissions किंवा production deployment थेट बदलू शकणार नाही.

### Master Admin
- Users, roles आणि permissions manage करेल.
- AI providers, models आणि feature settings manage करेल.
- Resource approvals आणि feature requests review करेल.
- AI-generated changes चे test reports तपासेल.
- Authorized production deployment approve करेल.

## 4. Security Rules

- Backend वर प्रत्येक protected API साठी authorization enforce करणे.
- प्रत्येक workspace चा data वेगळा ठेवणे.
- API keys आणि secrets frontend मध्ये ठेवायचे नाहीत.
- AI-generated code isolated sandbox मध्ये test करणे.
- Production मध्ये code थेट execute करू नये.
- Code/configuration/deployment changes साठी आवश्यक approval घ्यावी.
- Audit logs मध्ये secrets redact करणे.
- Unauthorized access किंवा permission restrictions bypass करू नये.
- Deployment साठी monitoring आणि rollback plan ठेवणे.

## 5. Resource Management

Resource types:
- Knowledge documents: PDF, DOCX, manuals
- Technology resources: official documentation, APIs, SDKs, npm packages
- AI resources: providers and models
- Execution resources: sandbox and test runners

Workflow:
Discovery -> Metadata -> Validation -> Security/license checks -> Approval where required -> Registry -> Controlled use.

Executable resources आणि knowledge documents स्वतंत्रपणे हाताळ


## Architecture Decision Record

### Version V1.2 — Single Master Admin

**Status:** Accepted  
**Decision date:** 2026-10-22

**Decision:** The system will have exactly one active Master Admin account. Sub-admin accounts are not included in the initial architecture.

**Master Admin responsibilities:**
- Manage users and workspaces.
- Configure AI providers and models.
- Manage feature availability and permissions.
- Review feature, technology, and access requests.
- Approve trusted resources and protected system changes.
- Review audit logs, deployments, and system configuration.

**User restrictions:**
- Users can configure only permitted AI features and preferences.
- Users cannot directly change protected application code, secrets, roles, permissions, or production deployments.
- Users can submit requests for new features, technologies, and access.
- Requests require the appropriate approval before protected changes are applied.

**Security requirements:**
- Enforce authorization on the backend for every protected operation.
- Never trust role information supplied by the frontend.
- Store passwords securely using a suitable password-hashing algorithm.
- Never expose provider API keys or other secrets to the frontend.
- Establish the initial Master Admin through a secure, controlled bootstrap process.
- Record sensitive administrative actions in audit logs.
- Require validation and testing before protected changes are deployed.

**Database design implications:**
- Users and roles will be stored separately from workspace membership.
- The initial role set will include `MASTER_ADMIN` and `USER`.
- The application must prevent unauthorized creation or promotion of Master Admin accounts.
- Database constraints and backend authorization must work together to protect administrative access.

**Deferred decisions:**
- Public registration versus invitation-only registration.
- Secure initial Master Admin bootstrap procedure.
- Docker-based isolated execution for AI-generated code.
- AI provider selection and free-tier limits.

**Next implementation step:**
Review `.gitignore`, verify the project structure, and design the initial SQLite schema before creating database tables.

### Decision history
- V1.0 — Initial project plan.
- V1.1 — Project versioning and progress tracking.
- V1.2 — Single Master Admin architecture decision.
