import type { Icon } from "@phosphor-icons/react";
import { GearIcon } from "@phosphor-icons/react/Gear";
import { Gear } from "./gear";

export type NavItem = { label: string; icon: Icon };
export const items: NavItem[] = [{ label: "Settings", icon: GearIcon }];
export const local = Gear;
