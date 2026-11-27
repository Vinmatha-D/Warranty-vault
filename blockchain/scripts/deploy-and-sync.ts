import hre from "hardhat";
import fs from "fs";
import path from "path";

async function main() {
    console.log("🔄 Running TypeScript Deploy & Sync Script...");

    // 1. Deploy Smart Contract
    console.log("1️⃣ Deploying WarrantyManager contract...");
    const WarrantyManager = await hre.ethers.getContractFactory("WarrantyManager");
    const warrantyManager = await WarrantyManager.deploy();
    await warrantyManager.waitForDeployment();

    const contractAddress = await warrantyManager.getAddress();
    console.log(`✅ Smart Contract deployed to: ${contractAddress}`);

    // 2. Sync Contract Address to frontend/src/contract.ts
    const contractTsPath = path.join(__dirname, "..", "..", "frontend", "src", "contract.ts");
    const contractJsPath = path.join(__dirname, "..", "..", "frontend", "src", "contract.js");
    const targetPath = fs.existsSync(contractTsPath) ? contractTsPath : contractJsPath;

    if (fs.existsSync(targetPath)) {
        let content = fs.readFileSync(targetPath, "utf-8");
        content = content.replace(
            /export const CONTRACT_ADDRESS = "0x[a-fA-F0-9]{40}";/,
            `export const CONTRACT_ADDRESS = "${contractAddress}";`
        );
        fs.writeFileSync(targetPath, content, "utf-8");
        console.log(`📝 Updated frontend contract address in ${targetPath} -> ${contractAddress}`);
    }

    // 3. Clear old desynced backend JSON chain cache so state matches 100%
    const chainJsonPath = path.join(__dirname, "..", "..", "backend", "data", "chain.json");
    if (fs.existsSync(chainJsonPath)) {
        try {
            fs.unlinkSync(chainJsonPath);
            console.log("🧹 Cleared old backend data/chain.json cache for clean state sync.");
        } catch (e) {}
    }

    console.log("✨ Contract deployment and frontend/backend sync complete!");
    process.exit(0);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
