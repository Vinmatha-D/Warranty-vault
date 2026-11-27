# Proposed Methodology: Hybrid Dual-Ledger Digital Warranty & Product Lifecycle Management (WarrantyVault)

## 3. Proposed Methodology

To overcome the structural limitations of paper-based warranty receipts and centralized manufacturer databases—namely counterfeiting, single points of failure, opaque secondary-market resale, and silent off-chain record tampering—we propose **WarrantyVault**, a hybrid Web3/Web2 decentralized warranty and product lifecycle management framework. The proposed methodology separates **minimal, immutable state consensus** (committed on the Ethereum Sepolia public blockchain) from **rich, queryable product metadata** (indexed off-chain in MongoDB Atlas), cryptographically binding both tiers via deterministic canonical hashing and zero-knowledge-preserving identity commitments.

---

### 3.1 Hybrid Dual-Ledger System Architecture

The system is structured as a decoupled four-tier architecture, illustrated in **Figure 1** (`figures/fig1_system_architecture.png`), designed to preserve sub-second read responsiveness and zero-gas public verification without sacrificing cryptographic immutability.

![Figure 1: Hybrid Dual-Ledger System Architecture](figures/fig1_system_architecture.png)
*Figure 1: Four-tier hybrid dual-ledger architecture of WarrantyVault, separating client-side Web3 wallet signing, hardened API gateway enforcement, cryptographic synchronization, and dual-ledger persistence.*

1. **Presentation & Web3 Client Tier**: Built with React 19, Vite 8, and Ethers.js v6, the frontend provides role-tailored portals for Manufacturers, Retailers, Customers, and Public Verifiers. State-mutating blockchain transactions (registration, activation, transfer, and claim) are signed directly in the user's browser via MetaMask (`BrowserProvider`), while public verification operates purely via HTTPS and gas-free JSON-RPC reads.
2. **Security & API Gateway Tier**: Implemented in Node.js and TypeScript (Express), this tier enforces defense-in-depth HTTP hardening (`Helmet` Content Security Policy, strict `CORS` origin whitelisting, `HPP` parameter pollution protection, `100 KB` payload limits, and tiered `express-rate-limit` throttling at `100` general requests and `30` write/auth requests per 15-minute window). All incoming payloads pass through strict `Zod` schema validation and HTML sanitization before reaching business logic.
3. **Cryptographic Integrity & Synchronization Engine**: Acts as the deterministic bridge between off-chain storage and on-chain consensus. It comprises (i) a **Canonical SHA-256 Integrity Engine**, (ii) a **Stateless Block-Chunked EVM Poller** with crash-safe checkpoint recovery, (iii) a **QR SmartLabel Generator**, and (iv) a local **SHA-256 Proof-of-Work Fallback Ledger** (`difficulty = 2`) for continuity during transient RPC outages.
4. **Dual-Ledger Persistence & Consensus Tier**:
   - **On-Chain Consensus Layer (`WarrantyManager.sol`)**: Deployed on Ethereum Sepolia (Chain ID `11155111`, Solidity `^0.8.20`) at `0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F`. Stores minimal authoritative proofs (`Product` and `Warranty` structs), role mappings (`manufacturers`, `retailers`), and irreversible claim flags (`isClaimed`, `claimedAt`).
   - **Off-Chain Persistence Layer (MongoDB Atlas)**: Stores descriptive attributes (`productName`, `brand`, `serialNumber`, `imageUrl`, `warrantyPeriodMonths`, `warrantyEndDate`, `ownershipHistory`, `claims`), verification audit logs (`VerificationLog`), and user profiles, accelerated via compound indexes on `(customerEmail, warrantyStatus)` and `(customerWallet, warrantyStatus)`.

#### Editable Architecture Diagram (Mermaid)

