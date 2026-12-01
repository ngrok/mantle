import type { Icon, IconWeight } from "@ngrok/mantle-icons";
import { CaretDownIcon } from "@ngrok/mantle-icons/CaretDown";
import { CaretDownDuotoneIcon } from "@ngrok/mantle-icons/CaretDownDuotone";
import { CheckIcon } from "@ngrok/mantle-icons/Check";
import { CheckBoldIcon } from "@ngrok/mantle-icons/CheckBold";
import { GearIcon } from "@ngrok/mantle-icons/Gear";
import { MicrophoneIcon } from "@ngrok/mantle-icons/Microphone";
import { WarningIcon as Warning } from "@ngrok/mantle-icons/Warning";
import { XIcon } from "@ngrok/mantle-icons/X";
import { XFillIcon } from "@ngrok/mantle-icons/XFill";
import { Weighted } from "./weighted";

// The regular weight: only the import moves.
export const plain = <GearIcon className="size-4" />;

// A literal weight in each spelling.
export const bold = <CheckBoldIcon />;
export const fill = <XFillIcon className="size-5" />;
export const caret = (
	<CaretDownDuotoneIcon className="size-4">
		<title>Open</title>
	</CaretDownDuotoneIcon>
);
export const regular = <GearIcon />;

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
