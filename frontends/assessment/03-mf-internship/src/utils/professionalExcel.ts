import ExcelJS from 'exceljs';
import JSZip from 'jszip';

export type CellValue = string | number | Date | null | undefined;

export type ColumnKind = 'text' | 'int' | 'decimal' | 'percent' | 'date' | 'datetime' | 'formula';

export type ProColumn = {
  header: string;
  key: string;
  kind?: ColumnKind;
  /** مقدار درصد اگر `points` باشد بین ۰ تا ۱۰۰ است و قبل از ذخیره بر ۱۰۰ تقسیم می‌شود. */
  percentScale?: 'ratio' | 'points';
  formula?: (excelRow: number) => string;
  /** برای سلول فرمول؛ اگر خالی باشد درصد `0.0%` است. */
  numFmt?: string;
  width?: number;
};

export type ProSheet = {
  name: string;
  title: string;
  columns: ProColumn[];
  rows: Array<Record<string, CellValue>>;
  /** نوع سلول مقدار، وقتی یک ستون انواع مختلف دارد (مثلاً شاخص / مقدار). */
  rowKinds?: Array<Partial<Record<string, ColumnKind>>>;
  /** قالب عدد برای سلول فرمول، وقتی ردیف‌ها قالب یکسان ندارند. */
  rowNumFmts?: Array<Partial<Record<string, string>>>;
  /** پیش‌فرض روشن است. برگهٔ فرمول و فیلتر باید خاموش باشد تا با فهرست کشویی قاطی نشود. */
  autoFilter?: boolean;
  hidden?: boolean;
  validations?: Array<{ cell: string; formula: string }>;
  showGrid?: boolean;
  /** سطح گروه‌بندی اکسل برای هر ردیف داده (۰ = والد، ۱ و ۲ = فرزند). */
  rowOutlineLevels?: number[];
  definedNames?: Array<{ name: string; formula: string }>;
};

export type ProChart = {
  anchorSheet: string;
  title: string;
  kind: 'col' | 'bar' | 'line' | 'pie';
  dataSheet: string;
  categoryKey: string;
  series: Array<{ key: string; title?: string }>;
  maxRows?: number;
  /** صفرمبنا، مطابق لنگر نمودار اکسل */
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
};

export type ProWorkbook = {
  title: string;
  sheets: ProSheet[];
  charts: ProChart[];
};

const FONT = 'Tahoma';
const HEADER_FILL = 'FF0B3D2E';
const TITLE_FILL = 'FFE7F5EE';
const ZEBRA = 'FFF3FAF6';
const BORDER = 'FFD5E0DA';
const PALETTE = ['107C41', '1D4ED8', 'DC2626', 'D97706', '7C3AED', '0F766E', '0369A1', 'BE185D'];

const INVALID_SHEET = /[\\/?*[\]:]/g;
export const CHART_SHEET = 'نمودارها';

