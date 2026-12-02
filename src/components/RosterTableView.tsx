import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Download,
  Search,
} from 'lucide-react';
import { AttendeeRecord } from '../types/roster';

interface RosterTableViewProps {
  attendees: AttendeeRecord[];
  sheetTitle: string;
  canWriteCheckIn: boolean;
  onCheckIn: (attendee: AttendeeRecord) => void;
  onUndoCheckIn: (attendee: AttendeeRecord) => void;
}

type SortKey = 'rowNumber' | 'fullName' | 'company' | 'ticketType' | 'status' | 'timestamp';
type SortDir = 'asc' | 'desc';

export const RosterTableView: React.FC<RosterTableViewProps> = ({
  attendees,
  sheetTitle,
  canWriteCheckIn,
  onCheckIn,
  onUndoCheckIn,
}) => {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('rowNumber');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const sortedRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? attendees.filter(
          (a) =>
            a.fullName.toLowerCase().includes(q) ||
            a.company.toLowerCase().includes(q) ||
            a.email.toLowerCase().includes(q) ||
            a.attendeeId.toLowerCase().includes(q) ||
            a.ticketType.toLowerCase().includes(q)
        )
      : attendees;

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'rowNumber':
          cmp = a.rowNumber - b.rowNumber;
          break;
        case 'fullName':
          cmp = a.fullName.localeCompare(b.fullName);
          break;
        case 'company':
          cmp = a.company.localeCompare(b.company);
          break;
        case 'ticketType':
          cmp = a.ticketType.localeCompare(b.ticketType);
          break;
        case 'status':
          cmp = Number(a.isCheckedIn) - Number(b.isCheckedIn);
          break;
        case 'timestamp':
          cmp = a.timestamp.localeCompare(b.timestamp);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [attendees, query, sortKey, sortDir]);

  const handleExportCsv = () => {
    const headers = [
      'Row',
      'Registration ID',
      'Full Name',
      'Email',
      'Company',
      'Ticket Type',
      'Status',
      'Check-In Timestamp',
      'Notes',
    ];
    const escapeCell = (val: string) => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };
    const lines = [
      headers.join(','),
      ...sortedRows.map((r) =>
        [
          String(r.rowNumber),
          r.attendeeId,
          r.fullName,
          r.email,
          r.company,
          r.ticketType,
          r.isCheckedIn ? 'Checked In' : 'Expected',
          r.timestamp,
          r.notes,
        ]
          .map(escapeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sheetTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'roster'}-attendance.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-blue-700" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-blue-700" />
    );
  };

  return (
    <section aria-label="Full attendee roster table" className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter roster table..."
            aria-label="Filter roster table"
            className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50/50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 tabular-nums">
            {sortedRows.length} rows
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={sortedRows.length === 0}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('rowNumber')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Row {renderSortIcon('rowNumber')}
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('fullName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Attendee {renderSortIcon('fullName')}
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('company')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Company {renderSortIcon('company')}
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('ticketType')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Pass {renderSortIcon('ticketType')}
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Status {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-4 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('timestamp')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Arrival Timestamp {renderSortIcon('timestamp')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sortedRows.map((row) => (
                <tr
                  key={`${row.rowNumber}-${row.fullName}`}
                  className="h-11 transition-colors hover:bg-slate-50/80"
                >
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                    {row.rowNumber}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">{row.fullName}</div>
                    {(row.email || row.attendeeId) && (
                      <div className="text-xs text-slate-500">
                        {row.attendeeId && (
                          <span className="font-mono tabular-nums">{row.attendeeId}</span>
                        )}
                        {row.attendeeId && row.email && (
                          <span aria-hidden="true" className="mx-1.5 text-slate-300">
                            ·
                          </span>
                        )}
                        {row.email}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {row.company || <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{row.ticketType}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {row.isCheckedIn ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Checked In
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                        <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Expected
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {row.timestamp || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    {row.isCheckedIn ? (
                      <button
                        type="button"
                        onClick={() => onUndoCheckIn(row)}
                        disabled={!canWriteCheckIn}
                        className="min-h-[34px] rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                      >
                        Undo
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onCheckIn(row)}
                        disabled={!canWriteCheckIn}
                        className="min-h-[34px] rounded-md bg-blue-700 px-3 py-1 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                      >
                        Check In
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {sortedRows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No attendees match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
