import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';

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


export class BlockchainService {
  private static provider: ethers.JsonRpcProvider | null = null;
  private static wallet: ethers.Wallet | null = null;
  private static contract: ethers.Contract | null = null;
  private static isConnected = false;

  public static getContractDetails() {
    let address = process.env.CONTRACT_ADDRESS || "0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F";
    try {
      const targetTs = path.join(__dirname, '..', '..', '..', 'frontend', 'src', 'contract.ts');
      if (fs.existsSync(targetTs)) {
        const content = fs.readFileSync(targetTs, 'utf8');
        const match = content.match(/CONTRACT_ADDRESS\s*=\s*["'](0x[a-fA-F0-9]{40})["']/);
        if (match && match[1]) address = match[1];
      }
    } catch (e: any) {
      console.warn('Could not read contract address from frontend:', e.message);
    }
    return { address, abi: CONTRACT_ABI };
  }

  public static async initSync(): Promise<boolean> {
    if (this.isConnected) return true;

    const rpcUrl = process.env.SEPOLIA_RPC_URL || process.env.HARDHAT_RPC_URL || "https://rpc.sepolia.org";
    const chainId = parseInt(process.env.CHAIN_ID || "11155111", 10);

    // Require PRIVATE_KEY from environment for writing to blockchain
    const privateKey = process.env.PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY;
    if (!privateKey) {
      console.warn('⚠️ BlockchainService: PRIVATE_KEY is not configured in environment. Write operations will be disabled.');
      if (process.env.NODE_ENV === 'production') {
        console.error('❌ FATAL: PRIVATE_KEY is required in production.');
        return false;
      }
    }

    const { address, abi } = this.getContractDetails();

    try {
      const tempProvider = new ethers.JsonRpcProvider(rpcUrl, chainId, { staticNetwork: true });
      const blockNum = await Promise.race([
        tempProvider.getBlockNumber(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("RPC Timeout")), 2500))
      ]);

      this.provider = tempProvider;
      this.wallet = privateKey ? new ethers.Wallet(privateKey, this.provider) : null;
      this.contract = new ethers.Contract(address, abi, this.provider);
      this.isConnected = true;

      console.log(`⚡ Blockchain Service connected to RPC (${rpcUrl}) - Block #${blockNum}`);
      console.log(`📜 Event Listener active for Contract: ${address}`);
      return true;
    } catch (err: any) {
      console.warn(`ℹ️ Blockchain Service RPC (${rpcUrl}) offline. Operating in local mode.`);
      this.isConnected = false;
      return false;
    }
  }

  public static async broadcastTransaction(methodName: string, ...args: any[]): Promise<boolean> {
    if (!this.contract) {
      console.warn(`⚠️ Smart Contract call '${methodName}' skipped: Contract not connected.`);
      return false;
    }
    if (!this.wallet) {
      console.error(`❌ Configuration Error: Cannot broadcast transaction '${methodName}'. PRIVATE_KEY environment variable is missing.`);
      return false;
    }
    try {
      const contractWithSigner = this.contract.connect(this.wallet);
      if (typeof (contractWithSigner as any)[methodName] === 'function') {
        const tx = await (contractWithSigner as any)[methodName](...args);
        console.log(`🚀 Broadcasted '${methodName}' to Smart Contract (Tx: ${tx.hash})`);
        await tx.wait();
        return true;
      }
    } catch (err: any) {
      console.warn(`⚠️ Smart Contract call '${methodName}' failed:`, err.message);
    }
    return false;
  }
}
