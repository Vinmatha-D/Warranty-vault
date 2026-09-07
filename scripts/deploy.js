const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("Deploying WarrantyManager contract...");

    const WarrantyManager = await hre.ethers.getContractFactory("WarrantyManager");
    const warrantyManager = await WarrantyManager.deploy();

    await warrantyManager.waitForDeployment();

    const contractAddress = await warrantyManager.getAddress();
    console.log("✅ WarrantyManager deployed to:", contractAddress);

    // Auto-update frontend/src/contract.js with the new contract address
    const contractJsPath = path.join(__dirname, "..", "frontend", "src", "contract.js");
    if (fs.existsSync(contractJsPath)) {
        let content = fs.readFileSync(contractJsPath, "utf-8");
        content = content.replace(
            /export const CONTRACT_ADDRESS = "0x[a-fA-F0-9]{40}";/,
            `export const CONTRACT_ADDRESS = "${contractAddress}";`
        );
        fs.writeFileSync(contractJsPath, content, "utf-8");
        console.log(`📝 Updated frontend contract address in frontend/src/contract.js to ${contractAddress}`);
    }

    process.exit(0);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});