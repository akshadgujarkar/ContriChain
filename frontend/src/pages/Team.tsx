import { motion } from 'framer-motion';
import { Users, Copy, Check, Calendar, GitBranch, Shield, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TeamModal } from '@/components/TeamModal';
import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { ContributorSnapShotData, PersonalProfile, TeamCollection, useFirebase } from '@/contexts/EtherContext';
import { buildAddressMerkleTree, getContributorScores } from '@/lib/utils';
import { useAccount, useConnection, useWatchContractEvent, useWriteContractSync } from 'wagmi';
import { config } from '../../config';
import contract from '../lib/ContriChain.json';


export default function Team() {
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeTeam, setActiveTeam] = useState<{ id: string, data: TeamCollection } | null>(null)
  const [profiles, setProfiles] = useState<Record<string, PersonalProfile | null>>({});
  const [contributorScores, setContributorScores] = useState<Record<string, number>>({});
  const dbFunctions = useFirebase()
  const { toast } = useToast();
  const { chain } = useConnection({ config });
  const { address: account } = useAccount();
  const writeContractSync = useWriteContractSync({ config });
  const [pendingSnapshot, setPendingSnapshot] = useState<{ member: `0x${string}`; teamCode: string; root: `0x${string}` } | null>(null);
  const contractAddress = (import.meta.env.VITE_CONTRACT_ADDRESS || import.meta.env.CONTRACT_ADDRESS) as `0x${string}`;
  // const { teams, setActiveTeamId, createSnapshot, scores, shares } = useTeam();

  useWatchContractEvent({
    config,
    abi: contract.abi,
    address: contractAddress,
    eventName: 'MerkleRootAdded',
    onLogs(logs) {
      if (!pendingSnapshot) return;

      const matched = logs.find((log) => {
        const args = (log as any).args as { member?: string; teamCode?: string } | undefined;
        return (
          args?.member?.toLowerCase() === pendingSnapshot.member.toLowerCase() &&
          args?.teamCode === pendingSnapshot.teamCode
        );
      });

      if (!matched) return;

      toast({
        title: 'Snapshot Anchored On-Chain',
        description: `Merkle root ${pendingSnapshot.root.slice(0, 12)}... confirmed for team ${pendingSnapshot.teamCode}.`,
      });
      setPendingSnapshot(null);
    },
  });

  useEffect(() => {
    async function loadTeam() {
      try {
        const inviteCode = localStorage.getItem("inviteCode");
        if (!inviteCode) return;
        const teamData = await dbFunctions.getTeamByCode(inviteCode);
        if (teamData) {
          setActiveTeam(teamData);
        }
      } catch (e) {
        console.error("Error fetching team:", e);
        toast({
          title: "Error",
          description: "Failed to fetch team data",
          variant: "destructive",
        });
      }
    }
    loadTeam();
  }, []);

  useEffect(() => {
    async function loadProfiles() {
      try {
        if (!activeTeam?.data?.members?.length) return;
        const results = await Promise.all(
          activeTeam.data.members.map(async (member: string) => {
            const profile = await dbFunctions.getProfile(member);
            return {
              member,
              profile,
            };
          })
        );
        const scores = await getContributorScores(activeTeam.data.repoLink);
        const scoreMap: Record<string, number> = {};
        Object.entries(scores).forEach(([username, scoreData]) => {
          scoreMap[username.toLowerCase()] = scoreData.score;
        });
        setContributorScores(scoreMap);

        const profileMap: Record<string, PersonalProfile | null> = {};
        results.forEach(({ member, profile }) => {
          profileMap[member] = profile;
        });
        setProfiles(profileMap);
      } catch (e) {
        console.error("Error fetching profiles:", e);
      }
    }
    loadProfiles();
  }, [activeTeam]);


  const copyCode = () => {
    if (!activeTeam) return;
    navigator.clipboard.writeText(activeTeam.data.created_inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // handling snapshot here by firebase storage and putting merkle hash on-chain. 
  const handleSnapshot = async () => {
    let snap:{root:string,isDone:boolean} = {root:"",isDone:false};
    if (!activeTeam) return;
    try {
      let merkleLeaves:Array<ContributorSnapShotData>=[];
      const scores = await getContributorScores(activeTeam.data.repoLink);
      const normalizedScores: Record<string, (typeof scores)[string]> = {};
      Object.entries(scores).forEach(([username, scoreData]) => {
        normalizedScores[username.toLowerCase()] = scoreData;
      });
      activeTeam.data.members.forEach((memberAddress) => {
        const profile = profiles[memberAddress];
        const usernameKey = profile?.githubUsername?.toLowerCase();
        if (!usernameKey) return;
        const scoreData = normalizedScores[usernameKey];
        if (!scoreData) return;
        merkleLeaves.push([memberAddress, scoreData.score]);
      });
      const root = buildAddressMerkleTree(merkleLeaves as Array<[`0x${string}`, number]>);
      await dbFunctions.updateTeamMerkleHash(activeTeam.id,root,merkleLeaves)
      setPendingSnapshot({
        member: account as `0x${string}`,
        teamCode: activeTeam.data.created_inviteCode,
        root: root as `0x${string}`,
      });
      writeContractSync.mutate({
        abi: contract.abi,
        address: contractAddress,
        functionName: 'addMerkleRoots',
        args: [root as `0x${string}`, activeTeam.data.created_inviteCode],
        chain,
        account,
      });
      // update all team member profiles only when snapshot is created
      await Promise.all(
        activeTeam.data.members.map(async (memberAddress) => {
          const profile = await dbFunctions.getProfile(memberAddress);
          const usernameKey = profile?.githubUsername?.toLowerCase();
          if (!usernameKey) return;

          const scoreData = normalizedScores[usernameKey];
          if (!scoreData) return;

          await dbFunctions.updateGithubStats(memberAddress, {
            commits: scoreData.commits,
            prs: scoreData.prs,
            issueClosed: scoreData.issuesClosed,
            score: scoreData.score,
          });
        })
      );
      if(root){
        snap.root = root;
        snap.isDone = true;
      }
    }
    catch (e) {
      setPendingSnapshot(null);
      alert("error while creating snapshot"+e)
    }
    if (snap) {
      toast({
        title: 'Snapshot Created ✅',
        description: `Immutable snapshot "${snap.root.slice(0,20)}...${snap.root.slice(25,35)}" frozen with ${Object.keys(profiles).length} members.`,
      });
    } else {
      toast({ title: 'Cannot create snapshot', description: 'Team has no members yet.', variant: 'destructive' });
    }
  };

  if (!activeTeam) {
    return (
      <div className="max-w-5xl mx-auto flex flex-col items-center justify-center py-20 space-y-4">
        <Users className="h-12 w-12 text-muted-foreground/30" />
        <h2 className="text-lg font-semibold text-muted-foreground">No team selected</h2>
        <p className="text-sm text-muted-foreground">Create or join a team to get started.</p>
        <TeamModal />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              {activeTeam.data.teamName}
            </h1>
            {/* {activeTeam.data.members.length > 1 && (
                <Select value={activeTeam.id} onValueChange={setActiveTeamId}>
                  <SelectTrigger className="w-auto h-7 text-xs gap-1 border-dashed">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeTeams.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )} */}
          </div>
          <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1"><GitBranch className="h-3 w-3" />{activeTeam.data.repoLink}</span>
            <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{activeTeam.data.startEndDate}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <TeamModal />
          <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={copyCode}>
            {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {activeTeam.data.created_inviteCode}
          </Button>
          <Button size="sm" className="gap-1.5 text-xs gradient-primary text-primary-foreground" onClick={() => handleSnapshot()}>
            <Shield className="h-3 w-3" />
            Create Snapshot
          </Button>
        </div>
      </div>

      {/* Members fetch data from firebase and find the github username from firebase by using wallet address. and display the result.*/}
      {activeTeam.data.members.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-xl p-8 text-center space-y-2">
          <Users className="h-8 w-8 text-muted-foreground/30 mx-auto" />
          <p className="text-sm text-muted-foreground">No members yet. Share your invite code to add team members.</p>
        </motion.div>
      ) : (
        <div className="grid gap-3">
          {activeTeam.data.members.map((member, i) => {
            const profile = profiles[member];
            const usernameKey = profile?.githubUsername?.toLowerCase() || "";
            const mappedScore = contributorScores[usernameKey] ?? 0;
            return (
              <motion.div
                key={member}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.08 }}
                className="glass rounded-xl p-4 flex items-center gap-4"
              >
                <img
                  src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${member}`}
                  alt={profile?.githubUsername || member}
                  className="h-10 w-10 rounded-full border border-border"
                />

                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm">
                    {profile?.githubUsername || "Unknown User"}
                  </p>

                  <p className="text-xs text-muted-foreground font-mono truncate">
                    {profile?.walletAddress || member}
                  </p>
                </div>
                {/* Contributor Score */}
                <div className="flex flex-col items-center ">
                  <span className="text-xs text-muted-foreground uppercase tracking-wide ">
                    Score
                  </span>
                  <div className="px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                    <span className="text-sm font-bold text-primary">
                      {mappedScore}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
