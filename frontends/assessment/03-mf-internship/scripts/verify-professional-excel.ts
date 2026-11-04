import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { buildLiveFilterControl } from '../src/utils/excelLiveFilter.ts';
import { isOrgDescendant, longestOrgAncestor } from '../src/utils/hqOrgPath.ts';
import { buildProfessionalWorkbook, type ProSheet } from '../src/utils/professionalExcel.ts';

if (isOrgDescendant('IR2O2O81', 'IR2O2O8')) {
  throw new Error('IR2O2O81 must not count as child of IR2O2O8');
}
if (!isOrgDescendant('IR2O2O8O12', 'IR2O2O8')) {
  throw new Error('IR2O2O8O12 must be child of IR2O2O8');
}
const ancestor = longestOrgAncestor(
  [
    { path: 'IR2O2O8', name: 'تهران' },
    { path: 'IR2O2O4', name: 'اصفهان' },
  ],
  'IR2O2O8O123O99',
  (row) => row.path,
);
if (ancestor?.name !== 'تهران') throw new Error('longest ancestor should be تهران');


const bytes = await buildProfessionalWorkbook({
  title: 'گزارش آزمایشی',
  sheets: [
    {
      name: 'داشبورد',
      title: 'گزارش آزمایشی مجوز',
      columns: [
        { header: 'شاخص', key: 'label', kind: 'text', width: 24 },
        { header: 'مقدار', key: 'value', width: 14 },
      ],
      rows: [
        { label: 'درخواست', value: 120 },
        { label: 'درصد صدور', value: 25 },
      ],
      rowKinds: [{ value: 'int' }, { value: 'percent' }],
    },
    {
      name: 'وضعیت',
      title: 'وضعیت گردش‌کار',
      columns: [
        { header: 'عنوان', key: 'title', kind: 'text' },
        { header: 'تعداد', key: 'count', kind: 'int' },
      ],
      rows: [
        { title: 'صادرشده', count: 40 },
        { title: 'رد شده', count: 10 },
      ],
    },
  ],
  charts: [
    {
      anchorSheet: 'داشبورد',
      title: 'وضعیت گردش‌کار',
      kind: 'col',
      dataSheet: 'وضعیت',
      categoryKey: 'title',
      series: [{ key: 'count', title: 'تعداد' }],
      fromCol: 3,
      fromRow: 2,
      toCol: 12,
      toRow: 16,
    },
  ],
});

const dir = mkdtempSync(join(tmpdir(), 'intern-xlsx-'));
const file = join(dir, 'sample.xlsx');
const { writeFileSync } = await import('node:fs');
writeFileSync(file, bytes);

const zip = await JSZip.loadAsync(bytes);
const workbookXml = await zip.file('xl/workbook.xml')!.async('string');
const sheet1 = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
const chart = await zip.file('xl/charts/chart1.xml')!.async('string');
if (!workbookXml.includes('rightToLeft="1"')) {
  throw new Error(`workbook is not RTL\n${workbookXml.slice(0, 1500)}`);
}
if (!sheet1.includes('rightToLeft="1"')) throw new Error('sheet is not RTL');
if (!chart.includes('<c:barChart>') || !chart.includes('صادرشده')) throw new Error('chart missing');
if (!chart.includes("وضعیت")) throw new Error('chart is not bound to the data sheet');

const wb = new ExcelJS.Workbook();
await wb.xlsx.load(readFileSync(file));
const dash = wb.getWorksheet('داشبورد');
const countCell = dash?.getCell('B3');
const pctCell = dash?.getCell('B4');
if (typeof countCell?.value !== 'number') throw new Error(`count cell is not a number: ${JSON.stringify(countCell?.value)}`);
if (typeof pctCell?.value !== 'number') throw new Error(`percent cell is not a number: ${JSON.stringify(pctCell?.value)}`);
if (Math.abs(Number(pctCell.value) - 0.25) > 0.0001) throw new Error(`percent scale wrong: ${pctCell.value}`);
if (pctCell.numFmt !== '0.0%') throw new Error(`percent format wrong: ${pctCell.numFmt}`);

