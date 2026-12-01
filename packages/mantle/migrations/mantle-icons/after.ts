import type { Icon } from "@ngrok/mantle-icons";
import { GearIcon } from "@ngrok/mantle-icons/Gear";
import { Gear } from "./gear";

export type NavItem = { label: string; icon: Icon };
export const items: NavItem[] = [{ label: "Settings", icon: GearIcon }];
export const local = Gear;
