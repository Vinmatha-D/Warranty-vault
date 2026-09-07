const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const CHAIN_FILE = path.join(__dirname, 'data', 'chain.json');

/**
 * A single block in the ledger.
 * Every warranty event (registration, activation, claim, resell / transfer) becomes one block.
 * Blocks are NEVER edited or deleted after creation — only appended.
 */
class Block {
  constructor(index, timestamp, data, previousHash = '') {
    this.index = index;
    this.timestamp = timestamp;
    this.data = data;              // { type, actorRole, actorId, productId, payload }
    this.previousHash = previousHash;
    this.nonce = 0;
    this.hash = this.calculateHash();
  }

  calculateHash() {
    return crypto
      .createHash('sha256')
      .update(
        this.index +
        this.previousHash +
        this.timestamp +
        JSON.stringify(this.data) +
        this.nonce
      )
      .digest('hex');
  }

  // Very light proof-of-work so blocks aren't trivially free to fabricate.
  mineBlock(difficulty = 2) {
    const target = '0'.repeat(difficulty);
    while (this.hash.substring(0, difficulty) !== target) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
    return this.hash;
  }
}

class Blockchain {
  constructor() {
    this.difficulty = 2;
    this.chain = this.loadChain() || [this.createGenesisBlock()];
    this.persist();
  }

  createGenesisBlock() {
    return new Block(0, Date.now(), { type: 'GENESIS', payload: 'Warranty Ledger Initialized' }, '0');
  }

  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  /**
   * The ONLY way data enters the chain. There is intentionally no
   * updateBlock / deleteBlock method anywhere in this class.
   */
  addBlock(data) {
    const newBlock = new Block(
      this.chain.length,
      Date.now(),
      data,
      this.getLatestBlock().hash
    );
    newBlock.mineBlock(this.difficulty);
    this.chain.push(newBlock);
    this.persist();
    return newBlock;
  }

  // Convenience helper for registering products with brand & image
  registerProduct(productId, productName, brand, serialNumber, imageUrl, warrantyPeriodMonths = 24) {
    return this.addBlock({
      type: 'PRODUCT_REGISTERED',
      actorRole: 'manufacturer',
      actorId: 'mfr-main',
      productId,
      payload: { productName, brand, serialNumber, imageUrl, warrantyPeriodMonths }
    });
  }

  // Convenience helper for transferring ownership / reselling warranty
  transferWarranty(productId, fromOwner, toOwner, price = '0 ETH') {
    return this.addBlock({
      type: 'OWNERSHIP_TRANSFER',
      actorRole: 'customer',
      actorId: fromOwner,
      productId,
      payload: { fromCustomer: fromOwner, toCustomer: toOwner, resalePrice: price, transferTimestamp: Date.now() }
    });
  }

  // Convenience helper for filing a warranty claim
  fileClaim(productId, customerId, claimReason) {
    return this.addBlock({
      type: 'WARRANTY_CLAIM',
      actorRole: 'customer',
      actorId: customerId,
      productId,
      payload: { issueDescription: claimReason, claimTimestamp: Date.now() }
    });
  }

  /**
   * Walks the whole chain and checks every hash link.
   * If anyone hand-edits chain.json on disk, this will detect it.
   */
  isChainValid() {
    for (let i = 1; i < this.chain.length; i++) {
      const current = this.chain[i];
      const previous = this.chain[i - 1];

      const recalculated = crypto
        .createHash('sha256')
        .update(
          current.index +
          current.previousHash +
          current.timestamp +
          JSON.stringify(current.data) +
          current.nonce
        )
        .digest('hex');

      if (current.hash !== recalculated) {
        return { valid: false, brokenAt: i, reason: 'Block hash does not match its own content (data was tampered with).' };
      }
      if (current.previousHash !== previous.hash) {
        return { valid: false, brokenAt: i, reason: 'Chain link broken — previousHash does not match prior block.' };
      }
    }
    return { valid: true };
  }

  getProductHistory(productId) {
    return this.chain.filter(b => b.data.productId === productId);
  }

  persist() {
    fs.mkdirSync(path.dirname(CHAIN_FILE), { recursive: true });
    fs.writeFileSync(CHAIN_FILE, JSON.stringify(this.chain, null, 2));
  }

  loadChain() {
    if (fs.existsSync(CHAIN_FILE)) {
      try {
        const raw = JSON.parse(fs.readFileSync(CHAIN_FILE, 'utf-8'));
        return raw.map(b => Object.assign(new Block(0, 0, {}), b));
      } catch (err) {
        return null;
      }
    }
    return null;
  }
}

module.exports = { Blockchain, Block };