import { AbiCoder, concat, keccak256 } from 'ethers'

// Aturan pohon harus sama persis dengan BayyinahRegistry.verifyRecord:
// daun = keccak256(keccak256(abi.encode(bytes32))), pasangan di-hash setelah diurutkan,
// node ganjil di ujung level naik apa adanya.
const coder = AbiCoder.defaultAbiCoder()

export const leafOf = (recordHash) => keccak256(keccak256(coder.encode(['bytes32'], [recordHash])))

const hashPair = (a, b) => (a.toLowerCase() < b.toLowerCase() ? keccak256(concat([a, b])) : keccak256(concat([b, a])))

export function buildTree(recordHashes) {
  if (recordHashes.length === 0) throw new Error('Cannot build a Merkle tree with no records')
  const levels = [recordHashes.map(leafOf)]
  while (levels.at(-1).length > 1) {
    const prev = levels.at(-1)
    const next = []
    for (let i = 0; i < prev.length; i += 2) next.push(i + 1 < prev.length ? hashPair(prev[i], prev[i + 1]) : prev[i])
    levels.push(next)
  }
  return {
    root: levels.at(-1)[0],
    proof(index) {
      const out = []
      for (let l = 0; l < levels.length - 1; l++) {
        const sibling = index ^ 1
        if (sibling < levels[l].length) out.push(levels[l][sibling])
        index >>= 1
      }
      return out
    },
  }
}

export function verifyProof(root, recordHash, proof) {
  let node = leafOf(recordHash)
  for (const sibling of proof) node = hashPair(node, sibling)
  return node.toLowerCase() === root.toLowerCase()
}
