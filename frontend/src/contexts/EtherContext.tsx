import React, { createContext, useContext } from "react";
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  orderBy,
  arrayUnion,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { extractGithubUsername } from "@/lib/utils";


// ─── Firebase Config from .env (Vite) ────────────────────────────────────────
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ─── Types (matching your architecture) ──────────────────────────────────────

export interface PersonalProfile {
  githubUsername: string,
  walletAddress: string;       // unique ID / document key
  commitsTotal: number;
  prsTotal: number;
  issueClosed: number;
  contriScoreCurrent: number;
  teamCode?: string;           // from Users block
  updatedAt?: Timestamp;
}

export interface TeamCollection {
  teamName: string;
  repoLink: string;
  created_inviteCode: string;  // generated on creation
  leader: string;              // wallet address
  startEndDate: string;
  members: string[];           // array of wallet addresses (member 1..n)
  merkleTreeHash: Array<string>;
  rewardAddress: string;       // defaults to leader's address
  createdAt?: Timestamp;
  snapShotArray:MerkleTreeSnapshots | null;
}

export type ContributorSnapShotData = [
  githubUsername:string,
  scores:number
]

export type MerkleTreeSnapshots = Record<string,ContributorSnapShotData[]>;


export interface LeaderboardEntry {
  walletAddress: string;
  profile: {
    contriScoreCurrent: number;
    commitsTotal: number;
    prsTotal: number;
    issueClosed: number;
    merkleRootHash: string;
  };
  rank?: number;
}

export interface GithubStats {
  commits: number;
  prs: number;
  issueClosed: number;
  score: number;
}

// ─── Context Type ─────────────────────────────────────────────────────────────

type FirebaseContextType = {
  // Personal Profile
  createOrUpdateProfile: (profile: PersonalProfile) => Promise<void>;
  getProfile: (walletAddress: string) => Promise<PersonalProfile | null>;
  updateGithubStats: (walletAddress: string, stats: GithubStats) => Promise<void>;
  createDummyProfileIfNotExists: (profile: PersonalProfile) => Promise<void>
  updateGithubUsername:(githubUsername:string,walletAddress:string)=>Promise<void>



  // Team
  createTeam: (team: Omit<TeamCollection, "created_inviteCode" | "createdAt">) => Promise<{ teamId: string, inviteCode: string }>;
  joinTeamByCode: (inviteCode: string, walletAddress: string, githubUsername: string) => Promise<{ isJoined: boolean, teamName: string }>;
  getTeam: (teamId: string) => Promise<TeamCollection | null>;
  getTeamByCode: (inviteCode: string) => Promise<{ id: string; data: TeamCollection } | null>;
  updateTeamMerkleHash: (teamId: string, merkleHash: string,merkleLeaves:Array<ContributorSnapShotData>) => Promise<void>;

  // Merkle Tree


  // Leaderboard
  getLeaderboard: (limit?: number) => Promise<LeaderboardEntry[]>;
  updateLeaderboardEntry: (walletAddress: string) => Promise<void>;

  // Verification
 

  // Utility
  db: ReturnType<typeof getFirestore>;
};

// ─── Context ──────────────────────────────────────────────────────────────────

export const firebaseContext = createContext<FirebaseContextType | null>(null);

export const useFirebase = () => {
  const ctx = useContext(firebaseContext);
  if (!ctx) throw new Error("useFirebase must be used inside FirebaseContextProvider");
  return ctx;
};

// ─── Invite Code Generator ────────────────────────────────────────────────────

const generateInviteCode = (length = 8): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
};

// ─── Provider ─────────────────────────────────────────────────────────────────

