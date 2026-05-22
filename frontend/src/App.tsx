import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from 'wagmi'

import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Landing from "./pages/Landing";
import Dashboard from "./pages/Dashboard";
import Team from "./pages/Team";
import Contributions from "./pages/Contributions";
import Rewards from "./pages/Rewards";
import NotFound from "./pages/NotFound";
import { config } from "../config.ts";
import { FirebaseContextProvider } from "./contexts/EtherContext.tsx";
import { AuthProvider } from "./contexts/GitHubAuth.tsx";
import { AppLayout } from "./components/AppLayout";


const queryClient = new QueryClient();

const ProtectedLayout = () => (
  <AppLayout>
    <Outlet />
  </AppLayout>
);

const App = () => (
  <AuthProvider>
    <FirebaseContextProvider>
      <WagmiProvider config={config}>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
              <Toaster />
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route element={<ProtectedLayout />}>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/team" element={<Team />} />
                    <Route path="/contributions" element={<Contributions />} />
                    <Route path="/rewards" element={<Rewards />} />
                  </Route>
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </BrowserRouter>
          </TooltipProvider>
        </QueryClientProvider>
      </WagmiProvider>
    </FirebaseContextProvider>
  </AuthProvider>
);

export default App;
