/**
 * Input sanitization and normalization utility functions for WarrantyVault.
 */

export function isValidProductId(id: string): boolean {
  if (!id || typeof id !== 'string') return false;
  return /^[A-Za-z0-9\-_\.]+$/.test(id) && id.length <= 100;
}

export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function sanitizeString(str: string, maxLen = 200): string {
  if (!str || typeof str !== 'string') return '';
  return str.slice(0, maxLen).replace(/<[^>]*>/g, '').trim();
}

export function maskEmail(emailStr?: string): string {
  if (!emailStr || emailStr === 'Unassigned' || emailStr.toLowerCase().includes('unassigned')) {
    return 'Unassigned';
  }
  const trimmed = emailStr.trim();
  const parts = trimmed.split('@');
  if (parts.length !== 2) return 'Verified Customer';
  const [name, domain] = parts;
  if (name.length <= 2) return `${name[0]}***@${domain}`;
  return `${name[0]}***${name[name.length - 1]}@${domain}`;
}

/**
 * Validate EVM Transaction Hash (66 characters, 0x prefix + 64 hex characters)
 */
export function isValidTxHash(hash: string | undefined | null): boolean {
  if (!hash || typeof hash !== 'string') return false;
  return /^0x[a-fA-F0-9]{64}$/.test(hash.trim());
}

/**
 * Generate Sepolia Etherscan Transaction URL safely
 */
export function getSepoliaEtherscanTxUrl(txHash: string | undefined | null): string | null {
  if (!isValidTxHash(txHash)) return null;
  return `https://sepolia.etherscan.io/tx/${txHash!.trim()}`;
}

/**
 * Generate Sepolia Etherscan Contract or Address URL safely
 */
export function getSepoliaEtherscanAddressUrl(address: string | undefined | null): string {
  if (!address || typeof address !== 'string' || !/^0x[a-fA-F0-9]{40}$/.test(address.trim())) {
    return 'https://sepolia.etherscan.io';
  }
  return `https://sepolia.etherscan.io/address/${address.trim()}`;
}

