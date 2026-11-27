from docx.shared import Pt
from report_builder.helpers import (
    style_heading_chapter, style_heading_1, style_heading_2, style_heading_3,
    add_body_p, add_bullet_p
)

def add_chapter_1(doc):
    style_heading_chapter(doc, "CHAPTER 1 - INTRODUCTION")

    style_heading_1(doc, "1.1 BACKGROUND")
    add_body_p(
        doc,
        "Product warranties are an essential component of the commercial relationship between original equipment manufacturers "
        "(OEMs), retail merchants, certified service centers, and consumers. A warranty serves as a binding legal and operational "
        "guarantee that a purchased hardware product will receive technical repair, component replacement, or eligible compensation "
        "should a defect manifest within a prescribed timeframe. However, in contemporary commerce, warranty information is severely "
        "fragmented across printed thermal paper receipts, warranty cards, email confirmations, retailer ERP systems, manufacturer "
        "databases, and independent service logs. This structural fragmentation makes it exceptionally difficult for consumers to "
        "maintain and retrieve valid proof of coverage throughout the multi-year lifecycle of an asset."
    )
    add_body_p(
        doc,
        "The Smart Digital Warranty and Product Lifecycle Management System is engineered to resolve these challenges by providing "
        "a unified, web-based digital platform for managing end-to-end product and warranty information. Branded as WarrantyVault, "
        "the system consolidates product registration, point-of-sale warranty activation, public authenticity verification, customer "
        "self-service wallet tracking, secondary-market warranty transfers, and lifecycle servicing logs within a cohesive full-stack "
        "web application."
    )
    add_body_p(
        doc,
        "To establish absolute provenance and eliminate unauthorized database manipulation, WarrantyVault integrates public blockchain "
        "technology as an immutable trust layer. The system features a custom Solidity smart contract (WarrantyManager.sol) deployed on "
        "the Ethereum Sepolia test network. This contract anchors critical product identity structures, warranty activation timestamps, "
        "ownership transfer events, and repair claims directly on-chain, providing cryptographic transparency and permanent auditability "
        "verifiable via blockchain explorers like Etherscan."
    )
    add_body_p(
        doc,
        "The application architecture comprises a high-performance React 19 and Vite 5 frontend, an enterprise Node.js Express.js "
        "TypeScript REST backend, MongoDB Atlas cloud document persistence, and Ethers.js integration for interacting with MetaMask "
        "and Ethereum Sepolia RPC nodes. The platform offers dedicated operational personas for manufacturers and customers, streamlining "
        "hardware registration, personal warranty management, and zero-gas public verification."
    )

    style_heading_1(doc, "1.2 PROBLEM STATEMENT")
    add_body_p(
        doc,
        "Traditional warranty governance relies heavily on physical documentation and disparate centralized databases, introducing "
        "several critical vulnerabilities across the consumer electronics and industrial equipment sectors:"
    )
    add_bullet_p(
        doc,
        "• Loss and Physical Degradation of Paper Documentation:",
        "Thermal paper invoices fade into illegibility within months due to ambient heat, sunlight, and friction. Studies indicate that up to 40% of consumers cannot produce original receipts when hardware faults occur, resulting in disputed claims or unfair out-of-pocket expenses."
    )
    add_bullet_p(
        doc,
        "• Susceptibility to Return Fraud and Receipt Counterfeiting:",
        "Centralized, paper-reliant models enable bad actors to forge purchase invoices using desktop graphic software, altering purchase dates, serial numbers, and retailer logos to obtain illegitimate warranty replacements for stolen, counterfeit, or expired goods."
    )
    add_bullet_p(
        doc,
        "• Vulnerability to Centralized Database Alteration:",
        "Conventional vendor databases are prone to administrative privilege abuse, insider corruption, ransomware extortion, and data synchronization failures. An unauthorized operator or compromised service account can modify warranty terms without leaving an unalterable audit trail."
    )
    add_bullet_p(
        doc,
        "• Secondary Market Information Asymmetry:",
        "When hardware is resold across peer-to-peer marketplaces, prospective buyers have no reliable mechanism to verify whether an item remains under legitimate manufacturer warranty, has undergone prior component repairs, or represents counterfeit stock."
    )
    add_bullet_p(
        doc,
        "• High Administrative Overhead and Verification Delays:",
        "Manual verification across disconnected retailer and OEM databases requires days or weeks of back-and-forth communication, creating significant operational friction for service technicians and consumers."
    )
    add_body_p(
        doc,
        "Consequently, there is an urgent industrial need for a centralized, tamper-proof digital system that organizes warranty records, "
        "guarantees customer access, validates authenticity in real time, securely records lifecycle operations on an immutable blockchain, "
        "supports peer-to-peer ownership transfers, and minimizes dependence on paper documentation."
    )

    style_heading_1(doc, "1.3 MOTIVATION")
    add_body_p(
        doc,
        "The primary motivation for WarrantyVault is the necessity to transition warranty management from fragile, fragmented paper "
        "processes into a verifiable, accessible, and mathematically provable digital ecosystem. By unifying customer records into a single "
        "digital wallet interface, consumers are liberated from the burden of retaining physical paper receipts across multi-year asset lifespans."
    )
    add_body_p(
        doc,
        "Furthermore, blockchain technology introduces profound architectural advantages. By committing critical warranty states to an "
        "immutable distributed ledger, WarrantyVault eliminates single points of trust. Instead of relying solely on the goodwill of an "
        "individual enterprise database, customers and third-party auditors obtain cryptographic evidence that an operation was immutably "
        "minted on the Ethereum network."
    )
    add_body_p(
        doc,
        "From an engineering perspective, this project demonstrates how modern Web2 frameworks (React, Express, MongoDB Atlas) can be "
        "harmoniously integrated with Web3 protocols (Solidity, Ethereum Sepolia, Ethers.js, MetaMask). Rather than creating an unwieldy "
        "blockchain-only application with high gas costs and steep user learning curves, WarrantyVault achieves a balanced hybrid design: "
        "high-volume data and rich user interfaces remain fast and responsive off-chain, while essential proofs, state transitions, and "
        "integrity hashes are anchored on-chain."
    )

    style_heading_1(doc, "1.4 AIM OF THE PROJECT")
    add_body_p(
        doc,
        "The overarching aim of the Smart Digital Warranty and Product Lifecycle Management System is to design, develop, and empirically "
        "evaluate a centralized, web-based platform for managing product warranties and hardware lifecycle information, leveraging "
        "Ethereum blockchain consensus and deterministic cryptographic hashing to provide transparent, tamper-proof, and verifiable "
        "records for post-sales operations."
    )

    style_heading_1(doc, "1.5 OBJECTIVES")
    add_body_p(
        doc,
        "To achieve the articulated aim, the specific technical objectives of the project are defined as follows:"
    )
    add_bullet_p(
        doc,
        "1.",
        "To engineer a responsive, centralized web application for digital product registration and multi-role warranty administration."
    )
    add_bullet_p(
        doc,
        "2.",
        "To implement an OEM manufacturer dashboard for registering hardware specifications, assigning factory serials, and tracking fleet warranties."
    )
    add_bullet_p(
        doc,
        "3.",
        "To create an authenticated customer warranty wallet enabling product owners to view active protection plans matched to their email address."
    )
    add_bullet_p(
        doc,
        "4.",
        "To build a zero-gas public verification module that validates hardware authenticity and warranty validity via Product ID search or camera QR code scanning."
    )
    add_bullet_p(
        doc,
        "5.",
        "To design and deploy a gas-optimized Solidity smart contract (WarrantyManager.sol) governing registration, activation, claims, and ownership transfers."
    )
    add_bullet_p(
        doc,
        "6.",
        "To execute contract deployments and live testing on the public Ethereum Sepolia test network using Alchemy RPC infrastructure."
    )
    add_bullet_p(
        doc,
        "7.",
        "To integrate MetaMask for secure browser-based transaction signing, wallet authentication, and decentralized state interaction."
    )
    add_bullet_p(
        doc,
        "8.",
        "To establish a peer-to-peer warranty transfer workflow enabling verifiable ownership migration during secondary-market hardware resales."
    )
    add_bullet_p(
        doc,
        "9.",
        "To capture and display valid on-chain transaction hashes with direct hyperlinks to the Sepolia Etherscan blockchain explorer for independent verification."
    )
    add_bullet_p(
        doc,
        "10.",
        "To construct a deterministic SHA-256 canonical hashing engine that verifies localized database record integrity and instantly flags unauthorized alterations."
    )

    style_heading_1(doc, "1.6 SCOPE OF THE PROJECT")
    add_body_p(
        doc,
        "The functional and architectural scope of WarrantyVault encompasses the complete digital lifecycle of consumer and commercial "
        "hardware products:"
    )
    
    style_heading_2(doc, "1.6.1 Product Management")
    add_body_p(
        doc,
        "The system provides comprehensive capabilities to capture and store primary hardware attributes, including unique alphanumeric "
        "Product IDs, product trade names, registered brands, factory serial numbers, hardware images, and initial warranty coverage terms. "
        "Registered hardware assets are indexed and displayed across consolidated inventory dashboards."
    )

    style_heading_2(doc, "1.6.2 Warranty Management")
    add_body_p(
        doc,
        "The platform maintains active warranty states linked to physical units. It tracks activation dates, computes exact coverage "
        "expiration timestamps based on configured duration months, and maintains servicing logs and claim histories."
    )

    style_heading_2(doc, "1.6.3 Customer Access")
    add_body_p(
        doc,
        "Customers access their digital warranties by submitting their registered email address. The system normalizes the input email, "
        "queries matching records from MongoDB Atlas, and presents an interactive personal wallet displaying warranty status badges "
        "(ACTIVE, CLAIMED, EXPIRED, TRANSFERRED) alongside direct action controls."
    )

    style_heading_2(doc, "1.6.4 Warranty Verification")
    add_body_p(
        doc,
        "WarrantyVault exposes open public verification endpoints allowing any consumer, retailer, or repair technician to verify "
        "product provenance. The interface queries indexed application records and cross-references smart contract state via zero-gas "
        "JSON-RPC view calls, returning an authenticated status badge and Etherscan link in under 20 milliseconds."
    )

    style_heading_2(doc, "1.6.5 Warranty Transfer")
    add_body_p(
        doc,
        "The application incorporates a dedicated 4-step wizard for transferring active warranties during secondary-market device sales. "
        "The workflow captures the buyer's email address and Ethereum wallet address, verifies existing ownership, and commits the transfer "
        "to both MongoDB and the Ethereum Sepolia smart contract."
    )

    style_heading_2(doc, "1.6.6 Blockchain Integration")
    add_body_p(
        doc,
        "All critical state transitions are immutably anchored to Ethereum Sepolia. The system uses Ethers.js to bind application events "
        "to smart contract functions, capturing cryptographic block receipts, gas expenditures, and transaction hashes."
    )

    style_heading_2(doc, "1.6.7 Product Lifecycle Management")
    add_body_p(
        doc,
        "The platform models the entire product journey from initial manufacturing (NOT_ACTIVATED) through retail purchase (ACTIVE), "
        "secondary resale (TRANSFERRED), and technical repair (CLAIMED), delivering an unbroken audit trail for all stakeholders."
    )

    style_heading_1(doc, "1.7 SIGNIFICANCE OF THE PROJECT")
    add_body_p(
        doc,
        "WarrantyVault represents a significant advancement in post-sale hardware administration by addressing long-standing structural "
        "inefficiencies:"
    )
    add_bullet_p(
        doc,
        "• For Consumers:",
        "Provides a frictionless, lifetime digital warranty wallet accessible from any browser, eliminating anxiety surrounding lost or illegible paper invoices."
    )
    add_bullet_p(
        doc,
        "• For Manufacturers and Retailers:",
        "Eradicates fraudulent warranty claims and return abuse, streamlines post-sales service adjudication, and delivers consolidated operational analytics."
    )
    add_bullet_p(
        doc,
        "• For Pre-Owned Hardware Markets:",
        "Establishes trustless device provenance, enabling secondary-market buyers to verify residual warranty duration and authentic servicing history, thereby preserving asset resale value."
    )
    add_bullet_p(
        doc,
        "• For Technical Academia:",
        "Demonstrates an enterprise-grade hybrid architecture combining high-speed cloud document databases with EVM decentralized ledgers, proving that Web3 security can be achieved without sacrificing Web2 performance."
    )

    style_heading_1(doc, "1.8 EXISTING SYSTEM")
    add_body_p(
        doc,
        "In current commercial ecosystems, product warranties are maintained through physical warranty cards, paper sales slips, vendor-specific "
        "web portals, retailer databases, confirmation emails, or isolated service center logs. A consumer purchasing a laptop or smartphone "
        "receives a paper invoice that must be physically preserved and presented at authorized service centers to prove coverage eligibility. "
        "Because records are maintained independently across non-communicating proprietary databases, validating whether a presented warranty "
        "is authentic requires tedious manual verification, phone confirmations, or administrative email exchanges."
    )

    style_heading_1(doc, "1.9 PROPOSED SYSTEM")
    add_body_p(
        doc,
        "The proposed Smart Digital Warranty and Product Lifecycle Management System resolves these deficiencies by establishing a "
        "unified, decentralized Web3 application architecture. The system comprises five primary structural layers:"
    )
    add_bullet_p(
        doc,
        "• Presentation Layer (React 19 / Vite 5):",
        "Delivers responsive, dark-mode themed interfaces including the Manufacturer Inventory Dashboard, Customer Wallet, Verify Portal, Transfer Wizard, and Blockchain Ledger Monitor."
    )
    add_bullet_p(
        doc,
        "• Application & API Layer (Node.js / Express / TypeScript):",
        "Hosts modular REST endpoints, applies Helmet security hardening, enforces Zod runtime schema validation, executes deterministic canonical SHA-256 integrity hashing, and generates dynamic QR SmartLabels."
    )
    add_bullet_p(
        doc,
        "• Persistence Layer (MongoDB Atlas):",
        "Provides indexed, high-throughput storage for User accounts, Warranty documents, and Verification Audit Logs, backed by an in-memory fallback cache."
    )
    add_bullet_p(
        doc,
        "• Web3 Integration Layer (Ethers.js v6 / MetaMask):",
        "Manages browser wallet connectivity, formats JSON-RPC calls, and facilitates cryptographic transaction signing."
    )
    add_bullet_p(
        doc,
        "• Blockchain Consensus Layer (Ethereum Sepolia / WarrantyManager.sol):",
        "Executes decentralized state machine logic, anchors immutable product and warranty structs, emits operational events, and preserves Keccak-256 customer PII hashes."
    )

    style_heading_1(doc, "1.10 MAJOR FEATURES OF THE PROPOSED SYSTEM")
    add_body_p(
        doc,
        "The core functional capabilities implemented within WarrantyVault include:"
    )
    add_bullet_p(
        doc,
        "• 1.10.1 Manufacturer Dashboard:",
        "Provides a real-time operational overview displaying total registered products, active warranty counts, expiring protections, resale transfer metrics, recent activity feeds, and connected Sepolia network status."
    )
    add_bullet_p(
        doc,
        "• 1.10.2 Product Registration & Minting:",
        "Allows authorized OEMs to enter hardware metadata, assign serials, calculate canonical SHA-256 digests, and anchor new units to the Sepolia blockchain via MetaMask."
    )
    add_bullet_p(
        doc,
        "• 1.10.3 Warranty Management & State Control:",
        "Maintains structured lifecycle states (NOT_ACTIVATED, ACTIVE, CLAIMED, EXPIRED, TRANSFERRED), associating coverage parameters with physical hardware IDs."
    )
    add_bullet_p(
        doc,
        "• 1.10.4 Customer Wallet Portal:",
        "Enables product owners to authenticate via email and retrieve all owned devices, inspect warranty expiration dates, and view verified digital certificates."
    )
    add_bullet_p(
        doc,
        "• 1.10.5 Multi-Modal Public Verification:",
        "Allows any auditor to verify hardware legitimacy via Product ID text search, serial matching, or camera-based QR SmartLabel scanning, executing sub-20ms zero-gas Sepolia view calls."
    )
    add_bullet_p(
        doc,
        "• 1.10.6 Secondary-Market Warranty Transfer:",
        "Facilitates verified ownership transitions during peer-to-peer resales, updating on-chain customer hashes and logging immutable transfer timestamps."
    )
    add_bullet_p(
        doc,
        "• 1.10.7 Real-Time Blockchain Monitoring:",
        "Displays live Sepolia network health, Chain ID (11155111), deployed smart contract address, connected wallet balance, and real-time transaction event logs."
    )
    add_bullet_p(
        doc,
        "• 1.10.8 Etherscan Audit Transparency:",
        "Provides clickable hyperlinks directly to the Sepolia Etherscan blockchain explorer for all confirmed transactions, ensuring total auditability."
    )

    style_heading_1(doc, "1.11 LIMITATIONS")
    add_body_p(
        doc,
        "While WarrantyVault successfully implements a robust, centralized digital warranty ecosystem, several operational "
        "constraints are acknowledged:"
    )
    add_bullet_p(
        doc,
        "• Test Network Deployment:",
        "The system is currently deployed on the Ethereum Sepolia test network; production commercial deployment would necessitate migration to an Ethereum Layer-2 rollup (e.g., Arbitrum One or Optimism) to ensure sub-cent gas costs and enterprise throughput."
    )
    add_bullet_p(
        doc,
        "• Dependency on External RPC Infrastructure:",
        "Public verification and on-chain interactions depend on connectivity to Alchemy RPC endpoints. Transient network congestion or rate limits on public testnet infrastructure can occasionally introduce minor query latency."
    )
    add_bullet_p(
        doc,
        "• Physical Tag Cloning Risks:",
        "While digital records are cryptographically tamper-proof, a printed paper QR code could theoretically be photocopied. Future production deployments would benefit from pairing blockchain SmartLabels with encrypted, tamper-evident NFC silicon chips."
    )

    style_heading_1(doc, "1.12 ORGANIZATION OF THE REPORT")
    add_body_p(
        doc,
        "The remainder of this project report is structured into six comprehensive chapters:"
    )
    add_bullet_p(
        doc,
        "• Chapter 2 – System Requirements:",
        "Articulates functional and non-functional requirements, hardware and software specifications, technology stack justifications, user personas, feasibility analysis, constraints, and high-level block architecture."
    )
    add_bullet_p(
        doc,
        "• Chapter 3 – Design Specification:",
        "Presents the 4-tier system architecture, module designs, use-case models, DFD Levels 1 and 2, ER entity models, database schemas, sequence diagrams, and deployment architecture."
    )
    add_bullet_p(
        doc,
        "• Chapter 4 – Implementation Details:",
        "Details MetaMask and Sepolia network setup, Alchemy RPC configuration, Solidity smart contract algorithms, Ethers.js integration, frontend React components, actual application screenshots, and backend REST services."
    )
    add_bullet_p(
        doc,
        "• Chapter 5 – Results and Discussion:",
        "Provides an exhaustive software testing report detailing testing strategies, environments, 14 comprehensive test cases, automated test suite execution metrics across 50 passing tests, latency benchmarks, and discussions."
    )
    add_bullet_p(
        doc,
        "• Chapter 6 – Conclusion:",
        "Summarizes research contributions, restates objectives, discusses resolved engineering challenges, articulates comparative advantages over legacy systems, outlines future enhancements, and lists academic references."
    )

    doc.add_page_break()
