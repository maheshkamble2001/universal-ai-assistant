# Storage provider architecture

All Chat AI file operations should use the provider-neutral `createStorageProviderManager`
contract. Feature modules must not implement their own filesystem, cloud, or NAS transport.

## Adapter contract

Every adapter has a stable `id`, a `type`, optional capabilities, and these methods:

- `put({ key, body, contentType, metadata })`
- `get({ key })` -> provider-neutral file body and metadata
- `list({ prefix, cursor, limit })`
- `delete({ key })`
- `health()`

The manager exposes registration, explicit provider selection, store, fetch, list, delete,
and independent health reporting. Provider credentials and native paths remain inside
adapters and must never be returned to browser clients.

## Planned adapter mapping

- `server-filesystem`: current configured server directory.
- `nas-mounted`: a dedicated NAS share mounted by the host OS (SMB/NFS); it uses the
  filesystem adapter but must be configured with a dedicated non-root directory.
- `s3-compatible`: S3 API-compatible object storage, including Amazon S3, Cloudflare R2,
  and MinIO. Credentials stay server-side.
- `supabase-storage`: Supabase Storage REST adapter with server-side service credentials.
- `local-browser`: remains a browser-only adapter because a backend process cannot read
  a user's local folder. Browser file handles are never sent to the backend.

Cloud/NAS adapters are registered only when their implementation and required credentials
are present. An absent adapter is unavailable; no fake success or implicit fallback is allowed.

## Security and rollout

- Use opaque provider keys, not absolute paths, in API responses.
- Scope every key by authenticated user or workspace.
- Keep credentials in server environment/secret storage; never expose them to frontend config.
- Validate object keys and enforce provider-side ownership prefixes.
- Keep existing server and browser local storage behavior while adapters are integrated.
- No database schema or migration is required for this adapter foundation.

## Runtime configuration

Set these only in the backend environment (never in frontend `VITE_*` variables):

| Variable | Purpose |
| --- | --- |
| `SERVER_STORAGE_ROOT` | Dedicated server filesystem root. |
| `NAS_STORAGE_ROOT` | Host-mounted SMB/NFS directory. The operating system owns the mount and credentials. |
| `STORAGE_DEFAULT_PROVIDER` | Explicit provider id, for example `server-filesystem`, `nas-mounted`, `supabase-storage`, or `s3-compatible`. |
| `SUPABASE_STORAGE_URL` | Supabase project HTTPS URL. |
| `SUPABASE_STORAGE_BUCKET` | Existing Storage bucket name. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only service role secret. |
| `S3_ENDPOINT` | Optional S3-compatible endpoint (R2 / MinIO / other). |
| `S3_REGION` | S3 region; defaults to `auto`. |
| `S3_BUCKET` | Existing bucket name. |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Server-only S3 credentials. |
| `S3_FORCE_PATH_STYLE` | Set `true` for compatible endpoints that require path-style addressing. |

The authenticated `GET /api/storage/providers` endpoint returns configured provider ids,
capabilities, selected default id and health status only. It never returns secrets or native
paths. The Storage Manager UI displays this status as a read-only panel.

## Integration status and limitations

- Local browser storage is controlled by the browser's granted directory handle. It is not
  reachable by the backend process and is not a server provider.
- Server filesystem uploads and per-user browse/fetch remain available through the existing
  user-scoped Storage API and are used by the current Chat attachment flow.
- NAS requires an OS-level SMB/NFS mount before the backend starts. The application does not
  mount network shares or store NAS login credentials.
- Supabase and S3-compatible adapters are now configurable and health-checked through the
  central provider manager. The current legacy chunk-upload endpoints and Chat attachment
  resolver still use the server filesystem root; cloud/NAS write-through for those endpoints
  is a separate integration step and must not be represented as active merely because an
  adapter reports healthy.
- AI-generated file persistence and durable chat attachment metadata are not enabled yet.
  The latter requires an additive column on the existing messages table; no schema change is
  made without explicit approval.

## Physical storage mapping

- External HDD / SSD / USB: select it as the browser-local folder, or mount it on the
  backend host and configure `SERVER_STORAGE_ROOT` to its dedicated directory.
- SAN volumes: mount the block volume on the backend host first, then use the server
  filesystem adapter. The application does not format disks or manage SAN zoning.
- SMB / NFS NAS: mount the share through the host OS and configure `NAS_STORAGE_ROOT`.
  The NAS adapter refuses to create a missing mount-point directory, preventing a
  misconfigured mount from silently writing to the host's local disk.
- Local browser folders: remain a separate browser-controlled adapter; the backend
  cannot access a browser-selected path directly.

These are location / transport choices, not separate per-feature storage implementations.
Chat attachments must use the central Storage API rather than adding new filesystem code
inside individual input-type handlers.
