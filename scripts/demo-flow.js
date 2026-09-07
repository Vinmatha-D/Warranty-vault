const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    const [deployer, buyerSigner] = await hre.ethers.getSigners();
    console.log("🚀 Starting complete deployment & warranty lifecycle script...");
    console.log("👤 Deployer Account:", deployer.address);

    // 1. Deploy Smart Contract
    console.log("\n1️⃣ Deploying WarrantyManager contract...");
    const WarrantyManager = await hre.ethers.getContractFactory("WarrantyManager");
    const warrantyManager = await WarrantyManager.deploy();
    await warrantyManager.waitForDeployment();
    const contractAddress = await warrantyManager.getAddress();
    console.log("✅ WarrantyManager deployed to:", contractAddress);

    // 2. Auto-update frontend/src/contract.js
    console.log("\n2️⃣ Updating frontend contract address...");
    const contractJsPath = path.join(__dirname, "..", "frontend", "src", "contract.js");
    if (fs.existsSync(contractJsPath)) {
        let content = fs.readFileSync(contractJsPath, "utf-8");
        content = content.replace(
            /export const CONTRACT_ADDRESS = "0x[a-fA-F0-9]{40}";/,
            `export const CONTRACT_ADDRESS = "${contractAddress}";`
        );
        fs.writeFileSync(contractJsPath, content, "utf-8");
        console.log(`📝 Frontend contract address updated in frontend/src/contract.js to ${contractAddress}`);
    }

    // 3. Create & Register a Product on Smart Contract
    const productId = "PROD-DEMO-" + Date.now().toString().slice(-6);
    const serialNumber = "SN-DEMO-998877";
    const productName = "iPhone 16 Pro Max Demo Edition";
    const brand = "Apple Inc.";
    const imageUrl = "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=800";

    console.log(`\n3️⃣ Registering Product '${productName}' (ID: ${productId})...`);
    const regTx = await warrantyManager.registerProductWithDetails(
        productId,
        serialNumber,
        productName,
        brand,
        imageUrl
    );
    await regTx.wait();
    console.log(`✅ Product Registered on-chain! Tx Hash: ${regTx.hash}`);

    // 4. Transfer Warranty to a target/random address
    const randomBuyerAddress = buyerSigner ? buyerSigner.address : hre.ethers.Wallet.createRandom().address;
    console.log(`\n4️⃣ Transferring Warranty for product ${productId} to recipient address: ${randomBuyerAddress}...`);
    
    const transferTx = await warrantyManager.transferWarranty(productId, randomBuyerAddress);
    await transferTx.wait();
    console.log(`✅ Warranty Transferred! Tx Hash: ${transferTx.hash}`);

    // 5. Query and verify final contract state
    console.log("\n5️⃣ Reading state back from Smart Contract...");
    const productInfo = await warrantyManager.getProduct(productId);
    const warrantyInfo = await warrantyManager.getWarranty(productId);

    console.log("\n=======================================================");
    console.log("🎉 DEMO LIFECYCLE SUMMARY");
    console.log("=======================================================");
    console.log(`Contract Address : ${contractAddress}`);
    console.log(`Product ID       : ${productInfo.productId}`);
    console.log(`Product Name     : ${productInfo.productName}`);
    console.log(`Brand            : ${productInfo.brand}`);
    console.log(`Serial Number    : ${productInfo.serialNumber}`);
    console.log(`Original Owner   : ${deployer.address}`);
    console.log(`New Owner        : ${warrantyInfo.customer}`);
    console.log(`Warranty Active  : ${warrantyInfo.isActive}`);
    console.log("=======================================================");

    process.exit(0);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