```mermaid
flowchart TB
    subgraph L1["Layer 1: Presentation & Web3 Client (React 19 + Vite 8 + Ethers.js v6)"]
        MFR["Manufacturer Portal"]
        RET["Retailer & Transfer Wizard"]
        CUS["Customer Warranty Wallet"]
        PUB["Zero-Gas Public Verifier"]
    end

    subgraph L2["Layer 2: Security & API Gateway (Express TypeScript)"]
        SEC["Helmet CSP + CORS + HPP + Rate Limiter"]
        SIWE["EIP-4361 SIWE + 24h JWT"]
        ZOD["Zod Strict Validation & Sanitizer"]
    end

    subgraph L3["Layer 3: Integrity & Synchronization Engine"]
        SHA["Canonical SHA-256 Engine"]
        SYNC["Stateless 10-Block EVM Poller + Checkpoint"]
        QR["QR SmartLabel + Local PoW Ledger"]
    end

    subgraph L4["Layer 4: Dual-Ledger Persistence & Consensus"]
        MONGO[("MongoDB Atlas\nRich Metadata + Integrity Hash")]
        ETH[("Ethereum Sepolia\nWarrantyManager.sol")]
    end

    L1 <-->|"HTTPS / REST + JWT"| L2
    L1 <-.->|"Direct MetaMask Signing & RPC"| ETH
    L2 <--> L3
    L3 <-->|"Mongoose ODM (TLS)"| MONGO
    L3 <-->|"Ethers.js v6 JSON-RPC"| ETH
    MONGO <-->|"Dual-Sync Anchor"| ETH
```

---

### 3.2 Smart Contract Design & Privacy-Preserving On-Chain Storage

To minimize Ethereum gas overhead while complying with data-minimization and privacy principles (e.g., GDPR), plaintext customer Personally Identifiable Information (PII) is never stored on-chain. Instead, customer email addresses are transformed off-chain or at transaction construction into 256-bit Keccak commitments:

$$h_{\text{email}} = \text{Keccak-256}\big(\text{lowercase}(\text{trim}(E_{\text{cust}}))\big) \in \{0,1\}^{256}$$

This `bytes32 customerEmailHash` allows deterministic on-chain verification via the view function `verifyCustomerEmail(productId, email)`—which checks $\text{Keccak-256}(\text{email}) \stackrel{?}{=} h_{\text{email}}$—without exposing customer email addresses on the public ledger.

The `WarrantyManager` contract enforces four security invariants:
1. **Role-Based Access Control (RBAC)**: State-changing primitives are gated by `onlyOwner`, `onlyManufacturer`, `onlyRetailer`, and `onlyAuthorized` modifiers.
2. **Re-entrancy Protection**: All external state-mutating functions (`registerProductWithDetails`, `activateWarranty`, `transferWarranty`, `claimWarranty`) incorporate a `nonReentrant` mutex lock (`_locked`).
3. **Bounded Duration & Input Constraints**: Product IDs ($1 \le |pid| \le 100$), product names ($1 \le |name| \le 200$), non-zero manufacturer addresses, and warranty durations ($1 \le m \le 120$ months) are strictly asserted.
4. **Gas-Bounded Pagination**: To prevent block-gas-limit Denial-of-Service (DoS) as the registry grows, `getWarranties(offset, limit)` caps batch size at `limit <= 100` entries per call.

---

### 3.3 End-to-End Warranty Lifecycle Workflow & State Machine

The operational methodology spans five sequential actor stages and five formal lifecycle states, depicted in **Figure 2** (`figures/fig2_lifecycle_workflow.png`).

![Figure 2: End-to-End Warranty Lifecycle Workflow and Finite State Machine](figures/fig2_lifecycle_workflow.png)
*Figure 2: (A) Five-stage actor operational pipeline from OEM registration to claim settlement; (B) Formal finite state machine governing valid lifecycle transitions and terminal claim guards.*

Let the warranty state of a product $p$ at time $t$ be $S(p, t) \in \{\texttt{NOT\_ACTIVATED}, \texttt{ACTIVE}, \texttt{TRANSFERRED}, \texttt{EXPIRED}, \texttt{CLAIMED}\}$. Transitions obey the following formal rules:

