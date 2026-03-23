import { motion } from 'framer-motion';
import { Coins, DollarSign } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useState } from 'react';
import { MOCK_USERS, MOCK_SCORES, MOCK_SHARES, MOCK_ON_CHAIN, MOCK_MERKLE_ROOT } from '@/lib/mock-data';
import { HashDisplay } from '@/components/HashDisplay';
import { useToast } from '@/hooks/use-toast';

export default function Rewards() {
  const [pool, setPool] = useState('10000');
  const [currency, setCurrency] = useState('ETH');
  const { toast } = useToast();

  const poolNum = parseFloat(pool) || 0;
  const sorted = MOCK_USERS
    .map(u => ({
      ...u,
      score: MOCK_SCORES[u.username],
      share: MOCK_SHARES[u.username],
      reward: Math.round((MOCK_SHARES[u.username] / 100) * poolNum * 100) / 100,
    }))
    .sort((a, b) => b.score - a.score);

  const distribute = () => {
    toast({
      title: '🎉 Distribution Preview',
      description: 'Would trigger on-chain transaction to distribute rewards based on verified scores.',
    });
  };

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Coins className="h-5 w-5 text-primary" />
          Reward Distribution
        </h1>

        {/* Pool input */}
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
                <SelectItem value="INR">₹ INR</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </motion.div>

        {/* Reward table */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="glass rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-semibold">Reward Breakdown</h3>
            <span className="text-xs text-muted-foreground">Total: {poolNum} {currency}</span>
          </div>
          <div className="divide-y divide-border">
            {sorted.map((u, i) => (
              <div key={u.username} className="flex items-center gap-3 px-4 py-3">
                <img src={u.avatar} alt={u.username} className="h-7 w-7 rounded-full" />
                <span className="flex-1 text-sm font-medium">{u.username}</span>
                <span className="text-xs text-muted-foreground w-16 text-right">{u.score} pts</span>
                <span className="text-xs text-muted-foreground w-14 text-right">{u.share}%</span>
                <span className="font-bold text-sm w-24 text-right">
                  {u.reward} {currency}
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* On-chain preview */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="glass rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold">Blockchain Preview</h3>
          <p className="text-xs text-muted-foreground">Only the Merkle root and final scores are stored on-chain — not raw data.</p>
          <div className="bg-secondary rounded-lg p-4 font-mono text-xs overflow-x-auto">
            <pre>{JSON.stringify(MOCK_ON_CHAIN, null, 2)}</pre>
          </div>
          <HashDisplay label="Merkle Root" hash={MOCK_MERKLE_ROOT} tooltip="This root can be verified against the Firebase snapshot at any time" />
          <Button onClick={distribute} className="w-full gap-2 gradient-primary text-primary-foreground">
            <DollarSign className="h-4 w-4" />
            Distribute Reward
          </Button>
        </motion.div>
      </div>
    </AppLayout>
  );
}
