import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Columns3,
  ExternalLink,
  RefreshCw,
  UserPlus,
  X,
} from 'lucide-react';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/googleAuth';
import {
  addMissingCheckInColumns,
  appendWalkInAttendee,
  createEventSpreadsheet,
  detectColumnMapping,
  fetchSheetValues,
  fetchSpreadsheetMetadata,
  formatCheckInTimestamp,
  getRecentSheets,
  parseAttendees,
  removeRecentSheet,
  saveRecentSheet,
  SheetsApiError,
  updateAttendeeCheckIn,
} from './lib/sheetsApi';
import {
  AttendeeRecord,
  ColumnMapping,
  PendingMutation,
  RecentSheetItem,
  SpreadsheetMetadata,
} from './types/roster';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { AttendanceMetrics } from './components/AttendanceMetrics';
import { KioskView } from './components/KioskView';
import { RosterTableView } from './components/RosterTableView';
import { ActivityLogView } from './components/ActivityLogView';
import { SheetSetupView } from './components/SheetSetupView';
import { ConfirmSheetActionModal } from './components/ConfirmSheetActionModal';
import { WalkInFormData, WalkInModal } from './components/WalkInModal';
import { ColumnMapperModal } from './components/ColumnMapperModal';

type AppTab = 'kiosk' | 'roster' | 'log' | 'setup';

