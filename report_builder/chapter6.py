from docx.shared import Inches, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from report_builder.helpers import (
    style_heading_chapter, style_heading_1, style_heading_2, style_heading_3,
    add_body_p, add_bullet_p, add_styled_table
)

def add_chapter_6(doc):
    style_heading_chapter(doc, "CHAPTER 6 – CONCLUSION")

    add_body_p(
        doc,
        "This project has explored the design, implementation, and empirical evaluation of WarrantyVault, a decentralized, "
        "multi-role digital warranty and product lifecycle management ecosystem combining deterministic SHA-256 canonical hashing, "
        "MongoDB Atlas cloud document storage, and Ethereum Sepolia smart contract consensus."
    )

    style_heading_1(doc, "6.1 SUMMARY OF WORK")
    add_body_p(
        doc,
        "The project directly addressed the systemic vulnerabilities of paper invoices, counterfeit claims, and centralized "
        "database alteration in consumer hardware post-sale governance. A full-stack architecture was constructed featuring a "
        "responsive React 19 / Vite 5 client, an enterprise Node.js Express.js TypeScript backend, a MongoDB Atlas cloud database, "
        "and the WarrantyManager.sol Solidity contract deployed on the public Ethereum Sepolia testnet. The system enforces "
        "strict role-based access control, generates dynamic QR SmartLabels, protects customer PII via Keccak-256 on-chain hashing, "
        "and delivers zero-gas public verification."
    )

    style_heading_1(doc, "6.2 RESTATEMENT OF AIM AND OBJECTIVES")
    add_body_p(
        doc,
        "All research and technical objectives articulated in Chapter 1 were fully achieved:"
    )
    add_bullet_p(
        doc,
        "•",
        "Architected a multi-role Web3 application enabling seamless collaboration between manufacturers, retailers, consumers, and repair centers."
    )
    add_bullet_p(
        doc,
        "•",
        "Engineered a deterministic SHA-256 canonical hashing pipeline that mathematically detects single-attribute database tampering."
    )
    add_bullet_p(
        doc,
        "•",
        "Deployed an EVM-compliant smart contract (WarrantyManager.sol) anchoring product records on Ethereum Sepolia without exposing customer PII."
    )
    add_bullet_p(
        doc,
        "•",
        "Constructed a zero-gas public verification portal operating across Product ID lookups and dynamic camera QR code scanning."
    )
    add_bullet_p(
        doc,
        "•",
        "Implemented rigorous product lifecycle state management with anti-double-claim guards and secondary-market transfer capabilities."
    )

    style_heading_1(doc, "6.3 IMPLEMENTATION OUTCOMES")
    add_body_p(
        doc,
        "The platform demonstrated exceptional robustness, securing a 100% test pass rate across 50 automated testing scenarios. "
        "Public verification queries execute with an average latency of under 20 milliseconds, while browser-side QR camera scanning "
        "empowers consumers and technicians to audit hardware provenance instantaneously without paying gas fees or configuring "
        "cryptocurrency wallets."
    )

    style_heading_1(doc, "6.4 DESIGN AND IMPLEMENTATION ISSUES")
    add_bullet_p(
        doc,
        "• Balancing Privacy with Blockchain Immutability:",
        "Public blockchains expose all stored state. Storing customer email addresses or personal identities directly on-chain would violate global privacy regulations (GDPR/DPDP). This was resolved by computing Keccak-256 hashes of customer emails before on-chain submission, allowing on-chain cryptographic email verification (verifyCustomerEmail) without leaking personal data."
    )
    add_bullet_p(
        doc,
        "• Eliminating Consumer Gas Friction:",
        "Mandating cryptocurrency gas payments for public verification would prevent real-world adoption. This was resolved by structuring all verification endpoints as read-only JSON-RPC view calls (eth_call), providing instant zero-cost verification for verifiers."
    )
    add_bullet_p(
        doc,
        "• Maintaining State Integrity Across Lifecycle Transitions:",
        "If a warranty hash covered mutable operational states (such as claims or transfer history), any routine servicing event would invalidate the record's original integrity hash. This was resolved by defining a canonical identity payload restricted strictly to immutable physical attributes (productId, productName, brand, serialNumber, warrantyPeriodMonths)."
    )
    add_bullet_p(
        doc,
        "• Mitigating Duplicate Product Registration:",
        "Duplicate product IDs across factory batches or malicious re-registration attempts were prevented by enforcing unique sparse indexing in MongoDB Atlas combined with an in-memory normalization cache and on-chain existence checks (products[id].exists)."
    )

    style_heading_1(doc, "6.5 ADVANTAGES AND LIMITATIONS")
    
    style_heading_2(doc, "6.5.1 Advantages")
    add_bullet_p(
        doc,
        "• Absolute Immutability:",
        "Product identities and warranty terms are permanently sealed on Ethereum Sepolia, preventing retrospective falsification."
    )
    add_bullet_p(
        doc,
        "• Universal Accessibility:",
        "Zero-gas, browser-based verification enables any smartphone or desktop browser to validate hardware legitimacy in seconds."
    )
    add_bullet_p(
        doc,
        "• Secondary Market Trust:",
        "Verifiable ownership transfers boost pre-owned device liquidity by preserving residual warranty protection."
    )
    add_bullet_p(
        doc,
        "• Fault-Tolerant Dual Persistence:",
        "Pairing cloud document storage with an in-memory fallback engine ensures continuous platform availability."
    )

    style_heading_2(doc, "6.5.2 Limitations")
    add_bullet_p(
        doc,
        "• Public Testnet RPC Rate Limiting:",
        "Free-tier public Alchemy/Sepolia RPC gateways can experience transient rate limits or latency spikes during periods of high testnet congestion."
    )
    add_bullet_p(
        doc,
        "• Physical Tag Cloning Vulnerability:",
        "While digital records are mathematically tamper-proof, a printed paper QR sticker could theoretically be photocopied and affixed to a counterfeit device, necessitating physical tamper-evident holographic packaging or encrypted NFC tags in enterprise deployments."
    )
    add_bullet_p(
        doc,
        "• Internet Connectivity Dependency:",
        "Real-time on-chain verification requires an active network connection to reach Ethereum Sepolia RPC endpoints."
    )

    p_tbl_intro = doc.add_paragraph()
    p_tbl_intro.paragraph_format.space_before = Pt(8)
    p_tbl_intro.paragraph_format.space_after = Pt(4)
    p_tbl_intro.add_run(
        "Table 6.1 presents a comparative evaluation between conventional warranty systems and the proposed WarrantyVault platform."
    )

    headers_6_1 = ["Evaluation Metric", "Paper Invoices", "Centralized Vendor ERP", "WarrantyVault (Proposed)"]
    data_6_1 = [
        ["Tamper Resistance", "Vulnerable to physical forgery", "Vulnerable to internal DB hacks", "100% Cryptographic EVM Consensus"],
        ["Verification Latency", "3 to 14 business days", "Minutes to hours", "<20 milliseconds (instant)"],
        ["Customer Data Privacy", "Physical theft risk", "Vulnerable to data breaches", "Keccak-256 PII Hash On-Chain"],
        ["Transferability", "Lost receipt breaks transfer", "Manual transfer friction", "Cryptographically Signed Transfer"],
        ["Public Access Barrier", "Requires store visit", "Requires portal account", "Zero-Gas, Zero-Wallet Web/QR Access"]
    ]
    col_w_6_1 = [Inches(1.4), Inches(1.4), Inches(1.4), Inches(1.57)]
    add_styled_table(doc, headers_6_1, data_6_1, col_w_6_1, "6.1", "Comparative Evaluation with Existing Warranty Systems")

    style_heading_1(doc, "6.6 FUTURE AND SCOPE OF THE PROJECT")
    add_body_p(
        doc,
        "WarrantyVault holds significant potential for academic and industrial expansion during future development phases:"
    )
    add_bullet_p(
        doc,
        "• Zero-Knowledge Privacy Proofs (zk-SNARKs):",
        "Implementing zk-SNARK cryptographic circuits (e.g., Groth16 or PLONK) to enable consumers to prove active warranty coverage without disclosing purchase dates, customer emails, or retailer identities."
    )
    add_bullet_p(
        doc,
        "• Layer-2 Rollup Migration:",
        "Deploying the smart contract to Ethereum Layer-2 rollups (such as Arbitrum One, Optimism, or Polygon PoS) to reduce write transaction gas costs by over 95% while retaining Ethereum mainnet security."
    )
    add_bullet_p(
        doc,
        "• Cryptographic NFC & Hardware Secure Element Binding:",
        "Pairing smart contract records with cryptographic NFC chips (e.g., NXP NTAG 424 DNA) embedded directly into device motherboards, creating an uncloneable physical-to-digital link."
    )
    add_bullet_p(
        doc,
        "• Decentralized Automated Insurance Oracles:",
        "Integrating Chainlink Functions and IoT diagnostic sensors to automate insurance payouts and repair claim authorizations upon detected hardware component failure."
    )

    doc.add_page_break()

