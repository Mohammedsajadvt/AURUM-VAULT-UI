import {
  Car,
  Coffee,
  Compass,
  Fuel,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Receipt,
  ShoppingBag,
  Tag,
  Train,
  Utensils,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICON_OPTIONS: Array<{
  key: string;
  label: string;
  icon: LucideIcon;
}> = [
  { key: "fuel", label: "Fuel", icon: Fuel },
  { key: "coffee", label: "Tea", icon: Coffee },
  { key: "utensils", label: "Food", icon: Utensils },
  { key: "compass", label: "Explore", icon: Compass },
  { key: "train", label: "Travel", icon: Train },
  { key: "car", label: "Car", icon: Car },
  { key: "shopping", label: "Shop", icon: ShoppingBag },
  { key: "health", label: "Health", icon: HeartPulse },
  { key: "home", label: "Home", icon: Home },
  { key: "wifi", label: "Wi-Fi", icon: Wifi },
  { key: "zap", label: "Utility", icon: Zap },
  { key: "receipt", label: "Bill", icon: Receipt },
  { key: "gift", label: "Gift", icon: Gift },
  { key: "gamepad", label: "Fun", icon: Gamepad2 },
  { key: "tag", label: "Other", icon: Tag },
];

const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  CATEGORY_ICON_OPTIONS.map((item) => [item.key, item.icon]),
);

export function getCategoryIcon(iconKey?: string): LucideIcon {
  if (!iconKey) return Tag;
  return ICON_MAP[iconKey] ?? Tag;
}
