# ContriChain

ContriChain is a Solidity + Hardhat project for transparent team-based contribution tracking and reward distribution using Merkle proofs.

## What this project solves

ContriChain solves the following problems:

- **Team registration and ownership**: create team records with a leader and repository link.
- **Contributor enrollment**: add contributor addresses to a team.
- **Verifiable contribution claims**: store Merkle roots on-chain and verify contributor proofs without revealing all score data.
- **Reward pool funding**: let the team leader deposit reward funds into the contract.
- **Fair reward distribution**: distribute the reward pool based on off-chain computed scores.
- **Gas-efficient proof verification**: validate contributions on-chain without storing every score.
- **Tamper resistance**: prevent invalid payouts using Merkle proof validation.

## Project structure

- `contracts/ContriChain.sol` - core smart contract for team registration, contributor management, Merkle root storage, reward deposits, and distribution.
- `hardhat.config.ts` - Hardhat configuration using Solidity `0.8.28`.
- `package.json` - project dependencies and dev tools.
- `frontend/` - React/Vite frontend scaffold for building user interaction with the contract.

## Key features

- Register a team with a leader, repository link, and unique team code.
- Add contributors to the registered team.
- Store one or more Merkle roots on-chain to represent contribution snapshots.
- Deposit reward funds into the team reward pool by the team leader.
- Verify contributor eligibility via Merkle proofs.
- Distribute the entire reward pool proportionally to contributors based on score weights.

## Smart contract functions

### `createTeam(address leader, string repoLink, string teamCode)`
Register a new team and store its metadata.

### `addContributor(address contriAddress, string teamCode)`
Add a contributor address to a team.

### `addMerkleRoots(bytes32 rootHash, string teamCode)`
Store a new Merkle root for a team's contributions.

### `getMerkleRoots(string teamCode)`
Retrieve stored Merkle roots for a team.

### `addReward(string teamCode)`
Deposit ETH into the team reward pool. Only the team leader may call this.

### `verifyRoot(address member, uint104 score, bytes32 root, bytes32[] proof)`
Verify an individual contributor's proof against a Merkle root.

### `distributeReward(string teamCode, address[] contributors, uint104[] scores, bytes32[] proofs)`
Distribute the current reward pool among contributors by verifying their proofs against the latest stored Merkle root.

## How it works

1. Contributions and scores are computed off-chain.
2. A Merkle tree is built from contributor addresses and scores.
3. The Merkle root is stored on-chain through `addMerkleRoots`.
4. The team leader funds the reward pool using `addReward`.
5. `distributeReward` validates proofs and sends each contributor their earned share.

## What this project does NOT do

- It does not calculate contribution scores on-chain.
- It does not build Merkle proofs on-chain.
- It does not retain an unbounded history of individual rewards per contributor.

## Setup

Install dependencies:

```bash
npm install
```

Compile contracts:

```bash
npx hardhat compile
```

Run a local development node:

```bash
npx hardhat node
```

Run tests:

```bash
npx hardhat test
```

## Recommended commands

- `npx hardhat compile`
- `npx hardhat test`
- `npx hardhat node`

## Frontend

The `frontend/` folder contains a React/Vite app scaffold for interacting with the contract.

## Why Merkle proofs?

Merkle proofs let the contract verify contributor-specific score data without storing every score on-chain. This keeps the contract lightweight, secure, and permissionless.

## Notes

- Score and reward calculations should be done off-chain using integer arithmetic.
- Proof data must use the same encoding scheme as the smart contract.
- The contract only distributes the available pool; reward shares should sum to the deposited amount.

## Future improvements

- Add per-user claim tracking to prevent duplicate payouts.
- Add snapshot IDs for multiple distribution cycles.
- Add frontend UI for proof generation and claim status.
- Add dedicated tests for `ContriChain.sol` and reward distribution flows.