export default function App() {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<AppTab>('kiosk');
  const [recentSheets, setRecentSheets] = useState<RecentSheetItem[]>(() =>
    getRecentSheets()
  );

  const [spreadsheet, setSpreadsheet] = useState<SpreadsheetMetadata | null>(
    null
  );
  const [activeSheetTab, setActiveSheetTab] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>(() =>
    detectColumnMapping([])
  );

  const [isLoadingSheet, setIsLoadingSheet] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(false);

  const [pendingMutation, setPendingMutation] =
    useState<PendingMutation | null>(null);
  const [isExecutingMutation, setIsExecutingMutation] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const [isWalkInOpen, setIsWalkInOpen] = useState(false);
  const [isColumnMapperOpen, setIsColumnMapperOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser) => {
        setUser(authedUser);
        setNeedsAuth(false);
        setAuthReady(true);
      },
      (maybeUser) => {
        setUser(maybeUser);
        setNeedsAuth(true);
        setAuthReady(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleAuthFailure = useCallback((err: unknown) => {
    if (err instanceof SheetsApiError && (err.status === 401 || err.status === 403)) {
      clearAccessToken();
      setNeedsAuth(true);
      setAuthError(
        'Your Google Sheets session expired or lacks spreadsheet permission. Please sign in again.'
      );
      return true;
    }
    return false;
  }, []);

  const loadSheetTabData = useCallback(
    async (
      meta: SpreadsheetMetadata,
      tabTitle: string,
      preserveManualMapping = false
    ) => {
      const token = getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }

      setIsLoadingSheet(true);
      setSheetError(null);
      try {
        const { headers: fetchedHeaders, rows } = await fetchSheetValues(
          meta.spreadsheetId,
          tabTitle,
          token
        );
        setHeaders(fetchedHeaders);
        setRawRows(rows);
        if (!preserveManualMapping) {
          setColumnMapping(detectColumnMapping(fetchedHeaders));
        }
        setActiveSheetTab(tabTitle);
        setLastSyncedAt(
          new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        const updatedRecent = saveRecentSheet({
          spreadsheetId: meta.spreadsheetId,
          title: meta.title,
          sheetTitle: tabTitle,
          lastOpenedAt: new Date().toISOString(),
        });
        setRecentSheets(updatedRecent);
      } catch (err) {
        if (!handleAuthFailure(err)) {
          setSheetError(
            err instanceof Error
              ? err.message
              : 'Unable to load worksheet data.'
          );
        }
      } finally {
        setIsLoadingSheet(false);
      }
    },
    [handleAuthFailure]
  );

  const connectSpreadsheet = useCallback(
    async (spreadsheetId: string, preferredTab?: string) => {
      const token = getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }

      setIsLoadingSheet(true);
      setSheetError(null);
      try {
        const meta = await fetchSpreadsheetMetadata(spreadsheetId, token);
        if (meta.sheets.length === 0) {
          throw new Error('This spreadsheet contains no worksheet tabs.');
        }
        const targetTab =
          preferredTab && meta.sheets.some((s) => s.title === preferredTab)
            ? preferredTab
            : meta.sheets[0].title;

        setSpreadsheet(meta);
        await loadSheetTabData(meta, targetTab, false);
        setActiveView('kiosk');
        showToast(`Connected "${meta.title}"`);
      } catch (err) {
        if (!handleAuthFailure(err)) {
          setSheetError(
            err instanceof Error
              ? err.message
              : 'Unable to connect to Google Sheet.'
          );
        }
      } finally {
        setIsLoadingSheet(false);
      }
    },
    [handleAuthFailure, loadSheetTabData, showToast]
  );

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      if (spreadsheet && activeSheetTab) {
        await loadSheetTabData(spreadsheet, activeSheetTab, true);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or failed.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setSpreadsheet(null);
    setHeaders([]);
    setRawRows([]);
    setActiveSheetTab('');
    setAutoRefreshEnabled(false);
  };

  // Optional 20s background polling when operator enables Auto-Sync
  useEffect(() => {
    if (!autoRefreshEnabled || needsAuth || !spreadsheet || !activeSheetTab) {
      return;
    }
    const interval = window.setInterval(() => {
      if (!isExecutingMutation && !pendingMutation) {
        void loadSheetTabData(spreadsheet, activeSheetTab, true);
      }
    }, 20000);
    return () => window.clearInterval(interval);
  }, [
    autoRefreshEnabled,
    needsAuth,
    spreadsheet,
    activeSheetTab,
    isExecutingMutation,
    pendingMutation,
    loadSheetTabData,
  ]);

  const attendees: AttendeeRecord[] = useMemo(
    () => parseAttendees(rawRows, columnMapping),
    [rawRows, columnMapping]
  );

  const canWriteCheckIn =
    columnMapping.status !== null || columnMapping.timestamp !== null;

  const existingTicketTypes = useMemo(() => {
    const set = new Set<string>();
    for (const a of attendees) {
      if (a.ticketType) set.add(a.ticketType);
    }
    return Array.from(set);
  }, [attendees]);

  const nextWalkInId = useMemo(() => {
    return `WALK-${String(attendees.length + 101)}`;
  }, [attendees.length]);

  const handleRequestCheckIn = (attendee: AttendeeRecord) => {
    if (!spreadsheet || !activeSheetTab) return;
    const timestampValue = formatCheckInTimestamp();
    setMutationError(null);
    setPendingMutation({
      id: `checkin-${attendee.rowNumber}-${Date.now()}`,
      kind: 'check_in',
      title: `Check in ${attendee.fullName}?`,
      description:
        'Confirm recording this guest arrival directly into your Google Sheet.',
      targetSummary: `Spreadsheet: "${spreadsheet.title}" · Tab: "${activeSheetTab}" · Row ${attendee.rowNumber} -> Status: "Checked In", Timestamp: "${timestampValue}"`,
      confirmLabel: 'Confirm Check-In',
      execute: async () => {
        const token = getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          throw new Error('Authentication required. Please sign in again.');
        }
        await updateAttendeeCheckIn({
          spreadsheetId: spreadsheet.spreadsheetId,
          tabTitle: activeSheetTab,
          rowNumber: attendee.rowNumber,
          mapping: columnMapping,
          checkedIn: true,
          timestampValue,
          accessToken: token,
        });
        await loadSheetTabData(spreadsheet, activeSheetTab, true);
        showToast(`${attendee.fullName} checked in at ${timestampValue}`);
      },
    });
  };

  const handleRequestUndoCheckIn = (attendee: AttendeeRecord) => {
    if (!spreadsheet || !activeSheetTab) return;
    setMutationError(null);
    setPendingMutation({
      id: `undo-${attendee.rowNumber}-${Date.now()}`,
      kind: 'undo_check_in',
      title: `Revert check-in for ${attendee.fullName}?`,
      description:
        'This will reset their status to "Expected" and clear the arrival timestamp in Google Sheets.',
      targetSummary: `Spreadsheet: "${spreadsheet.title}" · Tab: "${activeSheetTab}" · Row ${attendee.rowNumber} -> Status: "Expected", Timestamp: (cleared)`,
      confirmLabel: 'Revert Check-In',
      isDestructive: true,
      execute: async () => {
        const token = getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          throw new Error('Authentication required. Please sign in again.');
        }
        await updateAttendeeCheckIn({
          spreadsheetId: spreadsheet.spreadsheetId,
          tabTitle: activeSheetTab,
          rowNumber: attendee.rowNumber,
          mapping: columnMapping,
          checkedIn: false,
          timestampValue: '',
          accessToken: token,
        });
        await loadSheetTabData(spreadsheet, activeSheetTab, true);
        showToast(`Reverted check-in for ${attendee.fullName}`);
      },
    });
  };

  const handleRequestWalkIn = (formData: WalkInFormData) => {
    if (!spreadsheet || !activeSheetTab) return;
    setIsWalkInOpen(false);
    const timestamp = formData.checkInNow ? formatCheckInTimestamp() : '';
    setMutationError(null);
    setPendingMutation({
      id: `walkin-${Date.now()}`,
      kind: 'add_walk_in',
      title: `Add walk-in guest "${formData.fullName}"?`,
      description:
        'Confirm appending a new attendee row to your connected Google Sheet.',
      targetSummary: `Append to "${spreadsheet.title}" (${activeSheetTab}): ${formData.fullName}${formData.company ? ` · ${formData.company}` : ''} · ${formData.ticketType} · ${formData.checkInNow ? `Checked In (${timestamp})` : 'Expected'}`,
      confirmLabel: 'Add Guest to Sheet',
      execute: async () => {
        const token = getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          throw new Error('Authentication required. Please sign in again.');
        }
        await appendWalkInAttendee({
          spreadsheetId: spreadsheet.spreadsheetId,
          tabTitle: activeSheetTab,
          headers,
          mapping: columnMapping,
          attendee: {
            ...formData,
            timestamp,
          },
          accessToken: token,
        });
        await loadSheetTabData(spreadsheet, activeSheetTab, true);
        showToast(`Added ${formData.fullName} to "${activeSheetTab}"`);
      },
    });
  };

  const handleRequestCreateSheet = (
    title: string,
    includeSampleRoster: boolean
  ) => {
    setMutationError(null);
    setPendingMutation({
      id: `create-sheet-${Date.now()}`,
      kind: 'create_sheet',
      title: `Create new Google Sheet "${title}"?`,
      description: includeSampleRoster
        ? 'This creates a new spreadsheet in your Google account with formatted headers and 18 sample attendees.'
        : 'This creates a new blank attendee roster spreadsheet in your Google account with check-in headers.',
      targetSummary: `New Google Sheet: "${title}" · Tab: "Attendees" · Columns: Attendee ID, Full Name, Email, Company, Ticket Type, Check-In Status, Check-In Timestamp, Notes`,
      confirmLabel: 'Create Google Sheet',
      execute: async () => {
        const token = getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          throw new Error('Authentication required. Please sign in again.');
        }
        const meta = await createEventSpreadsheet({
          title,
          includeSampleRoster,
          accessToken: token,
        });
        setSpreadsheet(meta);
        await loadSheetTabData(meta, meta.sheets[0].title, false);
        setActiveView('kiosk');
        showToast(`Created "${meta.title}"`);
      },
    });
  };

  const handleRequestAddCheckInColumns = () => {
    if (!spreadsheet || !activeSheetTab) return;
    setMutationError(null);
    setPendingMutation({
      id: `add-cols-${Date.now()}`,
      kind: 'add_columns',
      title: 'Add Check-In tracking columns to Row 1?',
      description:
        'This appends "Check-In Status" and "Check-In Timestamp" headers to the right of your existing columns in Row 1.',
      targetSummary: `Spreadsheet: "${spreadsheet.title}" · Tab: "${activeSheetTab}" · Row 1 headers appended: "Check-In Status", "Check-In Timestamp"`,
      confirmLabel: 'Add Columns',
      execute: async () => {
        const token = getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          throw new Error('Authentication required. Please sign in again.');
        }
        const { statusIndex, timestampIndex } = await addMissingCheckInColumns({
          spreadsheetId: spreadsheet.spreadsheetId,
          tabTitle: activeSheetTab,
          currentHeaders: headers,
          accessToken: token,
        });
        await loadSheetTabData(spreadsheet, activeSheetTab, true);
        setColumnMapping((prev) => ({
          ...prev,
          status: statusIndex,
          timestamp: timestampIndex,
        }));
        showToast('Added Check-In Status & Timestamp columns');
      },
    });
  };

  const handleConfirmMutation = async () => {
    if (!pendingMutation) return;
    setIsExecutingMutation(true);
    setMutationError(null);
    try {
      await pendingMutation.execute();
      setPendingMutation(null);
    } catch (err) {
      if (handleAuthFailure(err)) {
        setPendingMutation(null);
      } else {
        setMutationError(
          err instanceof Error ? err.message : 'Failed to update Google Sheet.'
        );
      }
    } finally {
      setIsExecutingMutation(false);
    }
  };

  const navItems: Array<{ id: AppTab; label: string; disabled?: boolean }> = [
    { id: 'kiosk', label: 'Check-In Kiosk', disabled: !spreadsheet },
    { id: 'roster', label: 'Full Roster', disabled: !spreadsheet },
    { id: 'log', label: 'Arrivals Log', disabled: !spreadsheet },
    { id: 'setup', label: 'Sheet Setup' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveView(spreadsheet ? 'kiosk' : 'setup')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
          >
            EntryDesk
          </button>

          {/* Zone 2: Concise single-line nav links */}
          {!needsAuth ? (
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-6 text-sm font-medium"
            >
              {navItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.disabled}
                    onClick={() => setActiveView(item.id)}
                    className={`relative py-5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-40 ${
                      isActive
                        ? 'text-slate-900 font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="hidden md:block" />
          )}

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {needsAuth ? (
              <GoogleSignInButton
                onClick={handleLogin}
                disabled={isLoggingIn || !authReady}
                label={isLoggingIn ? 'Connecting...' : 'Sign in with Google'}
              />
            ) : spreadsheet ? (
              <button
                type="button"
                onClick={() => setIsWalkInOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Add Walk-In
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView('setup')}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                Connect Sheet
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="mx-auto max-w-[1200px] px-4 pt-4 sm:px-6">
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8">
        {needsAuth ? (
          /* Clean Google Sign-In Gate */
          <section className="mx-auto mt-6 max-w-3xl rounded-xl border border-slate-200 bg-white p-8 sm:p-10">
            <p className="text-xs font-medium text-blue-700">
              Google Sheets Check-In Desk
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 text-balance sm:text-4xl">
              Run your event door directly from a live Google Sheet
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              Sign in with Google to connect an existing attendee spreadsheet or spin up a ready-to-use event roster. Search guests instantaneously, record arrival timestamps with one click, and monitor live turnout across check-in desks.
            </p>

            {authError && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {authError}
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <GoogleSignInButton
                onClick={handleLogin}
                disabled={isLoggingIn || !authReady}
                label={
                  user
                    ? 'Reconnect Google Sheets'
                    : isLoggingIn
                      ? 'Signing in...'
                      : 'Sign in with Google'
                }
              />
              {user?.email && (
                <span className="text-xs text-slate-500">
                  Signed in as {user.email} · Permission needed to access Sheets
                </span>
              )}
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-200 pt-7 sm:grid-cols-3">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Instant Name Search
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Filter hundreds of guests in real time by name, company, email, or badge ID.
                </p>
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Arrival Timestamps
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Write exact local arrival timestamps and check-in statuses back to your Sheet row.
                </p>
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Live Attendance Totals
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Track registered count, checked-in percentage, remaining guests, and pass tiers.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            {/* Mobile view switcher (shown below header on small screens) */}
            <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 md:hidden">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => setActiveView(item.id)}
                  className={`min-h-[36px] flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                    activeView === item.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Contextual Workspace Toolbar when a Spreadsheet is connected */}
            {spreadsheet && activeView !== 'setup' && (
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 lg:flex-row lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h1 className="truncate font-display text-lg font-semibold text-slate-900">
                      {spreadsheet.title}
                    </h1>
                    <span aria-hidden="true" className="text-slate-300">
                      /
                    </span>
                    {spreadsheet.sheets.length > 1 ? (
                      <select
                        aria-label="Select worksheet tab"
                        value={activeSheetTab}
                        onChange={(e) =>
                          loadSheetTabData(spreadsheet, e.target.value, false)
                        }
                        className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-700 focus:outline-none"
                      >
                        {spreadsheet.sheets.map((tab) => (
                          <option key={tab.sheetId} value={tab.title}>
                            {tab.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-sm font-medium text-slate-600">
                        {activeSheetTab}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lastSyncedAt
                      ? `Last synced at ${lastSyncedAt}`
                      : 'Connected to Google Sheets'}
                    {user?.email ? ` · ${user.email}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={autoRefreshEnabled}
                      onChange={(e) => setAutoRefreshEnabled(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                    />
                    <span className="whitespace-nowrap">Auto-Sync (20s)</span>
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      loadSheetTabData(spreadsheet, activeSheetTab, true)
                    }
                    disabled={isLoadingSheet}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isLoadingSheet ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    Sync Now
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsColumnMapperOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Columns
                  </button>

                  <a
                    href={spreadsheet.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    Open Sheet
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            )}

            {sheetError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-700"
              >
                {sheetError}
              </div>
            )}

            {!spreadsheet || activeView === 'setup' ? (
              <SheetSetupView
                activeSpreadsheet={spreadsheet}
                activeTab={activeSheetTab}
                recentSheets={recentSheets}
                userEmail={user?.email ?? null}
                isConnecting={isLoadingSheet}
                connectionError={sheetError}
                onConnectSpreadsheet={connectSpreadsheet}
                onCreateEventSheet={handleRequestCreateSheet}
                onSelectTab={(tab) => {
                  if (spreadsheet) {
                    void loadSheetTabData(spreadsheet, tab, false);
                    setActiveView('kiosk');
                  }
                }}
                onRemoveRecent={(id) => setRecentSheets(removeRecentSheet(id))}
                onSignOut={handleSignOut}
              />
            ) : (
              <>
                <AttendanceMetrics
                  attendees={attendees}
                  isLoading={isLoadingSheet}
                />

                {activeView === 'kiosk' && (
                  <KioskView
                    attendees={attendees}
                    isLoading={isLoadingSheet}
                    canWriteCheckIn={canWriteCheckIn}
                    onCheckIn={handleRequestCheckIn}
                    onUndoCheckIn={handleRequestUndoCheckIn}
                    onOpenWalkIn={() => setIsWalkInOpen(true)}
                    onOpenColumnMapper={() => setIsColumnMapperOpen(true)}
                  />
                )}

                {activeView === 'roster' && (
                  <RosterTableView
                    attendees={attendees}
                    sheetTitle={spreadsheet.title}
                    canWriteCheckIn={canWriteCheckIn}
                    onCheckIn={handleRequestCheckIn}
                    onUndoCheckIn={handleRequestUndoCheckIn}
                  />
                )}

                {activeView === 'log' && (
                  <ActivityLogView attendees={attendees} />
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <ConfirmSheetActionModal
        mutation={pendingMutation}
        isExecuting={isExecutingMutation}
        error={mutationError}
        onConfirm={handleConfirmMutation}
        onCancel={() => {
          if (!isExecutingMutation) {
            setPendingMutation(null);
            setMutationError(null);
          }
        }}
      />

      <WalkInModal
        isOpen={isWalkInOpen}
        existingTicketTypes={existingTicketTypes}
        nextIdSuggestion={nextWalkInId}
        onClose={() => setIsWalkInOpen(false)}
        onSubmit={handleRequestWalkIn}
      />

      <ColumnMapperModal
        isOpen={isColumnMapperOpen}
        headers={headers}
        mapping={columnMapping}
        onClose={() => setIsColumnMapperOpen(false)}
        onApplyMapping={(nextMapping) => {
          setColumnMapping(nextMapping);
          showToast('Updated column mapping');
        }}
        onRequestAddCheckInColumns={handleRequestAddCheckInColumns}
      />
    </div>
  );
}
