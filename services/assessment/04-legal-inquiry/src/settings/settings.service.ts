import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../common/prisma.service";

export interface AppSettings {
  stepHours: number;
  screeningHours: number;
  draftingDays: number;
  revisionDays: number;
  dgHours: number;
  expertReminderHours: number;
  dgReminderHours: number;
  totalDays: number;
  maxReminders: number;
  idleMinutes: number;
  pargarMode: "APPROVAL" | "REGISTRATION" | "OFF";
  channels: Array<"IN_APP" | "SMS" | "SHAD" | "BALE" | "EMAIL">;
  maintenanceNote: string;
  defaultPublish: boolean;
  expertToExpert: boolean;
  withdrawEnabled: boolean;
  signatureFailNext: boolean;
}

const DEFAULTS: AppSettings = {
  stepHours: 48,
  screeningHours: 48,
  draftingDays: 7,
  revisionDays: 3,
  dgHours: 48,
  expertReminderHours: 24,
  dgReminderHours: 48,
  totalDays: 30,
  maxReminders: 3,
  idleMinutes: 30,
  pargarMode: "APPROVAL",
  channels: ["IN_APP"],
  maintenanceNote: "",
  defaultPublish: true,
  expertToExpert: false,
  withdrawEnabled: true,
  signatureFailNext: false,
};

@Injectable()
export class SettingsService {
  private cache: { at: number; value: AppSettings } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<AppSettings> {
    if (this.cache && Date.now() - this.cache.at < 5000) return this.cache.value;
    const rows = await this.prisma.setting.findMany();
    const map = new Map(rows.map((row) => [row.key, row.value]));
    const channels = Array.isArray(map.get("notify.channels"))
      ? (map.get("notify.channels") as AppSettings["channels"])
      : DEFAULTS.channels;
    const mode = String(map.get("pargar.sendAfter") ?? DEFAULTS.pargarMode);
    const value: AppSettings = {
      stepHours: num(map.get("sla.stepHours"), DEFAULTS.stepHours),
      screeningHours: num(map.get("sla.screeningHours"), DEFAULTS.screeningHours),
      draftingDays: num(map.get("sla.draftingDays"), DEFAULTS.draftingDays),
      revisionDays: num(map.get("sla.revisionDays"), DEFAULTS.revisionDays),
      dgHours: num(map.get("sla.dgHours"), DEFAULTS.dgHours),
      expertReminderHours: num(map.get("sla.expertReminderHours"), DEFAULTS.expertReminderHours),
      dgReminderHours: num(map.get("sla.dgReminderHours"), DEFAULTS.dgReminderHours),
      totalDays: num(map.get("sla.totalDays"), DEFAULTS.totalDays),
      maxReminders: num(map.get("sla.maxReminders"), DEFAULTS.maxReminders),
      idleMinutes: num(map.get("session.idleMinutes"), DEFAULTS.idleMinutes),
      pargarMode: mode === "REGISTRATION" || mode === "OFF" ? mode : "APPROVAL",
      channels: channels.includes("IN_APP") ? channels : ["IN_APP", ...channels],
      maintenanceNote: typeof map.get("maintenance.note") === "string" ? String(map.get("maintenance.note")) : "",
      defaultPublish: map.get("publication.defaultPublish") !== false,
      expertToExpert: map.get("referral.expertToExpert") === true,
      withdrawEnabled: map.get("applicant.withdrawEnabled") !== false,
      signatureFailNext: map.get("signature.failNext") === true,
    };
    this.cache = { at: Date.now(), value };
    return value;
  }

  async update(patch: Partial<AppSettings>): Promise<AppSettings> {
    const current = await this.get();
    const defined = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) as Partial<AppSettings>;
    const next = { ...current, ...defined };
    if (!next.channels.includes("IN_APP")) next.channels = ["IN_APP", ...next.channels];
    const entries: Array<[string, Prisma.InputJsonValue]> = [
      ["sla.stepHours", next.stepHours],
      ["sla.screeningHours", next.screeningHours],
      ["sla.draftingDays", next.draftingDays],
      ["sla.revisionDays", next.revisionDays],
      ["sla.dgHours", next.dgHours],
      ["sla.expertReminderHours", next.expertReminderHours],
      ["sla.dgReminderHours", next.dgReminderHours],
      ["sla.totalDays", next.totalDays],
      ["sla.maxReminders", next.maxReminders],
      ["session.idleMinutes", next.idleMinutes],
      ["pargar.sendAfter", next.pargarMode],
      ["notify.channels", next.channels],
      ["maintenance.note", next.maintenanceNote],
      ["publication.defaultPublish", next.defaultPublish],
      ["referral.expertToExpert", next.expertToExpert],
      ["applicant.withdrawEnabled", next.withdrawEnabled],
      ["signature.failNext", next.signatureFailNext],
    ];
    for (const [key, value] of entries) {
      await this.prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
    }
    this.cache = null;
    return this.get();
  }
}

function num(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