export function excelColLetter(n: number): string {
  let s = '';
  let x = n;
  while (x > 0) {
    const m = (x - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

function safeSheetName(raw: string, used: Set<string>): string {
  let name = raw.replace(INVALID_SHEET, ' ').replace(/\s+/g, ' ').trim() || 'برگه';
  if (name.length > 31) name = name.slice(0, 31).trim();
  let candidate = name;
  let i = 2;
  while (used.has(candidate)) {
    const suffix = ` ${i}`;
    candidate = `${name.slice(0, Math.max(1, 31 - suffix.length)).trim()}${suffix}`;
    i += 1;
  }
  used.add(candidate);
  return candidate;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function quoteSheet(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function inferKind(value: CellValue): ColumnKind {
  if (value instanceof Date) return 'datetime';
  if (typeof value === 'number' && Number.isFinite(value)) return Number.isInteger(value) ? 'int' : 'decimal';
  return 'text';
}

function applyCell(
  cell: ExcelJS.Cell,
  value: CellValue,
  kind: ColumnKind,
  column: ProColumn,
  excelRow: number,
  numFmt?: string,
) {
  const align = (horizontal: 'right' | 'center') => {
    cell.alignment = { horizontal, vertical: 'middle', wrapText: true, readingOrder: 'rtl' };
  };
  cell.font = { name: FONT, size: 11, color: { argb: 'FF1F2937' } };
  cell.border = {
    top: { style: 'thin', color: { argb: BORDER } },
    left: { style: 'thin', color: { argb: BORDER } },
    bottom: { style: 'thin', color: { argb: BORDER } },
    right: { style: 'thin', color: { argb: BORDER } },
  };

  if (kind === 'formula' && column.formula) {
    const result = typeof value === 'number' && Number.isFinite(value) ? value : 0;
    cell.value = { formula: column.formula(excelRow), result };
    cell.numFmt = numFmt ?? column.numFmt ?? '0.0%';
    align('center');
    return;
  }

  if (value == null || value === '') {
    cell.value = null;
    align(kind === 'text' ? 'right' : 'center');
    return;
  }

  if (kind === 'text') {
    cell.value = String(value);
    cell.numFmt = '@';
    align('right');
    return;
  }

  if (kind === 'percent') {
    const n = typeof value === 'number' ? value : Number(value);
    const scale = column.percentScale ?? 'points';
    cell.value = Number.isFinite(n) ? (scale === 'points' ? n / 100 : n) : null;
    cell.numFmt = '0.0%';
    align('center');
    return;
  }

  if (kind === 'int' || kind === 'decimal') {
    const n = typeof value === 'number' ? value : Number(value);
    cell.value = Number.isFinite(n) ? n : null;
    cell.numFmt = kind === 'int' ? '#,##0' : '#,##0.00';
    align('center');
    return;
  }

  if (kind === 'date' || kind === 'datetime') {
    const d = value instanceof Date ? value : new Date(String(value));
    if (!Number.isNaN(d.getTime())) {
      cell.value = d;
      cell.numFmt = kind === 'date' ? 'yyyy-mm-dd' : 'yyyy-mm-dd hh:mm';
      align('center');
      return;
    }
    cell.value = String(value);
    align('right');
  }
}

type ResolvedChart = {
  anchorSheet: string;
  title: string;
  kind: ProChart['kind'];
  categories: string[];
  catFormula: string;
  series: Array<{ name: string; nameFormula: string; values: number[]; valFormula: string; color: string }>;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
};

function resolveCharts(sheets: Array<ProSheet & { effectiveName: string }>, charts: ProChart[]): ResolvedChart[] {
  const byRequest = new Map(sheets.map((s) => [s.name, s]));
  const resolved: ResolvedChart[] = [];
  for (const chart of charts) {
    const sheet = byRequest.get(chart.dataSheet);
    const anchor = byRequest.get(chart.anchorSheet);
    if (!sheet || !anchor || sheet.rows.length === 0) continue;
    const catIndex = sheet.columns.findIndex((c) => c.key === chart.categoryKey);
    if (catIndex < 0) continue;
    const limit = Math.min(sheet.rows.length, chart.maxRows ?? sheet.rows.length);
    if (limit <= 0) continue;
    const headerRow = 2;
    const firstData = 3;
    const lastData = 2 + limit;
    const catLetter = excelColLetter(catIndex + 1);
    const quoted = quoteSheet(sheet.effectiveName);
    const categories = sheet.rows.slice(0, limit).map((row) => String(row[chart.categoryKey] ?? ''));
    const series = chart.series.flatMap((spec, seriesIndex) => {
      const colIndex = sheet.columns.findIndex((c) => c.key === spec.key);
      if (colIndex < 0) return [];
      const letter = excelColLetter(colIndex + 1);
      const values = sheet.rows.slice(0, limit).map((row) => {
        const raw = row[spec.key];
        const n = typeof raw === 'number' ? raw : Number(raw);
        return Number.isFinite(n) ? n : 0;
      });
      return [
        {
          name: spec.title || sheet.columns[colIndex]?.header || spec.key,
          nameFormula: `${quoted}!$${letter}$${headerRow}`,
          values,
          valFormula: `${quoted}!$${letter}$${firstData}:$${letter}$${lastData}`,
          color: PALETTE[seriesIndex % PALETTE.length] ?? '107C41',
        },
      ];
    });
    if (!series.length) continue;
    resolved.push({
      anchorSheet: anchor.effectiveName,
      title: chart.title,
      kind: chart.kind,
      categories,
      catFormula: `${quoted}!$${catLetter}$${firstData}:$${catLetter}$${lastData}`,
      series,
      fromCol: chart.fromCol,
      fromRow: chart.fromRow,
      toCol: chart.toCol,
      toRow: chart.toRow,
    });
  }
  return resolved;
}

function strCache(values: string[]): string {
  const pts = values
    .map((v, i) => `<c:pt idx="${i}"><c:v>${xmlEscape(v)}</c:v></c:pt>`)
    .join('');
  return `<c:strCache><c:ptCount val="${values.length}"/>${pts}</c:strCache>`;
}

function numCache(values: number[]): string {
  const pts = values
    .map((v, i) => `<c:pt idx="${i}"><c:v>${Number.isFinite(v) ? v : 0}</c:v></c:pt>`)
    .join('');
  return `<c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${values.length}"/>${pts}</c:numCache>`;
}

function seriesXml(chart: ResolvedChart, ser: ResolvedChart['series'][number], index: number): string {
  const piePoints =
    chart.kind === 'pie'
      ? chart.categories
          .map(
            (_, i) =>
              `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr><a:solidFill><a:srgbClr val="${PALETTE[i % PALETTE.length]}"/></a:solidFill></c:spPr></c:dPt>`,
          )
          .join('')
      : '';
  const fill =
    chart.kind === 'pie'
      ? ''
      : `<c:spPr><a:solidFill><a:srgbClr val="${ser.color}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="${ser.color}"/></a:solidFill></a:ln></c:spPr>`;
  const marker =
    chart.kind === 'line'
      ? `<c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr><a:solidFill><a:srgbClr val="${ser.color}"/></a:solidFill></c:spPr></c:marker>`
      : '';
  return `<c:ser>
    <c:idx val="${index}"/>
    <c:order val="${index}"/>
    <c:tx><c:strRef><c:f>${xmlEscape(ser.nameFormula)}</c:f>${strCache([ser.name])}</c:strRef></c:tx>
    ${piePoints}
    ${fill}
    ${marker}
    <c:cat><c:strRef><c:f>${xmlEscape(chart.catFormula)}</c:f>${strCache(chart.categories)}</c:strRef></c:cat>
    <c:val><c:numRef><c:f>${xmlEscape(ser.valFormula)}</c:f>${numCache(ser.values)}</c:numRef></c:val>
  </c:ser>`;
}

function axisXml(): string {
  return `<c:catAx>
    <c:axId val="10"/>
    <c:scaling><c:orientation val="minMax"/></c:scaling>
    <c:delete val="0"/>
    <c:axPos val="b"/>
    <c:majorTickMark val="out"/>
    <c:minorTickMark val="none"/>
    <c:tickLblPos val="nextTo"/>
    <c:crossAx val="20"/>
    <c:crosses val="autoZero"/>
    <c:auto val="1"/>
    <c:lblAlgn val="ctr"/>
    <c:lblOffset val="100"/>
    <c:txPr><a:bodyPr rtl="1" rot="-2700000"/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900" lang="fa-IR"><a:latin typeface="${FONT}"/><a:cs typeface="${FONT}"/></a:defRPr></a:pPr><a:endParaRPr lang="fa-IR"/></a:p></c:txPr>
  </c:catAx>
  <c:valAx>
    <c:axId val="20"/>
    <c:scaling><c:orientation val="minMax"/></c:scaling>
    <c:delete val="0"/>
    <c:axPos val="l"/>
    <c:majorGridlines/>
    <c:numFmt formatCode="General" sourceLinked="1"/>
    <c:majorTickMark val="out"/>
    <c:minorTickMark val="none"/>
    <c:tickLblPos val="nextTo"/>
    <c:crossAx val="10"/>
    <c:crosses val="autoZero"/>
    <c:crossBetween val="between"/>
    <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900" lang="fa-IR"><a:latin typeface="${FONT}"/><a:cs typeface="${FONT}"/></a:defRPr></a:pPr><a:endParaRPr lang="fa-IR"/></a:p></c:txPr>
  </c:valAx>`;
}

function chartXml(chart: ResolvedChart): string {
  const series = chart.series.map((ser, i) => seriesXml(chart, ser, i)).join('');
  let plot = '';
  if (chart.kind === 'pie') {
    plot = `<c:pieChart><c:varyColors val="1"/>${series}<c:firstSliceAng val="0"/></c:pieChart>`;
  } else if (chart.kind === 'line') {
    plot = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${series}<c:marker val="1"/><c:smooth val="0"/><c:axId val="10"/><c:axId val="20"/></c:lineChart>${axisXml()}`;
  } else {
    const dir = chart.kind === 'bar' ? 'bar' : 'col';
    plot = `<c:barChart><c:barDir val="${dir}"/><c:grouping val="clustered"/><c:varyColors val="0"/>${series}<c:gapWidth val="80"/><c:overlap val="0"/><c:axId val="10"/><c:axId val="20"/></c:barChart>${axisXml()}`;
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:chart>
    <c:title>
      <c:tx><c:rich><a:bodyPr rtl="1" anchor="ctr"/><a:lstStyle/><a:p><a:pPr algn="r"><a:defRPr sz="1200" b="1" lang="fa-IR"><a:latin typeface="${FONT}"/><a:cs typeface="${FONT}"/></a:defRPr></a:pPr><a:r><a:rPr lang="fa-IR" sz="1200" b="1"><a:latin typeface="${FONT}"/><a:cs typeface="${FONT}"/></a:rPr><a:t>${xmlEscape(chart.title)}</a:t></a:r></a:p></c:rich></c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea><c:layout/>${plot}</c:plotArea>
    <c:legend><c:legendPos val="b"/><c:overlay val="0"/><c:txPr><a:bodyPr rtl="1"/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900" lang="fa-IR"><a:latin typeface="${FONT}"/><a:cs typeface="${FONT}"/></a:defRPr></a:pPr><a:endParaRPr lang="fa-IR"/></a:p></c:txPr></c:legend>
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
</c:chartSpace>`;
}

function drawingXml(charts: Array<{ chart: ResolvedChart; relId: string; id: number }>): string {
  const anchors = charts
    .map(
      ({ chart, relId, id }) => `<xdr:twoCellAnchor>
  <xdr:from><xdr:col>${chart.fromCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${chart.fromRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
  <xdr:to><xdr:col>${chart.toCol}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${chart.toRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
  <xdr:graphicFrame macro="">
    <xdr:nvGraphicFramePr><xdr:cNvPr id="${id}" name="Chart ${id}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
    <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${relId}"/></a:graphicData></a:graphic>
  </xdr:graphicFrame>
  <xdr:clientData/>
</xdr:twoCellAnchor>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">${anchors}</xdr:wsDr>`;
}

function attr(tag: string, name: string): string | undefined {
  return new RegExp(`${name}="([^"]*)"`).exec(tag)?.[1];
}

async function injectCharts(buffer: ArrayBuffer | Uint8Array, charts: ResolvedChart[]): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(buffer);
  const workbookXml = await zip.file('xl/workbook.xml')?.async('string');
  const relsXml = await zip.file('xl/_rels/workbook.xml.rels')?.async('string');
  if (!workbookXml || !relsXml) return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  let nextWorkbook = workbookXml;
  if (nextWorkbook.includes('<workbookView')) {
    nextWorkbook = nextWorkbook.replace(/<workbookView\b([^>]*?)(\/?)>/g, (full, attrs: string, slash: string) =>
      attrs.includes('rightToLeft') ? full : `<workbookView${attrs} rightToLeft="1"${slash}>`,
    );
  } else if (nextWorkbook.includes('<sheets')) {
    nextWorkbook = nextWorkbook.replace(
      '<sheets>',
      '<bookViews><workbookView rightToLeft="1" activeTab="0" firstSheet="0"/></bookViews><sheets>',
    );
  }
  zip.file('xl/workbook.xml', nextWorkbook);

  const sheetFiles = Object.keys(zip.files).filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  for (const path of sheetFiles) {
    const xml = await zip.file(path)?.async('string');
    if (!xml) continue;
    zip.file(
      path,
      xml.replace(/<sheetView\b([^>]*?)(\/?)>/g, (full, attrs: string, slash: string) =>
        attrs.includes('rightToLeft') ? full : `<sheetView${attrs} rightToLeft="1"${slash}>`,
      ),
    );
  }

  if (!charts.length) {
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  const relTarget = new Map<string, string>();
  for (const m of relsXml.matchAll(/<Relationship\b([^>]*)\/>/g)) {
    const id = attr(m[1] ?? '', 'Id');
    const target = attr(m[1] ?? '', 'Target');
    const type = attr(m[1] ?? '', 'Type');
    if (id && target && type?.endsWith('/worksheet')) relTarget.set(id, target.replace(/^\//, ''));
  }
  const sheetPathByName = new Map<string, string>();
  for (const m of nextWorkbook.matchAll(/<sheet\b([^>]*)\/>/g)) {
    const name = attr(m[1] ?? '', 'name');
    const rid = attr(m[1] ?? '', 'r:id');
    const target = rid ? relTarget.get(rid) : undefined;
    if (name && target) sheetPathByName.set(xmlUnescape(name), `xl/${target.replace(/^xl\//, '')}`);
  }

  const grouped = new Map<string, ResolvedChart[]>();
  for (const chart of charts) {
    const list = grouped.get(chart.anchorSheet) ?? [];
    list.push(chart);
    grouped.set(chart.anchorSheet, list);
  }

  let chartSeq = 1;
  let drawingSeq = 1;
  let graphicId = 2;
  const contentTypes = (await zip.file('[Content_Types].xml')?.async('string')) ?? '';
  const overrides: string[] = [];

  for (const [sheetName, sheetCharts] of grouped) {
    const sheetPath = sheetPathByName.get(sheetName);
    if (!sheetPath) continue;
    const drawingName = `drawing${drawingSeq}.xml`;
    drawingSeq += 1;
    const drawingRels: string[] = [];
    const placed: Array<{ chart: ResolvedChart; relId: string; id: number }> = [];
    sheetCharts.forEach((chart, index) => {
      const relId = `rId${index + 1}`;
      const chartName = `chart${chartSeq}.xml`;
      chartSeq += 1;
      zip.file(`xl/charts/${chartName}`, chartXml(chart));
      overrides.push(
        `<Override PartName="/xl/charts/${chartName}" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`,
      );
      drawingRels.push(
        `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/${chartName}"/>`,
      );
      placed.push({ chart, relId, id: graphicId });
      graphicId += 1;
    });
    zip.file(`xl/drawings/${drawingName}`, drawingXml(placed));
    zip.file(
      `xl/drawings/_rels/${drawingName}.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drawingRels.join('')}</Relationships>`,
    );
    overrides.push(
      `<Override PartName="/xl/drawings/${drawingName}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`,
    );

    const sheetXml = await zip.file(sheetPath)?.async('string');
    if (!sheetXml) continue;
    const relPath = sheetPath.replace('xl/worksheets/', 'xl/worksheets/_rels/') + '.rels';
    const existingRels = await zip.file(relPath)?.async('string');
    let drawingRelId = 'rId1';
    if (existingRels) {
      const ids = [...existingRels.matchAll(/Id="rId(\d+)"/g)].map((m) => Number(m[1]));
      const next = (ids.length ? Math.max(...ids) : 0) + 1;
      drawingRelId = `rId${next}`;
      zip.file(
        relPath,
        existingRels.replace(
          '</Relationships>',
          `<Relationship Id="${drawingRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/${drawingName}"/></Relationships>`,
        ),
      );
    } else {
      zip.file(
        relPath,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="${drawingRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/${drawingName}"/></Relationships>`,
      );
    }
    if (!sheetXml.includes('<drawing ')) {
      const drawingTag = `<drawing r:id="${drawingRelId}"/>`;
      const withNs = sheetXml.includes('xmlns:r=')
        ? sheetXml
        : sheetXml.replace(
            '<worksheet ',
            '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ',
          );
      zip.file(sheetPath, withNs.replace('</worksheet>', `${drawingTag}</worksheet>`));
    }
  }

  if (overrides.length && contentTypes.includes('</Types>')) {
    zip.file('[Content_Types].xml', contentTypes.replace('</Types>', `${overrides.join('')}</Types>`));
  }

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

function xmlUnescape(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function chartIndexSheet(charts: ProChart[]): ProSheet {
  return {
    name: CHART_SHEET,
    title: 'همهٔ نمودارهای گزارش. هر نمودار به جدول برگهٔ نام‌برده وصل است.',
    autoFilter: false,
    showGrid: false,
    columns: [
      { header: 'ردیف', key: 'n', kind: 'int', width: 7 },
      { header: 'نمودار', key: 'title', kind: 'text', width: 30 },
      { header: 'برگهٔ داده', key: 'sheet', kind: 'text', width: 18 },
    ],
    rows: charts.map((chart, index) => ({ n: index + 1, title: chart.title, sheet: chart.dataSheet })),
  };
}

export async function buildProfessionalWorkbook(doc: ProWorkbook): Promise<Uint8Array> {
  const used = new Set<string>();
  const docSheets = [...doc.sheets];
  const onChartSheet = doc.charts.filter((chart) => chart.anchorSheet === CHART_SHEET);
  if (onChartSheet.length && !docSheets.some((sheet) => sheet.name === CHART_SHEET)) {
    docSheets.splice(Math.min(1, docSheets.length), 0, chartIndexSheet(onChartSheet));
  }
  const sheets = docSheets.map((sheet) => ({ ...sheet, effectiveName: safeSheetName(sheet.name, used) }));
  const charts = resolveCharts(sheets, doc.charts);
  const anchorNames = new Set(charts.map((c) => c.anchorSheet));

  const wb = new ExcelJS.Workbook();
  wb.creator = 'سامانه کارورزی';
  wb.lastModifiedBy = 'سامانه کارورزی';
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  for (const sheet of sheets) {
    const ws = wb.addWorksheet(sheet.effectiveName, {
      views: [
        {
          rightToLeft: true,
          state: 'frozen',
          ySplit: 2,
          activeCell: 'A3',
          showGridLines: sheet.showGrid !== false,
        },
      ],
      properties: { defaultRowHeight: 18, tabColor: { argb: 'FF107C41' } },
      pageSetup: {
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        paperSize: 9,
      },
    });
    ws.headerFooter = {
      oddHeader: `&R${doc.title}`,
      oddFooter: '&Lسامانه کارورزی&Rصفحه &P از &N',
    };
    ws.pageSetup.horizontalCentered = true;

    const colCount = Math.max(1, sheet.columns.length);
    ws.mergeCells(1, 1, 1, colCount);
    const titleCell = ws.getCell(1, 1);
    titleCell.value = sheet.title;
    titleCell.font = { name: FONT, size: 14, bold: true, color: { argb: 'FF0B3D2E' } };
    titleCell.alignment = { horizontal: 'right', vertical: 'middle', readingOrder: 'rtl' };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TITLE_FILL } };
    ws.getRow(1).height = 28;

    sheet.columns.forEach((column, index) => {
      const cell = ws.getCell(2, index + 1);
      cell.value = column.header;
      cell.font = { name: FONT, size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true, readingOrder: 'rtl' };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
      cell.border = {
        top: { style: 'thin', color: { argb: HEADER_FILL } },
        left: { style: 'thin', color: { argb: HEADER_FILL } },
        bottom: { style: 'thin', color: { argb: HEADER_FILL } },
        right: { style: 'thin', color: { argb: HEADER_FILL } },
      };
    });
    ws.getRow(2).height = 22;

    if (sheet.rowOutlineLevels?.length) {
      ws.properties.outlineLevelRow = Math.max(1, ...sheet.rowOutlineLevels);
      Object.assign(ws.properties, { outlineProperties: { summaryBelow: false, summaryRight: false } });
    }
    sheet.rows.forEach((row, rowIndex) => {
      const excelRow = rowIndex + 3;
      const zebra = rowIndex % 2 === 1;
      const wsRow = ws.getRow(excelRow);
      const outline = sheet.rowOutlineLevels?.[rowIndex];
      if (outline && outline > 0) wsRow.outlineLevel = outline;
      sheet.columns.forEach((column, colIndex) => {
        const cell = ws.getCell(excelRow, colIndex + 1);
        const kind = sheet.rowKinds?.[rowIndex]?.[column.key] ?? column.kind ?? inferKind(row[column.key]);
        applyCell(cell, row[column.key], kind, column, excelRow, sheet.rowNumFmts?.[rowIndex]?.[column.key]);
        if (zebra && kind !== 'formula') {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
        }
      });
    });

    const lastRow = Math.max(2, sheet.rows.length + 2);
    if (sheet.autoFilter !== false && sheet.columns.length && !sheet.hidden) {
      ws.autoFilter = {
        from: { row: 2, column: 1 },
        to: { row: lastRow, column: sheet.columns.length },
      };
    }
    for (const rule of sheet.validations ?? []) {
      ws.getCell(rule.cell).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [rule.formula],
        showErrorMessage: true,
        errorStyle: 'stop',
        errorTitle: 'مقدار نامعتبر',
        error: 'یکی از مقدارهای فهرست را انتخاب کنید.',
        showInputMessage: true,
        promptTitle: 'فیلتر',
        prompt: 'همه یعنی بدون محدودیت. خالی هم مثل همه است.',
      };
    }
    if (sheet.hidden) ws.state = 'veryHidden';
    sheet.columns.forEach((column, index) => {
      const samples = sheet.rows.slice(0, 40).map((row) => String(row[column.key] ?? ''));
      const longest = Math.max(column.header.length, ...samples.map((v) => v.length), 8);
      ws.getColumn(index + 1).width = column.width ?? Math.min(42, Math.max(12, Math.ceil(longest * 1.35)));
    });
    if (anchorNames.has(sheet.effectiveName)) {
      for (let col = 4; col <= 24; col += 1) {
        if (!ws.getColumn(col).width || (ws.getColumn(col).width ?? 0) < 12) ws.getColumn(col).width = 12;
      }
    }
  }

  for (const sheet of sheets) {
    for (const named of sheet.definedNames ?? []) {
      wb.definedNames.add(named.name, named.formula);
    }
  }

  const raw = await wb.xlsx.writeBuffer();
  const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw as ArrayBuffer);
  return injectCharts(bytes, charts);
}

export async function downloadProfessionalWorkbook(fileName: string, doc: ProWorkbook): Promise<void> {
  const bytes = await buildProfessionalWorkbook(doc);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** همهٔ نمودارها در برگهٔ جدای «نمودارها»، دو نمودار در هر ردیف. */
export function placeDashboardCharts(
  charts: Array<Omit<ProChart, 'anchorSheet' | 'fromCol' | 'fromRow' | 'toCol' | 'toRow'>>,
): ProChart[] {
  return charts.map((chart, index) => {
    const slot = index % 2;
    const band = Math.floor(index / 2);
    const fromCol = 4 + slot * 10;
    const fromRow = 2 + band * 22;
    return {
      ...chart,
      anchorSheet: CHART_SHEET,
      fromCol,
      fromRow,
      toCol: fromCol + 9,
      toRow: fromRow + 20,
    };
  });
}
