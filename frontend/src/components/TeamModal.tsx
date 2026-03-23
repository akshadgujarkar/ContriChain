import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Users, LogIn, X, Sparkles, Copy } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTeam } from '@/contexts/TeamContext';
import { useToast } from '@/hooks/use-toast';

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
  inviteCode: z.string().trim().min(4, 'Code must be at least 4 characters').max(20, 'Code too long'),
});

type CreateForm = z.infer<typeof createSchema>;
type JoinForm = z.infer<typeof joinSchema>;

export function TeamModal() {
  const [open, setOpen] = useState(false);
  const { createTeam, joinTeam } = useTeam();
  const { toast } = useToast();

  const createForm = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: '', repo: '', hackathonStart: '', hackathonEnd: '' },
  });

  const joinForm = useForm<JoinForm>({
    resolver: zodResolver(joinSchema),
    defaultValues: { inviteCode: '' },
  });

  const onCreateSubmit = (data: any) => {
    const validated = data as { name: string; repo: string; hackathonStart: string; hackathonEnd: string };
    createTeam(validated);
    toast({ title: '🎉 Team Created!', description: `"${validated.name}" is ready. Share the invite code with your team.` });
    setOpen(false);
    createForm.reset();
  };

  const onJoinSubmit = (data: JoinForm) => {
    const team = joinTeam(data.inviteCode);
    if (team) {
      toast({ title: '✅ Joined Team', description: `You joined "${team.name}"` });
      setOpen(false);
      joinForm.reset();
    } else {
      joinForm.setError('inviteCode', { message: 'Invalid invite code. Check and try again.' });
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
