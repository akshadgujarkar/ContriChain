import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Coins, DollarSign } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { HashDisplay } from '@/components/HashDisplay';
import { useToast } from '@/hooks/use-toast';
import { PersonalProfile, TeamCollection, useFirebase } from '@/contexts/EtherContext';
import { useAccount, useConnection, useWatchContractEvent, useWriteContractSync } from 'wagmi';
import { config } from '../../config';
import contract from '../lib/ContriChain.json';
import { parseEther } from 'viem';
import { createMemberMerkleProof } from '@/lib/utils';

export default function Rewards() {
  const [pool, setPool] = useState('10000');
  const [currency, setCurrency] = useState('ETH');
  const [team, setTeam] = useState<{ id: string; data: TeamCollection } | null>(null);
  const [profiles, setProfiles] = useState<PersonalProfile[]>([]);
  const [pendingReward, setPendingReward] = useState<{ leader: `0x${string}`; amount: bigint } | null>(null);
  const { toast } = useToast();
  const dbFunctions = useFirebase();
  const { chain } = useConnection({ config });
  const { address: account } = useAccount();
  const writeContractSync = useWriteContractSync({ config });
  const contractAddress = (import.meta.env.VITE_CONTRACT_ADDRESS || import.meta.env.CONTRACT_ADDRESS) as `0x${string}`;

  useWatchContractEvent({
    config,
    abi: contract.abi,
    address: contractAddress,
    eventName: 'RewardAdded',
    onLogs(logs) {
      if (!pendingReward) return;
      const matched = logs.find((log) => {
        const args = (log as any).args as { leader?: string; reward?: bigint } | undefined;
        return args?.leader?.toLowerCase() === pendingReward.leader.toLowerCase() && args?.reward === pendingReward.amount;
      });
      if (!matched) return;
      toast({
        title: 'Reward Added',
        description: `Reward pool funded with ${pool} ETH.`,
      });
      setPendingReward(null);
    },
  });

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
        console.error('Error loading rewards data:', error);
        setProfiles([]);
      }
    }

    loadData();
  }, [dbFunctions]);

  const poolNum = parseFloat(pool) || 0;

  const sorted = useMemo(() => {
    const totalScore = profiles.reduce((sum, p) => sum + (p.contriScoreCurrent || 0), 0);

    return [...profiles]
      .map((p) => {
        const score = p.contriScoreCurrent || 0;
        const share = totalScore > 0 ? Number(((score / totalScore) * 100).toFixed(2)) : 0;
        const reward = Math.round(((share / 100) * poolNum) * 100) / 100;
        return {
          walletAddress: p.walletAddress,
          githubUsername: p.githubUsername || p.walletAddress.slice(0, 8),
          score,
          share,
          reward,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [profiles, poolNum]);

  const latestMerkleRoot =
    team?.data?.merkleTreeHash && team.data.merkleTreeHash.length > 0
      ? team.data.merkleTreeHash[team.data.merkleTreeHash.length - 1]
      : 'No snapshot yet';

  const onChainPreview = useMemo(() => {
    return {
      teamId: team?.id || null,
      inviteCode: team?.data?.created_inviteCode || null,
      merkleRoot: latestMerkleRoot,
      finalScores: sorted.reduce<Record<string, number>>((acc, user) => {
        acc[user.githubUsername] = user.score;
        return acc;
      }, {}),
      distribution: sorted.reduce<Record<string, { share: number; reward: number }>>((acc, user) => {
        acc[user.githubUsername] = { share: user.share, reward: user.reward };
        return acc;
      }, {}),
    };
  }, [team, latestMerkleRoot, sorted]);

  const distribute = () => {
    try {
      if (!team?.data?.created_inviteCode || !account || !chain) {
        toast({
          title: 'Cannot distribute reward',
          description: 'Connect wallet and select a team first.',
          variant: 'destructive',
        });
        return;
      }
      if (!team.data.merkleTreeHash?.length) {
        toast({
          title: 'No snapshot found',
          description: 'Create a snapshot before distributing rewards.',
          variant: 'destructive',
        });
        return;
      }

      const latestRoot = team.data.merkleTreeHash[team.data.merkleTreeHash.length - 1] as `0x${string}`;
      const snapshotRaw = (team.data.snapShotArray as unknown as Record<string, Array<{ githubUsername: string; scores: number }>>) || {};
      const latestSnapshot = snapshotRaw[latestRoot] || [];
      if (!latestSnapshot.length) {
        toast({
          title: 'Snapshot data missing',
          description: 'Latest snapshot leaves are not available in Firebase.',
          variant: 'destructive',
        });
        return;
      }

      const usernameToWallet = new Map<string, `0x${string}`>();
      profiles.forEach((profile) => {
        if (!profile.githubUsername) return;
        usernameToWallet.set(profile.githubUsername.toLowerCase(), profile.walletAddress.toLowerCase() as `0x${string}`);
      });

      const addressLeaves: Array<[`0x${string}`, number]> = latestSnapshot
        .map((entry) => {
          if (entry.githubUsername?.toLowerCase().startsWith('0x')) {
            return [entry.githubUsername.toLowerCase() as `0x${string}`, entry.scores] as [`0x${string}`, number];
          }
          const wallet = usernameToWallet.get(entry.githubUsername.toLowerCase());
          if (!wallet) return null;
          return [wallet, entry.scores] as [`0x${string}`, number];
        })
        .filter((entry): entry is [`0x${string}`, number] => Boolean(entry));

      if (!addressLeaves.length) {
        toast({
          title: 'Invalid snapshot mapping',
          description: 'Could not map snapshot contributors to wallet addresses.',
          variant: 'destructive',
        });
        return;
      }

      const contributors = addressLeaves.map(([wallet]) => wallet);
      const scores = addressLeaves.map(([, score]) => BigInt(Math.max(0, Math.floor(score))));
      const proofTarget = addressLeaves[addressLeaves.length - 1][0];
      const proofPayload = createMemberMerkleProof(addressLeaves, proofTarget);

      if (!proofPayload) {
        toast({
          title: 'Proof generation failed',
          description: 'Could not generate proof for reward distribution.',
          variant: 'destructive',
        });
        return;
      }

      writeContractSync.mutate({
        abi: contract.abi,
        address: contractAddress,
        functionName: 'distributeReward',
        args: [
          team.data.created_inviteCode,
          contributors,
          scores,
          proofPayload.proof,
        ],
        chain,
        account,
      });

      toast({
        title: 'Distribution transaction submitted',
        description: `Distributing reward across ${contributors.length} contributors.`,
      });
    } catch (error) {
      toast({
        title: 'Distribute reward failed',
        description: String(error),
        variant: 'destructive',
      });
    }
  };

  const addReward = () => {
    try {
      if (!team?.data?.created_inviteCode || !account || !chain) {
        toast({
          title: 'Cannot add reward',
          description: 'Connect wallet and select a team first.',
          variant: 'destructive',
        });
        return;
      }
      if (currency !== 'ETH') {
        toast({
          title: 'Unsupported currency',
          description: 'On-chain addReward currently accepts native ETH only.',
          variant: 'destructive',
        });
        return;
      }
      const amount = parseEther(pool || '0');
      if (amount <= 0n) {
        toast({
          title: 'Invalid amount',
          description: 'Enter a positive ETH amount.',
          variant: 'destructive',
        });
        return;
      }

      setPendingReward({ leader: account, amount });
      writeContractSync.mutate({
        abi: contract.abi,
        address: contractAddress,
        functionName: 'addReward',
        args: [team.data.created_inviteCode],
        value: amount,
        chain,
        account,
      });
      toast({
        title: 'Transaction submitted',
        description: `Waiting for RewardAdded event for ${pool} ETH.`,
      });
    } catch (error) {
      setPendingReward(null);
      toast({
        title: 'Add reward failed',
        description: String(error),
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Coins className="h-5 w-5 text-primary" />
          Reward Distribution
        </h1>
        <Button size="sm" onClick={addReward}>
          AddReward
        </Button>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-xl p-5 flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex-1 space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Total Prize Pool</label>
          <Input type="number" value={pool} onChange={e => setPool(e.target.value)} className="font-mono" />
        </div>
        <div className="w-28 space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Currency</label>
          <Select value={currency} onValueChange={setCurrency}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ETH">ETH</SelectItem>
              <SelectItem value="USDC">USDC</SelectItem>
              <SelectItem value="INR">INR</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="glass rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-semibold">Reward Breakdown</h3>
          <span className="text-xs text-muted-foreground">Total: {poolNum} {currency}</span>
        </div>
        <div className="divide-y divide-border">
          {sorted.length === 0 ? (
            <div className="px-4 py-6 text-sm text-muted-foreground">No profile scores available yet.</div>
          ) : (
            sorted.map((u) => (
              <div key={u.walletAddress} className="flex items-center gap-3 px-4 py-3">
                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${u.walletAddress}`} alt={u.githubUsername} className="h-7 w-7 rounded-full" />
                <span className="flex-1 text-sm font-medium">{u.githubUsername}</span>
                <span className="text-xs text-muted-foreground w-16 text-right">{u.score} pts</span>
                <span className="text-xs text-muted-foreground w-14 text-right">{u.share}%</span>
                <span className="font-bold text-sm w-24 text-right">
                  {u.reward} {currency}
                </span>
              </div>
            ))
          )}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="glass rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold">Blockchain Preview</h3>
        <p className="text-xs text-muted-foreground">Only the Merkle root and final scores are stored on-chain, not raw data.</p>
        <div className="bg-secondary rounded-lg p-4 font-mono text-xs overflow-x-auto">
          <pre>{JSON.stringify(onChainPreview, null, 2)}</pre>
        </div>
        <HashDisplay label="Merkle Root" hash={latestMerkleRoot} tooltip="Latest team Merkle root fetched from Firebase" />
        <Button onClick={distribute} className="w-full gap-2 gradient-primary text-primary-foreground">
          <DollarSign className="h-4 w-4" />
          Distribute Reward
        </Button>
      </motion.div>
    </div>
  );
}
