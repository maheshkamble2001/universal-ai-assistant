# My Node Backend

Independent Express + Sequelize starter (Node.js 20.6+, JavaScript ES modules).

## Setup (PowerShell)
```powershell
cd my-node-backend
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```
Paste the generated value into `JWT_SECRET` in `.env`, then:
```powershell
npm install
npm run dev
```
Health check: `GET http://localhost:5001/health`.

## Auth API
- `POST /api/v1/auth/register`: { "name":"Example", "email":"person@example.com", "password":"StrongPass123" }
- `POST /api/v1/auth/login`: { "email":"person@example.com", "password":"StrongPass123" }
- `GET /api/v1/auth/me`: send `Authorization: Bearer <token>`.

## Database
DB_DIALECT supports mysql, mariadb, postgres, sqlite and mssql. SQLite is the default. Set connection variables in your private .env file. The server authenticates the connection only; it does not run sync or migrations automatically.

Never commit .env or share JWT_SECRET. This starter does not import or modify the repository's existing backend/database.
