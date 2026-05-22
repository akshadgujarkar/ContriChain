import { SimpleMerkleTree, StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Octokit } from "octokit";
import { ContributorSnapShotData } from "@/contexts/EtherContext";
import { encodePacked, keccak256 } from "viem";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type ContributorStats = Record<
  string,
  {
    commits: number;
    prs: number;
    issuesClosed: number;
  }
>;

type ContributorScore = Record<
  string,
  {
    commits: number;
    prs: number;
    issuesClosed: number;
    score: number;
  }
>;

const octokit = new Octokit({
  auth: import.meta.env.GITHUB_ACCESS_TOEKN,
});

// get commit by contributor
async function getCommitsByContributor(owner: string, repo: string) {
  const commits = await octokit.paginate(octokit.rest.repos.listCommits, {
    owner,
    repo,
    per_page: 100,
  });
  const map: Record<string, number> = {};
  for (const commit of commits) {
    const author = commit.author?.login || "unknown";
    map[author] = (map[author] || 0) + 1;
  }
  return map;
}

// . Get PRs by contributor
async function getPRsByContributor(owner: string, repo: string) {
  const pulls = await octokit.paginate(octokit.rest.pulls.list, {
    owner,
    repo,
    state: "all",
    per_page: 100,
  });
  const map: Record<string, number> = {};
  for (const pr of pulls) {
    const user = pr.user?.login;
    if (!user) continue;
    map[user] = (map[user] || 0) + 1;
  }
  return map;
}

// Get Issues closed by contributor
async function getIssuesClosedByContributor(owner: string, repo: string) {
  const issues = await octokit.paginate(octokit.rest.issues.listForRepo, {
    owner,
    repo,
    state: "closed",
    per_page: 100,
  });
  const map: Record<string, number> = {};
  for (const issue of issues) {
    // ❌ skip PRs
    if (issue.pull_request) continue;
    const user = issue.user?.login;
    if (!user) continue;
    map[user] = (map[user] || 0) + 1;
  }
  return map;
}

// Combine everything into one function
export async function getRepoContributorStats(
  owner: string,
  repo: string,
): Promise<
  Record<string, { commits: number; prs: number; issuesClosed: number }>
> {
  const [commits, prs, issuesClosed] = await Promise.all([
    getCommitsByContributor(owner, repo),
    getPRsByContributor(owner, repo),
    getIssuesClosedByContributor(owner, repo),
  ]);

  const allUsers = new Set([
    ...Object.keys(commits),
    ...Object.keys(prs),
    ...Object.keys(issuesClosed),
  ]);
  const result: Record<
    string,
    {
      commits: number;
      prs: number;
      issuesClosed: number;
    }
  > = {};
  for (const user of allUsers) {
    result[user] = {
      commits: commits[user] || 0,
      prs: prs[user] || 0,
      issuesClosed: issuesClosed[user] || 0,
    };
  }
  return result;
}

export function extractGithubUsername(
  repoPath: string,
): { username: string; repo: string } | null {
  try {
    // Remove trailing slashes/spaces
    const cleaned = repoPath.trim().replace(/\/+$/, "");
    let parts: string[] = [];
    // Case 1: Full GitHub URL
    if (cleaned.includes("github.com")) {
      const url = new URL(cleaned);
      parts = url.pathname.split("/").filter(Boolean);
    } else {
      // Case 2: owner/repo format
      parts = cleaned.split("/").filter(Boolean);
    }
    if (parts.length < 2) return null;
    return {
      username: parts[0],
      repo: parts[1],
    };
  } catch {
    return null;
  }
}

/**
 * Calculates contributor scores based on:
 * - commits
 * - PRs
 * - closed issues
 *
 * You can adjust the weights as needed.
 */
export async function getContributorScores(
  repoLink: string,
): Promise<ContributorScore> {
  const {username,repo} = extractGithubUsername(repoLink)
  const stats = await getRepoContributorStats(username, repo);

  // Weight configuration
  const WEIGHTS = {
    commits: 1,
    prs: 5,
    issuesClosed: 3,
  };

  const result: ContributorScore = {};

  for (const [user, data] of Object.entries(stats)) {
    const score =
      data.commits * WEIGHTS.commits +
      data.prs * WEIGHTS.prs +
      data.issuesClosed * WEIGHTS.issuesClosed;

    result[user] = {
      ...data,
      score,
    };
  }

  return result;
}

// const result = await getRepoContributorStats("akshadgujarkar","FactorFlow_9.3_SDG9")


