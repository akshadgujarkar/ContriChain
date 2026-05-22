// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

contract ContriChain {
    struct Team {
        address leader;
        string repoLink;
        string teamCode;
        bytes32[] merkleRoots;
        address[] contributors;
        uint256 timestamp;
        uint256 reward;
    }

    mapping(string => Team) private registeredTeams;
    mapping(string => bool) private teamExists;

    // events
    event TeamCreated(address leader, string repoLink, uint256 reward);
    event ContributorAdded(address contri, string TeamName, string teamCode);
    event MerkleRootAdded(address member, string repoLink, string teamCode);
    event RewardAdded(address leader, uint256 reward);

    modifier teamExistsOrNot(string calldata teamCode) {
        require(teamExists[teamCode], "Team not Registered");
        _;
    }

    // roots and merkle tree state updation from different function
    function createTeam(
        address _leader,
        string calldata _repoLink,
        string calldata _teamCode
    ) external {
        require(!teamExists[_teamCode], "Team already Exists");
        Team memory A = Team({
            leader: _leader,
            repoLink: _repoLink,
            teamCode: _teamCode,
            merkleRoots: new bytes32[](0),
            contributors: new address[](1),
            timestamp: block.timestamp,
            reward: 0
        });
        A.contributors[0] = _leader;
        registeredTeams[A.teamCode] = (A);
        teamExists[A.teamCode] = true;
        emit TeamCreated(A.leader, A.repoLink, A.reward);
    }

    function addContributor(
        address _contriAddress,
        string calldata teamCode
    ) external teamExistsOrNot(teamCode) {
        Team storage A = registeredTeams[teamCode];
        require(
            A.leader != _contriAddress,
            "Leader is already in contributors."
        );
        A.contributors.push(_contriAddress);
        emit ContributorAdded(_contriAddress, A.repoLink, A.teamCode);
    }

    function addMerkleRoots(
        bytes32 _rootHash,
        string calldata _teamCode
    ) external teamExistsOrNot(_teamCode) {
        Team storage A = registeredTeams[_teamCode];
        A.merkleRoots.push(_rootHash);
        emit MerkleRootAdded(msg.sender, A.repoLink, A.teamCode);
    }

    function getMerkleRoots(
        string calldata _teamCode
    ) external view teamExistsOrNot(_teamCode) returns (bytes32[] memory) {
        Team memory A = registeredTeams[_teamCode];
        return A.merkleRoots;
    }

    function addReward(
        string calldata _teamCode
    ) external payable teamExistsOrNot(_teamCode) {
        Team storage A = registeredTeams[_teamCode];
        require(msg.sender == A.leader, "Only leader can add reward");
        require(msg.value > 0, "Send some EVM compatible coins.");
        A.reward += msg.value;
        emit RewardAdded(A.leader, msg.value);
    }

    function verifyRoot(
        address member,
        uint104 score,
        bytes32 root,
        bytes32[] memory proof
    ) public pure returns (bool) {
        bytes32 leaf = keccak256(abi.encodePacked(member, score));
        return MerkleProof.verify(proof, root, leaf);
    }

    // bahar se merkle root banana hia and on-chain function se verify karvana hai and then distribute krvana hai.

    // in this function verify the last root. And then according to the scores and reward amount distribute the amount among them.
    function distributeReward(
        string calldata _teamCode,
        address[] calldata contributors,
        uint104[] calldata _scores,
        bytes32[] calldata _proofs
    ) external teamExistsOrNot(_teamCode) {
        Team storage A = registeredTeams[_teamCode];
        uint256 totalScore = 0;
        require(A.leader == msg.sender, "Only leader can Distribute");
        require(A.reward > 0, "No rewards are there");
        require(
            contributors.length > 0 && _scores.length > 0,
            "contributor and scores data not found"
        );
        bytes32 root = A.merkleRoots[A.merkleRoots.length - 1];
        require(
            verifyRoot(
                contributors[contributors.length - 1],
                _scores[_scores.length - 1],
                root,
                _proofs
            ),
            "Merkle root is tampered"
        );
        for (uint i = 0; i < _scores.length; i++) {
            totalScore += _scores[i];
        }
        require(totalScore > 0, "Invalid scores");

        uint256 rewardPool = A.reward;
        A.reward = 0;

        for (uint i = 0; i < contributors.length; i++) {
            uint256 share = (rewardPool * _scores[i]) / totalScore;

            (bool success, ) = payable(contributors[i]).call{value: share}("");
            require(success, "Transfer failed");
        }
    }
}
