import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Users, LogIn, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { useFirebase } from '@/contexts/EtherContext';
import { config } from '../../config';
import contract from '../lib/ContriChain.json';
import { useWatchContractEvent, useWriteContractSync, useAccount, useConnection } from 'wagmi';

const createSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50, 'Name too long'),
  repo: z.string().trim().min(3, 'Enter a valid repo (owner/repo)').max(100, 'Repo name too long')
    .regex(/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/, 'Format: owner/repo'),
  hackathonStart: z.string().min(1, 'Start date required'),
  hackathonEnd: z.string().min(1, 'End date required'),
}).refine(d => new Date(d.hackathonEnd) > new Date(d.hackathonStart), {
  message: 'End date must be after start date',
  path: ['hackathonEnd'],
});

const joinSchema = z.object({
  githubUsername: z.string(),
  inviteCode: z.string().trim().min(4, 'Code must be at least 4 characters').max(20, 'Code too long'),
});

type CreateForm = z.infer<typeof createSchema>;
type JoinForm = z.infer<typeof joinSchema>;
type PendingCreate = {
  leader: `0x${string}`;
  repo: string;
};
type PendingJoin = {
  member: `0x${string}`;
  teamCode: string;
};

export function TeamModal() {
  const [open, setOpen] = useState(false);
  const [pendingCreate, setPendingCreate] = useState<PendingCreate | null>(null);
  const [pendingJoin, setPendingJoin] = useState<PendingJoin | null>(null);
  const { toast } = useToast();
  const { chain } = useConnection({ config });
  const { address: account } = useAccount();
  const writeContractSync = useWriteContractSync({ config });
  const dbFunctions = useFirebase();

  const contractAddress = useMemo(
    () => (import.meta.env.VITE_CONTRACT_ADDRESS || import.meta.env.CONTRACT_ADDRESS) as `0x${string}`,
    []
  );

  const createForm = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: '', repo: '', hackathonStart: '', hackathonEnd: '' },
  });

  const joinForm = useForm<JoinForm>({
    resolver: zodResolver(joinSchema),
    defaultValues: { inviteCode: '', githubUsername: '' },
  });

  // useWatchContractEvent — cast address
  useWatchContractEvent({
    config,
    abi: contract["abi"],
    address: contractAddress as `0x${string}`,   // ← add the cast
    eventName: 'TeamCreated',
    onLogs(logs) {
      if (!pendingCreate) return;

      const matched = logs.find((log) => {
        const args = (log as any).args as { leader?: string; repoLink?: string } | undefined;
        const leader = args?.leader?.toLowerCase();
        const repoLink = args?.repoLink;
        return (
          leader === pendingCreate.leader.toLowerCase() &&
          repoLink === pendingCreate.repo
        );
      });
      
      if (!matched) return;
      toast({ title: 'Team Created!' ,description: `Team is successfully created by ${account}`});

      setPendingCreate(null);
      setOpen(false);
      createForm.reset();
    },
  });

  useWatchContractEvent({
    config,
    abi: contract.abi,
    address: contractAddress as `0x${string}`,
    eventName: 'ContributorAdded',
    onLogs(logs) {
      if (!pendingJoin) return;

      const matched = logs.find((log) => {
        const args = (log as any).args as { contri?: string; teamCode?: string } | undefined;
        const member = args?.contri?.toLowerCase();
        const teamCode = args?.teamCode;
        return (
          member === pendingJoin.member.toLowerCase() &&
          teamCode === pendingJoin.teamCode
        );
      });

      if (!matched) return;

      toast({
        title: 'Contributor Added!',
        description: `Joined team code ${pendingJoin.teamCode}`,
      });
      setPendingJoin(null);
      setOpen(false);
      joinForm.reset();
    },
  });

  const onCreateSubmit = async (data: CreateForm) => {
    try {
      const leaderAddress = localStorage.getItem('address');
      if (!leaderAddress) {
        throw new Error('Missing wallet address');
      }

      const { inviteCode } = await dbFunctions.createTeam({
        teamName: data.name,
        repoLink: data.repo,
        leader: leaderAddress,
        startEndDate: data.hackathonStart,
        merkleTreeHash: [],
        snapShotArray: null,
        members: [],
        rewardAddress: leaderAddress,
      });
      if (inviteCode) localStorage.setItem('inviteCode', inviteCode);

      setPendingCreate({
        leader: leaderAddress as `0x${string}`,
        repo: data.repo,
      });

      // writeContractSync.mutate — add chain and account
      writeContractSync.mutate({
        abi: contract.abi,
        address: contractAddress as `0x${string}`,
        functionName: 'createTeam',
        args: [leaderAddress as `0x${string}`, data.repo, inviteCode],
        chain,        // ← add this
        account,      // ← add this
      });
      toast({
        title: 'Transaction submitted',
        description: `Waiting for TeamCreated event for "${data.name}".`,
      });
    } catch (e) {
      setPendingCreate(null);
      console.error('Create team failed:', e);
      alert('error while creating team in firebase');
    }
  };

  const onJoinSubmit = async (data: JoinForm) => {
    try {
      const memberAddress = localStorage.getItem('address');
      if (!memberAddress) {
        alert('First connect the wallet');
        return;
      }
      const team = await dbFunctions.joinTeamByCode(data.inviteCode, memberAddress, data.githubUsername);
      if (team) {
        setPendingJoin({
          member: memberAddress as `0x${string}`,
          teamCode: data.inviteCode,
        });

        writeContractSync.mutate({
          abi: contract.abi,
          address: contractAddress as `0x${string}`,
          functionName: 'addContributor',
          args: [memberAddress as `0x${string}`, data.inviteCode],
          chain,
          account,
        });

        toast({
          title: 'Transaction submitted',
          description: `Waiting for ContributorAdded event for "${team.teamName}".`,
        });
      } else {
        joinForm.setError('inviteCode', { message: 'Invalid invite code. Check and try again.' });
      }
      localStorage.setItem('inviteCode', data.inviteCode);
    } catch (e) {
      setPendingJoin(null);
      alert('error while joining team' + e);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-1.5 text-xs">
          <Plus className="h-3 w-3" />
          New / Join Team
        </Button>
      </DialogTrigger>
      <DialogContent className="glass sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Users className="h-5 w-5 text-primary" />
            Team Setup
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="create" className="mt-2">
          <TabsList className="w-full">
            <TabsTrigger value="create" className="flex-1 gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />Create
            </TabsTrigger>
            <TabsTrigger value="join" className="flex-1 gap-1.5">
              <LogIn className="h-3.5 w-3.5" />Join
            </TabsTrigger>
          </TabsList>

          <TabsContent value="create" className="mt-4">
            <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs">Team Name</Label>
                <Input id="name" placeholder="Team Alpha" {...createForm.register('name')} />
                {createForm.formState.errors.name && (
                  <p className="text-xs text-destructive">{createForm.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="repo" className="text-xs">Repository (owner/repo)</Label>
                <Input id="repo" placeholder="contrichain/hackathon-project" {...createForm.register('repo')} />
                {createForm.formState.errors.repo && (
                  <p className="text-xs text-destructive">{createForm.formState.errors.repo.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="start" className="text-xs">Start Date</Label>
                  <Input id="start" type="date" {...createForm.register('hackathonStart')} />
                  {createForm.formState.errors.hackathonStart && (
                    <p className="text-xs text-destructive">{createForm.formState.errors.hackathonStart.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="end" className="text-xs">End Date</Label>
                  <Input id="end" type="date" {...createForm.register('hackathonEnd')} />
                  {createForm.formState.errors.hackathonEnd && (
                    <p className="text-xs text-destructive">{createForm.formState.errors.hackathonEnd.message}</p>
                  )}
                </div>
              </div>

              <Button type="submit" className="w-full gradient-primary text-primary-foreground">
                Create Team
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="join" className="mt-4">
            <form onSubmit={joinForm.handleSubmit(onJoinSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="code" className="text-xs">Invite Code</Label>
                <Input id="code" placeholder="ALPHA-2026" className="font-mono uppercase" {...joinForm.register('inviteCode')} />
                {joinForm.formState.errors.inviteCode && (
                  <p className="text-xs text-destructive">{joinForm.formState.errors.inviteCode.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="username" className="text-xs">Github Username</Label>
                <Input id="username" placeholder="github username" className="font-mono" {...joinForm.register('githubUsername')} />
                {joinForm.formState.errors.githubUsername && (
                  <p className="text-xs text-destructive">{joinForm.formState.errors.githubUsername.message}</p>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Get the invite code from your team admin to join an existing team.
              </p>
              <Button type="submit" className="w-full" variant="outline">
                <LogIn className="h-4 w-4 mr-1.5" />
                Join Team
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
