import { motion } from 'framer-motion';
import { type MerkleVisualNode } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

function TreeNode({ node, depth = 0, index = 0 }: { node: MerkleVisualNode; depth?: number; index?: number }) {
  const isLeaf = !node.left && !node.right;
  const shortHash = node.hash.slice(0, 10) + '...';
  const isRoot = depth === 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: depth * 0.15 + index * 0.05 }}
      className="flex flex-col items-center"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={`px-3 py-2 rounded-lg border text-xs font-mono cursor-default transition-all hover:shadow-glow ${
              isRoot
                ? 'gradient-primary text-primary-foreground font-bold border-primary/30'
                : isLeaf
                ? 'bg-secondary border-border text-foreground'
                : 'glass border-border text-muted-foreground'
            }`}
          >
            {node.label && <div className="text-[10px] font-sans font-medium mb-0.5 text-center">{node.label}</div>}
            <div className="text-[10px]">{shortHash}</div>
            {isRoot && <div className="text-[9px] font-sans mt-0.5 opacity-80">Merkle Root</div>}
          </div>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <p className="text-xs">
            {isRoot
              ? '🔒 This Merkle root is stored on-chain for verification'
              : isLeaf
              ? `SHA256 hash of ${node.label}'s contribution data`
              : 'Combined hash of child nodes'}
          </p>
          <code className="text-[10px] block mt-1 break-all">{node.hash}</code>
        </TooltipContent>
      </Tooltip>

      {(node.left || node.right) && (
        <div className="flex items-start gap-4 mt-3 relative">
          <div className="absolute top-0 left-1/2 w-px h-3 bg-border -translate-x-1/2 -translate-y-3" />
          {node.left && (
            <div className="relative">
              <div className="absolute top-0 left-1/2 w-px h-3 bg-border -translate-x-1/2 -translate-y-3" />
              <TreeNode node={node.left} depth={depth + 1} index={index * 2} />
            </div>
          )}
          {node.right && (
            <div className="relative">
              <div className="absolute top-0 left-1/2 w-px h-3 bg-border -translate-x-1/2 -translate-y-3" />
              <TreeNode node={node.right} depth={depth + 1} index={index * 2 + 1} />
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

export function MerkleVisualizer({ tree }: { tree: MerkleVisualNode }) {
  return (
    <div className="overflow-x-auto py-6">
      <div className="flex justify-center min-w-[600px]">
        <TreeNode node={tree} />
      </div>
    </div>
  );
}
