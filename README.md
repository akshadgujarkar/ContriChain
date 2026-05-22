# Sample Hardhat Project

This project demonstrates a basic Hardhat use case. It comes with a sample contract, a test for that contract, and a Hardhat Ignition module that deploys that contract.

Try running some of the following tasks:

```shell
npx hardhat help
npx hardhat test
REPORT_GAS=true npx hardhat test
npx hardhat node
npx hardhat ignition deploy ./ignition/modules/Lock.ts
```



Good instinct—but you need to be careful here.

If you try to make the contract “automatically distribute rewards based on scores” **without tying it to the Merkle proof**, you’ll break your core trust model.

So the correct way is:

> ❗ **Distribution must be proof-based, not score-recomputed on-chain**

---

# 🧠 Correct Design for Reward Distribution

Instead of:
❌ “contract calculates rewards”

You should do:
✅ “contract verifies entitlement via Merkle proof and releases funds”

---

# 🔐 What Changes in Your System

When building the Merkle tree, include **reward amount inside each leaf**.

### Updated Leaf Structure

```ts
leaf = keccak256(
  encodePacked(
    address,
    score,
    rewardAmount
  )
)
```

👉 Now the contract doesn’t need to calculate anything.

It just verifies:

> “This user is entitled to THIS reward”

---

# 🧾 FULL PRODUCTION CONTRACT (WITH REWARD DISTRIBUTION)

This version:

* Stores snapshot
* Stores total reward pool
* Lets users claim rewards trustlessly
* Prevents double claims

---

```solidity id="contrichain-rewards"
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract ContriChainRewards is Ownable, ReentrancyGuard {

    struct Snapshot {
        bytes32 merkleRoot;
        uint256 totalPool;
        uint256 timestamp;
        bool exists;
    }

    // snapshotId => Snapshot
    mapping(string => Snapshot) public snapshots;

    // snapshotId => user => claimed
    mapping(string => mapping(address => bool)) public claimed;

    event SnapshotStored(
        string snapshotId,
        bytes32 merkleRoot,
        uint256 totalPool
    );

    event RewardClaimed(
        string snapshotId,
        address user,
        uint256 amount
    );

    constructor(address initialOwner) Ownable(initialOwner) {}

    // 🧊 Store snapshot + fund reward pool
    function storeSnapshot(
        string calldata snapshotId,
        bytes32 merkleRoot
    ) external payable onlyOwner {

        require(!snapshots[snapshotId].exists, "Snapshot exists");
        require(msg.value > 0, "No reward pool");

        snapshots[snapshotId] = Snapshot({
            merkleRoot: merkleRoot,
            totalPool: msg.value,
            timestamp: block.timestamp,
            exists: true
        });

        emit SnapshotStored(snapshotId, merkleRoot, msg.value);
    }

    // 🔍 Verify proof (same as before)
    function verifyUser(
        string calldata snapshotId,
        bytes32 leaf,
        bytes32[] calldata proof
    ) public view returns (bool) {

        Snapshot memory snap = snapshots[snapshotId];
        require(snap.exists, "Snapshot not found");

        return MerkleProof.verify(proof, snap.merkleRoot, leaf);
    }

    // 💰 Claim reward
    function claimReward(
        string calldata snapshotId,
        uint256 score,
        uint256 rewardAmount,
        bytes32[] calldata proof
    ) external nonReentrant {

        require(!claimed[snapshotId][msg.sender], "Already claimed");

        // recreate leaf
        bytes32 leaf = keccak256(
            abi.encodePacked(msg.sender, score, rewardAmount)
        );

        bool valid = verifyUser(snapshotId, leaf, proof);
        require(valid, "Invalid proof");

        claimed[snapshotId][msg.sender] = true;

        // transfer reward
        (bool success, ) = msg.sender.call{value: rewardAmount}("");
        require(success, "Transfer failed");

        emit RewardClaimed(snapshotId, msg.sender, rewardAmount);
    }

    // 📦 Read root (for your frontend verification feature)
    function getMerkleRoot(string calldata snapshotId)
        external
        view
        returns (bytes32)
    {
        return snapshots[snapshotId].merkleRoot;
    }
}
```

---

# 🔄 How Your Frontend Must Change

## 🟢 STEP 1 — Compute Rewards OFF-CHAIN

```ts
const totalScore = users.reduce((sum, u) => sum + u.score, 0)

users.forEach(u => {
  u.reward = (u.score / totalScore) * totalPool
})
```

---

## 🟢 STEP 2 — Build Leaves (IMPORTANT)

```ts
import { encodePacked, keccak256 } from "viem"

function createLeaf(user) {
  return keccak256(
    encodePacked(
      ["address", "uint256", "uint256"],
      [user.wallet, user.score, user.reward]
    )
  )
}
```

---

## 🟢 STEP 3 — Merkle Tree

```ts
const leaves = users.map(createLeaf)

const tree = new MerkleTree(leaves, keccak256, {
  sortPairs: true
})
```

---

## 🟢 STEP 4 — Claim Flow (Frontend)

```ts
const proof = tree.getHexProof(leaf)

await writeContract({
  address: CONTRACT_ADDRESS,
  abi: CONTRACT_ABI,
  functionName: "claimReward",
  args: [
    snapshotId,
    user.score,
    user.reward,
    proof
  ]
})
```

---

# 🔍 Why This Is Correct

| Approach                    | Problem                         |
| --------------------------- | ------------------------------- |
| Contract calculates rewards | ❌ expensive + not deterministic |
| Backend sends rewards       | ❌ centralized trust             |
| Merkle proof-based claim    | ✅ trustless + scalable          |

---

# 🧠 Security Guarantees

✔ No one can:

* Fake score
* Increase reward
* Claim twice
* Modify snapshot

✔ Even YOU (admin) cannot cheat after root is stored

---

# ⚠️ Critical Things You MUST Handle

### 1. Precision

Use integers (no floats):

```ts
reward = Math.floor(...)
```

---

### 2. Sum of rewards ≤ totalPool

---

### 3. Same encoding everywhere

Mismatch = ❌ broken proofs

---

# 🚀 UX You Can Add

* “Claim Reward” button per user
* Claim status badge:

  * ✅ Claimed
  * ⏳ Not claimed
* Progress bar:

  * % of pool distributed
* Copy proof button

---

# 🔥 Final Insight

Your system becomes:

```id="flow2"
GitHub → Score → Firebase Snapshot
        ↓
Reward Calculation (off-chain)
        ↓
Merkle Tree (score + reward)
        ↓
Smart Contract (root + funds)
        ↓
Users claim with proof
```

---

# If you want next:

I can help you with:

* Full **claim UI page**
* Proof generator API route
* Gas optimization tricks
* Deploy to **Polygon / Base / Sepolia**
* Add **ERC20 token rewards instead of ETH**

Just tell me 👍


Step to do. 
Analysis the frontend 
make the contract function according to the frontend
connect firebase with offchain data
then connect contract with the frontend