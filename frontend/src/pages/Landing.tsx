import { motion } from 'framer-motion';
import { Link2, Github, Wallet, ArrowRight, Shield, GitBranch, BarChart3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthProvider, useAuth } from '@/contexts/GitHubAuth';

export default function Landing() {
  const navigate = useNavigate();
     const {loginWithGithub , loading , user} = useAuth()

  const handleGitHubLogin = async() => {
    try {
      const res = await loginWithGithub()
      alert(JSON.stringify(res))
      navigate('/dashboard')
    }
    catch(e) {
      alert("problem in signup ")
    }
  }

  const features = [
    { icon: Github, title: 'GitHub-Driven', desc: 'Contributions pulled directly from GitHub API â€” no manual input.' },
    { icon: Shield, title: 'Cryptographic Proofs', desc: 'Merkle trees guarantee data integrity. Verify anytime.' },
    { icon: BarChart3, title: 'Fair Scoring', desc: 'Deterministic formula: commits, PRs, issues, lines of code.' },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Link2 className="h-5 w-5 text-primary" />
          <span className="font-bold text-lg gradient-text">ContriChain</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
          Dashboard <ArrowRight className="ml-1 h-3.5 w-3.5" />
        </Button>
      </nav>

      {/* Hero */}
      <div className="flex-1 flex items-center justify-center px-6 py-20">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-lg w-full text-center"
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.5 }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-medium mb-6"
          >
            <GitBranch className="h-3 w-3" />
            Hackathon Contribution Tracking
          </motion.div>

          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            Track contributions.
            <br />
            <span className="gradient-text">Earn fairly.</span>
          </h1>

          <p className="text-muted-foreground text-base mb-8 max-w-md mx-auto">
            Immutable snapshots, deterministic scoring, and Merkle proofs ensure every contribution is verifiable and every reward is fair.
          </p>

          {/* Auth card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="glass rounded-2xl p-6 shadow-glow max-w-sm mx-auto space-y-3"
          >
            <Button
              className="w-full gap-2 gradient-primary text-primary-foreground hover:opacity-90 transition-opacity"
              onClick={() => handleGitHubLogin()}
            >
              <Github className="h-4 w-4" />
              Sign in with GitHub
            </Button>
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => navigate('/dashboard')}
            >
              <Wallet className="h-4 w-4" />
              Connect Wallet
            </Button>
            <p className="text-[10px] text-muted-foreground pt-1">
              Sign in to view your hackathon contributions and verification proofs.
            </p>
          </motion.div>
        </motion.div>
      </div>

      {/* Features */}
      <div className="border-t border-border px-6 py-16">
        <div className="max-w-3xl mx-auto grid md:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + i * 0.1, duration: 0.4 }}
              className="text-center space-y-2"
            >
              <div className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-primary/10 text-primary">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm">{f.title}</h3>
              <p className="text-xs text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-4 text-center text-xs text-muted-foreground">
        ContriChain â€” GitHub data â†’ deterministic scores â†’ Merkle proofs â†’ on-chain roots
      </footer>
    </div>
  );
}
