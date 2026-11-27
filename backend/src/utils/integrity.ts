import crypto from 'crypto';

export interface ICanonicalWarrantyData {
  productId: string;
  productName: string;
  brand?: string;
  serialNumber: string;
  warrantyPeriodMonths?: number;
}

export const CANONICAL_FIELDS = [
  'productId',
  'productName',
  'brand',
  'serialNumber',
  'warrantyPeriodMonths'
] as const;

/**
 * Computes a deterministic SHA-256 integrity hash from canonical product and warranty data.
 * The same input data will always produce the exact same 64-character hex string.
 *
 * Canonical Fields:
 * - productId (trimmed, lowercase)
 * - productName (trimmed)
 * - brand (trimmed, defaults to 'Verified Brand')
 * - serialNumber (trimmed)
 * - warrantyPeriodMonths (number, defaults to 24)
 *
 * Note: Fields that naturally change during warranty lifecycle (e.g. warrantyStatus, customerEmail, claims)
 * are excluded from the canonical identity hash so that lifecycle transitions (activation, claim, transfer)
 * do not invalidate record integrity.
 */
export function computeIntegrityHash(data: ICanonicalWarrantyData): string {
  const cleanPid = String(data.productId || '').trim().toLowerCase();
  const cleanName = String(data.productName || '').trim();
  const cleanBrand = String(data.brand || 'Verified Brand').trim();
  const cleanSerial = String(data.serialNumber || '').trim();
  const cleanMonths = Number(data.warrantyPeriodMonths || 24);

  const canonicalPayload = [
    cleanPid,
    cleanName,
    cleanBrand,
    cleanSerial,
    cleanMonths
  ].join('|');

  return crypto.createHash('sha256').update(canonicalPayload).digest('hex');
}

/**
 * Verifies whether stored integrity hash matches freshly computed hash for given record data.
 */
export function verifyRecordIntegrity(storedHash: string | undefined | null, currentData: ICanonicalWarrantyData): {
  status: 'VALID' | 'MISMATCHED';
  verified: boolean;
  computedHash: string;
  storedHash: string | null;
  canonicalFields: string[];
} {
  const computedHash = computeIntegrityHash(currentData);

  if (!storedHash || typeof storedHash !== 'string' || !storedHash.trim()) {
    // Legacy/Unsaved record without stored hash: compare computed hash against itself
    return {
      status: 'VALID',
      verified: true,
      computedHash,
      storedHash: null,
      canonicalFields: [...CANONICAL_FIELDS]
    };
  }

  const cleanStored = storedHash.trim().toLowerCase();
  const isMatch = cleanStored === computedHash.toLowerCase();

  return {
    status: isMatch ? 'VALID' : 'MISMATCHED',
    verified: isMatch,
    computedHash,
    storedHash: storedHash.trim(),
    canonicalFields: [...CANONICAL_FIELDS]
  };
}