export const FirebaseContextProvider = ({ children }: { children: React.ReactNode }) => {

  // ── Personal Profile ────────────────────────────────────────────────────────

  /**
   * Creates or fully overwrites a personal profile document.
   * Document ID = walletAddress (lowercase for consistency).
   */
  const createOrUpdateProfile = async (profile: PersonalProfile): Promise<void> => {
    const id = profile.walletAddress.toLowerCase();
    await setDoc(doc(db, "profiles", id), {
      ...profile,
      walletAddress: id,
      updatedAt: serverTimestamp(),
    });
  };

  /*
    Create dummy profile if it is not exists. otherwise return it 
  */
  const createDummyProfileIfNotExists = async (
    profile: PersonalProfile
  ): Promise<void> => {
    const id = profile.walletAddress.toLowerCase();
    const profileRef = doc(db, "profiles", id);
    // Check if profile already exists
    const existingProfile = await getDoc(profileRef);
    // If already exists, do nothing
    if (existingProfile.exists()) {
      return;
    }
    // Create only once
    await setDoc(profileRef, {
      ...profile,
      walletAddress: id,
      updatedAt: serverTimestamp(),
    });
  };

  /**
   * Fetches a profile by wallet address.
   */
  const getProfile = async (walletAddress: string): Promise<PersonalProfile | null> => {
    const snap = await getDoc(doc(db, "profiles", walletAddress.toLowerCase()));
    return snap.exists() ? (snap.data() as PersonalProfile) : null;
  };

  /**
   * Merges live GitHub stats into an existing profile and recalculates score.
   * Called after every GitHub API pull.
   */
  const updateGithubStats = async (walletAddress: string, stats: GithubStats): Promise<void> => {
    const id = walletAddress.toLowerCase();
    await updateDoc(doc(db, "profiles", id), {
      commitsTotal: stats.commits,
      prsTotal: stats.prs,
      issueClosed: stats.issueClosed,
      contriScoreCurrent: stats.score,
      updatedAt: serverTimestamp(),
    });
    // Keep leaderboard in sync
    await updateLeaderboardEntry(id);
  };

  /*
    updates the github user while creating the team. we get the user from the extracted repo link.
  */
  const updateGithubUsername = async (
    githubUsername: string,
    walletAddress: string
  ): Promise<void> => {
    await updateDoc(doc(db, "profiles", walletAddress), {
      githubUsername: githubUsername,
      updatedAt: serverTimestamp(),
    });
  };

  // ── Team ────────────────────────────────────────────────────────────────────

  /**
   * Creates a new team.
   * - Auto-generates a unique invite code.
   * - rewardAddress defaults to leader if not provided.
   * - Returns the new team document ID.
   */
  const createTeam = async (
    team: Omit<TeamCollection, "created_inviteCode" | "createdAt">
  ): Promise<{ teamId: string, inviteCode: string }> => {
    const inviteCode = generateInviteCode();
    const teamId = `team_${Date.now()}_${inviteCode}`;

    const teamData: TeamCollection = {
      ...team,
      created_inviteCode: inviteCode,
      rewardAddress: team.rewardAddress || team.leader,
      members: [team.leader], // leader is automatically member #1
      merkleTreeHash: team.merkleTreeHash || [],
      createdAt: serverTimestamp() as unknown as Timestamp,
    };

    await setDoc(doc(db, "teams", teamId), teamData);

    // Also update leader's profile with teamCode and githubUsername
    const {username} = extractGithubUsername(team.repoLink)
    await updateDoc(doc(db, "profiles", team.leader.toLowerCase()), {
      githubUsername:username,
      teamCode: inviteCode,
      updatedAt: serverTimestamp(),
    });

    return { teamId: teamId, inviteCode: inviteCode };
  };

  /**
   * Joins an existing team using an invite code.
   * - Adds wallet address to the members array.
   * - Updates the joiner's profile with the team code.
   * Returns true on success, false if code not found.
   */
  const joinTeamByCode = async (inviteCode: string, walletAddress: string, githubUsername: string): Promise<{ isJoined: boolean, teamName: string }> => {
    const result = await getTeamByCode(inviteCode);
    if (!result) return { isJoined: false, teamName: "" };

    const { id: teamId, data } = result;
    const teamName = data.teamName;
    const memberId = walletAddress.toLowerCase();

    await updateDoc(doc(db, "teams", teamId), {
      members: arrayUnion(memberId),
    });

    // Update joiner profile
    const profileSnap = await getDoc(doc(db, "profiles", memberId));
    if (profileSnap.exists()) {
      await updateDoc(doc(db, "profiles", memberId), {
        teamCode: inviteCode,
        githubUsername: githubUsername,
        updatedAt: serverTimestamp(),
      });
    }

    return { isJoined: true, teamName: teamName };
  };

  /**
   * Fetches a team by its document ID.
   */
  const getTeam = async (teamId: string): Promise<TeamCollection | null> => {
    const snap = await getDoc(doc(db, "teams", teamId));
    return snap.exists() ? (snap.data() as TeamCollection) : null;
  };

  /**
   * Looks up a team by invite code.
   * Returns { id, data } or null.
   */
  const getTeamByCode = async (
    inviteCode: string
  ): Promise<{ id: string; data: TeamCollection } | null> => {
    const q = query(
      collection(db, "teams"),
      where("created_inviteCode", "==", inviteCode.toUpperCase())
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const docSnap = snap.docs[0];
    return { id: docSnap.id, data: docSnap.data() as TeamCollection };
  };

  /**
   * Updates the Merkle tree root hash stored on the team document.
   */
  const updateTeamMerkleHash = async (teamId: string, merkleHash: string,merkleLeaves:Array<ContributorSnapShotData>): Promise<void> => {
    const objectMerkleLeaves = merkleLeaves.map(([githubUsername,scores])=>{
      return {
        githubUsername,
        scores
      }
    })
    await updateDoc(doc(db, "teams", teamId), {
      merkleTreeHash:arrayUnion(merkleHash),
      snapShotArray:{
        [merkleHash]:objectMerkleLeaves
      }
    });
  };

  // ── Merkle Tree ─────────────────────────────────────────────────────────────




  // ── Leaderboard ─────────────────────────────────────────────────────────────

  /**
   * Returns top N contributors ordered by contriScoreCurrent descending.
   * Reads from a flat `leaderboard` collection for efficient querying.
   */
  const getLeaderboard = async (limit = 50): Promise<LeaderboardEntry[]> => {
    const q = query(
      collection(db, "leaderboard"),
      orderBy("profile.contriScoreCurrent", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.slice(0, limit).map((d, i) => ({
      ...(d.data() as LeaderboardEntry),
      rank: i + 1,
    }));
  };

  /**
   * Syncs a profile's contribution data into the leaderboard collection.
   * Called automatically by updateGithubStats.
   */
  const updateLeaderboardEntry = async (walletAddress: string): Promise<void> => {
    const id = walletAddress.toLowerCase();
    const profile = await getProfile(id);
    if (!profile) return;

    await setDoc(doc(db, "leaderboard", id), {
      walletAddress: id,
      profile: {
        contriScoreCurrent: profile.contriScoreCurrent,
        commitsTotal: profile.commitsTotal,
        prsTotal: profile.prsTotal,
        issueClosed: profile.issueClosed,
      },
      updatedAt: serverTimestamp(),
    });
  };

  // ── Verification ─────────────────────────────────────────────────────────────

  

  // ─── Context Value ───────────────────────────────────────────────────────────

  const value: FirebaseContextType = {
    createOrUpdateProfile,
    createDummyProfileIfNotExists,
    getProfile,
    updateGithubUsername,
    updateGithubStats,
    createTeam,
    joinTeamByCode,
    getTeam,
    getTeamByCode,
    updateTeamMerkleHash,
    getLeaderboard,
    updateLeaderboardEntry,
    db,
  };

  return (
    <firebaseContext.Provider value={value}>
      {children}
    </firebaseContext.Provider>
  );
};