// Excel import for the buyer rate portal.
//
// The template is built from the buyer's own sheet, so it always lists the cards that are on sale today,
// with their current prices. The buyer fills in "New rate" and uploads it. Nothing is sent from here:
// the parsed prices become unsaved drafts in the portal, so the buyer reviews them and saves as usual
// (including the server's approval hold for large rises).
//
// Template layout, sheet "Rates", one row per card:
//   A Brand | B Country | C Type | D Denomination | E Current rate (GHS) | F New rate (GHS)
//   - Only "New rate" is filled in. Blank = leave as is. 0 = take the price down.
//   - Rows are matched on brand + country + type + denomination (older files that carry a Rate ID column still match on it).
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
// Brand colours, and the soft tints used to tell brands, countries and denominations apart.
// Keep these identical to the admin template (dritunes-admin app/Services/BuyerRateExcel.php).
const INK = '#141416';
const GOLD = '#F5B400';
const BRAND_TINTS = ['#FDE7D3', '#DDEBFA', '#DDF2E3', '#F3E1F4', '#E8E6FA', '#FBE0E4', '#E0F1F2', '#EFEAD9'];
const COUNTRY_TINTS = ['#DCE9F9', '#FFE9C7', '#E2F3DA', '#F7DDEB', '#DDF0EE', '#EAE3F7', '#FDE5DB', '#E6EBD3'];
const DENOMINATION_TINTS = ['#F1F1F4', '#FFF0E0', '#E9F6FF', '#F0FFE9', '#FFEFF6', '#EFF0FF', '#FFFBE0', '#E8FFF8'];
const TYPE_TINTS: Record<string, string> = { physical: '#D6ECFB', ecode: '#E6DEFB', ecode_image: '#D3F1EB' };
const HEADER_ROW = 6; // the banner takes the rows above it

/** Each distinct value takes the next tint in the palette, so repeats share a colour. */
function tinter(palette: string[]) {
  const seen = new Map<string, number>();
  return (value: string) => {
    const key = value.toLowerCase();
    if (!seen.has(key)) seen.set(key, seen.size);
    return palette[(seen.get(key) as number) % palette.length];
  };
}

/** The logo for the banner. If it cannot be fetched the template is still built, just without it. */
async function loadLogo() {
  try {
    const res = await fetch('/logo/aqiran-xchange-full-logo-on-dark.png');
    if (!res.ok) return null;
    return {
      content: await res.blob(),
      contentType: 'image/png',
      width: 200,
      height: 66,
      dpi: 96,
      anchor: { row: 1, column: 1 },
      offsetX: 14,
      offsetY: 10,
      title: 'Aqiran Xchange',
    };
  } catch {
    return null;
  }
}

