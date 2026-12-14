import { createFilesystemStorageAdapter } from "./createFilesystemStorageAdapter.js";

/**
 * NAS adapter for a share already mounted by the operating system.
 * Configure the mount path as a dedicated storage directory; SMB/NFS
 * credentials and mount lifecycle belong to the host, not the browser.
 */
export function createNasStorageAdapter({ rootPath, fileSystem } = {}) {
  return createFilesystemStorageAdapter({
    id: "nas-mounted",
    rootPath,
    createRootIfMissing: false,
    ...(fileSystem ? { fileSystem } : {}),
  });
}
