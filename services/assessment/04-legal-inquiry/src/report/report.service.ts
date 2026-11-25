import { Injectable } from "@nestjs/common";
import ExcelJS from "exceljs";
import { InquiryStatus, Prisma } from "@prisma/client";
import {
  APPLICANT_TYPE_LABELS,
  CLOSED_STATUSES,
  currentJalaliYear,
  formatJalali,
  INQUIRY_STATUSES,
  jalaliYearRange,
  LIMITS,
  REJECT_REASONS,
  RETURN_REASONS,
  slaLevel,
  STATUS_META,
  toFaDigits,
} from "@lims/shared";
import { PrismaService } from "../common/prisma.service";
import { SettingsService } from "../settings/settings.service";
import { DomainError } from "../common/errors";
import { AuthUser } from "../common/request";
import { buildProvinceMapPayload } from "./provinceMapStats";

type Row = Prisma.InquiryGetPayload<{ include: { category: true; assignee: true; decisions: true; workflow: true; responses: true } }>;

const STATUS_COLORS = ["#5c6b7a", "#0e6b67", "#b8954f", "#c46b2c", "#2f5d9f", "#1f7a4d", "#9b2335", "#6e6258"];

@Injectable()
export class ReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async dashboard(user: AuthUser) {
    if (user.role === "CULTURAL" || user.role === "STUDENT") {
      const rows = await this.prisma.inquiry.findMany({
        where: { submitterId: user.id },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { category: true },
      });
      const [all, open, faq, unread] = await Promise.all([
        this.prisma.inquiry.count({ where: { submitterId: user.id } }),
        this.prisma.inquiry.count({
          where: { submitterId: user.id, status: { in: ["SUBMITTED", "IN_REVIEW", "PENDING_APPROVAL", "RETURNED"] } },
        }),
        this.prisma.inquiry.count({ where: { status: "PUBLISHED", publicTitle: { not: null } } }),
        this.prisma.notification.count({
          where: { recipientId: user.id, channel: "IN_APP", readAt: null },
        }),
      ]);
      return {
        role: user.role,
        kpis: null,
        mine: { total: all, open, faq, unread },
        recent: rows.map((row) => ({
          id: row.id,
          trackingCode: row.trackingCode,
          title: row.title,
          status: row.status,
          statusLabel: STATUS_META[row.status].publicLabel,
          createdAt: row.createdAt,
        })),
        workload: [],
        atRisk: [],
        pending: [],
        inbox: { submitted: 0, inReview: 0, returned: 0 },
      };
    }
    const settings = await this.settings.get();
    const where = this.scopeWhere(user);
    const rows = await this.prisma.inquiry.findMany({
      where,
      include: { category: true, assignee: true, decisions: true, workflow: true, responses: true },
    });
    const active = rows.filter((row) => !CLOSED_STATUSES.includes(row.status));
    const closed = rows.filter((row) => CLOSED_STATUSES.includes(row.status));
    const published = rows.filter((row) => row.status === "PUBLISHED");
    const rejected = rows.filter((row) => row.status === "REJECTED");
    const expired = rows.filter((row) => row.status === "EXPIRED");
    const rate = (n: number) => (closed.length ? Math.round((n / closed.length) * 100) : 0);
    const avgDays = published.length
      ? Math.round(
          published.reduce((sum, row) => sum + ((row.publishedAt?.getTime() ?? row.createdAt.getTime()) - row.createdAt.getTime()) / 86_400_000, 0) /
            published.length,
        )
      : 0;
    const within = closed.filter((row) => {
      const end = row.closedAt ?? row.publishedAt ?? row.createdAt;
      return (end.getTime() - row.createdAt.getTime()) / 86_400_000 <= settings.totalDays;
    }).length;
    const atRisk = active.filter((row) => slaLevel(row.createdAt, row.status, settings.totalDays) === "red");
    const workloadMap = new Map<string, number>();
    for (const row of active) {
      const name = row.assignee?.fullName ?? "تخصیص‌نیافته";
      workloadMap.set(name, (workloadMap.get(name) ?? 0) + 1);
    }
    const redact = this.redact(user);
    return {
      role: user.role,
      kpis: {
        active: active.length,
        publicationRate: rate(published.length),
        rejectionRate: rate(rejected.length),
        expirationRate: rate(expired.length),
        avgDays,
        slaCompliance: closed.length ? Math.round((within / closed.length) * 100) : 100,
        atRisk: atRisk.length,
      },
      workload: [...workloadMap.entries()].map(([label, value]) => ({ label, value })),
      atRisk: atRisk.slice(0, 8).map((row) => ({
        id: row.id,
        trackingCode: row.trackingCode,
        title: redact ? null : row.title,
        province: row.province,
        remainingDays: Math.ceil(settings.totalDays - (Date.now() - row.createdAt.getTime()) / 86_400_000),
        statusLabel: STATUS_META[row.status].label,
      })),
      pending: rows
        .filter((row) => row.status === "PENDING_APPROVAL")
        .sort((a, b) => (a.stepDueAt?.getTime() ?? 0) - (b.stepDueAt?.getTime() ?? 0))
        .slice(0, 8)
        .map((row) => ({
          id: row.id,
          trackingCode: row.trackingCode,
          title: redact ? null : row.title,
          stepDueAt: row.stepDueAt,
          province: row.province,
          status: row.status,
          statusLabel: STATUS_META[row.status].label,
        })),
      mine: {
        total: rows.filter((row) => row.submitterId === user.id).length,
        open: rows.filter((row) => row.submitterId === user.id && !CLOSED_STATUSES.includes(row.status)).length,
        faq: 0,
        unread: 0,
      },
      inbox: {
        submitted: rows.filter((row) => row.status === "SUBMITTED").length,
        inReview: rows.filter((row) => row.status === "IN_REVIEW" && row.assignedExpertId === user.id).length,
        returned: rows.filter((row) => row.status === "RETURNED" && row.assignedExpertId === user.id).length,
      },
    };
  }

  async run(user: AuthUser, code: string, query: Record<string, string | undefined>) {
    this.assertReportRole(user);
    const settings = await this.settings.get();
    const rows = await this.load(user, query);
    const built = this.build(code.toUpperCase(), rows, settings.totalDays, this.redact(user));
    const charts = code.toUpperCase() === "G1" ? [
      { title: "استعلام‌ها بر اساس دسته‌بندی", chart: { type: "bar", points: countBy(rows, (row) => row.category.name) } },
      { title: "روند ماهانهٔ ثبت استعلام", chart: {
        type: "line",
        series: [{ name: "تعداد ثبت", points: monthly(rows).map((point) => ({ x: point.label, y: point.count })) }],
      } },
    ] : [];
    return { code: code.toUpperCase(), filters: query, ...built, charts };
  }

  /** آمار نقشهٔ ایران — فقط مدیرکل حقوقی؛ داده از استعلام‌های سال شمسی. */
  async provinceMap(user: AuthUser, yearRaw?: string) {
    if (user.role !== "DIRECTOR_GENERAL") {
      throw new DomainError("نقشهٔ استان‌ها فقط برای مدیرکل حقوقی است", 403, "FORBIDDEN");
    }
    const settings = await this.settings.get();
    const year = Number(yearRaw || currentJalaliYear());
    const rows = await this.load(user, { year: String(year) });
    return buildProvinceMapPayload(rows, year, settings.totalDays);
  }

  async export(user: AuthUser, code: string, format: string, query: Record<string, string | undefined>) {
    const report = await this.run(user, code, query);
    const limited = format === "xlsx" ? report.rows.slice(0, LIMITS.excelMaxRows) : report.rows.slice(0, 10000);
    if (format === "xlsx") {
      const book = new ExcelJS.Workbook();
      const sheet = book.addWorksheet("گزارش", { views: [{ rightToLeft: true }] });
      sheet.addRow(report.columns.map((col) => col.label));
      for (const row of limited) sheet.addRow(report.columns.map((col) => row[col.key] ?? ""));
      if (report.rows.length > LIMITS.excelMaxRows) {
        sheet.addRow([`خروجی اکسل به ${toFaDigits(LIMITS.excelMaxRows)} ردیف محدود شده است`]);
      }
      const buffer = await book.xlsx.writeBuffer();
      return { filename: `${code}.xlsx`, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(buffer), truncated: report.rows.length > LIMITS.excelMaxRows };
    }
    const header = report.columns.map((col) => col.label).join(",");
    const lines = limited.map((row) => report.columns.map((col) => csv(row[col.key])).join(","));
    const buffer = Buffer.from(`\uFEFF${header}\n${lines.join("\n")}`, "utf8");
    return { filename: `${code}.csv`, type: "text/csv; charset=utf-8", buffer, truncated: false };
  }

  private async load(user: AuthUser, query: Record<string, string | undefined>): Promise<Row[]> {
    const where = this.scopeWhere(user);
    const year = Number(query.year || currentJalaliYear());
    if (!query.trackingCode && Number.isFinite(year)) {
      const range = jalaliYearRange(year);
      const field = query.dateField === "published" ? "publishedAt" : query.dateField === "archived" ? "archivedAt" : "createdAt";
      where[field] = { gte: query.from ? new Date(query.from) : range.start, lt: query.to ? new Date(query.to) : range.end };
    }
    if (query.status) where.status = { in: query.status.split(",") as InquiryStatus[] };
    if (query.categoryId) where.categoryId = { in: query.categoryId.split(",") };
    if (query.categoryCode) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []),
        { OR: [{ category: { code: query.categoryCode } }, { category: { parent: { code: query.categoryCode } } }] },
      ];
    }
    if (query.trackingCode) where.trackingCode = query.trackingCode.trim().toUpperCase();
    const scopedProvince = user.role === "LEGAL_EXPERT" && user.scope === "PROVINCE" ? user.province ?? "" : undefined;
    if (scopedProvince && query.province && query.province !== scopedProvince) {
      where.province = "__outside_scope__";
    } else if (query.province) {
      where.province = query.province;
    } else if (scopedProvince) {
      where.province = scopedProvince;
    }
    if (query.applicantType) where.applicantType = query.applicantType as never;
    if (query.rejectReason) where.rejectReason = query.rejectReason;
    if (query.rejectRole) where.rejectedByRole = query.rejectRole as never;
    return this.prisma.inquiry.findMany({
      where,
      include: { category: true, assignee: true, decisions: true, workflow: { orderBy: { createdAt: "asc" } }, responses: true },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
  }

  private scopeWhere(user: AuthUser): Prisma.InquiryWhereInput {
    if (user.role === "LEGAL_EXPERT" && user.scope === "PROVINCE") return { province: user.province ?? "" };
    return {};
  }

  private redact(user: AuthUser): boolean {
    return user.role === "ADMIN" || user.role === "AUDITOR";
  }

  private assertReportRole(user: AuthUser) {
    if (!["DIRECTOR_GENERAL", "LEGAL_EXPERT", "ADMIN", "AUDITOR"].includes(user.role)) {
      throw new DomainError("گزارش‌ها برای این نقش در دسترس نیست", 403, "FORBIDDEN");
    }
  }

  private build(code: string, rows: Row[], totalDays: number, redact: boolean) {
    const text = (value: string | null | undefined) => (redact ? "—" : value ?? "—");
    switch (code) {
      case "G1": {
        const slices = INQUIRY_STATUSES.map((status, index) => ({
          label: STATUS_META[status].label,
          value: rows.filter((row) => row.status === status).length,
          color: STATUS_COLORS[index],
        }));
        return table(
          "گزارش توزیع وضعیت استعلامات",
          { type: "pie", slices },
          [
            ["trackingCode", "کد رهگیری"],
            ["category", "دسته‌بندی"],
            ["status", "وضعیت"],
            ["createdAt", "تاریخ ثبت"],
          ],
          rows.map((row) => ({
            trackingCode: row.trackingCode,
            category: row.category.name,
            status: STATUS_META[row.status].label,
            createdAt: formatJalali(row.createdAt),
          })),
        );
      }
      case "G2": {
        const rejected = rows.filter((row) => row.status === "REJECTED");
        return table(
          "گزارش استعلامات رد شده",
          { type: "bar", points: countBy(rejected, (row) => REJECT_REASONS[row.rejectReason as keyof typeof REJECT_REASONS] ?? "نامشخص") },
          [
            ["trackingCode", "کد رهگیری"],
            ["category", "دسته‌بندی"],
            ["createdAt", "تاریخ ثبت"],
            ["closedAt", "تاریخ رد"],
            ["reason", "علت رد"],
            ["note", "توضیح"],
            ["role", "نقش صادرکننده"],
            ["revisions", "بازگشت پیش از رد"],
          ],
          rejected.map((row) => ({
            trackingCode: row.trackingCode,
            category: row.category.name,
            createdAt: formatJalali(row.createdAt),
            closedAt: row.closedAt ? formatJalali(row.closedAt) : "—",
            reason: REJECT_REASONS[row.rejectReason as keyof typeof REJECT_REASONS] ?? "—",
            note: text(row.rejectNote),
            role: row.rejectedByRole === "DIRECTOR_GENERAL" ? "مدیرکل" : "کارشناس",
            revisions: row.revisionCount,
          })),
        );
      }
      case "G3": {
        const expired = rows.filter((row) => row.status === "EXPIRED" || row.archivedAt);
        return table(
          "گزارش استعلامات منقضی و بایگانی‌شده",
          { type: "bar", points: countBy(expired, (row) => (row.status === "EXPIRED" ? "منقضی" : "بایگانی")) },
          [
            ["trackingCode", "کد رهگیری"],
            ["category", "دسته‌بندی"],
            ["createdAt", "تاریخ ثبت"],
            ["closedAt", "تاریخ انقضا"],
            ["stage", "مرحله توقف"],
            ["days", "مدت ماندگاری"],
          ],
          expired.map((row) => ({
            trackingCode: row.trackingCode,
            category: row.category.name,
            createdAt: formatJalali(row.createdAt),
            closedAt: formatJalali(row.closedAt ?? row.archivedAt ?? row.createdAt),
            stage: stageOf(row),
            days: Math.max(0, Math.round(((row.closedAt ?? row.archivedAt ?? new Date()).getTime() - row.createdAt.getTime()) / 86_400_000)),
          })),
        );
      }
      case "G4": {
        const returned = rows.filter((row) => row.revisionCount > 0 || row.decisions.some((d) => d.decision === "RETURN"));
        return table(
          "گزارش استعلامات بازگشتی",
          { type: "bar", points: countBy(returned, (row) => `${toFaDigits(row.revisionCount)} بار`) },
          [
            ["trackingCode", "کد رهگیری"],
            ["category", "دسته‌بندی"],
            ["createdAt", "تاریخ ثبت"],
            ["revisions", "تعداد بازگشت"],
            ["last", "آخرین بازگشت"],
            ["reason", "علت بازگشت"],
            ["role", "نقش"],
          ],
          returned.map((row) => {
            const last = [...row.decisions].reverse().find((d) => d.decision === "RETURN");
            return {
              trackingCode: row.trackingCode,
              category: row.category.name,
              createdAt: formatJalali(row.createdAt),
              revisions: row.revisionCount,
              last: last ? formatJalali(last.decidedAt) : "—",
              reason: last?.reasonCode ? RETURN_REASONS[last.reasonCode as keyof typeof RETURN_REASONS] ?? last.reasonCode : "—",
              role: "مدیرکل",
            };
          }),
        );
      }
      case "G5": {
        const done = rows.filter((row) => CLOSED_STATUSES.includes(row.status));
        return table(
          "گزارش زمان پاسخ‌گویی",
          {
            type: "line",
            series: [
              {
                name: "میانگین روز",
                points: monthly(done).map((p) => ({ x: p.label, y: p.avg })),
              },
            ],
          },
          [
            ["trackingCode", "کد رهگیری"],
            ["category", "دسته‌بندی"],
            ["final", "وضعیت نهایی"],
            ["createdAt", "تاریخ ثبت"],
            ["closedAt", "تاریخ بسته‌شدن"],
            ["days", "کل زمان (روز)"],
            ["expertHours", "کارشناس (ساعت)"],
            ["managerHours", "مدیرکل (ساعت)"],
            ["stepSla", "پایبندی گام"],
            ["totalSla", "پایبندی کل"],
          ],
          done.map((row) => {
            const timing = timings(row);
            return {
              trackingCode: row.trackingCode,
              category: row.category.name,
              final: STATUS_META[row.status].label,
              createdAt: formatJalali(row.createdAt),
              closedAt: formatJalali(row.closedAt ?? row.publishedAt ?? row.createdAt),
              days: timing.days,
              expertHours: timing.expertHours,
              managerHours: timing.managerHours,
              stepSla: timing.expertHours <= 48 && timing.managerHours <= 48 ? "بله" : "خیر",
              totalSla: timing.days <= totalDays ? "بله" : "خیر",
            };
          }),
        );
      }
      case "G5B": {
        const risk = rows.filter((row) => ["red", "yellow"].includes(slaLevel(row.createdAt, row.status, totalDays)));
        return table(
          "استعلامات در معرض نقض مهلت",
          { type: "bar", points: countBy(risk, (row) => slaLevel(row.createdAt, row.status, totalDays) === "red" ? "قرمز" : "زرد") },
          [
            ["trackingCode", "کد رهگیری"],
            ["category", "دسته‌بندی"],
            ["createdAt", "تاریخ ثبت"],
            ["elapsed", "روزهای گذشته"],
            ["remaining", "روزهای باقیمانده"],
            ["level", "سطح هشدار"],
            ["stage", "مرحله فعلی"],
          ],
          risk.map((row) => {
            const elapsed = Math.floor((Date.now() - row.createdAt.getTime()) / 86_400_000);
            const level = slaLevel(row.createdAt, row.status, totalDays);
            return {
              trackingCode: row.trackingCode,
              category: row.category.name,
              createdAt: formatJalali(row.createdAt),
              elapsed,
              remaining: Math.max(0, totalDays - elapsed),
              level: level === "red" ? "قرمز" : "زرد",
              stage: STATUS_META[row.status].label,
            };
          }),
        );
      }
      case "G6": {
        const published = rows.filter((row) => row.status === "PUBLISHED");
        return table(
          "گزارش استفاده از بانک پرسش‌ها",
          { type: "bar", points: countBy(published, (row) => row.category.name) },
          [
            ["trackingCode", "کد رهگیری"],
            ["question", "شرح سؤال"],
            ["answer", "پاسخ"],
            ["files", "پیوست"],
            ["uses", "دفعات استفاده"],
            ["createdAt", "تاریخ ثبت"],
            ["expert", "کارشناس"],
            ["category", "دسته‌بندی"],
          ],
          published.map((row) => ({
            trackingCode: row.trackingCode,
            question: text(row.title),
            answer: text(row.responses.find((v) => v.approvalStatus === "APPROVED")?.text ?? ""),
            files: row.responses.reduce((n) => n, 0),
            uses: row.usageCount,
            createdAt: formatJalali(row.publishedAt ?? row.createdAt),
            expert: row.assignee?.fullName ?? "—",
            category: row.category.name,
          })),
        );
      }
      case "EXPERTS": {
        const points = countBy(
          rows.filter((row) => row.assignee),
          (row) => row.assignee?.fullName ?? "—",
        );
        return table("گزارش عملکرد کارشناسان", { type: "bar", points }, [
          ["name", "کارشناس"],
          ["count", "تعداد"],
        ], points.map((p) => ({ name: p.label, count: p.value })));
      }
      case "SLA": {
        const closed = rows.filter((row) => CLOSED_STATUSES.includes(row.status));
        const ok = closed.filter((row) => timings(row).days <= totalDays).length;
        const value = closed.length ? Math.round((ok / closed.length) * 100) : 100;
        return table("پایبندی به مهلت رسیدگی", { type: "gauge", value, label: "درصد پایبندی به مهلت ۳۰روزه" }, [
          ["metric", "شاخص"],
          ["value", "مقدار"],
        ], [
          { metric: "بسته‌شده", value: closed.length },
          { metric: "در مهلت", value: ok },
          { metric: "درصد", value },
        ]);
      }
      case "PARETO": {
        const rejected = rows.filter((row) => row.status === "REJECTED");
        const points = countBy(rejected, (row) => REJECT_REASONS[row.rejectReason as keyof typeof REJECT_REASONS] ?? "سایر");
        return table("تحلیل علل رد", { type: "pareto", points }, [
          ["reason", "علت"],
          ["count", "تعداد"],
        ], points.map((p) => ({ reason: p.label, count: p.value })));
      }
      case "TREND": {
        const points = monthly(rows).map((p) => ({ x: p.label, y: p.count }));
        return table("روند ثبت استعلامات", { type: "line", series: [{ name: "تعداد", points }] }, [
          ["period", "دوره"],
          ["count", "تعداد"],
        ], monthly(rows).map((p) => ({ period: p.label, count: p.count })));
      }
      case "PROVINCES": {
        const names = [...new Set(rows.map((row) => row.province))];
        const axes = names.map((name) => {
          const subset = rows.filter((row) => row.province === name);
          const closed = subset.filter((row) => CLOSED_STATUSES.includes(row.status));
          const published = subset.filter((row) => row.status === "PUBLISHED").length;
          return { label: name, value: closed.length ? Math.round((published / closed.length) * 100) : 0 };
        });
        return table("مقایسه استان‌ها", { type: "radar", axes }, [
          ["province", "استان"],
          ["total", "کل"],
          ["published", "منتشرشده"],
          ["rate", "نرخ انتشار"],
        ], names.map((name) => {
          const subset = rows.filter((row) => row.province === name);
          const closed = subset.filter((row) => CLOSED_STATUSES.includes(row.status)).length;
          const published = subset.filter((row) => row.status === "PUBLISHED").length;
          return { province: name, total: subset.length, published, rate: closed ? Math.round((published / closed) * 100) : 0 };
        }));
      }
      default:
        throw new DomainError("گزارش درخواستی تعریف نشده است", 404, "NOT_FOUND");
    }
  }
}

