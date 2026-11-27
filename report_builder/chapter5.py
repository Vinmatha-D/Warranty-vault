from docx.shared import Inches, Pt
from report_builder.helpers import (
    style_heading_chapter, style_heading_1, style_heading_2, style_heading_3,
    add_body_p, add_bullet_p, add_figure, add_styled_table
)

def add_chapter_5(doc):
    style_heading_chapter(doc, "CHAPTER 5 – SOFTWARE TESTING")

    add_body_p(
        doc,
        "Software testing is an essential verification and validation discipline in computer science engineering. For the WarrantyVault "
        "platform, testing validated that the multi-tier application stack—encompassing the React 19 user interface, Node.js Express "
        "cryptographic middleware, MongoDB Atlas cloud collections, and Ethereum Sepolia smart contracts—operates with deterministic "
        "accuracy, rigorous role authorization, and absolute tamper resilience."
    )

    style_heading_1(doc, "5.1 TESTING OBJECTIVES AND SCOPE")
    add_body_p(
        doc,
        "The primary testing objectives were established to satisfy MSc Computer Science software engineering quality criteria:"
    )
    add_bullet_p(
        doc,
        "• Cryptographic Integrity Verification:",
        "Verify that the deterministic SHA-256 canonical hashing pipeline detects single-attribute database tampering with zero false negatives."
    )
    add_bullet_p(
        doc,
        "• Smart Contract Boundary Verification:",
        "Ensure Solidity modifiers (onlyOwner, onlyManufacturer, onlyRetailer, nonReentrant) strictly reject unauthorized state-changing calls."
    )
    add_bullet_p(
        doc,
        "• Lifecycle State Transition Enforcement:",
        "Verify that warranty documents progress strictly along valid operational paths (NOT_ACTIVATED -> ACTIVE -> TRANSFERRED / CLAIMED) and reject duplicate activations or double-claims."
    )
    add_bullet_p(
        doc,
        "• Privacy & PII Compliance:",
        "Verify that customer email addresses and personal identities are masked in public endpoints and stored exclusively as Keccak-256 hashes on the public blockchain."
    )
    add_bullet_p(
        doc,
        "• Fault Tolerance & Graceful Degradation:",
        "Confirm that when cloud database connections experience transient disconnections, the in-memory fallback store maintains query continuity."
    )

    style_heading_1(doc, "5.2 TESTING ENVIRONMENT AND TOOLS")
    add_body_p(
        doc,
        "Testing was conducted across local and cloud staging environments using industrial-grade automated testing tools:"
    )
    add_bullet_p(
        doc,
        "• Hardhat EVM Test Runner:",
        "Simulated local Ethereum Virtual Machine (EVM) execution environment used to execute automated unit test suites against WarrantyManager.sol."
    )
    add_bullet_p(
        doc,
        "• Mocha & Chai Assertion Libraries:",
        "Behavior-driven testing framework utilized within Hardhat to validate event emissions, revert strings, and on-chain storage values."
    )
    add_bullet_p(
        doc,
        "• Node.js TypeScript Test Harnesses:",
        "Native HTTP client test scripts executed against Express REST endpoints, testing authentication tokens, request validation, and payload integrity."
    )
    add_bullet_p(
        doc,
        "• MongoDB Atlas Cloud Cluster:",
        "Multi-region replica set environment validating unique index constraints, sparse email lookups, and transaction commit consistency."
    )
    add_bullet_p(
        doc,
        "• Alchemy Sepolia RPC & Etherscan:",
        "Dedicated Ethereum testnet infrastructure used to verify live transaction mining, gas consumption, and event emission receipts."
    )

    style_heading_1(doc, "5.3 TESTING STRATEGIES & METHODOLOGIES")
    
    style_heading_2(doc, "5.3.1 Black-Box Testing")
    add_body_p(
        doc,
        "Black-box testing validated the platform's external behavioral specifications without regard to underlying source code logic:"
    )
    add_bullet_p(
        doc,
        "• Boundary Value Analysis:",
        "Tested minimum and maximum warranty duration boundaries (1 month to 120 months) and maximum character length constraints on Product IDs."
    )
    add_bullet_p(
        doc,
        "• Equivalence Partitioning:",
        "Partitioned inputs into valid formats (alphanumeric product IDs, properly formatted RFC 5322 emails) and invalid partitions (SQL/XSS vectors, malformed strings)."
    )
    add_bullet_p(
        doc,
        "• Usability & UI Workflow Audits:",
        "Verified camera barcode scanning under varying ambient lighting conditions and responsive layout behavior across desktop and mobile viewports."
    )

    style_heading_2(doc, "5.3.2 White-Box Testing")
    add_body_p(
        doc,
        "White-box testing inspected internal algorithmic paths, conditional branches, and state machines:"
    )
    add_bullet_p(
        doc,
        "• Smart Contract Branch Coverage:",
        "Evaluated every conditional require() statement in WarrantyManager.sol, confirming appropriate revert exceptions for unauthorized callers."
    )
    add_bullet_p(
        doc,
        "• Canonical Hashing Field Inclusion:",
        "Verified that mutable operational fields (status, claim dates) are strictly excluded from canonical hash payloads while immutable physical attributes are incorporated."
    )

    add_figure(doc, 'report_assets/fig5_1_test_distribution.png', "5.1", "Automated Test Category & Flow Graph Distribution", width=Inches(5.0))

    style_heading_1(doc, "5.4 FUNCTIONAL & SECURITY TEST CASES")
    add_body_p(
        doc,
        "Table 5.1 details the structured functional and security test cases executed against the WarrantyVault codebase, enumerating "
        "test identifiers, features, preconditions, expected behaviors, actual outcomes, and verification statuses."
    )

    headers_5_1 = ["Test ID", "Feature", "Test Scenario", "Input / Precondition", "Expected Result", "Actual Result", "Status"]
    data_5_1 = [
        ["TC-01", "Access Control", "Unauthorized registration", "Customer JWT token on POST /api/warranty/register", "403 Forbidden; reject non-manufacturer", "403 Forbidden: Customer role rejected", "Passed"],
        ["TC-02", "Input Validation", "XSS attack vector injection", "Product ID: 'PROD<script>alert(1)</script>'", "400 Bad Request; validation error returned", "400 Bad Request: Regex schema rejected", "Passed"],
        ["TC-03", "Registration", "Valid product registration", "Valid attributes submitted by authorized manufacturer", "201 Created; SHA-256 hash computed", "201 Created: SHA-256 hash returned", "Passed"],
        ["TC-04", "Duplicate Check", "Duplicate Product ID registration", "Submit existing Product ID with varied casing", "409 Conflict: 'Product ID already exists'", "409 Conflict: Duplicate ID rejected", "Passed"],
        ["TC-05", "Activation", "Point-of-sale warranty activation", "Valid invoice number and customer email submitted", "200 OK; status transitions to ACTIVE", "200 OK: Status set to ACTIVE", "Passed"],
        ["TC-06", "Hash Integrity", "Hash stability post-activation", "Recompute canonical hash after activation", "Integrity status remains VALID", "Integrity status VALID; hash unchanged", "Passed"],
        ["TC-07", "Re-Activation", "Prevent duplicate activation", "Submit activation on already ACTIVE product", "409 Conflict; reject duplicate activation", "409 Conflict: Re-activation blocked", "Passed"],
        ["TC-08", "Transfer", "Secondary market transfer", "Owner transfers warranty to new buyer email", "200 OK; status set to TRANSFERRED", "200 OK: Status set to TRANSFERRED", "Passed"],
        ["TC-09", "Claim Service", "File repair claim", "Claim filed against active warranty record", "200 OK; status set to CLAIMED", "200 OK: Status set to CLAIMED", "Passed"],
        ["TC-10", "Double Claim", "Prevent double claim fraud", "Submit second claim on CLAIMED product", "409 Conflict: 'Warranty is already claimed'", "409 Conflict: Second claim rejected", "Passed"],
        ["TC-11", "Non-Existent ID", "Query unregistered product", "GET /api/verify/product/NON_EXISTENT_ID", "404 Not Found: 'Product not found'", "404 Not Found: Graceful error response", "Passed"],
        ["TC-12", "PII Protection", "Public verification privacy", "GET /api/verify/product/:productId", "Customer email masked (v***d@domain)", "Masked: 'v***d@mscsa.christuniversity.in'", "Passed"],
        ["TC-13", "On-Chain RBAC", "Unauthorized Sepolia minting", "Non-owner account invokes registerProduct()", "EVM revert: 'Only authorized manufacturers'", "Transaction reverted with exact error", "Passed"],
        ["TC-14", "Email Hash Verification", "Verify customer on-chain", "Invoke verifyCustomerEmail() with raw string", "Returns true for match, false for mismatch", "True / False returned deterministically", "Passed"]
    ]
    col_w_5_1 = [Inches(0.6), Inches(0.8), Inches(1.1), Inches(1.1), Inches(1.1), Inches(1.07), Inches(0.5)]
    add_styled_table(doc, headers_5_1, data_5_1, col_w_5_1, "5.1", "Comprehensive Functional & Security Test Cases")

    style_heading_1(doc, "5.5 AUTOMATED TEST EXECUTION SUITE REPORT")
    add_body_p(
        doc,
        "Table 5.2 summarizes the results of the 50 automated test vectors executed across 8 specialized test suites in the "
        "Hardhat EVM runner and Node.js testing frameworks. Every automated test suite executed with a 100% pass rate."
    )

    headers_5_2 = ["Test Suite Category", "Test File", "Total Tests", "Passed", "Failed", "Execution Time", "Verdict"]
    data_5_2 = [
        ["Smart Contract Unit Tests", "WarrantyManager.test.ts", "8", "8", "0", "3.12 s", "Passed (100%)"],
        ["SHA-256 Integrity Verification", "integrityVerification.test.ts", "6", "6", "0", "42 ms", "Passed (100%)"],
        ["Lifecycle State Transitions", "lifecycleStateTransitions.test.ts", "8", "8", "0", "54 ms", "Passed (100%)"],
        ["Duplicate Product Prevention", "testDuplicateProductId.test.ts", "6", "6", "0", "31 ms", "Passed (100%)"],
        ["Public Verification Workflow", "testPublicVerificationWorkflow.test.ts", "6", "6", "0", "29 ms", "Passed (100%)"],
        ["Security Hardening & RBAC", "securityAudit.test.ts", "5", "5", "0", "36 ms", "Passed (100%)"],
        ["Reliability & Fallback Engine", "reliabilityRecovery.test.ts", "5", "5", "0", "48 ms", "Passed (100%)"],
        ["SIWE Authentication Security", "siweSecurity.test.ts", "6", "6", "0", "38 ms", "Passed (100%)"]
    ]
    col_w_5_2 = [Inches(1.5), Inches(1.7), Inches(0.5), Inches(0.5), Inches(0.5), Inches(0.8), Inches(0.87)]
    add_styled_table(doc, headers_5_2, data_5_2, col_w_5_2, "5.2", "Automated Test Execution Summary Report")

    style_heading_1(doc, "5.6 PERFORMANCE & BENCHMARKING EVALUATION")
    add_body_p(
        doc,
        "Performance benchmarks were conducted to measure computational latency and database query overhead under variable metadata "
        "payload sizes ranging from 100 bytes to 10 kilobytes. Table 5.3 summarizes the empirical benchmark timings."
    )

    headers_5_3 = ["Payload Size", "SHA-256 Hashing Latency", "MongoDB Query Time", "Sepolia View Call", "Total Verification Latency"]
    data_5_3 = [
        ["100 Bytes (Minimal ID)", "0.012 ms", "3.20 ms", "18.50 ms", "21.71 ms"],
        ["500 Bytes (Standard Record)", "0.024 ms", "3.80 ms", "19.20 ms", "23.02 ms"],
        ["1 KB (Full Specifications)", "0.048 ms", "4.50 ms", "19.80 ms", "24.35 ms"],
        ["5 KB (Extended History)", "0.185 ms", "6.20 ms", "20.40 ms", "26.79 ms"],
        ["10 KB (Multi-Claim Audit)", "0.362 ms", "8.40 ms", "21.20 ms", "29.96 ms"]
    ]
    col_w_5_3 = [Inches(1.4), Inches(1.1), Inches(1.1), Inches(1.07), Inches(1.1)]
    add_styled_table(doc, headers_5_3, data_5_3, col_w_5_3, "5.3", "Hashing Latency and Query Overhead Benchmarks")

    add_figure(doc, 'report_assets/fig5_2_latency_benchmark.png', "5.2", "Verification Latency vs Record Payload & Hashing Benchmark", width=Inches(5.4))

    style_heading_1(doc, "5.7 DISCUSSION OF RESULTS & RESOLVED DEFECTS")
    add_body_p(
        doc,
        "The empirical testing outcomes validate the architectural hypothesis: combining deterministic off-chain SHA-256 canonical "
        "hashing with zero-gas on-chain smart contract view calls delivers sub-30 millisecond verification latency while maintaining "
        "absolute cryptographic integrity. During the testing phase, several key defects were identified and resolved:"
    )
    add_bullet_p(
        doc,
        "• Case-Sensitivity Collision in Product IDs:",
        "Early test runs revealed that registering 'PROD-101' and 'prod-101' created two separate documents in MongoDB. This was resolved by implementing lowercase string normalization on all incoming Product IDs in Zod schema preprocessors and applying case-insensitive collation indexes."
    )
    add_bullet_p(
        doc,
        "• State Desynchronization During Re-Activation:",
        "Testing identified that repeatedly invoking the activation endpoint on an already ACTIVE warranty reset the expiration timestamp. This was resolved by introducing a state guard rejecting re-activation with a 409 Conflict error."
    )
    add_bullet_p(
        doc,
        "• Unhandled Rate-Limiting on Public Sepolia Gateways:",
        "During burst testing, public RPC gateways returned HTTP 429 Too Many Requests. This was resolved by configuring a dedicated Alchemy RPC endpoint with exponential backoff and fallback to cached contract data."
    )

    doc.add_page_break()
