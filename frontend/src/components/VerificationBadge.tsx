import { motion } from 'framer-motion';
import { Check, X, Shield, Loader2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useAccount, useConnection, useReadContract } from 'wagmi';
import contract from '../lib/ContriChain.json';
import { useFirebase } from '@/contexts/EtherContext';
import { createMemberMerkleProof } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { config } from '../../config';

type Status = 'idle' | 'verifying' | 'verified' | 'tampered';

export function VerificationBadge({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<Status>('idle');
  const [readArgs, setReadArgs] = useState<readonly [`0x${string}`, bigint, `0x${string}`, readonly `0x${string}`[]] | null>(null);
  const { address } = useAccount();
  const { chain } = useConnection({ config });
  const dbFunctions = useFirebase();
  const { toast } = useToast();
  const contractAddress = (import.meta.env.VITE_CONTRACT_ADDRESS || import.meta.env.CONTRACT_ADDRESS) as `0x${string}`;
  const { refetch: refetchVerifyRoot } = useReadContract({
    config,
    abi: contract.abi,
    address: contractAddress,
    functionName: 'verifyRoot',
    args: readArgs ?? undefined,
    chainId: chain?.id,
    query: {
      enabled: false,
    },
  });

  const verify = async () => {
    try {
      setStatus('verifying');
      const memberAddress = (address || localStorage.getItem('address')) as `0x${string}` | null;
      const inviteCode = localStorage.getItem('inviteCode');

      if (!memberAddress || !inviteCode || !contractAddress) {
        setStatus('tampered');
        return;
      }

      const teamData = await dbFunctions.getTeamByCode(inviteCode);
      if (!teamData?.data?.merkleTreeHash?.length) {
        setStatus('tampered');
        return;
      }

      const latestRoot = teamData.data.merkleTreeHash[teamData.data.merkleTreeHash.length - 1] as `0x${string}`;
      const snapshotRaw = (teamData.data.snapShotArray as unknown as Record<string, Array<{ githubUsername: string; scores: number }>>) || {};
      const latestSnapshot = snapshotRaw[latestRoot] || [];
      if (!latestSnapshot.length) {
        setStatus('tampered');
        return;
      }

      const memberProfiles = await Promise.all(
        teamData.data.members.map((walletAddress) => dbFunctions.getProfile(walletAddress)),
      );

      const usernameToWallet = new Map<string, string>();
      memberProfiles.forEach((profile) => {
        if (!profile?.githubUsername) return;
        usernameToWallet.set(profile.githubUsername.toLowerCase(), profile.walletAddress.toLowerCase());
      });

      const addressLeaves: Array<[`0x${string}`, number]> = latestSnapshot
        .map((entry) => {
          if (entry.githubUsername?.toLowerCase().startsWith('0x')) {
            return [entry.githubUsername.toLowerCase() as `0x${string}`, entry.scores] as [`0x${string}`, number];
          }
          const wallet = usernameToWallet.get(entry.githubUsername.toLowerCase());
          if (!wallet) return null;
          return [wallet as `0x${string}`, entry.scores] as [`0x${string}`, number];
        })
        .filter((entry): entry is [`0x${string}`, number] => Boolean(entry));

      const proofPayload = createMemberMerkleProof(addressLeaves, memberAddress);
      if (!proofPayload) {
        setStatus('tampered');
        return;
      }

      const args = [memberAddress, proofPayload.score, latestRoot, proofPayload.proof] as const;
      setReadArgs(args);
      await new Promise((resolve) => setTimeout(resolve, 0));
      const { data: isValid } = await refetchVerifyRoot({
        throwOnError: true,
      });

      const verified = Boolean(isValid) && proofPayload.root.toLowerCase() === latestRoot.toLowerCase();
      setStatus(verified ? 'verified' : 'tampered');
      toast({
        title: verified ? 'Verification passed' : 'Verification failed',
        description: verified ? 'Proof matches latest on-chain root.' : 'Proof does not match latest on-chain root.',
        variant: verified ? 'default' : 'destructive',
      });
    } catch (error) {
      console.error('Verification failed:', error);
      setStatus('tampered');
      toast({
        title: 'Verification failed',
        description: 'Could not validate merkle proof on-chain.',
        variant: 'destructive',
      });
    }
  };

  const statusConfig = {
    idle: { icon: Shield, text: 'Not verified', className: 'text-muted-foreground border-border' },
    verifying: { icon: Loader2, text: 'Verifying...', className: 'text-muted-foreground border-border' },
    verified: { icon: Check, text: 'Verified ✅', className: 'text-chart-2 border-chart-2/30 bg-chart-2/10' },
    tampered: { icon: X, text: 'Tampered ❌', className: 'text-destructive border-destructive/30 bg-destructive/10' },
  };

  const demo = statusConfig[status];
  const Icon = demo.icon;

  return (
    <div className="flex items-center gap-3">
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.div
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-medium ${demo.className}`}
          >
            <Icon className={`h-3.5 w-3.5 ${status === 'verifying' ? 'animate-spin' : ''}`} />
            {!compact && demo.text}
          </motion.div>
        </TooltipTrigger>
        <TooltipContent className="max-w-sm text-xs">
          Re-verification fetches the frozen Firebase snapshot, recomputes all scores and Merkle tree, then compares the root against the on-chain stored root.
        </TooltipContent>
      </Tooltip>
      {status !== 'verifying' && (
        <Button variant="outline" size="sm" onClick={verify} className="text-xs">
          {status === 'idle' ? 'Verify Integrity' : 'Re-verify'}
        </Button>
      )}
    </div>
  );
}
