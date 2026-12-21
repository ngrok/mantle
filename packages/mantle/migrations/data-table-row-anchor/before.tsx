import { DataTable } from "@ngrok/mantle/data-table";
import { DataTable as MantleTable } from "@ngrok/mantle/data-table";
import { DataTable as OtherTable } from "other-table";
import { useNavigate } from "react-router";

export function Payments({
	handlers,
	rows,
	open,
}: {
	handlers?: { open: () => void };
	rows: Array<{ id: string }>;
	open: (id: string) => void;
}) {
	const navigate = useNavigate();
	return (
		<>
			{rows.map((row) => (
				<DataTable.Row key={row.id} row={row} onClick={() => navigate(`/payments/${row.id}`)} />
			))}
			{rows.map((row) => (
				<MantleTable.Row key={row.id} onClick={() => open(row.id)} row={row} />
			))}
			{/* Another library's row keeps its onClick. */}
			{rows.map((row) => (
				<OtherTable.Row key={row.id} row={row} onClick={() => open(row.id)} />
			))}
			{/* A conditional handler stays manual. */}
			{rows.map((row) => (
				<DataTable.Row key={row.id} row={row} onClick={open ? () => open(row.id) : undefined} />
			))}
			{rows.map((row) => (
				<DataTable.Row key={row.id} row={row} onClick={(open ? () => open(row.id) : undefined)} />
			))}
			{rows.map((row) => (
				<DataTable.Row key={row.id} row={row} onClick={handlers?.open} />
			))}
			{/* A row with no onClick stays as it is. */}
			{rows.map((row) => (
				<DataTable.Row key={row.id} row={row} />
			))}
		</>
	);
}

export function Shadowed({ DataTable }: { DataTable: { Row: (props: object) => null } }) {
	return <DataTable.Row onClick={() => {}} />;
}
