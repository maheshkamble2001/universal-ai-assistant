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