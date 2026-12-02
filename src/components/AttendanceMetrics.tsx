import React, { useMemo } from 'react';
import { AttendeeRecord } from '../types/roster';

interface AttendanceMetricsProps {
  attendees: AttendeeRecord[];
  isLoading: boolean;
}

export const AttendanceMetrics: React.FC<AttendanceMetricsProps> = ({
  attendees,
  isLoading,
}) => {
  const stats = useMemo(() => {
    const total = attendees.length;
    const checkedInList = attendees.filter((a) => a.isCheckedIn);
    const checkedIn = checkedInList.length;
    const remaining = Math.max(0, total - checkedIn);
    const pct = total > 0 ? Math.round((checkedIn / total) * 100) : 0;

    const latestArrival = checkedInList
      .map((a) => a.timestamp)
      .filter((t) => t.trim() !== '')
      .sort()
      .pop();

    const byTierMap = new Map<string, { checkedIn: number; total: number }>();
    for (const a of attendees) {
      const tier = a.ticketType || 'General';
      const entry = byTierMap.get(tier) || { checkedIn: 0, total: 0 };
      entry.total += 1;
      if (a.isCheckedIn) entry.checkedIn += 1;
      byTierMap.set(tier, entry);
    }

    const tierBreakdown = Array.from(byTierMap.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 5);

    return { total, checkedIn, remaining, pct, latestArrival, tierBreakdown };
  }, [attendees]);

  if (isLoading && attendees.length === 0) {
    return (
      <section aria-label="Attendance summary" className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200" />
              <div className="mt-3 h-8 w-16 animate-pulse rounded bg-slate-200" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Live attendance counters" className="space-y-3">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Total Registered</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">Roster rows loaded</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Checked In</p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {stats.checkedIn}
            </p>
            <span className="font-mono text-sm font-medium text-slate-500 tabular-nums">
              {stats.pct}%
            </span>
          </div>
          <div
            className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={stats.pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Attendance progress"
          >
            <div
              className="h-full bg-emerald-600 transition-transform duration-200 ease-out origin-left"
              style={{ transform: `scaleX(${stats.pct / 100})` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Remaining Expected</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.remaining}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting arrival</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Latest Arrival</p>
          <p className="mt-1.5 truncate font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {stats.latestArrival
              ? stats.latestArrival.split(' ')[1] || stats.latestArrival
              : '—'}
          </p>
          <p className="mt-1 truncate text-xs text-slate-500 font-mono tabular-nums">
            {stats.latestArrival
              ? stats.latestArrival.split(' ')[0] || 'Recorded in sheet'
              : 'No arrivals yet'}
          </p>
        </div>
      </div>

      {stats.tierBreakdown.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-slate-600">
          <span className="font-medium text-slate-700">Pass breakdown:</span>
          {stats.tierBreakdown.map(([tier, counts], index) => (
            <React.Fragment key={tier}>
              {index > 0 && (
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
              )}
              <span className="tabular-nums">
                {tier}{' '}
                <span className="font-mono font-medium text-slate-900">
                  {counts.checkedIn}/{counts.total}
                </span>
              </span>
            </React.Fragment>
          ))}
        </div>
      )}
    </section>
  );
};
