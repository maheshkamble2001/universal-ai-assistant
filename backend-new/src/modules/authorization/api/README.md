# Authorization API

All endpoints are mounted below `/api/authorization`. Every endpoint requires a valid authenticated session. All role/permission administration endpoints additionally require the Master Admin identity and role flags; `/menus` is filtered using the authenticated user's permissions.

## Roles

| Method | Path | Purpose |
|---|---|---|
| GET | `/roles` | List roles |
| GET | `/roles/:roleId` | Read role details |
| POST | `/roles` | Create a custom role |
| PATCH | `/roles/:roleId` | Update custom role description |
| DELETE | `/roles/:roleId` | Delete an unused custom role |

## Permissions

| Method | Path | Purpose |
|---|---|---|
| GET | `/permissions` | List permissions |
| POST | `/permissions` | Create a permission key |
| PATCH | `/permissions/:permissionId` | Update permission description |
| DELETE | `/permissions/:permissionId` | Delete a permission and its role mappings |

Permission keys and role names are immutable after creation. Create a replacement key/role and migrate assignments explicitly when a key/name change is required.

## Role assignment

| Method | Path | Purpose |
|---|---|---|
| GET | `/roles/:roleId/permissions` | Read one role's permissions |
| PUT | `/roles/:roleId/permissions` | Replace a role's permission set atomically |
| GET | `/permission-matrix` | Read roles, permissions and role-to-permission IDs |
| PATCH | `/users/:userId/role` | Assign an existing non-system role to a user |

## Safety rules

- System roles `MASTER_ADMIN` (ID 1) and `USER` (ID 2) cannot be renamed, edited or deleted.
- The Master Admin role's permissions cannot be changed, and it cannot be assigned via the user-role endpoint.
- The primary Master Admin user (ID 1) cannot be reassigned.
- A role assigned to one or more users cannot be deleted; reassign those users first.
- Role-permission replacement and deletion cleanup run in Sequelize transactions.
- Errors use HTTP 400 for validation, 403 for protected actions, 404 for missing records, 409 for conflicts/in-use roles, and a generic 500 response for unexpected errors.

## Local verification

From `backend-new`, run:

```bash
node --test tests/unit/modules/authorization/*.test.js
```

The repository/controller tests must pass locally and API integration should be exercised against the configured Neon database before marking runtime verification complete.