/**
 * createMerkleRoot: takes UserDataSnapshot as value
 * and return the merkle tree root
 */

export function buildMerkleTree(snapshotArray:Array<ContributorSnapShotData>):string{
  const tree = StandardMerkleTree.of(snapshotArray,["string","uint32"])
  return tree.root;
}

/**
 * Builds a merkle root compatible with ContriChain.verifyRoot(member, score, root, proof),
 * where leaf = keccak256(abi.encodePacked(address, uint104)).
 */
export function buildAddressMerkleTree(
  snapshotArray: Array<[`0x${string}`, number]>,
): string {
  const normalized = snapshotArray.map(([walletAddress, score]) => [
    walletAddress,
    Math.max(0, Math.floor(score)),
  ]) as Array<[`0x${string}`, number]>;
  const hashedLeaves = normalized.map(([walletAddress, score]) =>
    keccak256(encodePacked(['address', 'uint104'], [walletAddress, BigInt(score)])),
  );
  // Use SimpleMerkleTree because contract leaf uses abi.encodePacked(address,uint104).
  const tree = SimpleMerkleTree.of(hashedLeaves);
  return tree.root;
}

/**
 * Computes proof payload for a member using snapshot leaves stored in Firebase.
 * Returns null when member is missing from snapshot leaves.
 */
export function createMemberMerkleProof(
  snapshotArray: Array<[`0x${string}`, number]>,
  memberAddress: `0x${string}`,
): { root: `0x${string}`; proof: `0x${string}`[]; score: bigint } | null {
  if (!snapshotArray.length) return null;
  const normalized = snapshotArray.map(([walletAddress, score]) => [
    walletAddress,
    Math.max(0, Math.floor(score)),
  ]) as Array<[`0x${string}`, number]>;

  const hashedLeaves = normalized.map(([walletAddress, score]) =>
    keccak256(encodePacked(['address', 'uint104'], [walletAddress, BigInt(score)])),
  ) as `0x${string}`[];
  const tree = SimpleMerkleTree.of(hashedLeaves);
  const index = normalized.findIndex(
    ([wallet]) => wallet.toLowerCase() === memberAddress.toLowerCase(),
  );
  if (index < 0) return null;

  const [, score] = normalized[index];
  return {
    root: tree.root as `0x${string}`,
    proof: tree.getProof(index) as `0x${string}`[],
    score: BigInt(score),
  };
}

export type ContributorMerkleEntry = {
  index: number;
  githubUsername: string;
  score: number;
  proof: string[];
};

export type MerkleVisualNode = {
  hash: string;
  label?: string;
  left?: MerkleVisualNode;
  right?: MerkleVisualNode;
};

function buildVisualTreeFromArray(
  tree: string[],
  index: number,
  labelsByHash: Record<string, string>,
): MerkleVisualNode | undefined {
  if (index >= tree.length) return undefined;

  const hash = tree[index];
  const left = buildVisualTreeFromArray(tree, index * 2 + 1, labelsByHash);
  const right = buildVisualTreeFromArray(tree, index * 2 + 2, labelsByHash);

  return {
    hash,
    label: !left && !right ? labelsByHash[hash] : undefined,
    left,
    right,
  };
}

export function buildContributorMerkleArtifacts(snapshotArray: Array<ContributorSnapShotData>): {
  root: string;
  entries: ContributorMerkleEntry[];
  renderedTree: string;
  visualTree?: MerkleVisualNode;
} {
  if (!snapshotArray.length) {
    return {
      root: "",
      entries: [],
      renderedTree: "No contributors available",
      visualTree: undefined,
    };
  }

  const normalized: Array<ContributorSnapShotData> = snapshotArray.map(([githubUsername, score]) => [
    githubUsername,
    Math.max(0, Math.floor(score)),
  ]);

  const tree = StandardMerkleTree.of(normalized, ["string", "uint32"]);
  const entries: ContributorMerkleEntry[] = [];
  const labelsByHash: Record<string, string> = {};

  for (const [index, value] of tree.entries()) {
    const typedValue = value as [string, number];
    const leafHash = tree.leafHash(typedValue);
    labelsByHash[leafHash] = typedValue[0];
    entries.push({
      index,
      githubUsername: typedValue[0],
      score: Number(typedValue[1]),
      proof: tree.getProof(index),
    });
  }

  const dumpedTree = tree.dump().tree as string[];
  const visualTree = buildVisualTreeFromArray(dumpedTree, 0, labelsByHash);

  return {
    root: tree.root,
    entries,
    renderedTree: tree.render(),
    visualTree,
  };
}
