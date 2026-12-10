import { useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
} from "@tanstack/react-table";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { Button, Input, Space } from "antd";
import type { Receipt } from "./types";
import { money, labels } from "./types";
export default function LedgerTable({
  data,
  name,
  onOpen,
}: {
  data: Receipt[];
  name: (id: number) => string;
  onOpen: (r: Receipt) => void;
}) {
  const [sorting, setSorting] = useState<SortingState>([]),
    [filter, setFilter] = useState("");
  const columns: ColumnDef<Receipt>[] = [
    { accessorKey: "id", header: "Mã phiếu" },
    {
      accessorKey: "createdAt",
      header: "Thời gian",
      cell: (c) => new Date(String(c.getValue())).toLocaleString("vi-VN"),
    },
    {
      id: "patient",
      accessorFn: (r) => name(r.encounterId),
      header: "Người bệnh",
    },
    {
      accessorKey: "type",
      header: "Loại",
      cell: (c) => labels[String(c.getValue())],
    },
    {
      accessorKey: "amount",
      header: "Thu / chi",
      cell: (c) => money(Number(c.getValue())),
    },
    {
      id: "actions",
      header: "",
      cell: (c) => (
        <Button size="small" onClick={() => onOpen(c.row.original)}>
          Xem / PDF
        </Button>
      ),
    },
  ];
  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });
  return (
    <>
      <Input
        placeholder="Lọc chứng từ…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="search"
      />
      <div className="ledger-scroll">
        <table className="ledger">
          <thead>
            {table.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {g.headers.map((h) => (
                  <th key={h.id}>
                    <button onClick={h.column.getToggleSortingHandler()}>
                      {flexRender(h.column.columnDef.header, h.getContext())}{" "}
                      {h.column.getIsSorted() === "asc"
                        ? "↑"
                        : h.column.getIsSorted() === "desc"
                          ? "↓"
                          : ""}
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr key={r.id}>
                {r.getVisibleCells().map((c) => (
                  <td key={c.id}>
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Space className="section">
        <Button
          disabled={!table.getCanPreviousPage()}
          onClick={() => table.previousPage()}
        >
          Trước
        </Button>
        <span>
          Trang {table.getState().pagination.pageIndex + 1} /{" "}
          {Math.max(1, table.getPageCount())}
        </span>
        <Button
          disabled={!table.getCanNextPage()}
          onClick={() => table.nextPage()}
        >
          Sau
        </Button>
        <span>{table.getFilteredRowModel().rows.length} chứng từ</span>
      </Space>
    </>
  );
}
