export interface UserContribution {
  username: string;
  commits: number;
  prs: number;
  issues: number;
  linesAdded: number;
  avatar?: string;
  wallet?: string;
}

export interface Snapshot {
  snapshotId: string;
  timestamp: string;
  teamId: string;
  repo: string;
  data: Record<string, Omit<UserContribution, 'username' | 'avatar' | 'wallet'>>;
}

export function computeScore(c: { commits: number; prs: number; issues: number; linesAdded: number }): number {
  return (c.commits * 2) + (c.linesAdded * 0.01) + (c.prs * 5) + (c.issues * 3);
}

export function computeAllScores(data: Snapshot['data']): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const [username, contrib] of Object.entries(data)) {
    scores[username] = Math.round(computeScore(contrib) * 100) / 100;
  }
  return scores;
}

export function computeShares(scores: Record<string, number>): Record<string, number> {
  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  if (total === 0) return Object.fromEntries(Object.keys(scores).map(k => [k, 0]));
  const shares: Record<string, number> = {};
  for (const [k, v] of Object.entries(scores)) {
    shares[k] = Math.round((v / total) * 10000) / 100;
  }
  return shares;
}
