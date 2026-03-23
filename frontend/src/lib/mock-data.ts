import { type UserContribution, type Snapshot, computeAllScores, computeShares } from './scoring';
import { getMerkleRoot, hashUserData, buildMerkleTree } from './merkle';

export const MOCK_USERS: UserContribution[] = [
  { username: 'alexchen', commits: 47, prs: 12, issues: 8, linesAdded: 2340, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=alex', wallet: '0x1a2b...3c4d' },
  { username: 'sarahdev', commits: 38, prs: 15, issues: 5, linesAdded: 1890, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=sarah', wallet: '0x5e6f...7g8h' },
  { username: 'mikecode', commits: 52, prs: 8, issues: 12, linesAdded: 3100, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=mike', wallet: '0x9i0j...1k2l' },
  { username: 'priyarust', commits: 29, prs: 18, issues: 3, linesAdded: 1450, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=priya', wallet: '0x3m4n...5o6p' },
  { username: 'jamesblk', commits: 41, prs: 10, issues: 7, linesAdded: 2780, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=james', wallet: '0x7q8r...9s0t' },
];

export const MOCK_SNAPSHOT: Snapshot = {
  snapshotId: 'hackathon_final_2026',
  timestamp: new Date().toISOString(),
  teamId: 'team_alpha',
  repo: 'contrichain/hackathon-project',
  data: Object.fromEntries(MOCK_USERS.map(u => [u.username, { commits: u.commits, prs: u.prs, issues: u.issues, linesAdded: u.linesAdded }])),
};

export const MOCK_SCORES = computeAllScores(MOCK_SNAPSHOT.data);
export const MOCK_SHARES = computeShares(MOCK_SCORES);
export const MOCK_MERKLE_ROOT = getMerkleRoot(MOCK_SNAPSHOT.data);

export const MOCK_ON_CHAIN = {
  snapshotId: MOCK_SNAPSHOT.snapshotId,
  merkleRoot: MOCK_MERKLE_ROOT,
  finalScores: MOCK_SCORES,
  timestamp: Math.floor(Date.now() / 1000),
};

export function getMockMerkleTree() {
  const leaves = Object.entries(MOCK_SNAPSHOT.data)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([username, d]) => ({
      label: username,
      hash: hashUserData(username, d),
    }));
  return buildMerkleTree(leaves);
}

export const MOCK_TEAM = {
  name: 'Team Alpha',
  repo: 'contrichain/hackathon-project',
  hackathonStart: '2026-03-15',
  hackathonEnd: '2026-03-22',
  inviteCode: 'ALPHA-2026',
};
