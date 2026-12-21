// Excel import for the buyer rate portal.
//
// The template is built from the buyer's own sheet, so it always lists the cards that are on sale today,
// with their current prices. The buyer fills in "New rate" and uploads it. Nothing is sent from here:
// the parsed prices become unsaved drafts in the portal, so the buyer reviews them and saves as usual
// (including the server's approval hold for large rises).
//
// Template layout, sheet "Rates", one row per card:
//   A Brand | B Country | C Type | D Denomination | E Current rate (GHS) | F New rate (GHS) | G Rate ID
//   - Only "New rate" is filled in. Blank = leave as is. 0 = take the price down.
//   - Rows are matched on Rate ID; if that is missing or altered, on brand + country + type + denomination.
//
// The Excel libraries are loaded on demand so they never weigh down the portal itself.

import type { BuyerSheet, BuyerSheetItem } from './buyerService';

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 5000;
export const MAX_RATE = 100_000;
const RATES_SHEET = 'Rates';

const TYPE_LABELS: Record<string, string> = {
  physical: 'Physical',
  ecode: 'E-Code',
  ecode_image: 'E-Code (image)',
};

const HEADERS = {
  brand: 'Brand',
  country: 'Country',
  type: 'Type',
  denomination: 'Denomination',
  current: 'Current rate (GHS)',
  next: 'New rate (GHS)',
  id: 'Rate ID',
} as const;

export class ExcelImportError extends Error {}

let regionNames: Intl.DisplayNames | null = null;
function countryName(code: string | null): string {
  if (!code) return '';
  try {
    regionNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return regionNames.of(code === 'UK' ? 'GB' : code) ?? code;
  } catch {
    return code;
  }
}

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const typeKey = (v: unknown): string => {
  const t = norm(v).replace(/[^a-z]/g, '');
  if (t === 'physical') return 'physical';
  if (t === 'ecodeimage' || t === 'image' || t === 'ecodeimg') return 'ecode_image';
  if (t === 'ecode') return 'ecode';
  return t;
};

interface Row {
  brand: string;
  item: BuyerSheetItem;
}

const flatten = (sheet: BuyerSheet): Row[] =>
  sheet.data.flatMap((g) => g.items.map((item) => ({ brand: g.asset_name, item })));

const rowKey = (brand: string, country: string, type: string, denomination: string) =>
  [norm(brand), norm(country), typeKey(type), norm(denomination)].join('|');

export function templateFileName(): string {
  return `aqiran-rates-template-${new Date().toISOString().slice(0, 10)}.xlsx`;
}

/** The workbook the buyer fills in, pre-listed with every card and their current prices. */
export async function buildTemplate(sheet: BuyerSheet): Promise<Blob> {
  const { default: writeExcelFile } = await import('write-excel-file/universal-single-thread');

  const head = { fontWeight: 'bold' as const, backgroundColor: '#F5B400', textColor: '#141416' };
  const rows = flatten(sheet);

  const ratesData = [
    Object.values(HEADERS).map((value) => ({ value, ...head })),
    ...rows.map(({ brand, item }) => [
      { value: brand },
      { value: countryName(item.country_code) },
      { value: TYPE_LABELS[item.type ?? ''] ?? item.type ?? '' },
      { value: item.denomination ?? '' },
      item.my_rate != null ? { value: item.my_rate, format: '0.00##', textColor: '#6B7280' } : { value: '' },
      // The one cell to fill in, tinted so it stands out
      { backgroundColor: '#FFF4CC' },
      { value: item.rate_id, textColor: '#9CA3AF' },
    ]),
  ];

  const help = [
    [{ value: 'How to send your rates with Excel', fontWeight: 'bold' as const, fontSize: 14 }],
    [{ value: '' }],
    [{ value: '1. Type your price for each card in the yellow "New rate (GHS)" column, in cedis, like 12.50.' }],
    [{ value: '2. Leave the cell empty to keep the price as it is. Enter 0 to take a price down.' }],
    [{ value: '3. Do not change the Rate ID column or the order of the columns. You may delete rows you do not need.' }],
    [{ value: '4. Save as .xlsx, then upload it with "Import from Excel" on the buyer page.' }],
    [{ value: '5. Check the prices on the page, then press Save. Nothing goes live until you save.' }],
    [{ value: '' }],
    [{ value: `Prices stay valid for ${sheet.meta.quote_valid_hours} hours after you save. Very large rises are held for approval.` }],
  ];

  return writeExcelFile(
    [
      { sheet: RATES_SHEET, data: ratesData, columns: [{ width: 26 }, { width: 22 }, { width: 16 }, { width: 18 }, { width: 20 }, { width: 18 }, { width: 10 }], stickyRowsCount: 1 },
      { sheet: 'How to use', data: help, columns: [{ width: 110 }], showGridLines: false },
    ],
    {}
  ).toBlob();
}

export interface ImportIssue {
  row: number;
  label: string;
  reason?: string;
}

export interface ImportResult {
  /** rate_id → new draft value ("" takes the price down). Only rows that differ from the current price. */
  updates: Record<number, string>;
  changed: number;
  withdrawn: number;
  unchanged: number;
  blank: number;
  unknown: ImportIssue[];
  invalid: ImportIssue[];
  duplicates: ImportIssue[];
}

