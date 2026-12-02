export interface SheetTab {
  sheetId: number;
  title: string;
  index: number;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  url: string;
  sheets: SheetTab[];
}

export interface ColumnMapping {
  attendeeId: number | null;
  fullName: number | null;
  firstName: number | null;
  lastName: number | null;
  email: number | null;
  company: number | null;
  ticketType: number | null;
  status: number | null;
  timestamp: number | null;
  notes: number | null;
}

export interface AttendeeRecord {
  rowNumber: number; // 1-based sheet row (headers are row 1, first attendee is row 2)
  attendeeId: string;
  fullName: string;
  email: string;
  company: string;
  ticketType: string;
  status: string;
  timestamp: string;
  notes: string;
  isCheckedIn: boolean;
  rawCells: string[];
}

export interface RecentSheetItem {
  spreadsheetId: string;
  title: string;
  sheetTitle: string;
  lastOpenedAt: string;
}

export interface PendingMutation {
  id: string;
  kind: 'check_in' | 'undo_check_in' | 'add_walk_in' | 'create_sheet' | 'add_columns';
  title: string;
  description: string;
  targetSummary: string;
  confirmLabel: string;
  isDestructive?: boolean;
  execute: () => Promise<void>;
}
