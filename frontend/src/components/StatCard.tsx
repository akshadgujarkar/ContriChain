import { motion } from 'framer-motion';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { type LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tooltip?: string;
  accent?: 'primary' | 'green' | 'orange' | 'pink';
  delay?: number;
}

const accentMap = {
  primary: 'from-primary/20 to-primary/5 border-primary/20',
  green: 'from-chart-2/20 to-chart-2/5 border-chart-2/20',
  orange: 'from-chart-3/20 to-chart-3/5 border-chart-3/20',
  pink: 'from-chart-4/20 to-chart-4/5 border-chart-4/20',
};

const iconColorMap = {
  primary: 'text-primary',
  green: 'text-chart-2',
  orange: 'text-chart-3',
  pink: 'text-chart-4',
};

export function StatCard({ label, value, icon: Icon, tooltip, accent = 'primary', delay = 0 }: StatCardProps) {
  const card = (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className={`glass rounded-xl p-5 bg-gradient-to-br ${accentMap[accent]} shadow-card hover:shadow-glow transition-shadow duration-300`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <Icon className={`h-4 w-4 ${iconColorMap[accent]}`} />
      </div>
      <div className="text-2xl font-bold tracking-tight">{value}</div>
    </motion.div>
  );

  if (tooltip) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{card}</TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs">{tooltip}</TooltipContent>
      </Tooltip>
    );
  }

  return card;
}
