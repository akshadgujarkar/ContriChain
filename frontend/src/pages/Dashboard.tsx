import { motion } from 'framer-motion';
import { GitCommit, GitPullRequest, Bug, Trophy, Activity } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { StatCard } from '@/components/StatCard';
import { VerificationBadge } from '@/components/VerificationBadge';
import { MOCK_USERS, MOCK_SCORES, MOCK_SNAPSHOT, MOCK_MERKLE_ROOT } from '@/lib/mock-data';
import { HashDisplay } from '@/components/HashDisplay';

export default function Dashboard() {
  const user = MOCK_USERS[0];
  const score = MOCK_SCORES[user.username];

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Profile */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4"
        >
          <img src={user.avatar} alt={user.username} className="h-12 w-12 rounded-full border border-border" />
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold">{user.username}</h1>
            <p className="text-xs text-muted-foreground truncate">
              {user.wallet} · {MOCK_SNAPSHOT.repo}
            </p>
          </div>
          <VerificationBadge />
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Commits" value={user.commits} icon={GitCommit} accent="primary" delay={0.1} tooltip="Total commits in hackathon period" />
          <StatCard label="PRs Merged" value={user.prs} icon={GitPullRequest} accent="green" delay={0.15} tooltip="Merged pull requests (×5 score weight)" />
          <StatCard label="Issues Closed" value={user.issues} icon={Bug} accent="orange" delay={0.2} tooltip="Closed issues (×3 score weight)" />
          <StatCard label="Score" value={score} icon={Trophy} accent="pink" delay={0.25} tooltip="score = (commits×2) + (lines×0.01) + (PRs×5) + (issues×3)" />
        </div>

        {/* Snapshot info */}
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
            <HashDisplay label="Snapshot" hash={MOCK_SNAPSHOT.snapshotId} tooltip="Immutable snapshot ID stored in Firebase" />
            <HashDisplay label="Merkle Root" hash={MOCK_MERKLE_ROOT} tooltip="Root of Merkle tree built from all user contribution hashes" />
          </div>
        </motion.div>
      </div>
    </AppLayout>
  );
}
