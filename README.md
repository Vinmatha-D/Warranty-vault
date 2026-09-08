# 🛡️ Decentralized Warranty & Guarantee Management System

A decentralized platform for tamper-proof warranty management, product authenticity verification, and lifecycle tracking built on an **Ethereum Smart Contract (Hardhat)**, a **SHA-256 Cryptographic Ledger Backend**, and a **React 19 + Vite Frontend**.

---

## 📑 Table of Contents
- [Architecture Overview](#-architecture-overview)
- [Quick Start](#-quick-start)
- [Hardhat Automated Node & Deployer](#-hardhat-automated-node--deployer)
- [MetaMask Configuration](#-metamask-configuration)
- [Role-Based Access & Portals](#-role-based-access--portals)
- [Ledger & Backend APIs](#-ledger--backend-apis)
- [Common Issues & Solutions](#-common-issues--solutions)
- [NPM Scripts Reference](#-npm-scripts-reference)

---

## 🏛️ Architecture Overview

The system operates across three interconnected layers:

```
┌─────────────────────────────────────────────────────────┐
│              Frontend dApp (React 19 + Vite)            │
│  Port: 5173  •  Ethers.js v6  •  QR Scanner / Cards UI  │
└───────────────┬─────────────────────────┬───────────────┘
                │ Proxy (/api)            │ Web3 Provider
                ▼                         ▼
┌───────────────────────────────┐ ┌───────────────────────────────┐
│     Express Ledger Backend    │ │     Hardhat Local Node        │
│  Port: 3000  •  Blockchain.js │ │  Port: 8545  •  Chain ID: 31337│
│  data/chain.json (SHA-256)    │ │  WarrantyManager.sol Contract │
└───────────────────────────────┘ └───────────────────────────────┘
```

1. **Smart Contract Layer (`contracts/warranty.sol`)**:
   - Deployed on a local Hardhat Ethereum node.
   - Manages immutable on-chain registration, transfer of ownership, and warranty claims.
2. **Backend Ledger Service (`server.js` & `Blockchain.js`)**:
   - Self-contained SHA-256 cryptographic blockchain storing blocks in `data/chain.json`.
   - Generates scannable QR verification badges and provides REST endpoints.
3. **Frontend Application (`frontend/`)**:
   - Interactive role-based dashboard for Customers, Retailers, and Manufacturers.
   - Live synchronization with both the smart contract and REST API proxy.

---

## ⚡ Quick Start

### 1. Install Dependencies
```bash
# Install root project dependencies
npm install

# Install frontend dependencies
npm --prefix frontend install
```

### 2. Start Full Development Environment
In a terminal, run:
```bash
npm run dev
```
- **Frontend URL**: [http://localhost:5173/](http://localhost:5173/)
- **Backend API**: [http://127.0.0.1:3000](http://127.0.0.1:3000) (proxied via Vite `/api`)

---

## 🚀 Hardhat Automated Node & Deployer

To run the local blockchain node, automatically deploy the smart contract, update all environment variables, and stream transaction logs in real time:

```bash
npm run node:start
```

### What this automated script does:
1. **Releases Port 8545**: Automatically closes any zombie or stale node process occupying port 8545.
2. **Launches Node**: Spawns `npx hardhat node`.
3. **Health Check**: Pings `http://127.0.0.1:8545` until JSON-RPC is fully responsive.
4. **Deploys Contract**: Compiles and deploys `WarrantyManager.sol`.
5. **Syncs Configurations Automatically**:
   - **Root `.env`**: Sets `CONTRACT_ADDRESS`, `HARDHAT_RPC_URL`, and `CHAIN_ID`.
   - **Frontend `.env`**: Sets `VITE_CONTRACT_ADDRESS`, `VITE_HARDHAT_RPC_URL`, and `VITE_CHAIN_ID`.
   - **`frontend/src/contract.js`**: Updates `export const CONTRACT_ADDRESS = "0x..."`.
   - **`data/chain.json`**: Clears stale backend cache for a clean state sync.
6. **Live Log Streaming**: Pipes all incoming RPC transactions (`eth_sendRawTransaction`, `eth_call`), gas usage, and block minting logs straight to your terminal. Press `Ctrl+C` to cleanly exit.

---

## 🦊 MetaMask Configuration

To interact with the smart contract directly from your browser:

### 1. Add Hardhat Localhost Network
In MetaMask ➡️ **Add Network** ➡️ **Add Network Manually**:

| Setting | Value |
| :--- | :--- |
| **Network Name** | `Hardhat Localhost` |
| **RPC URL** | `http://127.0.0.1:8545` *(use 127.0.0.1, not localhost)* |
| **Chain ID** | `31337` |
| **Currency Symbol** | `ETH` |

### 2. Import Pre-Funded Test Accounts (10,000 Free Test ETH)

#### Account #0 (Deployer / Manufacturer / Admin):
- **Address**: `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`
- **Private Key**: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`

#### Account #1 (Customer - Asha):
- **Address**: `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`
- **Private Key**: `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d`

---

## 👥 Role-Based Access & Portals

The frontend supports role-switching in the top navigation bar:

### 1. `👤 Customer Portal` (Read-Only)
- **Personal Warranty Filtering**: Logging in with an email displays **only the warranties registered to that email** (e.g. `asha@example.com` shows Asha's items, a new email shows 0 items).
- **Public Verifier**: Any user can verify warranty legitimacy by typing a Product ID or scanning a QR code.
- **Product Registration**: Disabled to prevent unauthorized database mutation.

### 2. `🛡️ Admin / Manufacturer Portal`
- **Full Inventory View**: Displays all registered products across the ecosystem.
- **`+ Register New Warranty`**: Enables registering new products on both the blockchain smart contract and the cryptographic ledger.
- **QR Certificate Generation**: Generates scannable QR warranty badges.

---

## 🔍 Ledger & Backend APIs

The backend maintains a SHA-256 block ledger that can be verified publicly:

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/api/chain` | `GET` | Returns full list of ledger blocks and cryptographic hashes |
| `/api/verify-chain` | `GET` | Validates hash continuity and proof-of-work integrity |
| `/api/product/:productId` | `GET` | Reconstructs the product's full lifecycle from ledger blocks |
| `/api/product/:productId/qr` | `GET` | Generates a scannable QR verification code |
| `/api/manufacturer/register-product` | `POST` | Appends a `PRODUCT_REGISTERED` block to the chain |

### Direct Disk File:
The raw blockchain state is saved locally at `data/chain.json`.

---

## ⚠️ Common Issues & Solutions

### 1. `TransactionExecutionError: StackOverflow` / `<UnrecognizedContract>`
- **Cause**: Hardhat node was restarted, wiping the in-memory chain, but the contract was not re-deployed to that new node instance.
- **Solution**: Run `npm run node:start` (or `npm run deploy`).

### 2. MetaMask "Nonce too high" or transaction stuck
- **Cause**: MetaMask cached transaction nonces from an earlier Hardhat session.
- **Solution**: In MetaMask, go to **Settings** ➡️ **Advanced** ➡️ click **Clear activity tab data** (Reset Account).

### 3. "Backend API server unreachable" (502)
- **Cause**: Frontend is running, but the Express backend on port 3000 is stopped.
- **Solution**: Ensure `node server.js` is running (or launch both together with `npm run dev`).

---

## 📦 NPM Scripts Reference

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `npm run start:all` | `concurrently ...` | **One-Click Everything**: Starts Hardhat (auto-deployed) + Express Backend + Vite Frontend |
| `npm run node:start` | `node scripts/start-node-and-deploy.js` | Starts Hardhat node, deploys contract, syncs envs, and streams logs |
| `npm run dev` | `concurrently ...` | Starts Express Backend (port 3000) + Vite Frontend (port 5173) |
| `npm run deploy` |
| `npm run server` | `node server.js` | Runs only the Express backend |
| `npm run frontend` | `npm run dev --prefix frontend` | Runs only the Vite frontend |
| `npm run demo` | `npx hardhat run scripts/demo-flow.js --network localhost` | Runs a complete automated registration & transfer lifecycle test |





 USE THESE
 `npx hardhat run scripts/deploy-and-sync.js --network localhost` | Deploys contract to an already running local node |
 THEN START FRONT END USING NPM RUN DEV
 or npm run start:all to use all at  once