def add_references(doc):
    style_heading_chapter(doc, "REFERENCES")

    references = [
        "1. Badhe, Vipul, Pooja Nhavale, Sonal Todkar, Prajakta Shinde, and Kiran Kolhar. \"Digital Certificate System for Verification Using Blockchain.\" International Research Journal of Engineering and Technology (IRJET) 6, no. 4, 2019: 2541-2545.",
        "2. Vikhankar, Nupur, Ankita Andhare, Ishwari Barne, Anand Dhawale, and Sadaf Kauchali. \"E-Certificate Verification System Using Blockchain Technology.\" International Journal of Advanced Research in Science, Communication and Technology 2, no. 1, 2022: 412-418.",
        "3. Chowdhary, Aastha, Shubham Agrawal, and Bhawana Rudra. \"Blockchain based Framework for Student Identity and Educational Certificate Verification.\" In 2021 IEEE International Conference on Computing, Communication and Automation (ICCCA), pp. 241-246. IEEE, 2021.",
        "4. Buterin, Vitalik. \"Ethereum: A Next-Generation Smart Contract and Decentralized Application Platform.\" Ethereum Whitepaper, 2014: 1-36.",
        "5. National Institute of Standards and Technology (NIST). \"Descriptions of SHA-256, SHA-384, and SHA-512.\" Federal Information Processing Standards Publication (FIPS PUB 180-4), 2015.",
        "6. Zheng, Zibin, Shaoan Xie, Hongning Dai, Xiangping Chen, and Huaimin Wang. \"An Overview of Blockchain Technology: Architecture, Consensus, and Future Trends.\" In 2017 IEEE 6th International Congress on Big Data, pp. 557-564. IEEE, 2017.",
        "7. Babu, S. R. et al. \"Blockchain and Hash-Based Certificate Verification Framework.\" In Proceedings of International Conference on Secure Cyber Computing, pp. 112-119. Springer, 2021.",
        "8. Vidal, J. et al. \"Blockchain-Based Academic Certificate Management: Integrity and Revocation Challenges.\" In Proceedings of 2020 IEEE International Conference on Blockchain, pp. 488-493. IEEE, 2020.",
        "9. Farid, H. \"Image Forgery Detection: A Survey.\" IEEE Signal Processing Magazine 26, no. 2, 2009: 16-25.",
        "10. ISO/IEC 18004. \"Information Technology — Automatic Identification and Data Capture Techniques — QR Code Bar Code Symbology Specification.\" International Organization for Standardization, Geneva, Switzerland, 2015.",
        "11. Dinh, Tien Tuan Anh, Rui Liu, Meihui Zhang, Gang Chen, Beng Chin Ooi, and Ji Wang. \"Untangling Blockchain: A Data Processing Perspective of Blockchain Systems.\" IEEE Transactions on Knowledge and Data Engineering 30, no. 7, 2018: 1366-1385.",
        "12. Wood, Gavin. \"Ethereum: A Secure Decentralised Generalised Transaction Ledger.\" Ethereum Project Yellow Paper 151, 2014: 1-32.",
        "13. Benet, Juan. \"IPFS - Content Addressed, Versioned, P2P File System.\" Draft 3, arXiv:1407.3561, 2014: 1-11.",
        "14. W3C. \"Decentralized Identifiers (DIDs) v1.0: Core Architecture, Data Model, and Representations.\" W3C Recommendation, 2022.",
        "15. W3C. \"Verifiable Credentials Data Model v1.1.\" W3C Recommendation, 2022.",
        "16. OpenZeppelin. \"OpenZeppelin Contracts: ReentrancyGuard, Ownable, and AccessControl.\" GitHub Repository, 2024. <https://github.com/OpenZeppelin/openzeppelin-contracts>",
        "17. Nakamoto, Satoshi. \"Bitcoin: A Peer-to-Peer Electronic Cash System.\" Decentralized Business Review, 2008.",
        "18. Kshetri, Nir. \"Blockchain's roles in meeting key supply chain management objectives.\" International Journal of Information Management 39, 2018: 80-89.",
        "19. Ben-Sasson, Eli, Alessandro Chiesa, Eran Tromer, and Madars Virza. \"Succinct Non-Interactive Zero Knowledge for a von Neumann Architecture.\" In 23rd USENIX Security Symposium (USENIX Security 14), pp. 781-796. 2014.",
        "20. Atzei, Nicola, Massimo Bartoletti, and Tiziana Cimoli. \"A survey of attacks on Ethereum smart contracts (SoK).\" In International Conference on Principles of Security and Trust, pp. 164-186. Springer, Berlin, Heidelberg, 2017."
    ]

    for ref in references:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.line_spacing = 1.2
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(6)
        r = p.add_run(ref)
        r.font.name = 'Times New Roman'
        r.font.size = Pt(10)
