import React, { useState, useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import { ColumnMapping } from '../types/roster';
import { columnIndexToLetter } from '../lib/sheetsApi';

interface ColumnMapperModalProps {
  isOpen: boolean;
  headers: string[];
  mapping: ColumnMapping;
  onClose: () => void;
  onApplyMapping: (next: ColumnMapping) => void;
  onRequestAddCheckInColumns: () => void;
}

const MAPPING_FIELDS: Array<{
  key: keyof ColumnMapping;
  label: string;
  hint: string;
}> = [
  { key: 'fullName', label: 'Full Name', hint: 'Primary display name' },
  { key: 'firstName', label: 'First Name (optional)', hint: 'Used if no Full Name column' },
  { key: 'lastName', label: 'Last Name (optional)', hint: 'Combined with First Name' },
  { key: 'status', label: 'Check-In Status', hint: 'Updated to "Checked In" or "Expected"' },
  { key: 'timestamp', label: 'Check-In Timestamp', hint: 'Stores arrival date and time' },
  { key: 'email', label: 'Email', hint: 'Searchable guest email' },
  { key: 'company', label: 'Company / Affiliation', hint: 'Organization displayed in roster' },
  { key: 'ticketType', label: 'Ticket / Pass Type', hint: 'Used for pass tier breakdowns' },
  { key: 'attendeeId', label: 'Registration ID', hint: 'Badge or ticket identifier' },
  { key: 'notes', label: 'Notes', hint: 'Dietary or desk instructions' },
];

export const ColumnMapperModal: React.FC<ColumnMapperModalProps> = ({
  isOpen,
  headers,
  mapping,
  onClose,
  onApplyMapping,
  onRequestAddCheckInColumns,
}) => {
  const [draft, setDraft] = useState<ColumnMapping>(mapping);

  useEffect(() => {
    setDraft(mapping);
  }, [mapping, isOpen]);

  if (!isOpen) return null;

  const missingCheckInCols = draft.status === null && draft.timestamp === null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="column-mapper-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2
              id="column-mapper-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Sheet Column Mapping
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Match your spreadsheet header columns to EntryDesk check-in fields.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close column mapping"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {missingCheckInCols && (
          <div className="mt-4 flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-amber-900">
                No check-in tracking columns detected
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Add "Check-In Status" and "Check-In Timestamp" columns to row 1 of this tab so arrivals can be saved.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestAddCheckInColumns();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Tracking Columns
            </button>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {MAPPING_FIELDS.map((field) => (
            <div key={field.key}>
              <label
                htmlFor={`map-${field.key}`}
                className="block text-sm font-medium text-slate-800"
              >
                {field.label}
              </label>
              <p className="text-xs text-slate-500">{field.hint}</p>
              <select
                id={`map-${field.key}`}
                value={draft[field.key] === null ? '' : String(draft[field.key])}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    [field.key]: val === '' ? null : Number(val),
                  }));
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                <option value="">Not mapped</option>
                {headers.map((header, idx) => (
                  <option key={`${header}-${idx}`} value={idx}>
                    Col {columnIndexToLetter(idx)}: {header || '(Blank header)'}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyMapping(draft);
              onClose();
            }}
            className="min-h-[42px] rounded-lg bg-blue-700 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            Save Mapping
          </button>
        </div>
      </div>
    </div>
  );
};
