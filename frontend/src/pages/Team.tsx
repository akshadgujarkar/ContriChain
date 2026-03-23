import { motion } from 'framer-motion';
import { Users, Copy, Check, Calendar, GitBranch, Shield, ChevronDown } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TeamModal } from '@/components/TeamModal';
import { useTeam } from '@/contexts/TeamContext';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';

export default function Team() {
  const [copiedCode, setCopiedCode] = useState(false);
  const { toast } = useToast();
  const { teams, activeTeam, setActiveTeamId, createSnapshot, scores, shares } = useTeam();

  const copyCode = () => {
    if (!activeTeam) return;
    navigator.clipboard.writeText(activeTeam.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleSnapshot = () => {
    if (!activeTeam) return;
    const snap = createSnapshot(activeTeam.id);
    if (snap) {
      toast({
        title: 'Snapshot Created ✅',
        description: `Immutable snapshot "${snap.snapshotId}" frozen with ${Object.keys(snap.data).length} members.`,
      });
    } else {
      toast({ title: 'Cannot create snapshot', description: 'Team has no members yet.', variant: 'destructive' });
    }
  };

  if (!activeTeam) {
    return (
      <AppLayout>
        <div className="max-w-5xl mx-auto flex flex-col items-center justify-center py-20 space-y-4">
          <Users className="h-12 w-12 text-muted-foreground/30" />
          <h2 className="text-lg font-semibold text-muted-foreground">No team selected</h2>
          <p className="text-sm text-muted-foreground">Create or join a team to get started.</p>
          <TeamModal />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                {activeTeam.name}
              </h1>
              {teams.length > 1 && (
                <Select value={activeTeam.id} onValueChange={setActiveTeamId}>
                  <SelectTrigger className="w-auto h-7 text-xs gap-1 border-dashed">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1"><GitBranch className="h-3 w-3" />{activeTeam.repo}</span>
              <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{activeTeam.hackathonStart} → {activeTeam.hackathonEnd}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <TeamModal />
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={copyCode}>
              {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {activeTeam.inviteCode}
            </Button>
            <Button size="sm" className="gap-1.5 text-xs gradient-primary text-primary-foreground" onClick={handleSnapshot}>
              <Shield className="h-3 w-3" />
              Create Snapshot
            </Button>
          </div>
        </div>

        {/* Snapshot count */}
        {activeTeam.snapshots.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-xs text-muted-foreground px-1">
            {activeTeam.snapshots.length} snapshot{activeTeam.snapshots.length > 1 ? 's' : ''} frozen
            — latest: <code className="font-mono text-foreground">{activeTeam.snapshots[activeTeam.snapshots.length - 1].snapshotId}</code>
          </motion.div>
        )}

        {/* Members */}
        {activeTeam.members.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-xl p-8 text-center space-y-2">
            <Users className="h-8 w-8 text-muted-foreground/30 mx-auto" />
            <p className="text-sm text-muted-foreground">No members yet. Share your invite code to add team members.</p>
          </motion.div>
        ) : (
          <div className="grid gap-3">
            {activeTeam.members.map((member, i) => (
              <motion.div
                key={member.username}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 }}
                className="glass rounded-xl p-4 flex items-center gap-4"
              >
                <img src={member.avatar} alt={member.username} className="h-10 w-10 rounded-full border border-border" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm">{member.username}</p>
                  <p className="text-xs text-muted-foreground font-mono truncate">{member.wallet}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-sm">{scores[member.username] ?? 0}</p>
                  <p className="text-xs text-muted-foreground">{shares[member.username] ?? 0}%</p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
