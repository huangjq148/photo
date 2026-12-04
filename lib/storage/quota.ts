const maxStorageBytes = 9_223_372_036_854_775_807n;

export const storageQuotaUnits = { GiB: 1024n ** 3n, MiB: 1024n ** 2n, B: 1n };

export type StorageQuotaUnit = keyof typeof storageQuotaUnits;

export function parseStorageQuota(amount: string, unit: StorageQuotaUnit = "B") {
  const value = amount.trim();
  if (!/^\d{1,19}$/.test(value)) return null;
  const bytes = BigInt(value) * storageQuotaUnits[unit];
  return bytes <= maxStorageBytes ? bytes : null;
}

export function formatStorageQuotaInput(storageLimit: string): { amount: string; unit: StorageQuotaUnit } {
  const bytes = BigInt(storageLimit);
  const unit = (Object.keys(storageQuotaUnits) as StorageQuotaUnit[])
    .find((candidate) => bytes % storageQuotaUnits[candidate] === 0n) ?? "B";
  return { amount: (bytes / storageQuotaUnits[unit]).toString(), unit };
}
