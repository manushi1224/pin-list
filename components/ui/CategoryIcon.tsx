import {
  Armchair,
  BookOpen,
  Camera,
  Car,
  Coffee,
  Dumbbell,
  Flower2,
  Footprints,
  Gamepad2,
  Gem,
  Gift,
  Headphones,
  Home,
  Laptop,
  Music,
  Palette,
  PawPrint,
  Plane,
  Popcorn,
  Shirt,
  ShoppingBag,
  Sparkles,
  Utensils,
  Watch,
  type LucideIcon,
} from "lucide-react";
import {
  normalizeCategoryIcon,
  type CategoryIconId,
} from "@/lib/validations/settings";

const CATEGORY_ICON_COMPONENTS: Record<CategoryIconId, LucideIcon> = {
  home: Home,
  laptop: Laptop,
  "book-open": BookOpen,
  footprints: Footprints,
  palette: Palette,
  utensils: Utensils,
  "gamepad-2": Gamepad2,
  plane: Plane,
  headphones: Headphones,
  shirt: Shirt,
  "flower-2": Flower2,
  dumbbell: Dumbbell,
  camera: Camera,
  sparkles: Sparkles,
  gift: Gift,
  car: Car,
  gem: Gem,
  popcorn: Popcorn,
  music: Music,
  "paw-print": PawPrint,
  armchair: Armchair,
  coffee: Coffee,
  "shopping-bag": ShoppingBag,
  watch: Watch,
};

interface CategoryIconProps {
  /** Stored category icon ID or legacy emoji string */
  icon: string | null | undefined;
  className?: string;
  strokeWidth?: number;
}

/**
 * Renders the crisp Lucide icon for a category, automatically translating
 * legacy emoji values from existing database rows.
 */
export default function CategoryIcon({
  icon,
  className = "h-3.5 w-3.5 shrink-0",
  strokeWidth = 2,
}: CategoryIconProps) {
  const iconId = normalizeCategoryIcon(icon);
  const Icon = CATEGORY_ICON_COMPONENTS[iconId];
  return (
    <Icon aria-hidden="true" strokeWidth={strokeWidth} className={className} />
  );
}
