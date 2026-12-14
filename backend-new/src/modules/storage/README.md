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
