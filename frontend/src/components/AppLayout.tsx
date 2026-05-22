import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';
import { formatEther } from 'viem';
import { useFirebase } from '@/contexts/EtherContext';
import { useBalance, useConnect, useConnection, useDisconnect } from 'wagmi';
import { config } from '../../config';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const connection = useConnection({
    config,
  });
  const { mutate: connect, connectors } = useConnect({ config });
  const { mutate: disconnect } = useDisconnect({ config });
  const address = connection.status === 'connected' ? connection.address : undefined;
  const balance = useBalance({ address });
  const [bal, setBal] = useState<string>();

  const dbFirebase = useFirebase();

  async function dummyProfileSetup() {
    try {
      if (address) {
        await dbFirebase.createDummyProfileIfNotExists({
          githubUsername: '',
          walletAddress: address,
          commitsTotal: 0,
          prsTotal: 0,
          issueClosed: 0,
          contriScoreCurrent: 0,
          teamCode: '',
        });
      }
      // alert("dummy profile setup")
    } catch (e) {
      alert('error while creating profile user.');
    }
  }

  useEffect(() => {
    if (connection.status === 'connected' && address) {
      localStorage.setItem('address', address);
      dummyProfileSetup();
    }
  }, [address]);
  useEffect(() => {
    if (balance.data?.value) {
      const etherValue = formatEther(balance.data.value);
      setBal(etherValue);
    }
  }, [balance.data?.value]);
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />

        <div className="flex-1 flex flex-col min-w-0">

          <header className="h-14 flex items-center justify-between border-b border-border px-4 shrink-0">

            <div className="flex items-center gap-2">
              <SidebarTrigger />

              <div className="hidden sm:flex items-center gap-1.5 text-sm text-muted-foreground">
                <Link2 className="h-3.5 w-3.5 text-primary" />
                <span className="font-semibold gradient-text">
                  ContriChain
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">

              <ThemeToggle />

              {connection.status === 'connected' ? (
                <Button onClick={() => {
                  localStorage.removeItem('address');
                  disconnect();
                }}>
                  {address?.slice(0, 6)}...
                  {address?.slice(-4)}
                  {' '}Bal : {`${bal ?? '0'} GO`}
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    if (connectors[0]) connect({ connector: connectors[0] });
                  }
                  }
                >
                  Connect Wallet
                </Button>
              )}

            </div>

          </header>

          <main className="flex-1 overflow-auto p-4 md:p-6">
            {children}
          </main>

        </div>
      </div>
    </SidebarProvider>
  );
}
