const { expect } = require('chai')
const { ethers } = require('hardhat')
const { loadFixture } = require('@nomicfoundation/hardhat-toolbox/network-helpers')

// Pohon Merkle dengan aturan yang sama seperti server/src/merkle.js:
// daun = keccak256(keccak256(abi.encode(bytes32))), pasangan di-hash setelah diurutkan.
const coder = ethers.AbiCoder.defaultAbiCoder()
const leafOf = (h) => ethers.keccak256(ethers.keccak256(coder.encode(['bytes32'], [h])))
const hashPair = (a, b) => (a.toLowerCase() < b.toLowerCase() ? ethers.keccak256(ethers.concat([a, b])) : ethers.keccak256(ethers.concat([b, a])))

function buildTree(recordHashes) {
  const levels = [recordHashes.map(leafOf)]
  while (levels[levels.length - 1].length > 1) {
    const prev = levels[levels.length - 1]
    const next = []
    for (let i = 0; i < prev.length; i += 2) next.push(i + 1 < prev.length ? hashPair(prev[i], prev[i + 1]) : prev[i])
    levels.push(next)
  }
  const proof = (index) => {
    const out = []
    for (let l = 0; l < levels.length - 1; l++) {
      const sib = index ^ 1
      if (sib < levels[l].length) out.push(levels[l][sib])
      index >>= 1
    }
    return out
  }
  return { root: levels[levels.length - 1][0], proof }
}

const Badge = { None: 0, NoHistory: 1, Verified: 2, Attention: 3, Revoked: 4 }

async function deployFixture() {
  const [admin, anchorer, stranger] = await ethers.getSigners()
  const registry = await ethers.deployContract('BayyinahRegistry', [admin.address, anchorer.address])
  return { registry, admin, anchorer, stranger }
}

describe('BayyinahRegistry', () => {
  describe('anchorBatch', () => {
    it('stores a batch and emits BatchAnchored', async () => {
      const { registry, anchorer } = await loadFixture(deployFixture)
      const root = ethers.id('root-1')
      await expect(registry.connect(anchorer).anchorBatch(root, 12))
        .to.emit(registry, 'BatchAnchored')
        .withArgs(1, root, 12, (ts) => ts > 0n)
      const batch = await registry.getBatch(1)
      expect(batch.root).to.equal(root)
      expect(batch.recordCount).to.equal(12)
      expect(await registry.batchCount()).to.equal(1)
      expect(await registry.batchIdByRoot(root)).to.equal(1)
    })

    it('rejects callers without ANCHOR_ROLE', async () => {
      const { registry, stranger } = await loadFixture(deployFixture)
      await expect(registry.connect(stranger).anchorBatch(ethers.id('x'), 1)).to.be.revertedWithCustomError(registry, 'AccessControlUnauthorizedAccount')
    })

    it('rejects empty roots, empty batches and duplicate roots', async () => {
      const { registry, anchorer } = await loadFixture(deployFixture)
      await expect(registry.connect(anchorer).anchorBatch(ethers.ZeroHash, 1)).to.be.revertedWithCustomError(registry, 'EmptyRoot')
      await expect(registry.connect(anchorer).anchorBatch(ethers.id('a'), 0)).to.be.revertedWithCustomError(registry, 'EmptyBatch')
      await registry.connect(anchorer).anchorBatch(ethers.id('a'), 1)
      await expect(registry.connect(anchorer).anchorBatch(ethers.id('a'), 1)).to.be.revertedWithCustomError(registry, 'RootAlreadyAnchored').withArgs(1)
    })

    it('reverts when reading an unknown batch', async () => {
      const { registry } = await loadFixture(deployFixture)
      await expect(registry.getBatch(7)).to.be.revertedWithCustomError(registry, 'UnknownBatch').withArgs(7)
    })
  })

  describe('verifyRecord', () => {
    it('accepts proofs from a backend-style tree, including odd-sized batches', async () => {
      const { registry, anchorer } = await loadFixture(deployFixture)
      const records = Array.from({ length: 5 }, (_, i) => ethers.id('record-' + i))
      const tree = buildTree(records)
      await registry.connect(anchorer).anchorBatch(tree.root, records.length)
      for (let i = 0; i < records.length; i++) {
        expect(await registry.verifyRecord(1, records[i], tree.proof(i))).to.equal(true)
      }
    })

    it('matches the on-chain leaf function', async () => {
      const { registry } = await loadFixture(deployFixture)
      const h = ethers.id('record')
      expect(await registry.leafOf(h)).to.equal(leafOf(h))
    })

    it('rejects a record that is not in the batch', async () => {
      const { registry, anchorer } = await loadFixture(deployFixture)
      const records = [ethers.id('a'), ethers.id('b'), ethers.id('c')]
      const tree = buildTree(records)
      await registry.connect(anchorer).anchorBatch(tree.root, 3)
      expect(await registry.verifyRecord(1, ethers.id('forged'), tree.proof(0))).to.equal(false)
    })

    it('works for a single-record batch with an empty proof', async () => {
      const { registry, anchorer } = await loadFixture(deployFixture)
      const h = ethers.id('only')
      const tree = buildTree([h])
      await registry.connect(anchorer).anchorBatch(tree.root, 1)
      expect(await registry.verifyRecord(1, h, [])).to.equal(true)
    })
  })

  describe('setBadge', () => {
    it('records badge changes with the previous status', async () => {
      const { registry, anchorer } = await loadFixture(deployFixture)
      const ppiu = ethers.id('91204011234')
      const reason = ethers.id('first badge')
      await expect(registry.connect(anchorer).setBadge(ppiu, Badge.Verified, reason))
        .to.emit(registry, 'BadgeChanged')
        .withArgs(ppiu, Badge.None, Badge.Verified, reason, (ts) => ts > 0n)
      await expect(registry.connect(anchorer).setBadge(ppiu, Badge.Revoked, ethers.id('fake contract')))
        .to.emit(registry, 'BadgeChanged')
        .withArgs(ppiu, Badge.Verified, Badge.Revoked, ethers.id('fake contract'), (ts) => ts > 0n)
      expect(await registry.badgeOf(ppiu)).to.equal(Badge.Revoked)
    })

    it('rejects the None status and unauthorised callers', async () => {
      const { registry, anchorer, stranger } = await loadFixture(deployFixture)
      await expect(registry.connect(anchorer).setBadge(ethers.id('p'), Badge.None, ethers.ZeroHash)).to.be.revertedWithCustomError(registry, 'InvalidBadge')
      await expect(registry.connect(stranger).setBadge(ethers.id('p'), Badge.Verified, ethers.ZeroHash)).to.be.revertedWithCustomError(registry, 'AccessControlUnauthorizedAccount')
    })
  })
})
