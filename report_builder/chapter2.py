from docx.shared import Inches, Pt
from report_builder.helpers import (
    style_heading_chapter, style_heading_1, style_heading_2, style_heading_3,
    add_body_p, add_bullet_p, add_figure, add_styled_table
)

def add_chapter_2(doc):
    style_heading_chapter(doc, "CHAPTER 2 – SYSTEM REQUIREMENTS")

    add_body_p(
        doc,
        "This chapter articulates the comprehensive system analysis and engineering specifications governing the WarrantyVault "
        "platform. It defines the functional and non-functional requirements, computational hardware and software prerequisites, "
        "technology stack rationales, stakeholder personas, feasibility evaluations, operational constraints, blockchain prerequisites, "
        "and security hardening policies."
    )

    style_heading_1(doc, "2.1 FUNCTIONAL REQUIREMENTS")
    add_body_p(
        doc,
        "The functional requirements delineate the core operational capabilities that the WarrantyVault system must execute from "
        "the perspective of users, administrators, and decentralized network services:"
    )
    add_bullet_p(
        doc,
        "• FR-01: Product Identity Registration:",
        "The system must allow authorized manufacturers to register new hardware items by providing a unique Product ID, commercial product name, brand, model number, serial number, product image URL, and customer contact information."
    )
    add_bullet_p(
        doc,
        "• FR-02: Cryptographic Canonical Hashing:",
        "The application must automatically evaluate registered hardware attributes and compute a deterministic 256-bit SHA-256 canonical identity digest to detect any unauthorized database modification."
    )
    add_bullet_p(
        doc,
        "• FR-03: On-Chain Smart Contract Anchoring:",
        "The system must interact with the deployed WarrantyManager.sol contract via Ethers.js and MetaMask, executing the registerProductWithDetails transaction to anchor hardware identity on Ethereum Sepolia."
    )
    add_bullet_p(
        doc,
        "• FR-04: Point-of-Sale Warranty Activation:",
        "The system must enable retail merchants to activate warranty coverage by submitting a valid purchase date, invoice number, and customer email, transitioning record status from NOT_ACTIVATED to ACTIVE."
    )
    add_bullet_p(
        doc,
        "• FR-05: Customer Self-Service Wallet Access:",
        "The system must allow customers to submit their registered email address and retrieve an interactive dashboard displaying all matching warranty records, active terms, and digital certificates."
    )
    add_bullet_p(
        doc,
        "• FR-06: Zero-Gas Public Warranty Verification:",
        "The system must provide open, zero-gas verification allowing any user to audit hardware authenticity via Product ID search, serial number lookup, or camera QR code scanning without holding cryptocurrency."
    )
    add_bullet_p(
        doc,
        "• FR-07: Secondary-Market Warranty Transfer:",
        "The system must provide an authenticated 4-step wizard allowing product owners to transfer an active warranty to a new buyer, updating the customer identifier in MongoDB and the Keccak-256 email hash on Sepolia."
    )
    add_bullet_p(
        doc,
        "• FR-08: Service Repair Claim Processing:",
        "The system must support the submission and verification of repair claims against active warranties, transitioning status to CLAIMED while permanently preventing duplicate claims on the same unit."
    )
    add_bullet_p(
        doc,
        "• FR-09: Dynamic QR SmartLabel Generation:",
        "The system must generate two-dimensional matrix QR barcodes encoding canonical product verification URLs and formatted digital certificate text summaries."
    )
    add_bullet_p(
        doc,
        "• FR-10: Real-Time Blockchain Event Monitoring:",
        "The system must maintain an administrative audit ledger that monitors on-chain event emissions (ProductRegistered, WarrantyActivated, WarrantyClaimed, WarrantyTransferred) and links to Sepolia Etherscan receipts."
    )

    style_heading_1(doc, "2.2 NON-FUNCTIONAL REQUIREMENTS")
    add_body_p(
        doc,
        "Non-functional requirements specify the architectural qualities, behavioral constraints, and performance benchmarks "
        "enforced across the WarrantyVault software system:"
    )
    add_bullet_p(
        doc,
        "• Security & Role Isolation:",
        "All state-modifying smart contract methods must be restricted by role modifiers (onlyOwner, onlyManufacturer, onlyRetailer, nonReentrant). REST endpoints must enforce JWT bearer token authentication and Zod schema validation."
    )
    add_bullet_p(
        doc,
        "• Customer Data Privacy:",
        "Personal Identifiable Information (PII), such as customer email addresses, must never be committed in plaintext to the public blockchain ledger; emails must be masked in public API responses and hashed via Keccak-256 on-chain."
    )
    add_bullet_p(
        doc,
        "• Reliability & High Availability:",
        "The backend must maintain operational continuity even during transient MongoDB Atlas cloud network interruptions through an automated in-memory cache and state fallback engine."
    )
    add_bullet_p(
        doc,
        "• High Performance & Low Latency:",
        "Indexed database lookups must resolve in under 4 milliseconds. In-memory canonical SHA-256 hash calculations must complete in under 0.05 milliseconds. Public verification queries must return complete results within 20 milliseconds."
    )
    add_bullet_p(
        doc,
        "• Traceability & Auditability:",
        "Every warranty state transition must generate an unalterable audit log on-chain (via emitted smart contract events) and in MongoDB Atlas, capturing block numbers, transaction hashes, actor addresses, and timestamps."
    )

    style_heading_1(doc, "2.3 HARDWARE AND SOFTWARE SPECIFICATIONS")
    add_body_p(
        doc,
        "WarrantyVault is engineered to operate efficiently on standard computational hardware and cloud hosting infrastructure without "
        "demanding proprietary or specialized server hardware. Table 2.1 summarizes the hardware and software specifications."
    )

    headers_2_1 = ["Resource Category", "Component / Specification", "Minimum Requirement", "Recommended Deployment Specification"]
    data_2_1 = [
        ["Host Hardware", "Processor (CPU)", "Dual-Core 2.0 GHz (x86_64)", "Intel Core i5 / AMD Ryzen 5 / Apple M-Series (Quad-Core+)"],
        ["Host Hardware", "System Memory (RAM)", "4 GB DDR4", "8 GB to 16 GB DDR4/DDR5"],
        ["Host Hardware", "Persistent Storage", "20 GB available SSD", "256 GB NVMe Solid State Drive"],
        ["Host Hardware", "Network Connectivity", "Broadband 2 Mbps", "High-speed broadband 50+ Mbps with low RPC latency"],
        ["Client Devices", "Display / Input Devices", "1024x768 resolution", "1920x1080 display with integrated HD web camera for QR scanning"],
        ["Operating System", "System OS Platform", "Windows 10 / Ubuntu 20.04", "Windows 11 / Ubuntu 22.04 LTS / macOS Sonoma"],
        ["Runtime Environment", "Server Engine", "Node.js v18.0.0 LTS", "Node.js v20.10.0 LTS with npm v10.x"],
        ["Database Tier", "Document Persistence", "MongoDB v5.0 (Local)", "MongoDB Atlas Cloud Cluster v6.0+ (M0/M10 Tier)"],
        ["Blockchain Tier", "Consensus Protocol", "Ethereum Sepolia Testnet", "Ethereum Sepolia with dedicated Alchemy JSON-RPC Node"],
        ["Client Wallet", "Cryptographic Signer", "MetaMask Extension v11.x", "MetaMask v12.x on Chrome / Brave / Firefox"]
    ]
    col_w_2_1 = [Inches(1.2), Inches(1.5), Inches(1.4), Inches(1.67)]
    add_styled_table(doc, headers_2_1, data_2_1, col_w_2_1, "2.1", "Hardware and Software Specifications")

    style_heading_1(doc, "2.4 TECHNOLOGY STACK JUSTIFICATION")
    add_body_p(
        doc,
        "Table 2.2 enumerates the complete technology stack used in WarrantyVault, outlining the exact operational role of each component "
        "and the technical justifications for its adoption."
    )

    headers_2_2 = ["Technology / Tool", "Version", "Operational Role in WarrantyVault"]
    data_2_2 = [
        ["React", "v19.0.0", "Reactive client-side Single Page Application user interface"],
        ["Vite", "v5.4.0", "Frontend build tool, local HMR dev server, and proxy routing"],
        ["Node.js", "v20.10.0 LTS", "Server-side JavaScript runtime for backend execution"],
        ["Express.js", "v4.22.3", "REST API routing, security middleware, and HTTP controllers"],
        ["TypeScript", "v5.3.3", "Static type checking across backend services and test suites"],
        ["MongoDB Atlas", "v6.0 Cloud", "Managed cloud document persistence for warranties and users"],
        ["Mongoose", "v9.10.1", "ODM schema enforcement, pre-save hooks, and indexing"],
        ["Solidity", "^0.8.20", "Smart contract programming language for WarrantyManager.sol"],
        ["Hardhat", "v2.22.2", "EVM compilation, automated testing, and Sepolia deployment scripts"],
        ["Ethers.js", "v6.17.0", "Client and backend library for interacting with EVM contracts"],
        ["MetaMask", "v12.x", "Non-custodial browser wallet for signing blockchain transactions"],
        ["Alchemy RPC", "v2 API", "High-availability JSON-RPC gateway to Ethereum Sepolia"],
        ["QRCode / HTML5-QRCode", "v1.5.4", "Server-side QR generation and browser camera barcode parsing"]
    ]
    col_w_2_2 = [Inches(1.8), Inches(1.1), Inches(2.87)]
    add_styled_table(doc, headers_2_2, data_2_2, col_w_2_2, "2.2", "Technology Stack and Framework Justifications")

    style_heading_1(doc, "2.5 USER ROLES AND RESPONSIBILITIES")
    add_body_p(
        doc,
        "The system enforces strict role-based operational scoping, distinguishing between five distinct platform personas:"
    )
    add_bullet_p(
        doc,
        "• 1. Manufacturer / OEM Administrator:",
        "Responsible for registering genuine hardware assets, assigning serial numbers, specifying warranty coverage durations, and signing blockchain minting transactions."
    )
    add_bullet_p(
        doc,
        "• 2. Authorized Retail Merchant:",
        "Operates point-of-sale terminals to bind sales receipts to registered hardware units and execute the activateWarranty transaction upon customer purchase."
    )
    add_bullet_p(
        doc,
        "• 3. Product Owner / Customer:",
        "Authenticates via email or SIWE wallet to monitor personal warranty terms, download QR SmartLabels, file repair claims, and initiate secondary-market resale transfers."
    )
    add_bullet_p(
        doc,
        "• 4. Certified Service Center Technician:",
        "Audits physical hardware against blockchain records, reviews historical claim logs, and executes claimWarranty operations when repairs are fulfilled."
    )
    add_bullet_p(
        doc,
        "• 5. Public Verifier / Pre-Owned Buyer:",
        "Anonymous third party who evaluates product authenticity, residual warranty duration, and servicing legitimacy via zero-gas verification portals."
    )

    style_heading_1(doc, "2.6 FEASIBILITY STUDY")
    add_body_p(
        doc,
        "A multi-dimensional feasibility study confirms the practicality and viability of the WarrantyVault platform:"
    )
    add_bullet_p(
        doc,
        "• Technical Feasibility:",
        "The project leverages mature, production-proven web frameworks (React, Express, MongoDB) paired with the robust Ethereum Virtual Machine ecosystem. Comprehensive unit tests confirm that smart contracts execute predictably on Sepolia."
    )
    add_bullet_p(
        doc,
        "• Economic Feasibility:",
        "The prototype was constructed using open-source libraries and public testnet infrastructure, incurring zero licensing fees. In enterprise production, migrating to Ethereum Layer-2 rollups reduces transaction gas fees to fractions of a cent per registration, delivering immense cost savings compared to the millions lost annually to warranty fraud."
    )
    add_bullet_p(
        doc,
        "• Operational Feasibility:",
        "By offering zero-gas public verification that requires no cryptocurrency wallet or token balance, WarrantyVault removes all friction for consumers and field auditors, ensuring immediate real-world usability."
    )

    style_heading_1(doc, "2.7 SYSTEM CONSTRAINTS")
    add_body_p(
        doc,
        "The current implementation operates under the following technical and external constraints:"
    )
    add_bullet_p(
        doc,
        "• Test Network Confirmation Times:",
        "Ethereum Sepolia block production averages 12 to 15 seconds. Write transactions require block mining confirmation before on-chain status is sealed; however, public reads execute instantaneously via read-only RPC calls."
    )
    add_bullet_p(
        doc,
        "• RPC Gateway Throttling:",
        "Free-tier Alchemy RPC endpoints impose rate limits (e.g., 300 compute units per second), requiring backend caching and retry mechanisms."
    )
    add_bullet_p(
        doc,
        "• Browser Permission Constraints:",
        "Dynamic camera-based QR code scanning requires explicit user permission to access mobile or desktop webcam hardware streams."
    )

    style_heading_1(doc, "2.8 BLOCKCHAIN AND SMART CONTRACT PREREQUISITES")
    add_body_p(
        doc,
        "The blockchain consensus tier provides immutable auditability for critical product lifecycle events. The specific prerequisites include:"
    )
    add_bullet_p(
        doc,
        "•",
        "A secure, gas-optimized Solidity smart contract (WarrantyManager.sol) compiled with Solidity v0.8.20 and optimization enabled (200 runs)."
    )
    add_bullet_p(
        doc,
        "•",
        "Deployment to the public Ethereum Sepolia test network at contract address: 0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F (Chain ID: 11155111)."
    )
    add_bullet_p(
        doc,
        "•",
        "Integration of Ethers.js v6 for establishing contract abstractions, formatting call payloads, and decoding returned structs and event logs."
    )
    add_bullet_p(
        doc,
        "•",
        "MetaMask browser wallet integration for secure user-side transaction signing and account management without exposing private keys."
    )
    add_bullet_p(
        doc,
        "•",
        "Dedicated Alchemy Ethereum Sepolia RPC gateway providing reliable network transmission and real-time block event subscriptions."
    )

    style_heading_1(doc, "2.9 SECURITY AND PRIVACY REQUIREMENTS")
    add_body_p(
        doc,
        "To protect consumer privacy and defend against the OWASP Top 10 vulnerabilities, WarrantyVault enforces strict security measures:"
    )
    add_bullet_p(
        doc,
        "• Customer PII Protection:",
        "Customer email addresses are never stored in plaintext on the public Ethereum ledger; instead, they are hashed using Keccak-256 (bytes32 customerEmailHash), ensuring complete compliance with global privacy regulations."
    )
    add_bullet_p(
        doc,
        "• Reentrancy Protection:",
        "All state-modifying smart contract functions (registerProductWithDetails, activateWarranty, claimWarranty, transferWarranty) are protected with a nonReentrant mutex lock."
    )
    add_bullet_p(
        doc,
        "• Input Validation & Sanitization:",
        "All API endpoints validate incoming request parameters using strict Zod schemas, enforcing alphanumeric constraints, trimming whitespace, and rejecting disallowed script tags."
    )
    add_bullet_p(
        doc,
        "• DoS & Brute-Force Rate Limiting:",
        "Express endpoints enforce IP-based rate limiting (100 requests per 15-minute window), preventing denial-of-service floods and brute-force serial enumeration."
    )
    add_bullet_p(
        doc,
        "• Helmet & CORS Hardening:",
        "The HTTP server sets standard security headers (Content Security Policy, X-Frame-Options, HSTS) via Helmet and restricts API invocations to whitelisted origins."
    )

    style_heading_1(doc, "2.10 STAKEHOLDER RESPONSIBILITY MATRIX")
    add_body_p(
        doc,
        "Table 2.3 defines the Stakeholder Responsibility Matrix, detailing the alignment between institutional participants, "
        "functional responsibilities, and access control mechanisms across the platform."
    )

    headers_2_3 = ["Stakeholder Role", "Functional Responsibility", "System Security & Access Controls"]
    data_2_3 = [
        ["System Administrator", "Platform governance, role provisioning, contract ownership.", "Root-level JWT & deployer wallet; restricted /api/admin/* access."],
        ["Manufacturer Admin", "Product registration, serial minting, canonical hash generation.", "Tenant-scoped JWT ('manufacturer'); access to /api/warranty/register."],
        ["Retail Merchant", "Sales invoice binding, warranty duration activation.", "Role-scoped JWT ('retailer'); access to /api/warranty/activate."],
        ["Product Owner / Customer", "Wallet viewing, QR SmartLabel access, resale transfer, claims.", "Customer JWT or SIWE session; access strictly to owned devices."],
        ["Service Center Engineer", "Hardware inspection, claim adjudication, repair logging.", "Role-scoped JWT ('service_center'); access to /api/warranty/claim."],
        ["Public Verifier", "Product authenticity audit, warranty expiration confirmation.", "Zero-authentication, zero-gas public access; rate-limited view calls."]
    ]
    col_w_2_3 = [Inches(1.5), Inches(2.2), Inches(2.07)]
    add_styled_table(doc, headers_2_3, data_2_3, col_w_2_3, "2.3", "Stakeholder Responsibility Matrix")

    style_heading_1(doc, "2.11 BLOCK DIAGRAM")
    add_body_p(
        doc,
        "Figure 2.1 illustrates the high-level distributed block architecture of WarrantyVault, highlighting the interaction pathways "
        "between the React client presentation tier, the Express application and cryptographic engine, the MongoDB Atlas persistence "
        "tier, and the Ethereum Sepolia blockchain network."
    )

    add_figure(doc, 'report_assets/fig2_1_block_diagram.png', "2.1", "Block Diagram of Distributed Architecture")

    add_body_p(
        doc,
        "The block diagram highlights the architectural segregation between public read paths and authenticated write paths: public "
        "verifiers query cached data and read-only JSON-RPC view calls with zero gas friction, while authenticated OEMs and retailers "
        "dispatch signed state-changing transactions through MetaMask to anchor records permanently on Ethereum Sepolia."
    )

    doc.add_page_break()
