import {
  CalendarDays,
  Camera,
  ChartNoAxesColumn,
  GalleryVerticalEnd,
  Gamepad2,
  Home,
  Layers,
  LayoutGrid,
  Megaphone,
  Settings,
  Shirt,
  Trophy,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";

/** The icon of each club section, by the name the registry gives it: the same in the menus, the bottom bar and Inicio. */
export const NAV_ICONS = {
  home: Home,
  users: Users,
  layers: Layers,
  "user-cog": UserCog,
  calendar: CalendarDays,
  wallet: Wallet,
  megaphone: Megaphone,
  settings: Settings,
  court: LayoutGrid,
  trophy: Trophy,
  gamepad: Gamepad2,
  sticker: GalleryVerticalEnd,
  chart: ChartNoAxesColumn,
  shirt: Shirt,
  camera: Camera,
} as const;

export type NavIconName = keyof typeof NAV_ICONS;
