const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("🔄 Running Deploy & Sync Script...");

    // 1. Deploy Smart Contract
    console.log("1️⃣ Deploying WarrantyManager contract to local node...");
    const WarrantyManager = await hre.ethers.getContractFactory("WarrantyManager");
    const warrantyManager = await WarrantyManager.deploy();
    await warrantyManager.waitForDeployment();

    const contractAddress = await warrantyManager.getAddress();
    console.log(`✅ Smart Contract deployed to: ${contractAddress}`);

    // 2. Sync Contract Address to frontend/src/contract.js
    const contractJsPath = path.join(__dirname, "..", "frontend", "src", "contract.js");
    if (fs.existsSync(contractJsPath)) {
        let content = fs.readFileSync(contractJsPath, "utf-8");
        content = content.replace(
            /export const CONTRACT_ADDRESS = "0x[a-fA-F0-9]{40}";/,
            `export const CONTRACT_ADDRESS = "${contractAddress}";`
        );
        fs.writeFileSync(contractJsPath, content, "utf-8");
        console.log(`📝 Updated frontend contract address in frontend/src/contract.js -> ${contractAddress}`);
    }

    // 3. Clear old desynced backend JSON chain cache so frontend & backend match 100%
    const chainJsonPath = path.join(__dirname, "..", "data", "chain.json");
    if (fs.existsSync(chainJsonPath)) {
        fs.unlinkSync(chainJsonPath);
        console.log("🧹 Cleared old backend data/chain.json cache for clean state sync.");
    }

    console.log("✨ Contract deployment and frontend/backend sync complete!");
    process.exit(0);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
