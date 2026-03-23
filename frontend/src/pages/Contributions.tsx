import { motion } from 'framer-motion';
import { BarChart3, PieChart as PieIcon, TreeDeciduous } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { MOCK_USERS, MOCK_SCORES, MOCK_SHARES, MOCK_MERKLE_ROOT, getMockMerkleTree } from '@/lib/mock-data';
import { hashUserData, type MerkleNode } from '@/lib/merkle';
import { HashDisplay } from '@/components/HashDisplay';
import { VerificationBadge } from '@/components/VerificationBadge';
import { MerkleVisualizer } from '@/components/MerkleVisualizer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const COLORS = ['hsl(250,85%,60%)', 'hsl(170,75%,45%)', 'hsl(35,95%,55%)', 'hsl(340,75%,55%)', 'hsl(200,80%,50%)'];

export default function Contributions() {
  const barData = MOCK_USERS.map(u => ({
    name: u.username,
    Commits: u.commits,
    PRs: u.prs,
    Issues: u.issues,
  }));

  const pieData = MOCK_USERS.map(u => ({
    name: u.username,
    value: MOCK_SHARES[u.username],
  }));

  const leaderboard = MOCK_USERS
    .map(u => ({ ...u, score: MOCK_SCORES[u.username], share: MOCK_SHARES[u.username] }))
    .sort((a, b) => b.score - a.score);

  const tree = getMockMerkleTree();

  return (
    <AppLayout>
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
            {/* Charts row */}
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
                    <RTooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </motion.div>
            </div>

            {/* Leaderboard */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="glass rounded-xl overflow-hidden">
              <div className="p-4 border-b border-border">
                <h3 className="text-sm font-semibold">Leaderboard</h3>
              </div>
              <div className="divide-y divide-border">
                {leaderboard.map((u, i) => (
                  <div key={u.username} className="flex items-center gap-3 px-4 py-3 hover:bg-secondary/30 transition-colors">
                    <span className="text-xs font-mono text-muted-foreground w-5">#{i + 1}</span>
                    <img src={u.avatar} alt={u.username} className="h-7 w-7 rounded-full" />
                    <span className="flex-1 text-sm font-medium">{u.username}</span>
                    <span className="text-xs text-muted-foreground">{u.commits}c · {u.prs}pr · {u.issues}i</span>
                    <span className="font-bold text-sm w-16 text-right">{u.score}</span>
                    <span className="text-xs text-muted-foreground w-14 text-right">{u.share}%</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Proof section */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Proof Data</h3>
              <div className="grid gap-2">
                <HashDisplay label="Merkle Root" hash={MOCK_MERKLE_ROOT} tooltip="Root hash of the Merkle tree — stored on-chain" />
                {MOCK_USERS.slice(0, 3).map(u => (
                  <HashDisplay
                    key={u.username}
                    label={u.username}
                    hash={hashUserData(u.username, { commits: u.commits, prs: u.prs, issues: u.issues, linesAdded: u.linesAdded })}
                    tooltip={`SHA256(JSON.stringify(${u.username}_data))`}
                  />
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="merkle">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-xl p-6">
              <h3 className="text-sm font-semibold mb-4 flex items-center gap-1.5">
                <TreeDeciduous className="h-4 w-4 text-primary" />
                Merkle Tree Visualizer
              </h3>
              <p className="text-xs text-muted-foreground mb-4">
                Each leaf is SHA256(user_contribution_data). Nodes combine child hashes. The root is stored on-chain.
              </p>
              <MerkleVisualizer tree={tree} />
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
