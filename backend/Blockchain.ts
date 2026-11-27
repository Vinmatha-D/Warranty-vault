import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { BlockModel, IBlockData } from './models/BlockModel';

const CHAIN_FILE = path.join(__dirname, 'data', 'chain.json');

export class Block {
  public index: number;
  public timestamp: number;
  public data: IBlockData;
  public previousHash: string;
  public nonce: number;
  public hash: string;

  constructor(index: number, timestamp: number, data: IBlockData, previousHash = '') {
    this.index = index;
    this.timestamp = timestamp;
    this.data = data;
    this.previousHash = previousHash;
    this.nonce = 0;
    this.hash = this.calculateHash();
  }

  public calculateHash(): string {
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

  public mineBlock(difficulty = 2): string {
    const target = '0'.repeat(difficulty);
    while (this.hash.substring(0, difficulty) !== target) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
    return this.hash;
  }
}

export class Blockchain {
  public difficulty: number;
  public chain: Block[];

  constructor() {
    this.difficulty = 2;
    this.chain = this.loadChain() || [this.createGenesisBlock()];
    this.persist();
  }

  public createGenesisBlock(): Block {
    return new Block(0, Date.now(), { type: 'GENESIS', payload: 'Warranty Ledger Initialized' }, '0');
  }

  public getLatestBlock(): Block {
    return this.chain[this.chain.length - 1];
  }

  public addBlock(data: IBlockData): Block {
    const newBlock = new Block(
      this.chain.length,
      Date.now(),
      data,
      this.getLatestBlock().hash
    );
    newBlock.mineBlock(this.difficulty);
    this.chain.push(newBlock);
    this.persist();
    this.syncToMongoDB(newBlock);
    return newBlock;
  }

  public registerProduct(
    productId: string,
    productName: string,
    brand: string,
    serialNumber: string,
    imageUrl: string,
    warrantyPeriodMonths = 24
  ): Block {
    return this.addBlock({
      type: 'PRODUCT_REGISTERED',
      actorRole: 'manufacturer',
      actorId: 'mfr-main',
      productId,
      payload: { productName, brand, serialNumber, imageUrl, warrantyPeriodMonths }
    });
  }

  public(productId: string, fromOwner: string, toOwner: string, price = '0 ETH'): Block {
    return this.addBlock({
      type: 'OWNERSHIP_TRANSFER',
      actorRole: 'customer',
      actorId: fromOwner,
      productId,
      payload: { fromCustomer: fromOwner, toCustomer: toOwner, resalePrice: price, transferTimestamp: Date.now() }
    });
  }

  public fileClaim(productId: string, customerId: string, claimReason: string): Block {
    return this.addBlock({
      type: 'WARRANTY_CLAIM',
      actorRole: 'customer',
      actorId: customerId,
      productId,
      payload: { issueDescription: claimReason, claimTimestamp: Date.now() }
    });
  }

  public isChainValid(): { valid: boolean; brokenAt?: number; reason?: string } {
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
        return { valid: false, brokenAt: i, reason: 'Block hash does not match content (data tampered with).' };
      }
      if (current.previousHash !== previous.hash) {
        return { valid: false, brokenAt: i, reason: 'Chain link broken — previousHash mismatch.' };
      }
    }
    return { valid: true };
  }

  public getProductHistory(productId: string): Block[] {
    return this.chain.filter(b => b.data.productId === productId);
  }

  private persist(): void {
    try {
      fs.mkdirSync(path.dirname(CHAIN_FILE), { recursive: true });
      fs.writeFileSync(CHAIN_FILE, JSON.stringify(this.chain, null, 2));
    } catch (e: any) {
      console.warn('⚠️ Failed to persist blockchain to disk:', e.message);
    }
  }

  private async syncToMongoDB(block: Block): Promise<void> {
    try {
      await BlockModel.updateOne(
        { index: block.index },
        {
          index: block.index,
          timestamp: block.timestamp,
          data: block.data,
          previousHash: block.previousHash,
          nonce: block.nonce,
          hash: block.hash
        },
        { upsert: true }
      );
    } catch (err: any) {
      console.warn('⚠️ Failed to sync block to MongoDB:', err.message);
    }
  }

  private loadChain(): Block[] | null {
    if (fs.existsSync(CHAIN_FILE)) {
      try {
        const raw = JSON.parse(fs.readFileSync(CHAIN_FILE, 'utf-8'));
        return raw.map((b: any) => Object.assign(new Block(0, 0, { type: '' }), b));
      } catch (err: any) {
        console.warn('⚠️ Failed to load chain from disk:', err.message);
        return null;
      }
    }
    return null;
  }
}
