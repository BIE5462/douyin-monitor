import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
  useReactTable
} from '@tanstack/react-table';
import { cn } from '@renderer/lib/cn';

export function DataTable<TData>({ columns, data, className }: { columns: ColumnDef<TData>[]; data: TData[]; className?: string }) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel()
  });

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-app-line bg-white', className)}>
      <div className="max-h-[520px] overflow-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-stone-50">
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id} className="border-b border-app-line">
                {headerGroup.headers.map(header => (
                  <th key={header.id} className="px-4 py-3 text-left font-medium text-app-muted">
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map(row => (
              <tr key={row.id} className="border-b border-app-line/70 transition hover:bg-stone-50/60">
                {row.getVisibleCells().map(cell => (
                  <td key={cell.id} className="px-4 py-3 align-top text-app-text">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
