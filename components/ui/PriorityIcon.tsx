import {
  Flame,
  Heart,
  Rainbow,
  Smile,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { PRIORITY_CONFIG, type PriorityIconId } from "@/lib/wishes";
import type { WishPriority } from "@/types/database";

const PRIORITY_ICON_COMPONENTS: Record<PriorityIconId, LucideIcon> = {
  flame: Flame,
  heart: Heart,
  smile: Smile,
  sparkles: Sparkles,
  rainbow: Rainbow,
};

interface PriorityIconProps {
  priority: WishPriority;
  className?: string;
  strokeWidth?: number;
}

/**
 * Renders the themed Lucide icon for a wish priority level.
 */
export default function PriorityIcon({
  priority,
  className = "h-3.5 w-3.5 shrink-0",
  strokeWidth = 2,
}: PriorityIconProps) {
  const meta = PRIORITY_CONFIG[priority];
  const Icon = PRIORITY_ICON_COMPONENTS[meta.icon];
  return (
    <Icon
      aria-hidden="true"
      strokeWidth={strokeWidth}
      style={{ color: meta.color }}
      className={className}
    />
  );
}
