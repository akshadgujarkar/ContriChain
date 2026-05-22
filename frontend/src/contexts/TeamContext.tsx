// import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
// import { type UserContribution, type Snapshot, computeAllScores, computeShares } from '@/lib/scoring';
// import { getMerkleRoot } from '@/lib/merkle';
// import { MOCK_USERS, MOCK_TEAM, MOCK_SNAPSHOT } from '@/lib/mock-data';

// export interface Team {
//   id: string;
//   name: string;
//   repo: string;
//   hackathonStart: string;
//   hackathonEnd: string;
//   inviteCode: string;
//   members: UserContribution[];
//   snapshots: Snapshot[];
// }

// interface TeamContextType {
//   teams: Team[];
//   activeTeam: Team | null;
//   setActiveTeamId: (id: string) => void;
//   createTeam: (data: { name: string; repo: string; hackathonStart: string; hackathonEnd: string }) => void;
//   joinTeam: (inviteCode: string) => Team | null;
//   createSnapshot: (teamId: string) => Snapshot | null;
//   scores: Record<string, number>;
//   shares: Record<string, number>;
//   merkleRoot: string;
// }
// const TeamContext = createContext<TeamContextType | null>(null);

// function generateInviteCode(): string {
//   return Math.random().toString(36).substring(2, 8).toUpperCase();
// }

// function generateId(): string {
//   return 'team_' + Math.random().toString(36).substring(2, 10);
// }

// const defaultTeam: Team = {
//   id: 'team_alpha',
//   name: MOCK_TEAM.name,
//   repo: MOCK_TEAM.repo,
//   hackathonStart: MOCK_TEAM.hackathonStart,
//   hackathonEnd: MOCK_TEAM.hackathonEnd,
//   inviteCode: MOCK_TEAM.inviteCode,
//   members: MOCK_USERS,
//   snapshots: [MOCK_SNAPSHOT],
// };

// export function TeamProvider({ children }: { children: ReactNode }) {
//   const [teams, setTeams] = useState<Team[]>([defaultTeam]);
//   const [activeTeamId, setActiveTeamId] = useState<string>(defaultTeam.id);

//   const activeTeam = teams.find(t => t.id === activeTeamId) || null;

//   const scores = activeTeam
//     ? computeAllScores(
//         Object.fromEntries(activeTeam.members.map(m => [m.username, { commits: m.commits, prs: m.prs, issues: m.issues, linesAdded: m.linesAdded }]))
//       )
//     : {};

//   const sharesData = computeShares(scores);
//   const merkleRoot = activeTeam
//     ? getMerkleRoot(Object.fromEntries(activeTeam.members.map(m => [m.username, { commits: m.commits, prs: m.prs, issues: m.issues, linesAdded: m.linesAdded }])))
//     : '';

//   const createTeam = useCallback((data: { name: string; repo: string; hackathonStart: string; hackathonEnd: string }) => {
//     const newTeam: Team = {
//       id: generateId(),
//       name: data.name,
//       repo: data.repo,
//       hackathonStart: data.hackathonStart,
//       hackathonEnd: data.hackathonEnd,
//       inviteCode: generateInviteCode(),
//       members: [],
//       snapshots: [],
//     };
//     setTeams(prev => [...prev, newTeam]);
//     setActiveTeamId(newTeam.id);
//   }, []);

//   const joinTeam = useCallback((inviteCode: string): Team | null => {
//     const team = teams.find(t => t.inviteCode.toLowerCase() === inviteCode.toLowerCase());
//     if (team) {
//       setActiveTeamId(team.id);
//       return team;
//     }
//     return null;
//   }, [teams]);

//   const createSnapshot = useCallback((teamId: string): Snapshot | null => {
//     const team = teams.find(t => t.id === teamId);
//     if (!team || team.members.length === 0) return null;

//     const snapshot: Snapshot = {
//       snapshotId: `${team.name.toLowerCase().replace(/\s+/g, '_')}_final_${new Date().getFullYear()}`,
//       timestamp: new Date().toISOString(),
//       teamId: team.id,
//       repo: team.repo,
//       data: Object.fromEntries(team.members.map(m => [m.username, { commits: m.commits, prs: m.prs, issues: m.issues, linesAdded: m.linesAdded }])),
//     };

//     setTeams(prev =>
//       prev.map(t => t.id === teamId ? { ...t, snapshots: [...t.snapshots, snapshot] } : t)
//     );

//     return snapshot;
//   }, [teams]);

//   return (
//     <TeamContext.Provider value={{ teams, activeTeam, setActiveTeamId, createTeam, joinTeam, createSnapshot, scores, shares: sharesData, merkleRoot }}>
//       {children}
//     </TeamContext.Provider>
//   );
// }

// export function useTeam() {
//   const ctx = useContext(TeamContext);
//   if (!ctx) throw new Error('useTeam must be used within TeamProvider');
//   return ctx;
// }
