import React, { useState } from 'react';
import {
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Plus,
  Trash2,
} from 'lucide-react';
import { RecentSheetItem, SpreadsheetMetadata } from '../types/roster';
import { extractSpreadsheetId } from '../lib/sheetsApi';

interface SheetSetupViewProps {
  activeSpreadsheet: SpreadsheetMetadata | null;
  activeTab: string;
  recentSheets: RecentSheetItem[];
  userEmail: string | null;
  isConnecting: boolean;
  connectionError: string | null;
  onConnectSpreadsheet: (spreadsheetId: string, preferredTab?: string) => void;
  onCreateEventSheet: (title: string, includeSampleRoster: boolean) => void;
  onSelectTab: (tabTitle: string) => void;
  onRemoveRecent: (spreadsheetId: string) => void;
  onSignOut: () => void;
}

export const SheetSetupView: React.FC<SheetSetupViewProps> = ({
  activeSpreadsheet,
  activeTab,
  recentSheets,
  userEmail,
  isConnecting,
  connectionError,
  onConnectSpreadsheet,
  onCreateEventSheet,
  onSelectTab,
  onRemoveRecent,
  onSignOut,
}) => {
  const [sheetInput, setSheetInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [newSheetTitle, setNewSheetTitle] = useState(
    'Annual Summit 2026 — Attendee Check-In'
  );
  const [includeSampleRoster, setIncludeSampleRoster] = useState(true);

  const handleConnectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setInputError(
        'Enter a valid Google Sheets URL (https://docs.google.com/spreadsheets/d/...) or Spreadsheet ID.'
      );
      return;
    }
    setInputError(null);
    onConnectSpreadsheet(id);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newSheetTitle.trim() || 'Event Check-In Roster';
    onCreateEventSheet(cleanTitle, includeSampleRoster);
  };

  return (
    <div className="space-y-6">
      {activeSpreadsheet && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Connected Event Spreadsheet
              </p>
              <h2 className="mt-1 font-display text-lg font-semibold text-slate-900">
                {activeSpreadsheet.title}
              </h2>
              <p className="mt-1 font-mono text-xs text-slate-500 break-all">
                ID: {activeSpreadsheet.spreadsheetId}
              </p>
            </div>
            <a
              href={activeSpreadsheet.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Open in Google Sheets
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="mt-5 border-t border-slate-200 pt-4">
            <label
              htmlFor="active-sheet-tab"
              className="block text-xs font-medium text-slate-600"
            >
              Active Worksheet Tab
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {activeSpreadsheet.sheets.map((tab) => (
                <button
                  key={tab.sheetId}
                  type="button"
                  onClick={() => onSelectTab(tab.title)}
                  className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    tab.title === activeTab
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.title}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        {/* Connect Existing Google Sheet */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <div className="flex items-center gap-2.5">
              <FolderOpen className="h-5 w-5 text-blue-700" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Connect Existing Google Sheet
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Paste the URL or ID of any Google Sheet containing your registered attendee roster. Row 1 should hold column headers such as Name, Email, Company, Ticket Type, Check-In Status, and Check-In Timestamp.
            </p>

            <form onSubmit={handleConnectSubmit} className="mt-5 space-y-3">
              <div>
                <label
                  htmlFor="sheet-url-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Google Sheet URL or Spreadsheet ID
                </label>
                <input
                  id="sheet-url-input"
                  type="text"
                  value={sheetInput}
                  onChange={(e) => setSheetInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              {(inputError || connectionError) && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {inputError || connectionError}
                </p>
              )}

              <button
                type="submit"
                disabled={isConnecting}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
              >
                {isConnecting ? 'Loading Spreadsheet...' : 'Connect Spreadsheet'}
              </button>
            </form>
          </div>
        </section>

        {/* Create New Event Sheet */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet
                className="h-5 w-5 text-emerald-700"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Create New Event Sheet
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Generate a ready-to-use Google Sheet in your Google account with formatted check-in columns, frozen headers, and an optional starter roster for testing the desk.
            </p>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="new-sheet-title"
                  className="block text-xs font-medium text-slate-700"
                >
                  Spreadsheet Title
                </label>
                <input
                  id="new-sheet-title"
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <input
                  type="checkbox"
                  checked={includeSampleRoster}
                  onChange={(e) => setIncludeSampleRoster(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
                <span className="text-xs leading-relaxed text-slate-700">
                  Pre-populate with 18 sample conference attendees (VIP, Speaker, General, Press) so you can test check-in immediately
                </span>
              </label>

              <button
                type="submit"
                disabled={isConnecting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Event Sheet in Google Sheets
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Recent Sheets */}
      {recentSheets.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Recent Event Sheets
            </h3>
          </div>
          <div className="divide-y divide-slate-200">
            {recentSheets.map((item) => (
              <div
                key={item.spreadsheetId}
                className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/70"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tab: {item.sheetTitle}
                    <span aria-hidden="true" className="mx-1.5 text-slate-300">
                      ·
                    </span>
                    <span className="font-mono">{item.spreadsheetId}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onConnectSpreadsheet(item.spreadsheetId, item.sheetTitle)
                    }
                    disabled={isConnecting}
                    className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveRecent(item.spreadsheetId)}
                    aria-label={`Remove ${item.title} from recent list`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Account Controls */}
      <section className="flex flex-col items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-slate-500">Google Account</p>
          <p className="mt-0.5 text-sm font-medium text-slate-900">
            {userEmail || 'Signed in with Google'}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          Sign Out
        </button>
      </section>
    </div>
  );
};
