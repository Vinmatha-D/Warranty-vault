export const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";


export const CONTRACT_ABI = [
  "function registerProduct(string productId, string serialNumber, string productName) returns (string)",
  "function registerProductWithDetails(string productId, string serialNumber, string productName, string brand, string imageUrl) returns (string)",
  "function activateWarranty(string productId, address customerAddress, uint256 warrantyMonths) returns (bool)",
  "function transferWarranty(string productId, address newCustomer) returns (bool)",
  "function claimWarranty(string productId) returns (bool)",
  "function getProduct(string productId) view returns (tuple(string productId, string serialNumber, string productName, string brand, string imageUrl, address manufacturer, uint256 registeredAt, bool exists))",
  "function getWarranty(string productId) view returns (tuple(string productId, address retailer, address customer, uint256 activatedAt, uint256 warrantyMonths, uint256 totalDays, bool isActive, bool isClaimed, uint256 claimedAt))",
  "event ProductRegistered(string indexed productId, string serialNumber, string productName, string brand, address indexed manufacturer, uint256 timestamp)",
  "event WarrantyActivated(string indexed productId, address indexed retailer, address indexed customer, uint256 warrantyMonths, uint256 timestamp)",
  "event WarrantyClaimed(string indexed productId, address indexed customer, uint256 timestamp)",
  "event WarrantyTransferred(string indexed productId, address indexed previousOwner, address indexed newOwner, uint256 timestamp)"
];