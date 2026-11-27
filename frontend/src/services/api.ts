const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3000';

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('siwe_token');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function requestSiweNonce(walletAddress: string, chainId: number) {
  const response = await fetch(`${API_BASE_URL}/api/auth/nonce`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ walletAddress, chainId }),
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || 'Failed to request authentication nonce');
  }
  return response.json();
}

export async function verifySiweSignature(message: string, signature: string) {
  const response = await fetch(`${API_BASE_URL}/api/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ message, signature }),
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || 'Signature verification failed');
  }
  return response.json();
}

export async function logoutSiwe() {
  localStorage.removeItem('siwe_token');
  try {
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch (e) {
    // Ignore network errors on logout
  }
}

export async function getSiweSession() {
  const token = localStorage.getItem('siwe_token');
  if (!token) return null;
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: getAuthHeaders(),
      credentials: 'include',
    });
    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}

export async function fetchCustomerWarranties(email: string) {
  const response = await fetch(`${API_BASE_URL}/api/my-warranties?email=${encodeURIComponent(email)}`, {
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch warranties: ${response.statusText}`);
  }
  return response.json();
}

export async function verifyProductById(productId: string) {
  const response = await fetch(`${API_BASE_URL}/api/product/${encodeURIComponent(productId)}`);
  if (!response.ok) {
    throw new Error(`Product not found: ${response.statusText}`);
  }
  return response.json();
}

export async function fetchProductQrCode(productId: string, mode: 'certificate' | 'json' | 'url' = 'certificate') {
  const response = await fetch(`${API_BASE_URL}/api/verify/product/${encodeURIComponent(productId)}/qr?mode=${mode}`);
  if (!response.ok) {
    throw new Error(`Failed to generate QR code`);
  }
  return response.json();
}

export async function fetchAdminStats() {
  const response = await fetch(`${API_BASE_URL}/api/chain`, {
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch admin stats`);
  }
  return response.json();
}
