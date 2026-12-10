const sumKnown = (rows, key) => {
  const known = rows.filter((row) => Number.isFinite(row[key]));
  return {
    bytes: known.reduce((total, row) => total + row[key], 0),
    knownCount: known.length,
    unknownCount: rows.length - known.length,
  };
};

export function getStorageOverview(db) {
  const providers = db.prepare(`
    SELECT id, provider_key AS providerKey, display_name AS displayName,
           storage_kind AS storageKind, connection_status AS connectionStatus,
           is_enabled AS isEnabled, quota_bytes AS quotaBytes,
           used_bytes AS usedBytes, quota_source AS quotaSource,
           usage_source AS usageSource, last_checked_at AS lastCheckedAt
    FROM storage_provider_accounts
    ORDER BY display_name COLLATE NOCASE ASC
  `).all().map((row) => ({
    ...row,
    isEnabled: Boolean(row.isEnabled),
    quotaBytes: row.quotaBytes === null ? null : Number(row.quotaBytes),
    usedBytes: row.usedBytes === null ? null : Number(row.usedBytes),
    availableBytes: row.quotaBytes === null || row.usedBytes === null
      ? null
      : Math.max(0, Number(row.quotaBytes) - Number(row.usedBytes)),
  }));

  const allocations = db.prepare(`
    SELECT resource_type AS resourceType, scope_type AS scopeType,
           scope_key AS scopeKey, COUNT(*) AS bucketCount,
           SUM(CASE WHEN allocated_bytes IS NOT NULL THEN allocated_bytes ELSE 0 END) AS allocatedBytes,
           SUM(CASE WHEN used_bytes IS NOT NULL THEN used_bytes ELSE 0 END) AS usedBytes,
           SUM(CASE WHEN allocated_bytes IS NULL THEN 1 ELSE 0 END) AS unknownAllocationCount,
           SUM(CASE WHEN used_bytes IS NULL THEN 1 ELSE 0 END) AS unknownUsageCount
    FROM storage_allocation_buckets
    WHERE is_enabled = 1
    GROUP BY resource_type, scope_type, scope_key
    ORDER BY resource_type, scope_type, scope_key
  `).all().map((row) => ({
    ...row,
    bucketCount: Number(row.bucketCount),
    allocatedBytes: Number(row.allocatedBytes),
    usedBytes: Number(row.usedBytes),
    unknownAllocationCount: Number(row.unknownAllocationCount),
    unknownUsageCount: Number(row.unknownUsageCount),
  }));

  const enabledProviders = providers.filter((provider) => provider.isEnabled);
  const capacity = sumKnown(enabledProviders, "quotaBytes");
  const usage = sumKnown(enabledProviders, "usedBytes");
  const totalAvailable = enabledProviders.every((provider) =>
    provider.quotaBytes !== null && provider.usedBytes !== null
  ) ? Math.max(0, capacity.bytes - usage.bytes) : null;

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      providerCount: providers.length,
      enabledProviderCount: enabledProviders.length,
      totalCapacityBytes: capacity.unknownCount === 0 ? capacity.bytes : null,
      totalUsedBytes: usage.unknownCount === 0 ? usage.bytes : null,
      totalAvailableBytes: totalAvailable,
      capacityKnownProviders: capacity.knownCount,
      capacityUnknownProviders: capacity.unknownCount,
      usageKnownProviders: usage.knownCount,
      usageUnknownProviders: usage.unknownCount,
      aggregationNote: "Provider totals are sums of enabled provider accounts. Shared or model allocations are reported separately and are not added again.",
    },
    providers,
    allocations,
  };
}

export default getStorageOverview;
