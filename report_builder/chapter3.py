from docx.shared import Inches, Pt
from report_builder.helpers import (
    style_heading_chapter, style_heading_1, style_heading_2, style_heading_3,
    add_body_p, add_bullet_p, add_figure, add_styled_table
)

def add_chapter_3(doc):
    style_heading_chapter(doc, "CHAPTER 3 – DESIGN SPECIFICATION")

    add_body_p(
        doc,
        "This chapter articulates the comprehensive design specifications of WarrantyVault, encompassing the multi-tier system "
        "architecture, module procedural designs, actor use cases, data flow diagrams (DFDs), database collection schemas, blockchain "
        "storage layouts, sequence interaction flows, and deployment topology."
    )

    style_heading_1(doc, "3.1 SYSTEM ARCHITECTURE")
    add_body_p(
        doc,
        "WarrantyVault is structured as a decoupled four-tier decentralized application (DApp). The architecture cleanly segregates "
        "responsibilities across the Presentation Tier, the Security & API Gateway Tier, the Application & Cryptographic Tier, and the "
        "Persistence & Blockchain Consensus Tier, as illustrated in Figure 3.1."
    )

    add_figure(doc, 'report_assets/fig3_1_layered_arch.png', "3.1", "System Architecture Layered Framework")

    add_body_p(
        doc,
        "The Presentation Tier utilizes React 19 and Vite 5 to deliver responsive client interfaces with real-time state synchronization. "
        "The Security & Gateway Tier enforces Helmet security headers, Express rate limiters, CORS whitelisting, and role-based JWT / SIWE "
        "guards. The Application Tier executes canonical SHA-256 stream hashing, Zod schema validation, and dynamic QR SmartLabel matrix "
        "generation. Finally, the Persistence & Consensus Tier pairs MongoDB Atlas multi-document collections with Ethereum Sepolia, where "
        "WarrantyManager.sol enforces decentralized consensus."
    )

    style_heading_1(doc, "3.2 SYSTEM MODULES")
    add_body_p(
        doc,
        "The software codebase is organized into seven major functional modules designed around the product warranty lifecycle, as "
        "summarized in Table 3.1."
    )

    headers_3_1 = ["Module Name", "Primary Operational Role in WarrantyVault"]
    data_3_1 = [
        ["Dashboard Module", "Centralized operational overview displaying product counts, active warranties, and live Sepolia activity"],
        ["Product Management", "Allows manufacturers to enter hardware specifications, assign serial numbers, and mint on-chain records"],
        ["Warranty Management", "Maintains active warranty statuses, coverage duration months, and point-of-sale invoice associations"],
        ["Customer Portal", "Provides customers with secure email-based self-service access to personal registered warranty records"],
        ["Verify Warranty Module", "Executes zero-gas public verification via Product ID lookup, serial matching, or camera QR scanning"],
        ["Transfer Warranty Module", "Guides device owners through a 4-step wizard to reassign warranties during secondary-market resale"],
        ["Blockchain Monitor Module", "Displays real-time Ethereum Sepolia network status, contract addresses, connected wallets, and logs"]
    ]
    col_w_3_1 = [Inches(2.0), Inches(3.77)]
    add_styled_table(doc, headers_3_1, data_3_1, col_w_3_1, "3.1", "Major System Modules")

    style_heading_1(doc, "3.3 USE CASES")
    add_body_p(
        doc,
        "Figure 3.2 presents the Use-Case Diagram for WarrantyVault, modeling the functional interactions between the four primary system "
        "actors (Manufacturer, Retailer, Customer / Owner, Public Verifier) and the supported application capabilities within the system boundary."
    )

    add_figure(doc, 'report_assets/fig3_6_use_case_diagram.png', "3.2", "Use-Case Diagram for Supported Actor Workflows")

    add_body_p(
        doc,
        "As depicted, Manufacturers interact with product registration and identity minting; Retailers execute point-of-sale invoice "
        "binding and warranty activation; Customers access their personal warranty wallet, download digital certificates, file repair "
        "claims, and execute resale transfers; and Public Verifiers audit device legitimacy without holding cryptocurrency."
    )

    style_heading_1(doc, "3.4 DATA FLOW")
    add_body_p(
        doc,
        "Figure 3.3 illustrates the end-to-end operational lifecycle workflow, tracing how hardware data cascades from initial OEM "
        "manufacturing through retail activation, customer wallet accession, repair claim adjudication, and public verification."
    )

    add_figure(doc, 'report_assets/fig3_2_system_workflow.png', "3.3", "End-to-End Product Lifecycle Workflow")

    add_body_p(
        doc,
        "Data movement is modeled in detail across multiple Data Flow Diagram (DFD) abstractions. At Context Level 0, the system "
        "interfaces with Manufacturers, Retailers, Customers, and Public Verifiers. Figure 3.4 illustrates the Level 1 Data Flow Diagram, "
        "showing data routing through authentication, validation, SHA-256 canonical hashing, database persistence, and smart contract anchoring."
    )

    add_figure(doc, 'report_assets/fig3_3_dfd_level1.png', "3.4", "DFD Level - 1 Diagram (Operational Verification Flow)")

    add_body_p(
        doc,
        "Figure 3.5 presents the DFD Level 2 sub-process diagram, detailing how public verification requests undergo parameter sanitization "
        "(Process 2.1), canonical SHA-256 hashing (Process 2.2), and Sepolia on-chain consensus matching (Process 2.3)."
    )

    add_figure(doc, 'report_assets/fig3_4_dfd_level2.png', "3.5", "DFD Level - 2 Diagram (Sub-process Hash Verification)")

    style_heading_1(doc, "3.5 DATABASE DESIGN")
    add_body_p(
        doc,
        "The persistence tier uses MongoDB Atlas cloud document storage with explicit multi-attribute indexing to guarantee sub-4ms "
        "query resolution. Figure 3.6 illustrates the Entity Relationship (ER) diagram mapping relational linkages between User accounts, "
        "Warranty documents, and Verification Logs alongside the finite state machine governing on-chain lifecycle transitions."
    )

    add_figure(doc, 'report_assets/fig3_5_er_state_model.png', "3.6", "ER Diagram & State Transition Model")

    add_body_p(
        doc,
        "Tables 3.2, 3.3, and 3.4 detail the document collection schemas for Users, Warranties, and Verification Logs."
    )

    headers_3_2 = ["Field Name", "BSON Type", "Description / Constraints"]
    data_3_2 = [
        ["_id", "ObjectId", "Unique immutable document identifier."],
        ["email", "String (Indexed)", "Unique user email address enforced by sparse index."],
        ["passwordHash", "String", "12-round salted bcrypt digest (excluded from default queries)."],
        ["walletAddress", "String (Indexed)", "Ethereum wallet address for SIWE cryptographic login."],
        ["role", "String (Enum)", "'manufacturer', 'retailer', 'customer', 'service_center', 'admin'."],
        ["name", "String", "Full legal name of the user or corporate entity."],
        ["organization", "String", "Affiliated corporate or commercial enterprise name."],
        ["isVerified", "Boolean", "Operational vetting and verification flag."]
    ]
    col_w_3_2 = [Inches(1.5), Inches(1.5), Inches(2.77)]
    add_styled_table(doc, headers_3_2, data_3_2, col_w_3_2, "3.2", "Users Collection Document Schema")

    headers_3_3 = ["Field Name", "BSON Type", "Description / Constraints"]
    data_3_3 = [
        ["_id", "ObjectId", "Unique immutable warranty document identifier."],
        ["productId", "String (Unique)", "Primary hardware SKU / identifier (case-insensitive indexed)."],
        ["productName", "String", "Commercial trade name of the hardware item."],
        ["brand", "String", "Registered manufacturer brand (defaults to 'Verified Brand')."],
        ["modelNumber", "String", "Manufacturer hardware model number."],
        ["serialNumber", "String (Indexed)", "Factory serial number etched on device chassis."],
        ["warrantyPeriodMonths", "Number", "Total warranty duration in months (1 to 120)."],
        ["warrantyStatus", "String (Enum)", "'NOT_ACTIVATED', 'ACTIVE', 'EXPIRED', 'CLAIMED', 'TRANSFERRED'."],
        ["customerEmail", "String (Indexed)", "Purchaser email address (masked in public responses)."],
        ["customerWallet", "String", "Purchaser Ethereum wallet address."],
        ["manufacturerAddress", "String", "Ethereum address of the minting OEM."],
        ["invoiceNumber", "String", "Retail point-of-sale invoice identifier."],
        ["integrityHash", "String", "64-character hexadecimal SHA-256 canonical identity digest."],
        ["blockchainTransactionHash", "String", "Confirmed Sepolia transaction hash proving blockchain anchoring."]
    ]
    col_w_3_3 = [Inches(1.6), Inches(1.4), Inches(2.77)]
    add_styled_table(doc, headers_3_3, data_3_3, col_w_3_3, "3.3", "Warranties Collection Document Schema")

    headers_3_4 = ["Field Name", "BSON Type", "Description / Constraints"]
    data_3_4 = [
        ["_id", "ObjectId", "Unique audit log identifier."],
        ["productId", "String (Indexed)", "Identifier of the product audited."],
        ["verificationMode", "String (Enum)", "Audit modality: 'QR_SCAN', 'SERIAL_LOOKUP', 'PDF_CERTIFICATE'."],
        ["ipAddress", "String", "Anonymized client IP address of the verifier."],
        ["status", "String (Enum)", "Audit verdict: 'VALID', 'EXPIRED', 'CLAIMED', 'INVALID'."],
        ["createdAt", "Date", "Timestamp recording the verification event."]
    ]
    col_w_3_4 = [Inches(1.5), Inches(1.5), Inches(2.77)]
    add_styled_table(doc, headers_3_4, data_3_4, col_w_3_4, "3.4", "Verification Logs Audit Collection Schema")

    style_heading_1(doc, "3.6 BLOCKCHAIN ARCHITECTURE & SMART CONTRACT DESIGN")
    add_body_p(
        doc,
        "The blockchain consensus tier consists of the deployed WarrantyManager.sol smart contract, Alchemy RPC endpoints, and Ethers.js "
        "bindings. Table 3.5 outlines the on-chain storage mapping layout enforced on Ethereum Sepolia."
    )

    headers_3_5 = ["Variable Name", "Solidity Type", "Operational Role / Storage Slot"]
    data_3_5 = [
        ["owner", "address", "Contract deployer and root governance account."],
        ["manufacturers", "mapping(address => bool)", "Authorized manufacturer accounts permitted to mint products."],
        ["retailers", "mapping(address => bool)", "Authorized retail merchant accounts permitted to activate warranties."],
        ["products", "mapping(string => Product)", "Maps productId to on-chain Product hardware struct."],
        ["warranties", "mapping(string => Warranty)", "Maps productId to on-chain Warranty state struct."],
        ["warrantyIds", "string[]", "Enumerable dynamic array of all registered product identifiers."]
    ]
    col_w_3_5 = [Inches(1.4), Inches(1.8), Inches(2.57)]
    add_styled_table(doc, headers_3_5, data_3_5, col_w_3_5, "3.5", "Ethereum Sepolia Smart Contract Storage Mapping")

    style_heading_1(doc, "3.7 SEQUENCE FLOWS")
    add_body_p(
        doc,
        "Figure 3.7 models the message exchange sequence executed during Product Registration and Warranty Creation. The manufacturer "
        "submits hardware attributes via the React frontend, signs the on-chain transaction through MetaMask, and commits the canonical "
        "hash to MongoDB Atlas upon Sepolia receipt confirmation."
    )

    add_figure(doc, 'report_assets/fig3_7_seq_registration.png', "3.7", "Sequence Diagram: Product Registration & Warranty Creation")

    add_body_p(
        doc,
        "Figure 3.8 models the message sequence executed during Zero-Gas Public Verification. The verifier scans a QR code or inputs "
        "a Product ID; the backend retrieves the MongoDB record, verifies SHA-256 canonical integrity, queries Sepolia via an eth_call view "
        "method, masks customer PII, and returns the verified authenticity card."
    )

    add_figure(doc, 'report_assets/fig3_8_seq_verification.png', "3.8", "Sequence Diagram: Zero-Gas Public Verification & Audit")

    style_heading_1(doc, "3.8 ARCHITECTURAL RESPONSIBILITIES & DEPLOYMENT TOPOLOGY")
    add_body_p(
        doc,
        "Figure 3.9 delineates the architectural boundary between on-chain blockchain consensus responsibilities and off-chain application "
        "services, illustrating how customer privacy is safeguarded while achieving tamper-proof immutability."
    )

    add_figure(doc, 'report_assets/fig3_9_blockchain_interaction.png', "3.9", "On-Chain vs Off-Chain Architectural Responsibilities")

    add_body_p(
        doc,
        "Figure 3.10 illustrates the physical and cloud deployment topology, depicting network pathways between client devices, the Node.js "
        "Express server host, MongoDB Atlas replica sets, and Ethereum Sepolia validator nodes."
    )

    add_figure(doc, 'report_assets/fig3_10_deployment_diagram.png', "3.10", "Physical and Cloud Deployment Architecture")

    doc.add_page_break()
