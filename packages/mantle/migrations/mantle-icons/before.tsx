import type { Icon, IconWeight } from "@phosphor-icons/react";
import { CaretDownIcon } from "@phosphor-icons/react/CaretDown";
import { CheckIcon } from "@phosphor-icons/react/Check";
import { GearIcon } from "@phosphor-icons/react/Gear";
import { MicrophoneIcon } from "@phosphor-icons/react/Microphone";
import { WarningIcon as Warning } from "@phosphor-icons/react/Warning";
import { XIcon } from "@phosphor-icons/react/X";
import { Weighted } from "./weighted";

// The regular weight: only the import moves.
export const plain = <GearIcon className="size-4" />;

// A literal weight in each spelling.
export const bold = <CheckIcon weight="bold" />;
export const fill = <XIcon className="size-5" weight='fill' />;
export const caret = (
	<CaretDownIcon
		weight={"duotone"}
		className="size-4"
	>
		<title>Open</title>
	</CaretDownIcon>
);
export const regular = <GearIcon weight="regular" />;

// A computed weight stays for a person.
export const dictate = (listening: boolean) => (
	<MicrophoneIcon weight={listening ? "fill" : "regular"} />
);

// An aliased import stays for a person.
export const warning = <Warning weight="bold" />;

// Another component's weight prop does not change.
export const other = <Weighted weight="bold" />;

export type NavItem = { icon: Icon; weight: IconWeight };

// An icon passed as a value keeps its import.
export const values = [CaretDownIcon, CheckIcon, XIcon];