export async function buildTemplate(sheet: BuyerSheet, buyerName = ''): Promise<Blob> {
  const { default: writeExcelFile } = await import('write-excel-file/universal-single-thread');

  const rows = flatten(sheet);
  const columnsCount = Object.keys(HEADERS).length;
  const brandTint = tinter(BRAND_TINTS);
  const countryTint = tinter(COUNTRY_TINTS);
  const denominationTint = tinter(DENOMINATION_TINTS);
  const border = { bottomBorderColor: '#FFFFFF', bottomBorderStyle: 'thin' as const };

  // Banner: the logo on an ink band at the left, what the sheet is and who it is for at the right
  const ink = { backgroundColor: INK, alignVertical: 'center' as const };
  const right = { ...ink, columnSpan: 3, align: 'right' as const };
  const blank = (height: number) => [{ ...ink, height }, { ...ink }, { ...ink }];
  const generated = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const banner = [
    [...blank(32), { value: 'BUYER RATE SHEET', ...right, textColor: GOLD, fontWeight: 'bold' as const, fontSize: 18 }],
    [...blank(26), { value: buyerName, ...right, textColor: '#FFFFFF', fontWeight: 'bold' as const, fontSize: 13 }],
    [...blank(24), { value: `Generated ${generated}`, ...right, textColor: '#C9C9CF', fontSize: 10 }],
    [{ value: '', backgroundColor: GOLD, columnSpan: columnsCount, height: 5 }],
    [
      {
        value: `Prices in cedis (GHS), valid ${sheet.meta.quote_valid_hours} hours after saving. Fill in only the yellow "New rate" column: leave a cell empty to keep that price, enter 0 to take it down. You can keep just the rows you want to change.`,
        columnSpan: columnsCount,
        backgroundColor: '#FFF8E1',
        textColor: '#6B5200',
        fontSize: 10,
        wrap: true,
        alignVertical: 'center' as const,
        height: 36,
      },
    ],
  ];

  const logo = await loadLogo();

  const head = { fontWeight: 'bold' as const, backgroundColor: GOLD, textColor: INK, alignVertical: 'center' as const, height: 24 };
  let previousBrand: string | null = null;

  const ratesData = [
    ...banner,
    Object.values(HEADERS).map((value) => ({ value, ...head })),
    ...rows.map(({ brand, item }) => {
      const country = countryName(item.country_code);
      const newBrand = previousBrand !== null && previousBrand !== brand;
      previousBrand = brand;
      // A gold rule where a new brand starts
      const rule = newBrand ? { topBorderColor: GOLD, topBorderStyle: 'medium' as const } : {};
      const base = { ...border, ...rule, textColor: INK, alignVertical: 'center' as const };

      return [
        { value: brand, ...base, fontWeight: 'bold' as const, backgroundColor: brandTint(brand) },
        { value: country, ...base, backgroundColor: countryTint(country) },
        { value: TYPE_LABELS[item.type ?? ''] ?? item.type ?? '', ...base, backgroundColor: TYPE_TINTS[item.type ?? ''] ?? '#F1F1F4' },
        { value: item.denomination ?? '', ...base, backgroundColor: denominationTint(item.denomination ?? '') },
        item.my_rate != null
          ? { value: item.my_rate, ...base, format: '0.00##', textColor: '#6B7280' }
          : { value: '', ...base },
        // The one cell to fill in, tinted and outlined so it stands out
        { ...base, backgroundColor: '#FFF4CC', fontWeight: 'bold' as const },
      ];
    }),
  ];

  const step = { fontWeight: 'bold' as const, textColor: '#8F6800' };
  const key = (label: string, color: string, text: string) => [
    { value: label, backgroundColor: color, fontWeight: 'bold' as const, textColor: INK },
    { value: text },
  ];
  const help = [
    [{ value: 'AQIRAN XCHANGE', backgroundColor: INK, textColor: GOLD, fontWeight: 'bold' as const, fontSize: 16, height: 30, alignVertical: 'center' as const }, { value: '', backgroundColor: INK }],
    [{ value: 'How to send rates with Excel', backgroundColor: INK, textColor: '#FFFFFF', fontWeight: 'bold' as const, fontSize: 12 }, { value: '', backgroundColor: INK }],
    [{ value: '', backgroundColor: GOLD, height: 4 }, { value: '', backgroundColor: GOLD }],
    [{ value: '' }, { value: '' }],
    [{ value: 'Step 1', ...step }, { value: 'Type the price for each card in the yellow "New rate (GHS)" column, in cedis, like 12.50.' }],
    [{ value: 'Step 2', ...step }, { value: 'Leave a cell empty to keep that price as it is. Enter 0 to take a price down.' }],
    [{ value: 'Step 3', ...step }, { value: 'Do not change the Brand, Country, Type or Denomination cells: they are how each row is matched to a card. You may delete rows you do not need.' }],
    [{ value: 'Step 4', ...step }, { value: 'Save as .xlsx and upload it with "Import from Excel".' }],
    [{ value: 'Step 5', ...step }, { value: 'Check the prices on the page, then press Save. Nothing goes live until you save.' }],
    [{ value: '' }, { value: '' }],
    [{ value: 'Valid for', ...step }, { value: `${sheet.meta.quote_valid_hours} hours after saving. Very large rises are held for approval.` }],
    [{ value: '' }, { value: '' }],
    [{ value: 'Colour key', fontWeight: 'bold' as const, fontSize: 12 }, { value: '' }],
    key('Brand', BRAND_TINTS[0], 'Each brand has its own colour, with a gold line where a new brand starts.'),
    key('Country', COUNTRY_TINTS[0], 'Each country has its own colour.'),
    key('Type: Physical', TYPE_TINTS.physical, 'Physical cards (blue).'),
    key('Type: E-Code', TYPE_TINTS.ecode, 'E-Codes typed in (violet).'),
    key('Type: E-Code (image)', TYPE_TINTS.ecode_image, 'E-Codes sent as a screenshot (teal).'),
    key('Denomination', DENOMINATION_TINTS[1], 'Each denomination has its own colour.'),
    key('New rate', '#FFF4CC', 'The yellow column is the only one you fill in.'),
  ];

  return writeExcelFile(
    [
      {
        sheet: RATES_SHEET,
        data: ratesData,
        columns: [{ width: 26 }, { width: 22 }, { width: 16 }, { width: 18 }, { width: 20 }, { width: 18 }],
        stickyRowsCount: HEADER_ROW,
        ...(logo ? { images: [logo] } : {}),
        showGridLines: false,
      },
      { sheet: 'How to use', data: help, columns: [{ width: 24 }, { width: 100 }], showGridLines: false },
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
