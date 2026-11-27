import { expect } from 'chai';
import { describe, it } from 'mocha';

/**
 * Helper function representing the 10-block chunk generator logic
 * used in EVM event synchronization for Alchemy Free-tier RPC compliance.
 */
export function getBlockChunks(startBlock: number, endBlock: number, chunkSize = 10): Array<{ fromBlock: number; toBlock: number }> {
  const chunks: Array<{ fromBlock: number; toBlock: number }> = [];
  for (let fromBlock = startBlock; fromBlock <= endBlock; fromBlock += chunkSize) {
    const toBlock = Math.min(fromBlock + chunkSize - 1, endBlock);
    chunks.push({ fromBlock, toBlock });
  }
  return chunks;
}

describe('Alchemy 10-Block Event Sync Chunking', () => {
  it('should correctly split range 0 to 100 into 10-block chunks', () => {
    const chunks = getBlockChunks(0, 100, 10);
    expect(chunks).to.have.lengthOf(11);
    expect(chunks[0]).to.deep.equal({ fromBlock: 0, toBlock: 9 });
    expect(chunks[1]).to.deep.equal({ fromBlock: 10, toBlock: 19 });
    expect(chunks[9]).to.deep.equal({ fromBlock: 90, toBlock: 99 });
    expect(chunks[10]).to.deep.equal({ fromBlock: 100, toBlock: 100 });
  });

  it('should ensure every chunk covers AT MOST 10 blocks', () => {
    const chunks = getBlockChunks(0, 105, 10);
    for (const chunk of chunks) {
      const rangeSize = chunk.toBlock - chunk.fromBlock + 1;
      expect(rangeSize).to.be.at.most(10);
    }
  });

  it('should prevent chunk overlap and block skipping', () => {
    const chunks = getBlockChunks(10, 35, 10);
    expect(chunks).to.deep.equal([
      { fromBlock: 10, toBlock: 19 },
      { fromBlock: 20, toBlock: 29 },
      { fromBlock: 30, toBlock: 35 }
    ]);
  });

  it('should handle single block queries correctly', () => {
    const chunks = getBlockChunks(500, 500, 10);
    expect(chunks).to.have.lengthOf(1);
    expect(chunks[0]).to.deep.equal({ fromBlock: 500, toBlock: 500 });
  });

  it('should deduplicate repeated event keys without processing twice', () => {
    const processedEvents = new Set<string>();
    const events = [
      { txHash: '0xabc1', name: 'ProductRegistered', productId: 'PROD-1' },
      { txHash: '0xabc1', name: 'ProductRegistered', productId: 'PROD-1' }, // duplicate
      { txHash: '0xabc2', name: 'WarrantyActivated', productId: 'PROD-1' },
    ];

    let executionCount = 0;
    for (const evt of events) {
      const key = `${evt.txHash}_${evt.name}_${evt.productId}`;
      if (!processedEvents.has(key)) {
        processedEvents.add(key);
        executionCount++;
      }
    }

    expect(executionCount).to.equal(2);
    expect(processedEvents.size).to.equal(2);
  });

  it('should maintain checkpoint and recover from last successful block on chunk error', () => {
    let lastProcessedBlock = 100;
    const targetBlock = 130;
    const chunks = getBlockChunks(lastProcessedBlock + 1, targetBlock, 10);

    // Simulate chunk 1 succeeds, chunk 2 fails
    let failed = false;
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (i === 1) {
        failed = true;
        break; // Simulate transient RPC failure
      }
      lastProcessedBlock = chunk.toBlock;
    }

    expect(failed).to.be.true;
    // Checkpoint stayed at chunk 1 end (110), ready to resume safely without skipping
    expect(lastProcessedBlock).to.equal(110);

    // Next cycle resumes from lastProcessedBlock + 1 (111)
    const retryChunks = getBlockChunks(lastProcessedBlock + 1, targetBlock, 10);
    expect(retryChunks[0]).to.deep.equal({ fromBlock: 111, toBlock: 120 });
    for (const chunk of retryChunks) {
      lastProcessedBlock = chunk.toBlock;
    }
    expect(lastProcessedBlock).to.equal(130);
  });
});
