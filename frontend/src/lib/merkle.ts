// Simple synchronous SHA-256 using a basic hash for demo (browser crypto is async)
// For demo purposes, we use a deterministic string hash
function simpleHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  // Extend to look like a real hash
  return '0x' + hex.repeat(8).slice(0, 64);
}

export function hashUserData(username: string, data: object): string {
  const input = JSON.stringify({ username, ...data });
  return simpleHash(input);
}

export interface MerkleNode {
  hash: string;
  left?: MerkleNode;
  right?: MerkleNode;
  label?: string;
}

export function buildMerkleTree(leaves: { label: string; hash: string }[]): MerkleNode {
  if (leaves.length === 0) {
    return { hash: simpleHash('empty'), label: 'empty' };
  }

  let nodes: MerkleNode[] = leaves.map(l => ({ hash: l.hash, label: l.label }));

  // Ensure even number of leaves
  if (nodes.length % 2 !== 0) {
    nodes.push({ ...nodes[nodes.length - 1] });
  }

  while (nodes.length > 1) {
    const next: MerkleNode[] = [];
    for (let i = 0; i < nodes.length; i += 2) {
      const left = nodes[i];
      const right = nodes[i + 1] || left;
      const combined = simpleHash(left.hash + right.hash);
      next.push({ hash: combined, left, right });
    }
    nodes = next;
  }

  return nodes[0];
}

export function getMerkleRoot(data: Record<string, object>): string {
  const leaves = Object.entries(data)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([username, d]) => ({
      label: username,
      hash: hashUserData(username, d),
    }));

  const tree = buildMerkleTree(leaves);
  return tree.hash;
}

export function verifyIntegrity(snapshotData: Record<string, object>, onChainRoot: string): boolean {
  const recomputedRoot = getMerkleRoot(snapshotData);
  return recomputedRoot === onChainRoot;
}
