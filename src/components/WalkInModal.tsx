import React, { useState } from 'react';
import { X } from 'lucide-react';

export interface WalkInFormData {
  attendeeId: string;
  fullName: string;
  email: string;
  company: string;
  ticketType: string;
  notes: string;
  checkInNow: boolean;
}

interface WalkInModalProps {
  isOpen: boolean;
  existingTicketTypes: string[];
  nextIdSuggestion: string;
  onClose: () => void;
  onSubmit: (data: WalkInFormData) => void;
}

export const WalkInModal: React.FC<WalkInModalProps> = ({
  isOpen,
  existingTicketTypes,
  nextIdSuggestion,
  onClose,
  onSubmit,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [ticketType, setTicketType] = useState(
    existingTicketTypes[0] || 'General'
  );
  const [attendeeId, setAttendeeId] = useState(nextIdSuggestion);
  const [notes, setNotes] = useState('');
  const [checkInNow, setCheckInNow] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  const ticketSuggestions = Array.from(
    new Set(['General', 'VIP', 'Speaker', 'Press', 'Walk-In', ...existingTicketTypes])
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setValidationError('Please enter the attendee full name.');
      return;
    }
    setValidationError(null);
    onSubmit({
      attendeeId: attendeeId.trim() || nextIdSuggestion,
      fullName: fullName.trim(),
      email: email.trim(),
      company: company.trim(),
      ticketType: ticketType.trim() || 'General',
      notes: notes.trim(),
      checkInNow,
    });
    setFullName('');
    setEmail('');
    setCompany('');
    setNotes('');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="walk-in-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h2
              id="walk-in-modal-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Add Walk-In Attendee
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Appends a new guest row directly to your connected Google Sheet.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close walk-in form"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="walkin-name"
              className="block text-sm font-medium text-slate-700"
            >
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="walkin-name"
              type="text"
              autoFocus
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Jordan Alvarez"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="walkin-email"
                className="block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="walkin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan@company.com"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="walkin-company"
                className="block text-sm font-medium text-slate-700"
              >
                Company / Affiliation
              </label>
              <input
                id="walkin-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Organization name"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="walkin-ticket"
                className="block text-sm font-medium text-slate-700"
              >
                Ticket Type
              </label>
              <select
                id="walkin-ticket"
                value={ticketType}
                onChange={(e) => setTicketType(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {ticketSuggestions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="walkin-id"
                className="block text-sm font-medium text-slate-700"
              >
                Registration ID
              </label>
              <input
                id="walkin-id"
                type="text"
                value={attendeeId}
                onChange={(e) => setAttendeeId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="walkin-notes"
              className="block text-sm font-medium text-slate-700"
            >
              Notes
            </label>
            <input
              id="walkin-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional badge or seating note"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <input
              type="checkbox"
              checked={checkInNow}
              onChange={(e) => setCheckInNow(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
            />
            <span className="text-sm font-medium text-slate-800">
              Mark as Checked In with arrival timestamp immediately
            </span>
          </label>

          {validationError && (
            <p className="text-sm font-medium text-red-600">{validationError}</p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-blue-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              Review & Add Guest
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
