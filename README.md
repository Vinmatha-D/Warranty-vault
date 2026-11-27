# 🛡️ WarrantyVault — Smart Digital Warranty & Product Lifecycle Management System

> **MSc Computer Science and Applications Final Project**  
> **Student Dissertation & Viva Evaluation Edition**  
> **Live Ethereum Sepolia Smart Contract**: [`0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F`](https://sepolia.etherscan.io/address/0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F)

---

## 📑 Table of Contents
1. [Executive Summary & Academic Problem Statement](#-executive-summary--academic-problem-statement)
2. [Technical Architecture & Dual-Ledger Model](#-technical-architecture--dual-ledger-model)
3. [Key Features & Implemented Capabilities](#-key-features--implemented-capabilities)
4. [Evaluator Quick-Start Guide](#-evaluator-quick-start-guide)
5. [Automated Test Suite Reference](#-automated-test-suite-reference)
6. [5-Minute Live Viva Demonstration Script](#-5-minute-live-viva-demonstration-script)
7. [Security Architecture & Threat Model](#-security-architecture--threat-model)
8. [Technical Limitations & Defense Discussion](#-technical-limitations--defense-discussion)
9. [Project Environment Variables](#-project-environment-variables)

---

## 🏛️ Executive Summary & Academic Problem Statement

Traditional paper-based warranties and siloed manufacturer databases suffer from three systemic vulnerabilities:
1. **Warranty Fraud & Counterfeiting**: Paper invoices and static serial stickers can be easily forged, duplicated, or altered.
2. **Secondary Market Information Asymmetry**: When products are resold, downstream buyers cannot reliably verify warranty validity or remaining duration without trusting the seller.
3. **Data Tampering & Single Points of Failure**: Centralized databases can be modified by rogue insiders, corrupted during migrations, or lost during vendor insolvency.

**WarrantyVault** solves these challenges using a **hybrid Web3/Web2 architecture**:
- **Public Proof of Existence & Immutability**: Critical lifecycle state transitions (Registration, Ownership Transfer, Claims) are committed directly to the **Ethereum Sepolia Testnet** smart contract.
- **Off-Chain High-Performance Indexing**: Product metadata, images, and telemetry are indexed in **MongoDB Atlas** with a deterministic **SHA-256 canonical integrity hash** to detect and report any off-chain tampering.
- **Cryptographic Authentication**: Access control enforces **EIP-4361 (Sign-In with Ethereum - SIWE)** with single-use cryptographic nonces and role-based JWT sessions.

---

## 🏗️ Technical Architecture & Dual-Ledger Model

```
┌────────────────────────────────────────────────────────────────────────┐
│                   React 19 + Vite Frontend Client                     │
│  Port: 5173 • Ethers.js v6 • MetaMask Web3 Provider • Dynamic UI Flow   │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │ HTTP Proxy (/api)              │ Direct RPC Calls
                    ▼                                ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│     Node.js Express TypeScript API   │  │   Ethereum Sepolia Testnet   │
│  Port: 3000 • Zod Input Validation   │  │  Chain ID: 11155111          │
│  SIWE Auth • Canonical SHA-256 Engine│  │  Contract: 0xC4CD...d64F     │
└───────────────────┬──────────────────┘  └──────────────┬───────────────┘
                    │ Mongoose ODM                       │ Event Logs
                    ▼                                    ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│         MongoDB Atlas Cluster        │  │     Etherscan Block Explorer │
│  Document Store + SHA-256 Hashes     │  │  Public Transaction Proofs  │
└──────────────────────────────────────┘  └──────────────────────────────┘
```

### The Dual-Ledger Synchronization Strategy
1. **On-Chain Truth**: The smart contract stores minimal, immutable state (`productId`, Keccak-256 hashed customer identity, `warrantyPeriodMonths`, `isClaimed`, `registeredAt`, `ownerAddress`). This minimizes on-chain gas costs while ensuring unforgeable ownership.
2. **Off-Chain Rich Metadata**: MongoDB stores descriptive attributes (`productName`, `brand`, `serialNumber`, `imageUrl`, customer email).
3. **Integrity Anchor**: Each database record stores a `integrityHash = SHA256(productId | productName | brand | serialNumber | warrantyPeriodMonths)`. During verification, the system computes the real-time hash and verifies that the database has not been modified out-of-band.

---

## ⚡ Key Features & Implemented Capabilities

1. **Product Registration & Custom Duration**:
   - Preset durations: 12, 24, 36, 60 Months.
   - **Custom Duration**: Dynamic numeric input allowing any duration between 1 and 120 months.
   - Duplicate prevention: Pre-flight case-insensitive validation rejects duplicate Product IDs with `409 Conflict`.
2. **EIP-4361 Sign-In with Ethereum (SIWE)**:
   - Cryptographic wallet login using MetaMask.
   - Server-issued single-use nonces prevent replay attacks.
3. **Public Product & Serial Verification**:
   - Instant search by Serial Number or Product ID.
   - Visual 4-step lifecycle stepper (`1. Registered -> 2. Activated -> 3. Coverage -> 4. Hash Check`).
   - Direct Etherscan block explorer links for on-chain transaction proofs.
4. **Resale & Ownership Transfer**:
   - On-chain transfer of warranty ownership to secondary market buyers via MetaMask.
5. **Warranty Claim Processing**:
   - Formal claim filing with reason logging. Smart contract permanently marks warranty as `CLAIMED` to prevent double-claiming.
6. **Multi-Field Sorting & Filtering**:
   - Products Directory supports sorting by *Newest First*, *Expiring Soonest*, *Name (A-Z)*, *Name (Z-A)*, and *Oldest First*.

---

## 🚀 Evaluator Quick-Start Guide

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **MetaMask Extension**: Installed in your browser (connected to Ethereum Sepolia testnet)

### 1-Command Startup
To start both the TypeScript backend and Vite frontend concurrently (without launching an unnecessary local Hardhat node):

```bash
npm run start:all
```

- **Frontend Application**: [http://localhost:5173/](http://localhost:5173/)
- **Backend API**: [http://127.0.0.1:3000/api](http://127.0.0.1:3000/api)

---

## 🧪 Automated Test Suite Reference

All automated tests are TypeScript-native and test both unit logic and HTTP API endpoints:

| Command | Suite File | Description |
| :--- | :--- | :--- |
| `npm test` | `backend/test/integrityVerification.test.ts` | Tests SHA-256 deterministic hashing, tamper detection, and post-claim integrity. |
| `npm run test:lifecycle` | `backend/test/lifecycleStateTransitions.test.ts` | Tests lifecycle transitions (`NOT_ACTIVATED` -> `ACTIVE` -> `TRANSFERRED` -> `CLAIMED`) and double-claim prevention. |
| `npm run test:siwe` | `backend/test/siweSecurity.test.ts` | 11 tests verifying SIWE cryptographic signatures, replay attacks, nonce invalidation, and chain ID checks. |
| `npm run test:security` | `backend/test/securityAudit.test.ts` | Tests RBAC role enforcement, XSS sanitization, PII masking, and CORS header restrictions. |
| `npm run test:duplicate` | `backend/test/testDuplicateProductId.test.ts` | Tests pre-flight duplicate product ID checks, case normalization, and 409 Conflict handling. |
| `npm run test:custom-duration` | `backend/test/testCustomDuration.test.ts` | Tests custom warranty durations (1-120 months), presets (12, 24, 36, 60), invalid value rejection, and expiration date calculation consistency. |
| `npm run test:event-chunking` | `backend/test/eventChunking.test.ts` | 6 tests verifying Alchemy free-tier 10-block chunking, range boundaries, single-block queries, event deduplication, and crash-safe checkpoint recovery. |
| `npm run test:all` | *(Runs all 7 suites consecutively)* | Comprehensive pre-viva test verification. |

To run the full suite:
```bash
npm run test:all
```

---

## ⏱️ 5-Minute Live Viva Demonstration Script

Follow these exact steps during your examiner demonstration:

### Step 1: System Overview & Architecture (1 Minute)
1. Open [http://localhost:5173/](http://localhost:5173/).
2. Point out the **Dashboard Stat Cards**: Total Products, Active Warranties, Expiring Soon, Transferred.
3. Explain that the application is running against the **live Ethereum Sepolia testnet** at contract address `0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F`.

### Step 2: Custom Warranty Duration & Product Registration (1 Minute)
1. In the sidebar, click **"Register Warranty"**.
2. Fill in Product Name (e.g., `Viva Demonstration Laptop`), Brand (`TechPro`), and Serial (`SN-VIVA-001`).
3. In **Warranty Duration**, select **"Custom Duration"**.
4. Show the examiner that the dynamic numeric input appears. Enter `18` months.
5. Demonstrate client-side validation by attempting to submit an empty or duplicate ID.
6. Submit the form to register the product.

### Step 3: Public Verification & Cryptographic Stepper (1 Minute)
1. In the sidebar, click **"Verify Warranty"**.
2. Click any of the quick-select serial tags or enter `SN-VIVA-001`.
3. Click **"Verify Record →"**.
4. Show the examiner:
   - The **Lifecycle Progression Stepper** (`1. Registered -> 2. Activated -> 3. Coverage -> 4. Hash Check`).
   - The **SHA-256 Integrity Hash** matching canonical database fields.
   - The masked customer email (`t***t@example.com`) protecting user privacy.
   - The clickable Etherscan transaction link proving on-chain permanence.

### Step 4: Multi-Field Sorting & Directory Exploration (1 Minute)
1. In the sidebar, click **"Products"**.
2. Demonstrate the **Sort Dropdown**:
   - Sort by *Expiring Soonest* (brings upcoming expirations to the top).
   - Sort by *Name (A-Z)*.
   - Filter by *Status* (Active, Expired, Transferred, Claimed).
3. Click **"Details"** on any product to show the Certificate modal, data source badges (Sepolia + Atlas), and click **"Verify on Public Ledger →"** to demonstrate seamless navigation.

### Step 5: Resale Ownership Transfer & Claim Lifecycle (1 Minute)
1. In the sidebar, navigate to **"Transfer Warranty"** or click **"Resell / Transfer"** on an active warranty.
2. Enter the new buyer's wallet address and email.
3. Submit the transfer transaction via MetaMask.
4. Show that the warranty status updates to `TRANSFERRED` on-chain and ownership transitions cleanly without middleman intervention.

---

## 🔒 Security Architecture & Threat Model

| Threat | System Mitigation |
| :--- | :--- |
| **Tampering with DB Warranty Period** | The system computes `SHA-256(canonicalFields)`. Any unauthorized database row edit causes `integrityStatus: "MISMATCHED"`, visually flagged in red on public verification. |
| **Replay & Impersonation Attacks** | SIWE EIP-4361 authentication uses single-use cryptographic nonces bound to the user's Ethereum address and invalidated immediately after consumption. |
| **Customer PII Exposure** | Customer emails are masked (`j***n@domain.com`) in public APIs, and stored as Keccak-256 hashes on the public Ethereum smart contract. |
| **XSS & Parameter Pollution** | Express middleware enforces Helmet security headers, HTTP Parameter Pollution (`hpp`) protection, and strict Zod validation schemas. |
| **Unauthorized Lifecycle Mutation** | Smart contract functions (`registerProductWithDetails`, `transferWarranty`, `claimWarranty`) enforce `require(msg.sender == owner)` or `require(msg.sender == currentHolder)`. |

---

## 💡 Technical Limitations & Defense Discussion

When asked about real-world production deployment considerations during your viva, cite these truthful engineering trade-offs:

1. **Sepolia Testnet Block Latency & Gas**:
   - *Current Implementation*: Testnet blocks take ~12 seconds to confirm.
   - *Defense Rationale*: For high-throughput enterprise retail, an Ethereum Layer 2 rollup (Arbitrum, Optimism, or Polygon) or account-abstraction paymaster would be utilized to sponsor gasless user transactions.
2. **IPFS / Decentralized Document Storage**:
   - *Current Implementation*: Product thumbnail images use verified CDN URLs.
   - *Defense Rationale*: Production evolution would store product user manuals, purchase receipts, and extended warranty PDFs on IPFS or Filecoin referenced by Content Identifiers (CID) on-chain.

---

## ⚙️ Project Environment Variables

### Root `.env` (Backend & Hardhat Configuration)
```env
PORT=3000
MONGODB_URI=mongodb+srv://<user>:<password>@warrantychain.w175xyh.mongodb.net/warrantyDB
SEPOLIA_RPC_URL=https://rpc.sepolia.org
CONTRACT_ADDRESS=0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F
CHAIN_ID=11155111
JWT_SECRET=your-secure-jwt-secret-here
```

### `frontend/.env` (Vite Client Configuration)
```env
VITE_CONTRACT_ADDRESS=0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F
VITE_CHAIN_ID=11155111
VITE_HARDHAT_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
```

---

*WarrantyVault was developed as an MSc Computer Science and Applications Final Project.*