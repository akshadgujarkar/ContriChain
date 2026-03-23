import { motion } from 'framer-motion';
import { Check, X, Shield, Loader2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { verifyIntegrity } from '@/lib/merkle';
import { MOCK_SNAPSHOT, MOCK_ON_CHAIN } from '@/lib/mock-data';
import { computeAllScores } from '@/lib/scoring';

type Status = 'idle' | 'verifying' | 'verified' | 'tampered';

export function VerificationBadge({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<Status>('idle');

  const verify = async () => {
    setStatus('verifying');
    // Simulate network delay
    await new Promise(r => setTimeout(r, 1500));

    // Re-derive scores from snapshot, rebuild merkle tree, compare root
    const snapshotData = MOCK_SNAPSHOT.data;
    const onChainRoot = MOCK_ON_CHAIN.merkleRoot;
    const isValid = verifyIntegrity(snapshotData, onChainRoot);
    setStatus(isValid ? 'verified' : 'tampered');
  };

  const statusConfig = {
    idle: { icon: Shield, text: 'Not verified', className: 'text-muted-foreground border-border' },
    verifying: { icon: Loader2, text: 'Verifying...', className: 'text-muted-foreground border-border' },
    verified: { icon: Check, text: 'Verified ✅', className: 'text-chart-2 border-chart-2/30 bg-chart-2/10' },
    tampered: { icon: X, text: 'Tampered ❌', className: 'text-destructive border-destructive/30 bg-destructive/10' },
  };

  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-3">
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.div
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-medium ${config.className}`}
          >
            <Icon className={`h-3.5 w-3.5 ${status === 'verifying' ? 'animate-spin' : ''}`} />
            {!compact && config.text}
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