const fact: ProSheet = {
  name: 'مدرسه',
  title: 'داده',
  columns: [
    { header: 'استان', key: 'province', kind: 'text' },
    { header: 'درخواست', key: 'requests', kind: 'int' },
  ],
  rows: [
    { province: 'تهران', requests: 10 },
    { province: 'اصفهان', requests: 5 },
  ],
};
const live = buildLiveFilterControl({
  fact,
  fields: [{ label: 'استان', factCol: 1, initial: 'تهران' }],
  scopeNotes: [{ label: 'سال تحصیلی', value: '۱۴۰۴' }],
});
const liveBytes = await buildProfessionalWorkbook({
  title: 'فیلتر زنده',
  sheets: [
    {
      name: 'داشبورد',
      title: 'شاخص',
      autoFilter: false,
      columns: [
        { header: 'شاخص', key: 'label', kind: 'text' },
        {
          header: 'مقدار',
          key: 'value',
          kind: 'formula',
          numFmt: '#,##0',
          formula: () => live.sumIfs('مدرسه', 2, 3, 4),
        },
      ],
      rows: [{ label: 'درخواست', value: 10 }],
    },
    live.filterSheet,
    ...(live.listSheet ? [live.listSheet] : []),
    fact,
  ],
  charts: [],
});
const liveZip = await JSZip.loadAsync(liveBytes);
const filterXml = await liveZip.file('xl/worksheets/sheet2.xml')!.async('string');
const dashXml = await liveZip.file('xl/worksheets/sheet1.xml')!.async('string');
if (!filterXml.includes('dataValidation')) throw new Error('filter sheet has no dropdown');
if (!dashXml.includes('SUMIFS')) throw new Error(`dashboard is not a SUMIFS formula\n${dashXml.slice(0, 2500)}`);
if (!dashXml.includes('فیلتر')) throw new Error('formula does not reference the filter sheet');

const cascadeFact: ProSheet = {
  name: 'مدرسه',
  title: 'سلسله',
  columns: [
    { header: 'استان', key: 'province', kind: 'text' },
    { header: 'منطقه', key: 'region', kind: 'text' },
    { header: 'مدرسه', key: 'name', kind: 'text' },
    { header: 'تعداد', key: 'n', kind: 'int' },
  ],
  rows: [
    { province: 'تهران', region: 'منطقه ۱', name: 'مدرسه الف', n: 3 },
    { province: 'تهران', region: 'منطقه ۲', name: 'مدرسه ب', n: 4 },
    { province: 'اصفهان', region: 'ناحیه ۱', name: 'مدرسه ج', n: 5 },
  ],
};
const cascade = buildLiveFilterControl({
  fact: cascadeFact,
  fields: [
    { label: 'استان', factCol: 1 },
    { label: 'منطقه', factCol: 2, cascadeParents: ['استان'] },
    { label: 'مدرسه', factCol: 3, cascadeParents: ['استان', 'منطقه'] },
  ],
});
const cascadeBytes = await buildProfessionalWorkbook({
  title: 'آبشار',
  sheets: [
    cascade.filterSheet,
    ...(cascade.listSheet ? [cascade.listSheet] : []),
    {
      name: 'گروه‌بندی ردیف',
      title: 'گروه‌بندی',
      rowOutlineLevels: [0, 1, 2],
      columns: [
        { header: 'سطح', key: 'level', kind: 'text' },
        { header: 'نام', key: 'name', kind: 'text' },
      ],
      rows: [
        { level: 'استان', name: 'تهران' },
        { level: 'منطقه', name: 'منطقه ۱' },
        { level: 'مدرسه', name: 'مدرسه الف' },
      ],
    },
  ],
  charts: [],
});
const cascadeZip = await JSZip.loadAsync(cascadeBytes);
const cascadeFilterXml = await cascadeZip.file('xl/worksheets/sheet1.xml')!.async('string');
const cascadeWbXml = await cascadeZip.file('xl/workbook.xml')!.async('string');
if (!cascadeFilterXml.includes('OFFSET') && !cascadeWbXml.includes('OFFSET')) {
  throw new Error('cascade dropdown has no OFFSET');
}
if (!cascadeFilterXml.includes('MATCH') && !cascadeWbXml.includes('MATCH')) {
  throw new Error('cascade dropdown has no MATCH');
}
const groupedWb = new ExcelJS.Workbook();
await groupedWb.xlsx.load(Buffer.from(cascadeBytes));
const groupedSheet = groupedWb.getWorksheet('گروه‌بندی ردیف');
if ((groupedSheet?.getRow(5).outlineLevel ?? 0) < 1) throw new Error('row outline is not grouped');

console.log('ok', file);