/** A price typed or pasted into a cell: 12.5, "12.50", "GH₵ 1,250.5". null when it is not a price. */
function parseRate(cell: unknown): number | null {
  if (typeof cell === 'number') return Number.isFinite(cell) ? cell : null;
  if (typeof cell !== 'string') return null;

  let text = cell.replace(/GH[S₵]|₵|\s/gi, '');
  if (text.includes(',')) {
    if (!/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) return null;
    text = text.replace(/,/g, '');
  }

  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}

const normalise = (v: string) => (v.trim() === '' || Number(v) === 0 ? '' : String(Number(v)));

export async function readRates(file: File, sheet: BuyerSheet): Promise<ImportResult> {
  if (!/\.xlsx$/i.test(file.name)) {
    throw new ExcelImportError(
      /\.xls$|\.csv$/i.test(file.name)
        ? 'Please save the file as an Excel Workbook (.xlsx) and try again.'
        : 'That is not an Excel (.xlsx) file.'
    );
  }
  if (file.size > MAX_FILE_BYTES) throw new ExcelImportError('That file is too large. Use the template as it is, without images.');

  const { default: readExcelFile } = await import('read-excel-file/universal-single-thread');

  let sheets: Array<{ sheet: string; data: unknown[][] }>;
  try {
    sheets = (await readExcelFile(file)) as typeof sheets;
  } catch {
    throw new ExcelImportError('We could not read that file. Make sure it is an .xlsx file and not password protected.');
  }

  const target = sheets.find((s) => norm(s.sheet) === norm(RATES_SHEET)) ?? sheets[0];
  const data = target?.data ?? [];
  if (data.length > MAX_ROWS + 1) throw new ExcelImportError(`That sheet has more than ${MAX_ROWS} rows.`);

  // Columns are found by their header, so extra or reordered columns do no harm
  const headerAt = data.findIndex((r) => r.some((c) => norm(c).startsWith('new rate')));
  if (headerAt === -1) {
    throw new ExcelImportError('This does not look like the template. Download it again and fill in the "New rate (GHS)" column.');
  }
  const names = data[headerAt].map((c) => norm(c).replace(/\(.*\)/, '').trim());
  const col = (name: string) => names.findIndex((n) => n === name);
  const at = { brand: col('brand'), country: col('country'), type: col('type'), denom: col('denomination'), next: col('new rate'), id: col('rate id') };

  const rows = flatten(sheet);
  const byId = new Map(rows.map((r) => [r.item.rate_id, r]));
  const byKey = new Map(rows.map((r) => [rowKey(r.brand, r.item.country_code ?? '', r.item.type ?? '', r.item.denomination ?? ''), r]));
  const byName = new Map(rows.map((r) => [rowKey(r.brand, countryName(r.item.country_code), r.item.type ?? '', r.item.denomination ?? ''), r]));

  const result: ImportResult = { updates: {}, changed: 0, withdrawn: 0, unchanged: 0, blank: 0, unknown: [], invalid: [], duplicates: [] };
  const seen = new Set<number>();

  data.slice(headerAt + 1).forEach((cells, i) => {
    const row = headerAt + i + 2; // the row number Excel shows
    const next = cells[at.next];
    const label = [cells[at.brand], cells[at.denom], cells[at.country]].filter((v) => v != null && v !== '').join(' · ') || `Row ${row}`;

    if (cells.every((c) => c == null || c === '')) return;
    if (next == null || String(next).trim() === '') {
      result.blank++;
      return;
    }

    const id = at.id >= 0 ? Number(cells[at.id]) : NaN;
    const match =
      byId.get(id) ??
      byName.get(rowKey(String(cells[at.brand] ?? ''), String(cells[at.country] ?? ''), String(cells[at.type] ?? ''), String(cells[at.denom] ?? ''))) ??
      byKey.get(rowKey(String(cells[at.brand] ?? ''), String(cells[at.country] ?? ''), String(cells[at.type] ?? ''), String(cells[at.denom] ?? '')));

    if (!match) {
      result.unknown.push({ row, label, reason: 'This card is not on today\'s list' });
      return;
    }

    const value = parseRate(next);
    if (value === null || value < 0 || value > MAX_RATE) {
      result.invalid.push({ row, label, reason: `"${String(next).slice(0, 20)}" is not a valid price` });
      return;
    }

    const rateId = match.item.rate_id;
    if (seen.has(rateId)) result.duplicates.push({ row, label, reason: 'Listed more than once, the last one is used' });
    seen.add(rateId);

    const draft = value > 0 ? String(Math.round(value * 10_000) / 10_000) : '';
    const current = match.item.my_rate != null ? String(match.item.my_rate) : '';

    if (normalise(draft) === normalise(current)) {
      delete result.updates[rateId];
    } else {
      result.updates[rateId] = draft;
    }
  });

  const ids = Object.keys(result.updates).map(Number);
  result.changed = ids.length;
  result.withdrawn = ids.filter((id) => result.updates[id] === '').length;
  result.unchanged = seen.size - ids.length;

  return result;
}
