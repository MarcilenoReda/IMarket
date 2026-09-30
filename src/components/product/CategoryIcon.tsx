import {
  Bike,
  BookOpen,
  Dumbbell,
  Gamepad2,
  Laptop,
  Package,
  Shirt,
  Sofa,
  Sparkles,
  Tag,
  type LucideIcon,
} from 'lucide-react';

// Whitelist: the DB stores an icon *name*, the client maps it to a component.
const ICONS: Record<string, LucideIcon> = {
  Laptop,
  Shirt,
  Sofa,
  Sparkles,
  Dumbbell,
  Gamepad2,
  BookOpen,
  Bike,
  Package,
  Tag,
};
export const CATEGORY_ICON_NAMES = Object.keys(ICONS);

export function CategoryIcon({ name, className }: { name: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Tag;
  return <Icon className={className} aria-hidden="true" />;
}
