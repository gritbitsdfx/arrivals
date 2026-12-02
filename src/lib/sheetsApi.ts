import {
  AttendeeRecord,
  ColumnMapping,
  RecentSheetItem,
  SpreadsheetMetadata,
} from '../types/roster';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const RECENT_SHEETS_KEY = 'entrydesk_recent_sheets_v1';

export class SheetsApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
    this.code = code;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  // Raw spreadsheet ID check (alphanumeric, hyphens, underscores, typically 20+ chars)
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function columnIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function formatTabRange(tabTitle: string, range: string): string {
  const escaped = tabTitle.replace(/'/g, "''");
  return `'${escaped}'!${range}`;
}

export function formatCheckInTimestamp(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    let message = `Google Sheets request failed (${response.status})`;
    let code: string | undefined;
    try {
      const errorBody = await response.json();
      if (errorBody?.error?.message) {
        message = errorBody.error.message;
      }
      if (errorBody?.error?.status) {
        code = errorBody.error.status;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new SheetsApiError(message, response.status, code);
  }

  return response.json() as Promise<T>;
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const fields =
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,index,gridProperties)';
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(fields)}`;
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId: number;
        title: string;
        index: number;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(url, accessToken);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    url:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets: (data.sheets || [])
      .map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || 'Sheet1',
        index: s.properties?.index ?? 0,
        rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
        columnCount: s.properties?.gridProperties?.columnCount ?? 26,
      }))
      .sort((a, b) => a.index - b.index),
  };
}

export async function fetchSheetValues(
  spreadsheetId: string,
  tabTitle: string,
  accessToken: string
): Promise<{ headers: string[]; rows: string[][] }> {
  const range = formatTabRange(tabTitle, 'A1:ZZ2000');
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?majorDimension=ROWS`;
  const data = await sheetsFetch<{ values?: string[][] }>(url, accessToken);
  const values = data.values || [];
  if (values.length === 0) {
    return { headers: [], rows: [] };
  }
  const headers = values[0].map((h) => String(h ?? '').trim());
  const rows = values.slice(1).map((row) => row.map((cell) => String(cell ?? '').trim()));
  return { headers, rows };
}

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());

  const findIndex = (candidates: string[]): number | null => {
    for (const candidate of candidates) {
      const exact = normalized.findIndex((h) => h === candidate);
      if (exact !== -1) return exact;
    }
    for (const candidate of candidates) {
      const partial = normalized.findIndex((h) => h.includes(candidate));
      if (partial !== -1) return partial;
    }
    return null;
  };

  return {
    attendeeId: findIndex([
      'attendee id',
      'badge id',
      'registration id',
      'reg id',
      'ticket id',
      'id',
    ]),
    fullName: findIndex([
      'full name',
      'attendee name',
      'guest name',
      'name',
      'attendee',
      'guest',
    ]),
    firstName: findIndex(['first name', 'firstname', 'given name']),
    lastName: findIndex(['last name', 'lastname', 'surname', 'family name']),
    email: findIndex(['email address', 'email', 'e mail']),
    company: findIndex([
      'company',
      'company affiliation',
      'organization',
      'organisation',
      'org',
      'affiliation',
      'employer',
    ]),
    ticketType: findIndex([
      'ticket type',
      'pass type',
      'ticket',
      'pass',
      'tier',
      'badge type',
      'category',
      'registration type',
    ]),
    status: findIndex([
      'check in status',
      'checkin status',
      'status',
      'checked in',
      'arrival status',
      'attendance',
    ]),
    timestamp: findIndex([
      'check in timestamp',
      'checkin timestamp',
      'check in time',
      'checkin time',
      'timestamp',
      'arrived at',
      'arrival time',
      'checked in at',
    ]),
    notes: findIndex(['notes', 'note', 'comments', 'dietary', 'remarks']),
  };
}

export function parseAttendees(
  rows: string[][],
  mapping: ColumnMapping
): AttendeeRecord[] {
  const records: AttendeeRecord[] = [];

  rows.forEach((row, idx) => {
    const hasAnyValue = row.some((cell) => cell.trim() !== '');
    if (!hasAnyValue) return;

    const getCell = (colIdx: number | null): string =>
      colIdx !== null && colIdx >= 0 && colIdx < row.length ? row[colIdx].trim() : '';

    let fullName = getCell(mapping.fullName);
    if (!fullName && (mapping.firstName !== null || mapping.lastName !== null)) {
      const first = getCell(mapping.firstName);
      const last = getCell(mapping.lastName);
      fullName = `${first} ${last}`.trim();
    }
    if (!fullName) {
      // Fallback to first non-empty text cell if sheet lacks standard name header
      fullName = row.find((cell) => cell.trim() !== '') || `Row ${idx + 2}`;
    }

    const status = getCell(mapping.status);
    const timestamp = getCell(mapping.timestamp);
    const normalizedStatus = status.toLowerCase();
    const isCheckedIn =
      timestamp !== '' ||
      ['checked in', 'checked-in', 'arrived', 'present', 'yes', 'true', '1'].includes(
        normalizedStatus
      );

    records.push({
      rowNumber: idx + 2,
      attendeeId: getCell(mapping.attendeeId),
      fullName,
      email: getCell(mapping.email),
      company: getCell(mapping.company),
      ticketType: getCell(mapping.ticketType) || 'General',
      status: status || (isCheckedIn ? 'Checked In' : 'Expected'),
      timestamp,
      notes: getCell(mapping.notes),
      isCheckedIn,
      rawCells: row,
    });
  });

  return records;
}