- **Initialization / Activation**: Product registration mints the hardware identity on-chain (`ProductRegistered`, `WarrantyRegistered`). Point-of-sale activation (`activateWarranty`) binds the invoice SHA-256 digest and sets the expiration timestamp $t_{\text{end}} = t_{\text{start}} + m \text{ months}$ ($m \in [1, 120]$), transitioning $S \rightarrow \texttt{ACTIVE}$.
- **Secondary-Market Resale Transfer**: An active warranty holder executes `transferWarranty(pid, h_{\text{new}})` via a 4-step UI workflow, updating `customerEmailHash` on-chain, emitting `WarrantyTransferred(pid, h_{\text{prev}}, h_{\text{new}}, t)`, appending an entry to `ownershipHistory` in MongoDB, and transitioning $S \rightarrow \texttt{TRANSFERRED}$ (forbidden if $S \in \{\texttt{NOT\_ACTIVATED}, \texttt{EXPIRED}\}$).
- **Claim Settlement & Double-Claim Prevention**: Filing a claim invokes `claimWarranty(pid)`, which enforces `warranties[pid].exists` and `!warranties[pid].isClaimed`, permanently sets `isClaimed = true` and `claimedAt = block.timestamp`, and transitions $S \rightarrow \texttt{CLAIMED}$. Any subsequent claim attempt reverts on-chain (`"Warranty already claimed"`) and returns HTTP `409 Conflict` off-chain.
- **Temporal Expiration**: Whenever $S = \texttt{ACTIVE}$ and $t_{\text{now}} > t_{\text{end}}$, dynamic evaluation resolves $S \rightarrow \texttt{EXPIRED}$, blocking both claim filing and ownership transfer.

#### Editable Lifecycle State Machine (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> NOT_ACTIVATED : Manufacturer Mints Product
    NOT_ACTIVATED --> ACTIVE : activateWarranty() / Direct Registration
    ACTIVE --> TRANSFERRED : transferWarranty(newBuyerHash)
    ACTIVE --> EXPIRED : currentTime > warrantyEndDate
    ACTIVE --> CLAIMED : claimWarranty() [!isClaimed]
    TRANSFERRED --> CLAIMED : claimWarranty() [!isClaimed]
    CLAIMED --> [*] : Terminal (Double-Claim Blocked)
    EXPIRED --> [*] : Terminal (Claim & Transfer Blocked)
