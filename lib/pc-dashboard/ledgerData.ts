import { getGoogleSheetsClient, rowToObject } from '@/lib/sheets';

const COLLECTION_SPREADSHEET_ID = '1aouY4Y9J8haBehMHvmwRFNDhx4ugR2X0Ohrhnre7MXI';
const PAYABLE_SPREADSHEET_ID = '1z8d3C9GbwcXV4k4VCjLOUojHpLNjquUa8Fis0Wo7zro';

export async function fetchCollectionLedgerRows(): Promise<Record<string, unknown>[]> {
  const sheets = await getGoogleSheetsClient();
  const [mainResponse, followupResponse] = await Promise.all([
    sheets.spreadsheets.values.get({
      spreadsheetId: COLLECTION_SPREADSHEET_ID,
      range: 'Party Collection!A:Z',
    }),
    sheets.spreadsheets.values
      .get({
        spreadsheetId: COLLECTION_SPREADSHEET_ID,
        range: 'Collection Follow Up!A:Z',
      })
      .catch(() => ({ data: { values: [] as string[][] } })),
  ]);

  const mainRows = mainResponse.data.values;
  if (!mainRows?.length) return [];

  const followupRows = followupResponse.data.values || [];
  const mainHeaders = mainRows[0].map((h: string) => h.trim());

  let followupData: Record<string, unknown>[] = [];
  if (followupRows.length > 0) {
    const followupHeaders = followupRows[0].map((h: string) => h.trim());
    followupData = followupRows.slice(1).map((row) => rowToObject(followupHeaders, row));
  }

  return mainRows.slice(1).map((row) => {
    const obj = rowToObject(mainHeaders, row) as Record<string, unknown>;
    const cleanId = String(obj.Id || '')
      .trim()
      .replace(/^'/, '');
    const history = followupData.filter((h) => {
      const hId = String(h.collection_id || '')
        .trim()
        .replace(/^'/, '');
      return hId === cleanId;
    });
    obj['Follow Up'] = history;
    return obj;
  });
}

export async function fetchPayableLedgerRows(): Promise<Record<string, unknown>[]> {
  const sheets = await getGoogleSheetsClient();
  const [mainResponse, followupResponse] = await Promise.all([
    sheets.spreadsheets.values.get({
      spreadsheetId: PAYABLE_SPREADSHEET_ID,
      range: 'Amount Payable!A:Z',
    }),
    sheets.spreadsheets.values
      .get({
        spreadsheetId: PAYABLE_SPREADSHEET_ID,
        range: 'Payable Follow Up!A:Z',
      })
      .catch(() => ({ data: { values: [] as string[][] } })),
  ]);

  const mainRows = mainResponse.data.values;
  if (!mainRows?.length) return [];

  const followupRows = followupResponse.data.values || [];
  const mainHeaders = mainRows[0].map((h: string) => h.trim());

  let followupData: Record<string, unknown>[] = [];
  if (followupRows.length > 0) {
    const followupHeaders = followupRows[0].map((h: string) => h.trim());
    followupData = followupRows.slice(1).map((row) => rowToObject(followupHeaders, row));
  }

  return mainRows.slice(1).map((row) => {
    const obj = rowToObject(mainHeaders, row) as Record<string, unknown>;
    const cleanId = String(obj.Id || '')
      .trim()
      .replace(/^'/, '');
    const history = followupData.filter((h) => {
      const hId = String(h.Payable_id || '')
        .trim()
        .replace(/^'/, '');
      return hId === cleanId;
    });
    obj['Follow Up'] = history;
    return obj;
  });
}

export async function fetchCollectionDoer(): Promise<string> {
  try {
    const sheets = await getGoogleSheetsClient();
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: COLLECTION_SPREADSHEET_ID,
      range: 'Doer!A1',
    });
    return String(response.data.values?.[0]?.[0] || '');
  } catch {
    return '';
  }
}

export async function fetchPayableDoer(): Promise<string> {
  try {
    const sheets = await getGoogleSheetsClient();
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: PAYABLE_SPREADSHEET_ID,
      range: 'Doer!A1',
    });
    return String(response.data.values?.[0]?.[0] || '');
  } catch {
    return '';
  }
}