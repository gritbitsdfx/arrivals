import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { AttendeeRecord } from '../types/roster';

interface KioskViewProps {
  attendees: AttendeeRecord[];
  isLoading: boolean;
  canWriteCheckIn: boolean;
  onCheckIn: (attendee: AttendeeRecord) => void;
  onUndoCheckIn: (attendee: AttendeeRecord) => void;
  onOpenWalkIn: () => void;
  onOpenColumnMapper: () => void;
}

type StatusFilter = 'all' | 'expected' | 'checked_in';

export const KioskView: React.FC<KioskViewProps> = ({
  attendees,
  isLoading,
  canWriteCheckIn,
  onCheckIn,
  onUndoCheckIn,
  onOpenWalkIn,
  onOpenColumnMapper,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [ticketFilter, setTicketFilter] = useState<string>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === '/' && !isInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const ticketTypes = useMemo(() => {
    const set = new Set<string>();
    for (const a of attendees) {
      if (a.ticketType) set.add(a.ticketType);
    }
    return Array.from(set).sort();
  }, [attendees]);

  const filteredAttendees = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attendees.filter((a) => {
      if (statusFilter === 'expected' && a.isCheckedIn) return false;
      if (statusFilter === 'checked_in' && !a.isCheckedIn) return false;
      if (ticketFilter !== 'all' && a.ticketType !== ticketFilter) return false;

      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.company.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.attendeeId.toLowerCase().includes(q) ||
        a.ticketType.toLowerCase().includes(q)
      );
    });
  }, [attendees, query, statusFilter, ticketFilter]);

  const counts = useMemo(() => {
    const checked = attendees.filter((a) => a.isCheckedIn).length;
    return {
      all: attendees.length,
      expected: attendees.length - checked,
      checkedIn: checked,
    };
  }, [attendees]);

  return (
    <section aria-label="Kiosk search and instant check-in" className="space-y-5">
      {!canWriteCheckIn && attendees.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-amber-900">
              No Check-In Status or Timestamp column mapped yet
            </p>
            <p className="mt-0.5 text-xs text-amber-800">
              Map your existing columns or add tracking columns to enable one-click arrival timestamps.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenColumnMapper}
            className="min-h-[40px] rounded-lg bg-amber-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-800 whitespace-nowrap shrink-0"
          >
            Configure Columns
          </button>
        </div>
      )}

      {/* Dominant Focal Search & Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault();
                setQuery('');
              }
            }}
            placeholder="Type guest name, company, email, or registration ID..."
            aria-label="Search attendees by name, company, email, or registration ID"
            className="h-14 w-full rounded-lg border border-slate-300 bg-slate-50/60 pl-12 pr-24 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
          <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            ) : (
              <span className="hidden font-mono text-xs text-slate-400 sm:inline">
                Press / to focus
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {/* Interactive segmented filter tabs */}
          <div
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="tablist"
            aria-label="Filter by check-in status"
          >
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'all'}
              onClick={() => setStatusFilter('all')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'expected'}
              onClick={() => setStatusFilter('expected')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === 'expected'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Expected ({counts.expected})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'checked_in'}
              onClick={() => setStatusFilter('checked_in')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === 'checked_in'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Checked In ({counts.checkedIn})
            </button>
          </div>

          <div className="flex items-center gap-3">
            {ticketTypes.length > 1 && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="kiosk-ticket-filter"
                  className="text-xs font-medium text-slate-500 whitespace-nowrap"
                >
                  Pass:
                </label>
                <select
                  id="kiosk-ticket-filter"
                  value={ticketFilter}
                  onChange={(e) => setTicketFilter(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-700 focus:outline-none"
                >
                  <option value="all">All Passes</option>
                  {ticketTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <span className="text-xs text-slate-500 tabular-nums">
              Showing {filteredAttendees.length} of {attendees.length}
            </span>
          </div>
        </div>
      </div>

      {/* Results List */}
      {isLoading && attendees.length === 0 ? (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="flex items-center justify-between px-5 py-4">
              <div className="space-y-2">
                <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
                <div className="h-3 w-64 animate-pulse rounded bg-slate-100" />
              </div>
              <div className="h-11 w-28 animate-pulse rounded-lg bg-slate-200" />
            </div>
          ))}
        </div>
      ) : attendees.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No attendees found in this tab
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            Add attendees directly in Google Sheets or register your first walk-in guest from the desk.
          </p>
          <button
            type="button"
            onClick={onOpenWalkIn}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" />
            Add First Guest
          </button>
        </div>
      ) : filteredAttendees.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No matching guests for "{query}"
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            Check spelling, switch the status filter, or register this guest as a walk-in.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('all');
                  setTicketFilter('all');
                }}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Reset Search & Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenWalkIn}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              Register Walk-In
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filteredAttendees.map((attendee) => (
            <div
              key={`${attendee.rowNumber}-${attendee.fullName}`}
              className={`flex flex-col justify-between gap-4 px-5 py-4 transition-colors sm:flex-row sm:items-center ${
                attendee.isCheckedIn
                  ? 'bg-emerald-50/35 hover:bg-emerald-50/55'
                  : 'bg-white hover:bg-slate-50/80'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {attendee.fullName}
                  </h3>
                  {attendee.attendeeId && (
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {attendee.attendeeId}
                    </span>
                  )}
                </div>

                {/* Clean unboxed metadata with typographic separators */}
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
                  {attendee.company && <span>{attendee.company}</span>}
                  {attendee.company && attendee.ticketType && (
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                  )}
                  <span>{attendee.ticketType} Pass</span>
                  {attendee.email && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-500">{attendee.email}</span>
                    </>
                  )}
                </div>

                {attendee.notes && (
                  <p className="mt-1 text-xs text-slate-500">
                    Note: {attendee.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                <div className="text-left sm:text-right">
                  {attendee.isCheckedIn ? (
                    <div className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Checked In</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">
                      <Clock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>Expected</span>
                    </div>
                  )}
                  <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                    {attendee.isCheckedIn
                      ? attendee.timestamp || 'Timestamp recorded'
                      : `Row ${attendee.rowNumber}`}
                  </p>
                </div>

                {attendee.isCheckedIn ? (
                  <button
                    type="button"
                    onClick={() => onUndoCheckIn(attendee)}
                    disabled={!canWriteCheckIn}
                    className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Undo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onCheckIn(attendee)}
                    disabled={!canWriteCheckIn}
                    className="inline-flex min-h-[46px] min-w-[124px] items-center justify-center rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    Check In
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
