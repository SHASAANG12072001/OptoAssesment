import { useState } from 'react';

export interface LogColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
}

interface RightWrongFilterLogProps<T extends { id: string; isCorrect: boolean }> {
  title: string;
  rows: T[];
  columns: LogColumn<T>[];
  emptyMessage?: string;
}

type LogFilter = 'all' | 'right' | 'wrong';

export function RightWrongFilterLog<T extends { id: string; isCorrect: boolean }>({
  title,
  rows,
  columns,
  emptyMessage = 'No scored trials recorded yet.',
}: RightWrongFilterLogProps<T>) {
  const [filter, setFilter] = useState<LogFilter>('all');

  const rightCount = rows.filter((r) => r.isCorrect).length;
  const wrongCount = rows.length - rightCount;
  const visible = rows.filter((r) => {
    if (filter === 'right') return r.isCorrect;
    if (filter === 'wrong') return !r.isCorrect;
    return true;
  });

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {rows.length} total · <span className="text-emerald-700 font-medium">{rightCount} right</span> ·{' '}
            <span className="text-rose-700 font-medium">{wrongCount} wrong</span>
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1" role="tablist" aria-label="Filter trial log">
          {(
            [
              { id: 'all', label: `All (${rows.length})` },
              { id: 'right', label: `Right (${rightCount})` },
              { id: 'wrong', label: `Wrong (${wrongCount})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="px-5 py-8 text-center text-sm text-slate-500">
          {rows.length === 0 ? emptyMessage : `No ${filter} responses in this record.`}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-2.5 font-semibold whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((row) => (
                <tr
                  key={row.id}
                  className={row.isCorrect ? 'bg-white hover:bg-slate-50' : 'bg-rose-50/70 hover:bg-rose-50'}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-2.5 whitespace-nowrap ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ResultLabel({ isCorrect }: { isCorrect: boolean }) {
  return isCorrect ? (
    <span className="font-mono text-[11px] font-semibold text-emerald-700">✓ RIGHT</span>
  ) : (
    <span className="font-mono text-[11px] font-semibold text-rose-700">✕ WRONG</span>
  );
}
