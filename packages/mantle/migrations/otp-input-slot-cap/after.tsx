import { OtpInput } from "@ngrok/mantle/otp-input";
import { OtpInput as Code } from "@ngrok/mantle/otp-input";
import { OtpInput as AcmeOtp } from "acme-ui";

export const DeviceCode = () => (
	<OtpInput.Root maxLength={8}>
		<OtpInput.Group>
			{([0, 1, 2, 3] as const).map((index) => (
				<OtpInput.Slot key={index} className="w-auto flex-1" index={index} />
			))}
		</OtpInput.Group>
		<OtpInput.Separator />
		<OtpInput.Group>
			{([4, 5, 6, 7] as const).map((index) => (
				<OtpInput.Slot key={index} index={index} />
			))}
		</OtpInput.Group>
	</OtpInput.Root>
);

export const Aliased = () => (
	<Code.Root maxLength={4}>
		<Code.Group>
			{([0, 1, 2, 3] as const).map((index) => (
				<Code.Slot key={index} index={index} />
			))}
		</Code.Group>
	</Code.Root>
);

// Skip: the array is already `as const`.
export const AlreadyConst = () => (
	<OtpInput.Root maxLength={2}>
		<OtpInput.Group>
			{([0, 1] as const).map((index) => (
				<OtpInput.Slot key={index} index={index} />
			))}
		</OtpInput.Group>
	</OtpInput.Root>
);

// Skip: another library's part.
export const Acme = () => (
	<AcmeOtp.Group>
		{[0, 1].map((index) => (
			<AcmeOtp.Slot key={index} index={index} />
		))}
	</AcmeOtp.Group>
);

// Skip: a computed item keeps the `number` type, so the type checker names the site.
export const Computed = ({ start }: { start: number }) => (
	<OtpInput.Group>
		{[start, start + 1].map((index) => (
			<OtpInput.Slot key={index} index={index} />
		))}
	</OtpInput.Group>
);

// Skip: the array maps to something other than a slot.
export const Other = () => [0, 1].map((index) => <div key={index}>{index}</div>);

// Skip: a parameter shadows the import.
export const Shadowed = ({ OtpInput }: { OtpInput: typeof AcmeOtp }) => (
	<OtpInput.Group>
		{[0, 1].map((index) => (
			<OtpInput.Slot key={index} index={index} />
		))}
	</OtpInput.Group>
);
