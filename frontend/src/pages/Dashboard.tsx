import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { GitCommit, GitPullRequest, Bug, Trophy, Activity } from 'lucide-react';
import { useAccount } from 'wagmi';
import { StatCard } from '@/components/StatCard';
import { VerificationBadge } from '@/components/VerificationBadge';
import { HashDisplay } from '@/components/HashDisplay';
import { TeamCollection, useFirebase } from '@/contexts/EtherContext';

export default function Dashboard() {
  const { address } = useAccount();
  const dbFunctions = useFirebase();

  const [profile, setProfile] = useState<{
    githubUsername: string;
    walletAddress: string;
    commitsTotal: number;
    prsTotal: number;
    issueClosed: number;
    contriScoreCurrent: number;
  } | null>(null);
  const [team, setTeam] = useState<{ id: string; data: TeamCollection } | null>(null);

  const resolvedAddress = useMemo(() => {
    return address || localStorage.getItem('address') || '';
  }, [address]);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        if (resolvedAddress) {
          const profileData = await dbFunctions.getProfile(resolvedAddress);
          setProfile(profileData);
        } else {
          setProfile(null);
        }

        const inviteCode = localStorage.getItem('inviteCode');
        if (inviteCode) {
          const teamData = await dbFunctions.getTeamByCode(inviteCode);
          setTeam(teamData);
        } else {
          setTeam(null);
        }
      } catch (error) {
        console.error('Error loading dashboard data:', error);
      }
    }

    loadDashboardData();
  }, [dbFunctions, resolvedAddress]);

  const latestMerkleRoot =
    team?.data?.merkleTreeHash && team.data.merkleTreeHash.length > 0
      ? team.data.merkleTreeHash[team.data.merkleTreeHash.length - 1]
      : 'No snapshot yet';

  const latestSnapshotId = latestMerkleRoot === 'No snapshot yet' ? 'No snapshot yet' : latestMerkleRoot;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4"
      >
        <img
          src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${profile?.walletAddress || resolvedAddress || 'guest'}`}
          alt={profile?.githubUsername || 'user'}
          className="h-12 w-12 rounded-full border border-border"
        />
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold">{profile?.githubUsername || 'Unknown User'}</h1>
          <p className="text-xs text-muted-foreground truncate">
            {profile?.walletAddress || resolvedAddress || 'No wallet connected'}
            {' · '}
            {team?.data?.repoLink || 'No team repo'}
          </p>
        </div>
        <VerificationBadge />
      </motion.div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Commits" value={profile?.commitsTotal ?? 0} icon={GitCommit} accent="primary" delay={0.1} tooltip="Total commits in hackathon period" />
        <StatCard label="PRs Merged" value={profile?.prsTotal ?? 0} icon={GitPullRequest} accent="green" delay={0.15} tooltip="Merged pull requests (x5 score weight)" />
        <StatCard label="Issues Closed" value={profile?.issueClosed ?? 0} icon={Bug} accent="orange" delay={0.2} tooltip="Closed issues (x3 score weight)" />
        <StatCard label="Score" value={profile?.contriScoreCurrent ?? 0} icon={Trophy} accent="pink" delay={0.25} tooltip="Current contribution score from Firebase profile" />
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="space-y-2"
      >
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          Snapshot Info
        </h2>
        <div className="grid gap-2">
          <HashDisplay label="Snapshot" hash={latestSnapshotId} tooltip="Latest snapshot identifier from team data in Firebase" />
          <HashDisplay label="Merkle Root" hash={latestMerkleRoot} tooltip="Latest Merkle root fetched from your team document by invite code" />
        </div>
      </motion.div>
    </div>
  );
}
