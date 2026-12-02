import React, { useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AttendeeRecord } from '../types/roster';

interface ActivityLogViewProps {
  attendees: AttendeeRecord[];
}

export const ActivityLogView: React.FC<ActivityLogViewProps> = ({ attendees }) => {
  const checkedInEntries = useMemo(() => {
    return attendees
      .filter((a) => a.isCheckedIn)
      .sort((a, b) => {
        if (a.timestamp && b.timestamp) {
          return b.timestamp.localeCompare(a.timestamp);
        }
        if (a.timestamp) return -1;
        if (b.timestamp) return 1;
        return b.rowNumber - a.rowNumber;
      });
  }, [attendees]);

  return (
    <section aria-label="Chronological arrival log" className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recorded Arrivals
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Sorted by arrival timestamp stored in your Google Sheet.
            </p>
          </div>
          <span className="font-mono text-sm font-medium text-slate-700 tabular-nums">
            {checkedInEntries.length} checked in
          </span>
        </div>

        {checkedInEntries.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              No arrivals recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Check in an attendee from the Kiosk or Roster tab to record their arrival timestamp.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {checkedInEntries.map((entry) => (
              <div
                key={`${entry.rowNumber}-${entry.fullName}`}
                className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {entry.fullName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {entry.company ? `${entry.company} · ` : ''}
                      {entry.ticketType} Pass
                      {entry.attendeeId ? ` · ${entry.attendeeId}` : ''}
                    </p>
                  </div>
                </div>
                <div className="pl-7 text-left sm:pl-0 sm:text-right">
                  <p className="font-mono text-xs font-medium text-slate-800 tabular-nums">
                    {entry.timestamp || 'Checked in (no timestamp)'}
                  </p>
                  <p className="font-mono text-xs text-slate-400 tabular-nums">
                    Sheet row {entry.rowNumber}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