```

---

### 3.4 Pre-Flight Validated Product Registration & Dual-Ledger Anchoring

To eliminate wasted gas fees and orphaned transactions caused by duplicate Product IDs, WarrantyVault executes a **three-tier pre-flight uniqueness check** prior to invoking MetaMask, as shown in **Figure 3** (`figures/fig3_registration_flowchart.png`).

![Figure 3: Product Registration and Dual-Ledger Anchoring Flowchart](figures/fig3_registration_flowchart.png)
*Figure 3: Algorithmic flowchart of the product registration pipeline incorporating Zod schema validation, 3-tier case-insensitive duplicate prevention, MetaMask on-chain signing, and SHA-256 canonical anchoring.*

#### Canonical Integrity Hash Formulation
Once the on-chain transaction confirms and returns `txHash`, the backend computes a deterministic 256-bit canonical integrity anchor over the immutable core product attributes:

$$H_{\text{int}}(p) = \text{SHA-256}\Big(\text{lower}(\text{trim}(pid)) \;\|\; \text{`|`} \;\|\; \text{trim}(name) \;\|\; \text{`|`} \;\|\; \text{trim}(brand) \;\|\; \text{`|`} \;\|\; \text{trim}(serial) \;\|\; \text{`|`} \;\|\; \text{int}(months)\Big)$$

Critically, mutable lifecycle fields (`warrantyStatus`, `customerEmail`, `claims`, `ownershipHistory`) are **excluded** from $H_{\text{int}}(p)$. Consequently, legitimate resale transfers or claim filings never invalidate the foundational product identity hash, whereas any unauthorized out-of-band alteration of product identity or warranty duration in MongoDB Atlas immediately breaks hash equality.

---

### 3.5 Zero-Gas Public Verification & Tamper-Detection Pipeline

A core design objective is enabling any consumer, auditor, or secondary-market buyer to verify product authenticity without owning cryptocurrency, installing a Web3 wallet, or paying gas fees. **Figure 4** (`figures/fig4_verification_flowchart.png`) details the verification and tamper-detection workflow.

![Figure 4: Zero-Gas Public Verification and Tamper-Detection Flowchart](figures/fig4_verification_flowchart.png)
*Figure 4: Zero-gas verification pipeline combining tri-source resolution, real-time SHA-256 recomputation for database tamper detection, and PII email masking.*

1. **QR SmartLabel Resolution**: Each registered product is assigned a scannable QR SmartLabel encoding either its public verification URL (`/product/:productId`), structured JSON (`WARRANTY_BLOCKCHAIN_V1`), or formatted certificate metadata, logging each audit event to `VerificationLog`.
2. **Tri-Source State Resolution**: Upon receiving `GET /api/product/:productId`, the backend sanitizes the identifier (`isValidProductId`) and queries three sources: (a) MongoDB Atlas (case-insensitive regex match), (b) the local Proof-of-Work ledger state (`buildStateFromChain`), and (c) Ethereum Sepolia via gas-free `eth_call` (`getProduct` / `getWarranty`).
3. **Real-Time Tamper Detection**: The verifier recomputes $H'_{\text{int}}(p)$ from the retrieved fields and compares it against the stored `integrityHash`:
   $$\text{integrityStatus} = \begin{cases} \texttt{VALID}, & \text{if } H'_{\text{int}}(p) = H_{\text{int}}^{\text{stored}}(p) \\ \texttt{MISMATCHED}, & \text{otherwise (off-chain tampering detected)} \end{cases}$$
4. **Privacy-Preserving Response**: Before returning the verification payload and clickable Sepolia Etherscan transaction link, customer email PII is deterministically masked (e.g., `alice.smith@domain.com` $\rightarrow$ `a***h@domain.com`).

#### Editable Verification Sequence Diagram (Mermaid)

```mermaid
sequenceDiagram
    actor Verifier as Public Verifier
    participant UI as React Client
    participant API as Express Backend
    participant DB as MongoDB Atlas
    participant RPC as Sepolia JSON-RPC

    Verifier->>UI: Scan QR SmartLabel or enter Product ID
    UI->>API: GET /api/product/:productId
    API->>API: isValidProductId() sanitization
    par Tri-Source Resolution
        API->>DB: Query Warranty document (case-insensitive)
        API->>RPC: Zero-gas eth_call getProduct(pid)
    end
    API->>API: Recompute H' = SHA256(pid|name|brand|serial|months)
    alt H' == stored integrityHash
        API->>API: Mask customer PII (a***h@domain.com)
        API-->>UI: 200 OK (integrityStatus: VALID + Etherscan URL)
        UI-->>Verifier: Render 4-step Verified Authentic Card
    else H' != stored integrityHash
        API-->>UI: 200 OK (integrityStatus: MISMATCHED)
        UI-->>Verifier: Flag Red Off-Chain Tampering Alert
    end