function table(
  title: string,
  chart: unknown,
  columns: [string, string][],
  rows: Record<string, string | number | null>[],
) {
  return {
    title,
    chart,
    columns: columns.map(([key, label]) => ({ key, label })),
    rows,
    summary: { count: rows.length },
  };
}

function countBy<T>(rows: T[], key: (row: T) => string): { label: string; value: number }[] {
  const map = new Map<string, number>();
  for (const row of rows) {
    const label = key(row) || "—";
    map.set(label, (map.get(label) ?? 0) + 1);
  }
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

function stageOf(row: Row): string {
  const last = [...row.workflow].reverse().find((log) => log.toStatus && log.toStatus !== "EXPIRED");
  if (!last?.toStatus) return "—";
  return STATUS_META[last.toStatus as InquiryStatus]?.label ?? last.toStatus;
}

function timings(row: Row): { days: number; expertHours: number; managerHours: number } {
  const end = row.closedAt ?? row.publishedAt ?? new Date();
  const days = Math.max(0, Math.round((end.getTime() - row.createdAt.getTime()) / 86_400_000));
  const review = row.workflow.find((log) => log.toStatus === "IN_REVIEW")?.createdAt ?? row.createdAt;
  const pending = row.workflow.find((log) => log.toStatus === "PENDING_APPROVAL")?.createdAt;
  const decided = row.workflow.find((log) => log.toStatus === "APPROVED" || log.toStatus === "REJECTED" || log.toStatus === "PUBLISHED")?.createdAt ?? end;
  const expertHours = Math.max(0, Math.round(((pending ?? end).getTime() - review.getTime()) / 36e5));
  const managerHours = pending ? Math.max(0, Math.round((decided.getTime() - pending.getTime()) / 36e5)) : 0;
  return { days, expertHours, managerHours };
}

function monthly(rows: Row[]): { label: string; count: number; avg: number }[] {
  const map = new Map<string, Row[]>();
  for (const row of rows) {
    const label = formatJalali(row.createdAt).slice(0, 7);
    map.set(label, [...(map.get(label) ?? []), row]);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, items]) => ({
    label,
    count: items.length,
    avg: Math.round(items.reduce((sum, row) => sum + timings(row).days, 0) / items.length),
  }));
}

function csv(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}
