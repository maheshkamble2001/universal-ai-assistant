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
- Chat attachment uploads now use the central provider manager. The configured
  `STORAGE_DEFAULT_PROVIDER` receives new files; the returned provider reference is used
  by Chat AI to fetch the bytes again before input validation and model execution.
- User-scoped browse/search aggregates files from all registered providers. File references
  carry a provider id and an owner-scoped object key; the API validates the authenticated
  user's `users/{userId}/` prefix before every fetch.
- Storage Manager UI now browses, searches, previews and downloads provider-backed files
  separately from the browser-local folder. Provider health and configured default are visible.
- Chunk assembly happens in a per-user OS temporary directory and is removed after a
  successful completion or explicit cancellation. Expired chunks are cleaned during a
  subsequent upload initialization. The completed file is written only to the selected
  provider.
- NAS requires an OS-level SMB/NFS mount before the backend starts. The application does not
  mount network shares or store NAS login credentials.
- Supabase recursive object listing, object fetch and write-through are connected to the
  provider-backed Chat attachment path. S3-compatible and filesystem/NAS providers use the
  same manager contract.
- Chat AI may return `data.generatedFiles` entries containing `fileName`, `mimeType`, and
  `bytes`, canonical `base64`, or a matching base64 `dataUrl`. The controller stores these
  files in the selected provider under `users/{userId}/ai-generated/{year}/{month}/` and
  replaces inline payloads with owner-scoped file references before returning the response.
  Remote URLs are intentionally not fetched by the backend. Chat UI exposes preview/download.
- Durable user attachment references across conversation reloads remain pending; they require
  an additive nullable column on the existing `messages` table. No schema change is made
  without explicit approval.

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


## Default, optional, fallback and category routing

Only one healthy provider is needed for server-side Chat AI file storage. Other providers are optional. Configure providers with server-side environment variables; credentials and server/NAS paths must never be sent from the browser.

- `STORAGE_DEFAULT_PROVIDER`: preferred default provider ID (for example `server-filesystem` or `supabase-storage`).
- `STORAGE_FALLBACK_PROVIDERS`: comma-separated ordered provider IDs used when the preferred provider fails its health check (for example `supabase-storage,nas-mounted`).
- `STORAGE_CATEGORY_PROVIDER_MAP`: optional JSON object mapping a file category to a provider ID (for example `{"image":"supabase-storage","video":"s3-compatible","document":"server-filesystem" }`).

Routing order is category-specific provider, default provider, then fallback providers. Each candidate is health-checked before an upload begins. If no configured provider is healthy, the API returns `STORAGE_PROVIDER_UNAVAILABLE` (503); it does not silently discard files or attempt to write to an unconfigured location. The selected provider ID is stored in each file reference, so later reads continue to fetch from the original provider.

The browser's Local System Storage folder is separate and remains user-granted browser storage. It is not a server provider and cannot be used as a backend fallback unless the browser explicitly uploads the file bytes to the server.
