export const CONTRACT_ADDRESS = "0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F";

export const CONTRACT_ABI = [
  "function registerProduct(string productId, string serialNumber, string productName) returns (string)",
  "function registerProductWithDetails(string productId, string productName, string serialNumber, string customerEmail, address manufacturerAddress) returns (string)",
  "function activateWarranty(string productId, string customerEmail, uint256 warrantyMonths) returns (bool)",
  "function transferWarranty(string productId, string newCustomerEmail) returns (bool)",
  "function claimWarranty(string productId) returns (bool)",
  "function getProduct(string productId) view returns (tuple(string productId, string serialNumber, string productName, string brand, string imageUrl, address manufacturer, uint256 registeredAt, bool exists))",
  "function getWarranty(string productId) view returns (tuple(string productId, string productName, string serialNumber, string customerEmail, address manufacturerAddress, uint256 registeredAt, bool isClaimed, uint256 claimedAt, bool exists))",
  "function getAllWarranties() view returns (tuple(string productId, string productName, string serialNumber, string customerEmail, address manufacturerAddress, uint256 registeredAt, bool isClaimed, uint256 claimedAt, bool exists)[])",
  "event ProductRegistered(string indexed productId, string serialNumber, string productName, string brand, address indexed manufacturer, uint256 timestamp)",
  "event WarrantyRegistered(string indexed productId, string productName, string serialNumber, string customerEmail, address indexed manufacturerAddress, uint256 timestamp)",
  "event WarrantyActivated(string indexed productId, address indexed retailer, string customerEmail, uint256 warrantyMonths, uint256 timestamp)",
  "event WarrantyClaimed(string indexed productId, string customerEmail, uint256 timestamp)",
  "event WarrantyTransferred(string indexed productId, string previousCustomerEmail, string newCustomerEmail, uint256 timestamp)"
];

export const PUBLIC_WARRANTY_BASE_URL = (import.meta.env.VITE_PUBLIC_WARRANTY_URL || "https://warrantyvault.io").replace(/\/$/, "");

export const getPublicProductUrl = (productId: string): string => {
  const baseUrl = (import.meta.env.VITE_PUBLIC_WARRANTY_URL || "https://warrantyvault.io").replace(/\/$/, "");
  return `${baseUrl}/product/${encodeURIComponent(productId)}`;
};