export async function updateAttendeeCheckIn(params: {
  spreadsheetId: string;
  tabTitle: string;
  rowNumber: number;
  mapping: ColumnMapping;
  checkedIn: boolean;
  timestampValue: string;
  accessToken: string;
}): Promise<void> {
  const { spreadsheetId, tabTitle, rowNumber, mapping, checkedIn, timestampValue, accessToken } =
    params;

  const dataUpdates: Array<{ range: string; values: string[][] }> = [];

  if (mapping.status !== null) {
    const colLetter = columnIndexToLetter(mapping.status);
    dataUpdates.push({
      range: formatTabRange(tabTitle, `${colLetter}${rowNumber}`),
      values: [[checkedIn ? 'Checked In' : 'Expected']],
    });
  }

  if (mapping.timestamp !== null) {
    const colLetter = columnIndexToLetter(mapping.timestamp);
    dataUpdates.push({
      range: formatTabRange(tabTitle, `${colLetter}${rowNumber}`),
      values: [[checkedIn ? timestampValue : '']],
    });
  }

  if (dataUpdates.length === 0) {
    throw new SheetsApiError(
      'No Check-In Status or Check-In Timestamp column is mapped. Add or map a column first.',
      400
    );
  }

  const url = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`;
  await sheetsFetch(url, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: dataUpdates,
    }),
  });
}

export async function addMissingCheckInColumns(params: {
  spreadsheetId: string;
  tabTitle: string;
  currentHeaders: string[];
  accessToken: string;
}): Promise<{ newHeaders: string[]; statusIndex: number; timestampIndex: number }> {
  const { spreadsheetId, tabTitle, currentHeaders, accessToken } = params;
  const startIndex = currentHeaders.length;
  const startLetter = columnIndexToLetter(startIndex);
  const endLetter = columnIndexToLetter(startIndex + 1);
  const range = formatTabRange(tabTitle, `${startLetter}1:${endLetter}1`);

  const url = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
  await sheetsFetch(url, accessToken, {
    method: 'PUT',
    body: JSON.stringify({
      values: [['Check-In Status', 'Check-In Timestamp']],
    }),
  });

  return {
    newHeaders: [...currentHeaders, 'Check-In Status', 'Check-In Timestamp'],
    statusIndex: startIndex,
    timestampIndex: startIndex + 1,
  };
}

export async function appendWalkInAttendee(params: {
  spreadsheetId: string;
  tabTitle: string;
  headers: string[];
  mapping: ColumnMapping;
  attendee: {
    attendeeId: string;
    fullName: string;
    email: string;
    company: string;
    ticketType: string;
    notes: string;
    checkInNow: boolean;
    timestamp: string;
  };
  accessToken: string;
}): Promise<void> {
  const { spreadsheetId, tabTitle, headers, mapping, attendee, accessToken } = params;
  const rowLength = Math.max(headers.length, 1);
  const row = Array<string>(rowLength).fill('');

  if (mapping.attendeeId !== null) row[mapping.attendeeId] = attendee.attendeeId;
  if (mapping.fullName !== null) {
    row[mapping.fullName] = attendee.fullName;
  } else if (mapping.firstName !== null || mapping.lastName !== null) {
    const parts = attendee.fullName.trim().split(/\s+/);
    if (mapping.firstName !== null) row[mapping.firstName] = parts[0] || '';
    if (mapping.lastName !== null) row[mapping.lastName] = parts.slice(1).join(' ');
  } else {
    row[0] = attendee.fullName;
  }
  if (mapping.email !== null) row[mapping.email] = attendee.email;
  if (mapping.company !== null) row[mapping.company] = attendee.company;
  if (mapping.ticketType !== null) row[mapping.ticketType] = attendee.ticketType;
  if (mapping.status !== null) {
    row[mapping.status] = attendee.checkInNow ? 'Checked In' : 'Expected';
  }
  if (mapping.timestamp !== null) {
    row[mapping.timestamp] = attendee.checkInNow ? attendee.timestamp : '';
  }
  if (mapping.notes !== null) row[mapping.notes] = attendee.notes;

  const range = formatTabRange(tabTitle, 'A1');
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
  await sheetsFetch(url, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      values: [row],
    }),
  });
}

export async function createEventSpreadsheet(params: {
  title: string;
  includeSampleRoster: boolean;
  accessToken: string;
}): Promise<SpreadsheetMetadata> {
  const { title, includeSampleRoster, accessToken } = params;
  const tabTitle = 'Attendees';

  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId: number;
        title: string;
        index: number;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: tabTitle,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  const headers = [
    'Attendee ID',
    'Full Name',
    'Email',
    'Company',
    'Ticket Type',
    'Check-In Status',
    'Check-In Timestamp',
    'Notes',
  ];

  const now = new Date();
  const minsAgo = (m: number) =>
    formatCheckInTimestamp(new Date(now.getTime() - m * 60 * 1000));

  const sampleRows: string[][] = includeSampleRoster
    ? [
        ['REG-101', 'Maya Lin', 'maya.lin@northstarlabs.io', 'Northstar Labs', 'Speaker', 'Checked In', minsAgo(48), 'Keynote mic check complete'],
        ['REG-102', 'Julian Vance', 'j.vance@meridianvc.com', 'Meridian Capital', 'VIP', 'Checked In', minsAgo(36), 'VIP lounge access'],
        ['REG-103', 'Priya Nair', 'priya@latticeworks.co', 'LatticeWorks', 'General', 'Checked In', minsAgo(24), ''],
        ['REG-104', 'Thomas Lindqvist', 'thomas@nordicgrid.se', 'Nordic Grid', 'VIP', 'Checked In', minsAgo(15), 'Vegetarian lunch'],
        ['REG-105', 'Clara Morales', 'cmorales@vervecivic.org', 'Verve Civic', 'Press', 'Checked In', minsAgo(6), 'Press credentials issued'],
        ['REG-106', 'Devon Brooks', 'devon.brooks@kestrel.ai', 'Kestrel Systems', 'General', 'Expected', '', ''],
        ['REG-107', 'Hannah Sato', 'hsato@pacificdesign.jp', 'Pacific Design', 'Speaker', 'Expected', '', 'Panel B at 11:30'],
        ['REG-108', 'Mateo Silva', 'mateo@solarisenergy.com', 'Solaris Energy', 'General', 'Expected', '', ''],
        ['REG-109', 'Nadia Al-Mansoor', 'nadia@crescentbio.com', 'Crescent Bio', 'VIP', 'Expected', '', ''],
        ['REG-110', 'Owen Gallagher', 'owen@harborfreight.io', 'Harbor Systems', 'General', 'Expected', '', ''],
        ['REG-111', 'Sofia Rossi', 's.rossi@atelierforma.it', 'Atelier Forma', 'General', 'Expected', '', 'Gluten-free meal'],
        ['REG-112', 'Marcus Thorne', 'mthorne@ironwoodsec.com', 'Ironwood Security', 'General', 'Expected', '', ''],
        ['REG-113', 'Aisha Diallo', 'aisha@terrafund.org', 'Terra Fund', 'Speaker', 'Expected', '', ''],
        ['REG-114', 'Lucas Weber', 'l.weber@rheinmetall-tech.de', 'Rhein Tech', 'General', 'Expected', '', ''],
        ['REG-115', 'Rachel Kim', 'rkim@aperturemedia.co', 'Aperture Media', 'Press', 'Expected', '', 'Camera crew'],
        ['REG-116', 'Samuel Okafor', 's.okafor@lagosventures.ng', 'Lagos Ventures', 'VIP', 'Expected', '', ''],
        ['REG-117', 'Elena Petrov', 'elena@balticcloud.ee', 'Baltic Cloud', 'General', 'Expected', '', ''],
        ['REG-118', 'Benjamin Hayes', 'bhayes@civicworks.us', 'CivicWorks', 'General', 'Expected', '', ''],
      ]
    : [];

  const range = formatTabRange(tabTitle, 'A1');
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(created.spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [headers, ...sampleRows],
      }),
    }
  );

  // Format header row cleanly
  const firstSheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(created.spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId: firstSheetId,
                startRowIndex: 0,
                endRowIndex: 1,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.06, green: 0.09, blue: 0.16 },
                  textFormat: {
                    foregroundColor: { red: 1, green: 1, blue: 1 },
                    bold: true,
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
          {
            autoResizeDimensions: {
              dimensions: {
                sheetId: firstSheetId,
                dimension: 'COLUMNS',
                startIndex: 0,
                endIndex: headers.length,
              },
            },
          },
        ],
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    url:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheets: (created.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || tabTitle,
      index: s.properties?.index ?? 0,
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export function getRecentSheets(): RecentSheetItem[] {
  try {
    const raw = localStorage.getItem(RECENT_SHEETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentSheet(item: RecentSheetItem): RecentSheetItem[] {
  const existing = getRecentSheets().filter(
    (s) => s.spreadsheetId !== item.spreadsheetId
  );
  const next = [item, ...existing].slice(0, 6);
  try {
    localStorage.setItem(RECENT_SHEETS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota issues
  }
  return next;
}

export function removeRecentSheet(spreadsheetId: string): RecentSheetItem[] {
  const next = getRecentSheets().filter((s) => s.spreadsheetId !== spreadsheetId);
  try {
    localStorage.setItem(RECENT_SHEETS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