```

---

### 3.6 Cryptographic Authentication (SIWE) & Stateless Block-Chunked Sync

To secure privileged endpoints against impersonation and ensure resilient blockchain-to-database synchronization under public RPC constraints, two specialized protocols are employed (**Figure 5**, `figures/fig5_siwe_and_sync_workflow.png`).

![Figure 5: EIP-4361 SIWE Authentication and Stateless Chunked EVM Synchronization](figures/fig5_siwe_and_sync_workflow.png)
*Figure 5: (A) Anti-replay EIP-4361 Sign-In with Ethereum authentication protocol with atomic nonce consumption; (B) Stateless 10-block chunked EVM log poller with crash-safe checkpoint recovery.*

#### A. Anti-Replay EIP-4361 Sign-In with Ethereum (SIWE)
1. **Challenge Issuance**: The client requests a challenge from `POST /api/auth/nonce`, receiving a cryptographically random 128-bit (`32`-character hex) nonce stored in `activeNonces` with a 5-minute expiration (`NONCE_TTL_MS`) bound to `chainId` (`11155111`).
2. **Atomic Nonce Consumption**: Upon receiving the signed EIP-4361 payload at `POST /api/auth/verify`, the server **immediately deletes the nonce** (`activeNonces.delete(nonce)`) prior to signature verification. This atomic burn-on-read pattern guarantees single-use semantics and defeats concurrent replay attacks.
3. **ECDSA Signer Recovery & Binding**: The backend enforces Chain ID alignment (preventing cross-chain replay), verifies message freshness ($\le 10$ minutes from `issuedAt`), recovers the signing key via `ethers.verifyMessage(message, signature)`, and checks strict checksum address equality against the claimed wallet address before issuing a 24-hour HS256 JWT in an `HttpOnly`, `SameSite=Lax` cookie.

#### B. Stateless 10-Block Chunked EVM Synchronization
Public Ethereum RPC providers (such as Alchemy's free tier) restrict `eth_getLogs` queries to small block spans and frequently drop stateful `eth_newFilter` subscriptions. Our synchronization engine replaces stateful filters with a **stateless periodic poller** running every 15 seconds (aligned with Sepolia's ~12-second block time):
- On startup, the poller loads `lastProcessedBlock` from a persistent `checkpoint.json` file.
- Each cycle fetches `currentBlock`, caps forward catch-up at 50 blocks per tick to avoid latency spikes, and partitions $[b_{\text{from}}, b_{\text{to}}]$ into contiguous intervals of $\Delta B = 10$ blocks (`CHUNK_SIZE = 10`).
- Parsed contract logs (`ProductRegistered`, `WarrantyRegistered`, `WarrantyActivated`, `WarrantyClaimed`, `WarrantyTransferred`) are processed idempotently using a bounded deduplication key (`${txHash}_${eventName}_${productId}`), updating MongoDB Atlas, appending to the local PoW ledger if absent, and atomically advancing `checkpoint.json`.

---

### 3.7 Summary of Methodological Mechanisms & Threat Mitigations

| System Challenge / Threat | Proposed Methodological Mechanism | Implementation Anchor |
| :--- | :--- | :--- |
| **Off-chain DB field tampering** | Deterministic canonical SHA-256 hash over core fields (`pid\|name\|brand\|serial\|months`) | `computeIntegrityHash()` / `verifyRecordIntegrity()` |
| **Customer PII exposure on public ledger** | One-way `Keccak-256` email hashing on-chain + `a***b@domain` masking in public APIs | `bytes32 customerEmailHash` / `maskEmail()` |
| **Duplicate Product ID / wasted gas** | 3-tier case-insensitive pre-flight check (UI state, MongoDB, on-chain `getProduct`) | `handleRegisterProduct()` / `409 Conflict` |
| **Double warranty claiming** | Permanent on-chain `isClaimed` flag + `nonReentrant` mutex + off-chain status guard | `claimWarranty()` in `WarrantyManager.sol` |
| **Signature replay & cross-chain phishing** | EIP-4361 SIWE with atomic single-use nonce deletion, 5m TTL, and Chain ID check | `verifySiweSignature()` in `siweService.ts` |
| **RPC filter drops & log-range limits** | Stateless 15s poller with `CHUNK_SIZE = 10` `eth_getLogs` windows & `checkpoint.json` | `processBlockRange()` / `startEvmBlockPoller()` |
| **Gas exhaustion on array enumeration** | Bounded on-chain pagination (`limit <= 100`) | `getWarranties(offset, limit)` |
