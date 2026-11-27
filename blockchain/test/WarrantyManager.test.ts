import { expect } from "chai";
import hre from "hardhat";

describe("WarrantyManager Smart Contract", function () {
  let warrantyManager: any;
  let owner: any;
  let customer: any;
  let unauthorizedUser: any;

  beforeEach(async function () {
    [owner, customer, unauthorizedUser] = await hre.ethers.getSigners();
    const WarrantyManagerFactory = await hre.ethers.getContractFactory("WarrantyManager");
    warrantyManager = await WarrantyManagerFactory.deploy();
    await warrantyManager.waitForDeployment();
  });

  it("Should register a new product on-chain", async function () {
    const productId = "PROD-TEST-101";
    const serialNumber = "SN-TEST-101";
    const productName = "Test Headphones 700";

    await warrantyManager.registerProduct(productId, serialNumber, productName);
    const product = await warrantyManager.getProduct(productId);

    expect(product.exists).to.equal(true);
    expect(product.productId).to.equal(productId);
    expect(product.productName).to.equal(productName);
  });

  it("Should activate warranty for a registered product using bytes32 email hash", async function () {
    const productId = "PROD-TEST-102";
    await warrantyManager.registerProduct(productId, "SN-102", "Smart Watch");

    const emailHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("customer@example.com"));
    await warrantyManager.activateWarranty(productId, emailHash, 24);
    const warranty = await warrantyManager.getWarranty(productId);

    expect(warranty.exists).to.equal(true);
    expect(warranty.customerEmailHash).to.equal(emailHash);
  });

  it("Should record warranty claims", async function () {
    const productId = "PROD-TEST-103";
    const emailHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("customer@example.com"));
    await warrantyManager.registerProduct(productId, "SN-103", "Laptop");
    await warrantyManager.activateWarranty(productId, emailHash, 12);

    await warrantyManager.claimWarranty(productId);
    const warranty = await warrantyManager.getWarranty(productId);

    expect(warranty.isClaimed).to.equal(true);
  });

  it("Should reject claiming an already-claimed warranty", async function () {
    const productId = "PROD-TEST-104";
    const emailHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("customer@example.com"));
    await warrantyManager.registerProduct(productId, "SN-104", "Tablet");
    await warrantyManager.activateWarranty(productId, emailHash, 12);
    await warrantyManager.claimWarranty(productId);

    await expect(warrantyManager.claimWarranty(productId)).to.be.revertedWith("Warranty already claimed");
  });

  it("Should reject claiming a non-existent warranty", async function () {
    const productId = "PROD-NONEXISTENT";
    await expect(warrantyManager.claimWarranty(productId)).to.be.revertedWith("Warranty does not exist");
  });

  it("Should transfer warranty to a new customer email hash", async function () {
    const productId = "PROD-TEST-105";
    const oldHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("seller@example.com"));
    const newHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("buyer@example.com"));

    await warrantyManager.registerProduct(productId, "SN-105", "Camera");
    await warrantyManager.activateWarranty(productId, oldHash, 24);
    await warrantyManager.transferWarranty(productId, newHash);

    const warranty = await warrantyManager.getWarranty(productId);
    expect(warranty.customerEmailHash).to.equal(newHash);
  });

  it("Should verify customer email hash on-chain", async function () {
    const productId = "PROD-TEST-106";
    const emailStr = "john.doe@example.com";
    const emailHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes(emailStr));

    await warrantyManager.registerProduct(productId, "SN-106", "Drone");
    await warrantyManager.activateWarranty(productId, emailHash, 24);

    const isValid = await warrantyManager.verifyCustomerEmail(productId, emailStr);
    const isInvalid = await warrantyManager.verifyCustomerEmail(productId, "wrong@example.com");

    expect(isValid).to.equal(true);
    expect(isInvalid).to.equal(false);
  });

  it("Should enforce role-based access control for unauthorized callers", async function () {
    const contractAsUnauthorized = warrantyManager.connect(unauthorizedUser);
    await expect(
      contractAsUnauthorized.registerProduct("PROD-UNAUTH", "SN-999", "Unauthorized Item")
    ).to.be.revertedWith("Only authorized manufacturers can call this function");
  });
});
