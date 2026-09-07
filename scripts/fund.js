const hre = require("hardhat");

async function main() {
    const rawArgs = process.argv.slice(2);
    const validAddr = rawArgs.find(arg => hre.ethers.isAddress(arg));
    const targetAddress = process.env.TARGET_ADDRESS || validAddr;

    if (!targetAddress || !hre.ethers.isAddress(targetAddress)) {
        console.error("❌ Error: Please specify a valid recipient Ethereum address.");
        console.error("Usage examples:");
        console.error("  npx hardhat run scripts/fund.js --network localhost -- 0x70997970C51812dc3A010C7d01b50e0d17dc79C8");
        console.error("  $env:TARGET_ADDRESS='0x70997970C51812dc3A010C7d01b50e0d17dc79C8'; npx hardhat run scripts/fund.js --network localhost");
        return;
    }

    const [deployer] = await hre.ethers.getSigners();
    console.log(`Sending 100 ETH from ${deployer.address} to ${targetAddress}...`);

    const tx = await deployer.sendTransaction({
        to: targetAddress,
        value: hre.ethers.parseEther("100.0")
    });
    await tx.wait();

    console.log(`✅ Successfully funded ${targetAddress} with 100 test ETH! Tx Hash: ${tx.hash}`);
    process.exit(0);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});


