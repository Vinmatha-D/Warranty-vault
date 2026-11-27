import os
from docx.shared import Inches, Pt
from report_builder.helpers import (
    style_heading_chapter, style_heading_1, style_heading_2, style_heading_3,
    add_body_p, add_bullet_p, add_figure, add_code_block, add_styled_table
)

def add_chapter_4(doc):
    style_heading_chapter(doc, "CHAPTER 4 – IMPLEMENTATION")

    add_body_p(
        doc,
        "This chapter outlines the engineering standards, system implementation architecture, core smart contract and backend "
        "algorithms, network configurations, and empirical application screenshots representing the operational WarrantyVault platform."
    )

    style_heading_1(doc, "4.1 CODING STANDARDS")
    add_body_p(
        doc,
        "Strict engineering standards were enforced across all repository tiers to ensure modularity, auditability, and "
        "adherence to clean architecture principles:"
    )
    add_bullet_p(
        doc,
        "• Indentation & Formatting:",
        "4 spaces in Solidity smart contracts and 2 spaces in TypeScript/JavaScript files; hard tabs strictly avoided to maintain consistent visual presentation across cross-platform environments."
    )
    add_bullet_p(
        doc,
        "• Naming Conventions:",
        "camelCase for local variables and service functions; PascalCase for contracts, React components, and Mongoose models; UPPER_CASE for immutable constants and cryptographic role definitions."
    )
    add_bullet_p(
        doc,
        "• NatSpec & JSDoc Documentation:",
        "Complete Ethereum Natural Specification Format (NatSpec) tags (@title, @notice, @param, @return) across smart contract methods and JSDoc blocks for backend services."
    )
    add_bullet_p(
        doc,
        "• Boundary Guards & Defenses:",
        "Explicit Solidity require() statements with descriptive revert strings, nonReentrant modifiers on state-modifying routines, and Zod runtime schema guards on all API request bodies."
    )
    add_bullet_p(
        doc,
        "• Single Responsibility & Separation of Concerns:",
        "Strict isolation between HTTP controllers, business logic services, cryptographic helpers, and database models across modular directory boundaries."
    )

    style_heading_1(doc, "4.2 IMPLEMENTATION ARCHITECTURE")
    add_body_p(
        doc,
        "The system implementation decouples public read paths from authenticated write paths. Read-only verification "
        "queries bypass transaction gas costs by executing direct JSON-RPC eth_call view methods against the Sepolia "
        "blockchain while simultaneously querying indexed MongoDB Atlas collections. State-modifying operations (product "
        "registration, warranty activation, claim filing, and ownership transfer) are guarded by JWT role verification, "
        "validated against Zod schemas, persisted to MongoDB Atlas, and broadcasted to the WarrantyManager.sol contract "
        "via Ethers.js."
    )

    style_heading_1(doc, "4.3 CODING DETAILS")
    add_body_p(
        doc,
        "The following sections present the core implementation code representing the smart contract primitives, "
        "cryptographic canonical hashing pipelines, verification controllers, and QR code generation services."
    )

    style_heading_2(doc, "Solidity Smart Contract Core Primitives (WarrantyManager.sol):")
    code_sol = """// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title WarrantyManager
 * @notice Manages product registration, warranty activation, claims, and transfers
 *         with role-based access control and PII protection.
 */
contract WarrantyManager {
    address public owner;
    mapping(address => bool) public manufacturers;
    mapping(address => bool) public retailers;
    bool private _locked;

    modifier onlyOwner() { require(msg.sender == owner, "Only owner can call this function"); _; }
    modifier onlyManufacturer() { require(manufacturers[msg.sender] || msg.sender == owner, "Only authorized manufacturers"); _; }
    modifier onlyRetailer() { require(retailers[msg.sender] || msg.sender == owner, "Only authorized retailers"); _; }
    modifier nonReentrant() { require(!_locked, "Reentrant call"); _locked = true; _; _locked = false; }

    struct Product {
        string productId;
        string serialNumber;
        string productName;
        string brand;
        string imageUrl;
        address manufacturer;
        uint256 registeredAt;
        bool exists;
    }

    struct Warranty {
        string productId;
        string productName;
        string serialNumber;
        bytes32 customerEmailHash; // PII Protection: Keccak-256 hash
        address manufacturerAddress;
        uint256 registeredAt;
        bool isClaimed;
        uint256 claimedAt;
        bool exists;
    }

    mapping(string => Product) public products;
    mapping(string => Warranty) public warranties;
    string[] public warrantyIds;

    event ProductRegistered(string indexed productId, string serialNumber, string productName, string brand, address indexed manufacturer, uint256 timestamp);
    event WarrantyRegistered(string indexed productId, string productName, string serialNumber, bytes32 customerEmailHash, address indexed manufacturerAddress, uint256 timestamp);
    event WarrantyActivated(string indexed productId, address indexed retailer, bytes32 customerEmailHash, uint256 warrantyMonths, uint256 timestamp);
    event WarrantyClaimed(string indexed productId, bytes32 customerEmailHash, uint256 timestamp);
    event WarrantyTransferred(string indexed productId, bytes32 previousCustomerEmailHash, bytes32 newCustomerEmailHash, uint256 timestamp);

    constructor() {
        owner = msg.sender;
        manufacturers[msg.sender] = true;
        retailers[msg.sender] = true;
    }

    function registerProductWithDetails(
        string memory _productId, string memory _productName, string memory _serialNumber,
        bytes32 _customerEmailHash, address _manufacturerAddress
    ) public onlyManufacturer nonReentrant returns (string memory) {
        require(bytes(_productId).length > 0 && bytes(_productId).length <= 100, "Invalid Product ID");
        require(bytes(_productName).length > 0, "Product name required");
        require(_manufacturerAddress != address(0), "Invalid manufacturer address");

        if (!products[_productId].exists) {
            products[_productId] = Product({
                productId: _productId, serialNumber: _serialNumber, productName: _productName,
                brand: "Verified Brand", imageUrl: "", manufacturer: _manufacturerAddress,
                registeredAt: block.timestamp, exists: true
            });
            emit ProductRegistered(_productId, _serialNumber, _productName, "Verified Brand", _manufacturerAddress, block.timestamp);
        }

        if (!warranties[_productId].exists) {
            warranties[_productId] = Warranty({
                productId: _productId, productName: _productName, serialNumber: _serialNumber,
                customerEmailHash: _customerEmailHash, manufacturerAddress: _manufacturerAddress,
                registeredAt: block.timestamp, isClaimed: false, claimedAt: 0, exists: true
            });
            warrantyIds.push(_productId);
            emit WarrantyRegistered(_productId, _productName, _serialNumber, _customerEmailHash, _manufacturerAddress, block.timestamp);
        }
        return _productId;
    }

    function activateWarranty(string calldata productId, bytes32 customerEmailHash, uint256 warrantyMonths)
        external onlyRetailer nonReentrant returns (bool) {
        require(bytes(productId).length > 0, "Product ID required");
        require(warrantyMonths > 0 && warrantyMonths <= 120, "Invalid warranty period");
        require(warranties[productId].exists, "Warranty does not exist");

        warranties[productId].customerEmailHash = customerEmailHash;
        emit WarrantyActivated(productId, msg.sender, customerEmailHash, warrantyMonths, block.timestamp);
        return true;
    }

    function claimWarranty(string calldata productId) external nonReentrant returns (bool) {
        require(warranties[productId].exists, "Warranty does not exist");
        require(!warranties[productId].isClaimed, "Warranty already claimed");

        warranties[productId].isClaimed = true;
        warranties[productId].claimedAt = block.timestamp;
        emit WarrantyClaimed(productId, warranties[productId].customerEmailHash, block.timestamp);
        return true;
    }

    function transferWarranty(string calldata productId, bytes32 newCustomerEmailHash) external nonReentrant returns (bool) {
        require(warranties[productId].exists, "Warranty does not exist");
        require(newCustomerEmailHash != bytes32(0), "Invalid new email hash");

        bytes32 prevHash = warranties[productId].customerEmailHash;
        warranties[productId].customerEmailHash = newCustomerEmailHash;
        emit WarrantyTransferred(productId, prevHash, newCustomerEmailHash, block.timestamp);
        return true;
    }
}"""
    add_code_block(doc, code_sol)

    style_heading_2(doc, "Canonical SHA-256 Stream Hashing & Integrity Validation (integrity.ts):")
    code_hash = """import crypto from 'crypto';

export interface ICanonicalWarrantyData {
  productId: string;
  productName: string;
  brand?: string;
  serialNumber: string;
  warrantyPeriodMonths?: number;
}

export const CANONICAL_FIELDS = ['productId', 'productName', 'brand', 'serialNumber', 'warrantyPeriodMonths'] as const;

/**
 * Computes deterministic SHA-256 hash over standardized canonical product attributes.
 * Excludes mutable operational fields (status, customerEmail) to maintain integrity across lifecycle.
 */
export function computeIntegrityHash(data: ICanonicalWarrantyData): string {
  const cleanPid = String(data.productId || '').trim().toLowerCase();
  const cleanName = String(data.productName || '').trim();
  const cleanBrand = String(data.brand || 'Verified Brand').trim();
  const cleanSerial = String(data.serialNumber || '').trim();
  const cleanMonths = Number(data.warrantyPeriodMonths || 24);

  const canonicalPayload = [cleanPid, cleanName, cleanBrand, cleanSerial, cleanMonths].join('|');
  return crypto.createHash('sha256').update(canonicalPayload).digest('hex');
}

/**
 * Verifies whether stored integrity hash matches freshly computed hash for given record data.
 */
export function verifyRecordIntegrity(storedHash: string | undefined | null, currentData: ICanonicalWarrantyData) {
  const computedHash = computeIntegrityHash(currentData);
  if (!storedHash || !storedHash.trim()) {
    return { status: 'VALID', verified: true, computedHash, storedHash: null, canonicalFields: [...CANONICAL_FIELDS] };
  }
  const isMatch = storedHash.trim().toLowerCase() === computedHash.toLowerCase();
  return {
    status: isMatch ? 'VALID' : 'MISMATCHED',
    verified: isMatch,
    computedHash,
    storedHash: storedHash.trim(),
    canonicalFields: [...CANONICAL_FIELDS]
  };
}"""
    add_code_block(doc, code_hash)

    style_heading_2(doc, "Public Verification & On-Chain Audit Controller (verificationController.ts):")
    code_ctrl = """import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { WarrantyModel } from '../models/Warranty';
import { BlockchainService } from '../services/blockchainService';
import { verifyRecordIntegrity } from '../utils/integrity';
import { isValidTxHash, getSepoliaEtherscanTxUrl, maskEmail } from '../utils/sanitizer';

export class VerificationController {
  public static async getProductDetails(req: Request, res: Response) {
    try {
      const rawPid = String(req.params.productId).trim();
      let warranty: any = await WarrantyModel.findOne({
        productId: { $regex: new RegExp(`^${rawPid.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}$`, 'i') }
      });

      if (!warranty) return res.status(404).json({ success: false, error: 'Product not found.' });

      const rawDoc = typeof warranty.toObject === 'function' ? warranty.toObject() : warranty;
      const integrity = verifyRecordIntegrity(rawDoc.integrityHash, {
        productId: rawDoc.productId,
        productName: rawDoc.productName,
        brand: rawDoc.brand,
        serialNumber: rawDoc.serialNumber,
        warrantyPeriodMonths: rawDoc.warrantyPeriodMonths
      });

      const contractDetails = BlockchainService.getContractDetails();
      const validTxHash = isValidTxHash(rawDoc.blockchainTransactionHash) ? rawDoc.blockchainTransactionHash : null;

      res.json({
        success: true,
        product: {
          ...rawDoc,
          customerEmail: maskEmail(rawDoc.customerEmail),
          integrityHash: rawDoc.integrityHash || integrity.computedHash,
          contractAddress: contractDetails.address,
          network: 'Ethereum Sepolia',
          chainId: 11155111
        },
        integrity,
        blockchain: {
          network: 'Ethereum Sepolia',
          chainId: 11155111,
          contractAddress: contractDetails.address,
          txHash: validTxHash,
          etherscanTxUrl: getSepoliaEtherscanTxUrl(validTxHash),
          confirmations: validTxHash ? 1 : 0
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }
}"""
    add_code_block(doc, code_ctrl)

    style_heading_2(doc, "Dynamic Matrix QR Code SmartLabel Generation (qrService.ts):")
    code_qr = """import QRCode from 'qrcode';

export class QrService {
  public static async generateCertificateQr(payload: any, mode: 'certificate' | 'json' | 'url' = 'certificate') {
    const verifyUrl = payload.verifyUrl || `http://127.0.0.1:5173/?verify=${payload.productId}`;
    let textToEncode = '';

    if (mode === 'url') {
      textToEncode = verifyUrl;
    } else {
      textToEncode = `🛡️ OFFICIAL BLOCKCHAIN WARRANTY CERTIFICATE 🛡️\\n` +
        `Product Name : ${payload.productName}\\nBrand : ${payload.brand}\\n` +
        `Product ID : ${payload.productId}\\nSerial No : ${payload.serialNumber}\\n` +
        `Status : ${payload.status} (VALID & VERIFIED)\\n` +
        `Coverage : ${payload.warrantyPeriodMonths || 24} Months\\nVerify Link : ${verifyUrl}`;
    }

    const qrDataUrl = await QRCode.toDataURL(textToEncode, {
      margin: 2,
      width: 320,
      color: { dark: '#060911', light: '#ffffff' }
    });

    return { productId: payload.productId, qrCodeDataUrl: qrDataUrl, mode, encodedText: textToEncode, verifyUrl };
  }
}"""
    add_code_block(doc, code_qr)

    style_heading_1(doc, "4.4 NETWORK CONFIGURATION & TESTNET DEPLOYMENT")
    add_body_p(
        doc,
        "WarrantyVault utilizes the Ethereum Sepolia proof-of-stake test network as its decentralized consensus layer. Sepolia provides "
        "an exact replication of Ethereum mainnet execution dynamics without incurring real-world financial expense. Table 4.1 delineates "
        "the client-side MetaMask wallet configuration parameters, while Figure 4.1 depicts the active wallet connection."
    )

    headers_4_1 = ["Parameter Name", "Configured Testnet Value"]
    data_4_1 = [
        ["Network Name", "Sepolia Test Network"],
        ["New RPC URL", "https://eth-sepolia.g.alchemy.com/v2/DEMO_KEY (Dedicated Gateway)"],
        ["Chain ID", "11155111 (Hexadecimal: 0xaa36a7)"],
        ["Currency Symbol", "SepoliaETH"],
        ["Block Explorer URL", "https://sepolia.etherscan.io"]
    ]
    col_w_4_1 = [Inches(2.2), Inches(3.57)]
    add_styled_table(doc, headers_4_1, data_4_1, col_w_4_1, "4.1", "MetaMask Sepolia Network Configuration Parameters")

    add_figure(doc, 'user_cropped_screenshots/meta_mask_sepolia_connected.png', "4.1", "MetaMask Wallet Configuration Connected to Ethereum Sepolia Testnet", width=Inches(5.2))

    add_body_p(
        doc,
        "To ensure resilient throughput and avoid rate-limiting during high-frequency verification lookups, the backend connects through "
        "a dedicated Alchemy JSON-RPC endpoint. Table 4.2 presents the gateway configuration, while Figure 4.2 illustrates the Alchemy "
        "app provisioning dashboard."
    )

    headers_4_2 = ["Configuration Attribute", "Enterprise Provisioning Value"]
    data_4_2 = [
        ["Application Name", "Vinmatha's Warranty-Guarantee"],
        ["Target Network Environment", "Ethereum Sepolia Testnet"],
        ["Compute Unit Limit (CUPS)", "330 Compute Units / Second (Free Tier)"],
        ["Active WebSockets (WSS)", "Enabled for real-time contract event listening"],
        ["CORS Allowed Origins", "http://localhost:5173, http://127.0.0.1:5173"]
    ]
    col_w_4_2 = [Inches(2.4), Inches(3.37)]
    add_styled_table(doc, headers_4_2, data_4_2, col_w_4_2, "4.2", "Alchemy Dedicated RPC Gateway Parameters")

    add_figure(doc, 'user_cropped_screenshots/alchemy_sepolia_rpc_config.png', "4.2", "Alchemy Dedicated Sepolia RPC Gateway and API Configuration", width=Inches(5.4))

    add_body_p(
        doc,
        "When an authorized manufacturer or retailer submits a state-changing transaction, MetaMask intercepts the call, calculates gas "
        "parameters, and prompts the user for cryptographic signature approval. Figure 4.3 illustrates this confirmation modal."
    )

    add_figure(doc, 'user_cropped_screenshots/metamask_tx_confirmation.png', "4.3", "MetaMask Transaction Gas Estimation and Signing Confirmation Modal", width=Inches(4.6))

    add_body_p(
        doc,
        "The WarrantyManager.sol smart contract was compiled using Solidity version 0.8.20 and deployed to Sepolia at address "
        "0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F. Figure 4.4 displays the deployed contract verified on the Sepolia Etherscan explorer, "
        "illustrating contract initialization and event tracking."
    )

    add_figure(doc, 'user_cropped_screenshots/sepolia_etherscan_deployment.png', "4.4", "Deployed WarrantyManager Smart Contract on Sepolia Etherscan", width=Inches(5.5))

    style_heading_1(doc, "4.5 USER INTERFACE IMPLEMENTATION & APPLICATION SCREENSHOTS")
    add_body_p(
        doc,
        "The frontend application provides specialized user experiences tailored to administrative manufacturers and self-service "
        "customers. Table 4.3 outlines the core frontend modules and their functional responsibilities."
    )

    headers_4_3 = ["Frontend Module", "Functional Responsibility & User Interaction"]
    data_4_3 = [
        ["Manufacturer Dashboard", "Displays high-level inventory metrics, active warranty counts, and product catalog summaries."],
        ["Product Registration", "Multi-field specification form for minting new hardware SKUs with canonical SHA-256 computation."],
        ["Certificate Modal", "Generates downloadable cryptographic certificates featuring dynamic QR SmartLabels and hash digests."],
        ["Customer Portal", "Zero-friction email-authenticated portal displaying a customer's personal device warranty portfolio."],
        ["Verify Warranty Interface", "Zero-gas verification interface accepting Product IDs, serial numbers, or camera QR scans."],
        ["Transfer Warranty Wizard", "Step-by-step ownership reassignment wizard updating on-chain Keccak-256 hashes."],
        ["Blockchain Ledger Audit", "Live immutable event ledger displaying block numbers, timestamps, and Etherscan transaction links."]
    ]
    col_w_4_3 = [Inches(1.8), Inches(3.97)]
    add_styled_table(doc, headers_4_3, data_4_3, col_w_4_3, "4.3", "Frontend Client Application Modules and Responsibilities")

    add_body_p(
        doc,
        "Figure 4.5 captures the primary Manufacturer Overview Dashboard. The interface displays aggregate catalog counts (7 total products, "
        "5 active warranties) alongside active inventory items such as Dell Inspiron, Apple iPhone 15 Pro, and Sony Bravia 4K TV, providing "
        "quick action triggers for warranty activation and certificate inspection."
    )

    add_figure(doc, 'user_cropped_screenshots/warrantyvault_manufacturer_dashboard.png', "4.5", "Manufacturer Product Management & Warranty Overview Dashboard", width=Inches(5.5))

    add_body_p(
        doc,
        "Upon selecting a registered product, the system generates the Digital Warranty Certificate Details modal shown in Figure 4.6. The "
        "modal presents hardware metadata, coverage terms (e.g., 24 months for Redmi 17 Pro), the 64-character SHA-256 integrity hash, "
        "and a dynamic QR SmartLabel encoding the verification URL."
    )

    add_figure(doc, 'user_cropped_screenshots/warranty_certificate_details_modal.png', "4.6", "Digital Warranty Certificate Details & Cryptographic Hash Modal", width=Inches(5.2))

    add_body_p(
        doc,
        "Figure 4.7 illustrates the Customer Portal Authentication screen. Rather than mandating complex Web3 wallet configurations, customers "
        "enter their registered email address (e.g., vinmatha.d@mscsa.christuniversity.in), enabling the backend to retrieve their personal "
        "hardware records through indexed document lookups."
    )

    add_figure(doc, 'user_cropped_screenshots/customer_portal_login.png', "4.7", "Customer Portal Authentication & Email Verification Interface", width=Inches(5.0))

    add_body_p(
        doc,
        "Upon successful authentication, the customer is directed to their Personal Warranty Dashboard shown in Figure 4.8. The interface "
        "displays cards for all registered devices (e.g., Dell Inspiron 15 and HP Pavilion Laptop) with active warranty badges, days remaining, "
        "and direct actions to claim repair service or transfer ownership."
    )

    add_figure(doc, 'user_cropped_screenshots/customer_warranty_dashboard.png', "4.8", "Customer Personal Warranty Portfolio & Asset Tracking Dashboard", width=Inches(5.5))

    add_body_p(
        doc,
        "Figure 4.9 depicts the Enterprise Product Registration Interface. Manufacturers enter the hardware name, brand, model, factory serial "
        "number, warranty duration, and customer contact details. The form executes client-side validation before triggering cryptographic hash "
        "generation and Sepolia contract interaction."
    )

    add_figure(doc, 'user_cropped_screenshots/product_registration_interface.png', "4.9", "Enterprise Product Registration & Specification Provisioning Interface", width=Inches(5.4))

    add_body_p(
        doc,
        "Figure 4.10 illustrates the public Zero-Gas Warranty Verification Interface. Verifiers can select from quick-filter pills (e.g., "
        "SN-2024-001, SN-2024-002, SN-2024-003) or enter arbitrary Product IDs to retrieve instant cryptographic proof of authenticity and "
        "remaining coverage duration without paying transaction gas."
    )

    add_figure(doc, 'user_cropped_screenshots/verify_warranty_interface.png', "4.10", "Zero-Gas Multi-Modal Warranty Verification & Search Interface", width=Inches(5.4))

    add_body_p(
        doc,
        "Figure 4.11 displays the Multi-Step Warranty Ownership Transfer Wizard. When a consumer resells a device, this wizard guides them "
        "through 4 sequential stages: (1) Select Warranty, (2) Buyer Details, (3) Sign Transfer, and (4) Blockchain Confirmation, ensuring "
        "irreversible on-chain re-assignment of warranty rights."
    )

    add_figure(doc, 'user_cropped_screenshots/transfer_warranty_interface.png', "4.11", "Multi-Step Secondary-Market Warranty Ownership Transfer Wizard", width=Inches(5.4))

    add_body_p(
        doc,
        "Figure 4.12 presents the Blockchain Ledger Status Interface. This administrative and audit console provides a chronological table "
        "of all on-chain events, including Product ID, Event Type (Registered, Activated, Claimed, Transferred), Block Number, Timestamp, "
        "and direct hyperlinks to transaction receipts on Sepolia Etherscan."
    )

    add_figure(doc, 'user_cropped_screenshots/blockchain_ledger_status.png', "4.12", "Blockchain Ledger Audit Log & Historical Transaction Status Interface", width=Inches(5.5))

    doc.add_page_break()
