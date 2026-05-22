import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, PieChart as PieIcon, TreeDeciduous } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { HashDisplay } from '@/components/HashDisplay';
import { VerificationBadge } from '@/components/VerificationBadge';
import { MerkleVisualizer } from '@/components/MerkleVisualizer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PersonalProfile, TeamCollection, useFirebase } from '@/contexts/EtherContext';
import { buildContributorMerkleArtifacts } from '@/lib/utils';

const COLORS = ['hsl(250,85%,60%)', 'hsl(170,75%,45%)', 'hsl(35,95%,55%)', 'hsl(340,75%,55%)', 'hsl(200,80%,50%)'];

export default function Contributions() {
  const dbFunctions = useFirebase();
  const [team, setTeam] = useState<{ id: string; data: TeamCollection } | null>(null);
  const [profiles, setProfiles] = useState<PersonalProfile[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        const inviteCode = localStorage.getItem('inviteCode');
        if (!inviteCode) {
          setTeam(null);
          setProfiles([]);
          return;
        }

        const teamData = await dbFunctions.getTeamByCode(inviteCode);
        setTeam(teamData);

        if (!teamData?.data?.members?.length) {
          setProfiles([]);
          return;
        }

        const memberProfiles = await Promise.all(
          teamData.data.members.map((walletAddress) => dbFunctions.getProfile(walletAddress))
        );
        setProfiles(memberProfiles.filter((p): p is PersonalProfile => Boolean(p)));
      } catch (error) {
        console.error('Error loading contributions data:', error);
        setProfiles([]);
      }
    }

    loadData();
  }, [dbFunctions]);

  const chartUsers = useMemo(() => {
    return profiles.map((p) => ({
      username: p.githubUsername || p.walletAddress.slice(0, 8),
      walletAddress: p.walletAddress,
      commits: p.commitsTotal || 0,
      prs: p.prsTotal || 0,
      issues: p.issueClosed || 0,
      score: p.contriScoreCurrent || 0,
    }));
  }, [profiles]);

  const totalScore = useMemo(() => {
    return chartUsers.reduce((sum, u) => sum + u.score, 0);
  }, [chartUsers]);

  const barData = useMemo(() => {
    return chartUsers.map((u) => ({
      name: u.username,
      Commits: u.commits,
      PRs: u.prs,
      Issues: u.issues,
    }));
  }, [chartUsers]);

  const pieData = useMemo(() => {
    return chartUsers.map((u) => ({
      name: u.username,
      value: totalScore > 0 ? Number(((u.score / totalScore) * 100).toFixed(2)) : 0,
    }));
  }, [chartUsers, totalScore]);

  const leaderboard = useMemo(() => {
    return [...chartUsers]
      .map((u) => ({
        ...u,
        share: totalScore > 0 ? Number(((u.score / totalScore) * 100).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.score - a.score);
  }, [chartUsers, totalScore]);

  const latestMerkleRoot =
    team?.data?.merkleTreeHash && team.data.merkleTreeHash.length > 0
      ? team.data.merkleTreeHash[team.data.merkleTreeHash.length - 1]
      : 'No snapshot yet';

  const merkleArtifacts = useMemo(() => {
    const snapshotArray: Array<[string, number]> = leaderboard.map((u) => [u.username, u.score]);
    return buildContributorMerkleArtifacts(snapshotArray);
  }, [leaderboard]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          Contributions & Analytics
        </h1>
        <VerificationBadge />
      </div>

      <Tabs defaultValue="charts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="charts" className="gap-1.5"><BarChart3 className="h-3.5 w-3.5" />Charts</TabsTrigger>
          <TabsTrigger value="merkle" className="gap-1.5"><TreeDeciduous className="h-3.5 w-3.5" />Merkle Tree</TabsTrigger>
        </TabsList>

        <TabsContent value="charts" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-xl p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-1.5"><BarChart3 className="h-3.5 w-3.5 text-primary" />Contributions by User</h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-20" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <RTooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="Commits" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="PRs" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Issues" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="glass rounded-xl p-4">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-1.5"><PieIcon className="h-3.5 w-3.5 text-primary" />Share Distribution</h3>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} dataKey="value" label={({ name, value }) => `${name}: ${value}%`} labelLine={false} style={{ fontSize: 10 }}>
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <RTooltip contentStyle={{ background: 'white', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 ,}} />
                </PieChart>
              </ResponsiveContainer>
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="glass rounded-xl overflow-hidden">
            <div className="p-4 border-b border-border">
              <h3 className="text-sm font-semibold">Leaderboard</h3>
            </div>
            <div className="divide-y divide-border">
              {leaderboard.map((u, i) => (
                <div key={u.walletAddress} className="flex items-center gap-3 px-4 py-3 hover:bg-secondary/30 transition-colors">
                  <span className="text-xs font-mono text-muted-foreground w-5">#{i + 1}</span>
                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${u.walletAddress}`} alt={u.username} className="h-7 w-7 rounded-full" />
                  <span className="flex-1 text-sm font-medium">{u.username}</span>
                  <span className="text-xs text-muted-foreground">{u.commits}c · {u.prs}pr · {u.issues}i</span>
                  <span className="font-bold text-sm w-16 text-right">{u.score}</span>
                  <span className="text-xs text-muted-foreground w-14 text-right">{u.share}%</span>
                </div>
              ))}
            </div>
          </motion.div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Proof Data</h3>
            <div className="grid gap-2">
              <HashDisplay label="Merkle Root" hash={latestMerkleRoot} tooltip="Latest Merkle root from team data in Firebase" />
              {merkleArtifacts.entries.slice(0, 3).map((row) => (
                <HashDisplay
                  key={row.githubUsername}
                  label={row.githubUsername}
                  hash={row.proof[0] || 'No proof available'}
                  tooltip={`First proof node for ${row.githubUsername} from OpenZeppelin Merkle Tree`}
                />
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="merkle">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-xl p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-1.5">
              <TreeDeciduous className="h-4 w-4 text-primary" />
              Merkle Tree Proofs
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              All Merkle data below is generated using the OpenZeppelin `StandardMerkleTree` package.
            </p>
            <div className="space-y-2">
              <HashDisplay
                label="Computed Root"
                hash={merkleArtifacts.root || 'No contributors available'}
                tooltip="Root computed from current leaderboard values using OpenZeppelin Merkle tree"
              />
              {merkleArtifacts.visualTree ? (
                <div className="rounded-lg border border-border bg-secondary/30 p-3">
                  <p className="text-xs font-medium mb-2">Graphical Tree</p>
                  <MerkleVisualizer tree={merkleArtifacts.visualTree} />
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-secondary/30 p-3 text-xs text-muted-foreground">
                  No contributors available
                </div>
              )}
              {merkleArtifacts.entries.map((entry) => (
                <div key={`${entry.githubUsername}-${entry.index}`} className="rounded-lg border border-border bg-secondary/30 p-3">
                  <p className="text-xs font-medium">{entry.githubUsername} · score {entry.score}</p>
                  <p className="text-[11px] text-muted-foreground mt-1 break-all">
                    proof: {entry.proof.length ? entry.proof.join(' , ') : 'No proof'}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
