import { createHash } from "crypto";

/**
 * مرز یکپارچگی‌ها. پیاده‌سازی واقعی سها، پرگار، HRM، PKI و پیام‌رسان
 * پشت همین رابط‌ها قرار می‌گیرد. این فایل فقط نمونه محلی است.
 */

export interface SsoProfile {
  username: string;
  source: "mock-my-medu";
}

export interface SsoProvider {
  resolve(username: string): Promise<SsoProfile | null>;
}

export class MockSsoProvider implements SsoProvider {
  async resolve(username: string): Promise<SsoProfile | null> {
    const clean = username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(clean)) return null;
    return { username: clean, source: "mock-my-medu" };
  }
}

export interface SignatureInput {
  inquiryId: string;
  responseId: string;
  signerId: string;
  textHash: string;
}

export interface SignatureResult {
  provider: "mock-pki";
  algorithm: string;
  value: string;
  signedAt: string;
}

export interface SignatureProvider {
  sign(input: SignatureInput): Promise<SignatureResult>;
}

export class MockSignatureProvider implements SignatureProvider {
  async sign(input: SignatureInput): Promise<SignatureResult> {
    const value = createHash("sha256").update(JSON.stringify(input)).digest("base64url");
    return {
      provider: "mock-pki",
      algorithm: "MOCK-SHA256",
      value,
      signedAt: new Date().toISOString(),
    };
  }
}

export interface HrmRecord {
  source: "mock-hrm";
  personnelCode: string;
  orgUnit: string;
  employmentStatus: string;
  note: string;
}

export interface HrmClient {
  getPersonnel(nationalCode: string): Promise<HrmRecord>;
}

export class MockHrmClient implements HrmClient {
  async getPersonnel(nationalCode: string): Promise<HrmRecord> {
    return {
      source: "mock-hrm",
      personnelCode: nationalCode.slice(0, 6),
      orgUnit: "آموزش و پرورش",
      employmentStatus: "شاغل",
      note: "داده آزمایشی؛ قرارداد HRM هنوز مشخص نیست",
    };
  }
}

export interface PargarOutbound {
  inquiryId: string;
  trackingCode: string;
  title: string;
  summary: string;
  letterDate: string;
  forceFail?: boolean;
}

export interface PargarClient {
  send(payload: PargarOutbound): Promise<{ letterNo: string }>;
}

export class MockPargarClient implements PargarClient {
  async send(payload: PargarOutbound): Promise<{ letterNo: string }> {
    if (payload.forceFail || process.env.PARGAR_FORCE_FAIL === "true") {
      throw new Error("سرویس پرگار در دسترس نیست");
    }
    const letterNo = `PG-${payload.trackingCode.replace("INQ-", "")}`;
    return { letterNo };
  }
}

export type ChannelCode = "SMS" | "SHAD" | "BALE" | "EMAIL";

export interface ChannelMessage {
  to: string;
  title: string;
  body: string;
}

export interface NotificationChannel {
  readonly code: ChannelCode;
  send(message: ChannelMessage): Promise<{ ok: boolean; detail: string }>;
}

export class MockNotificationChannel implements NotificationChannel {
  constructor(readonly code: ChannelCode) {}

  async send(_message: ChannelMessage): Promise<{ ok: boolean; detail: string }> {
    return { ok: true, detail: `mock-${this.code.toLowerCase()}` };
  }
}

export interface MalwareScanner {
  scan(fileName: string): Promise<"CLEAN" | "INFECTED">;
}

export class MockMalwareScanner implements MalwareScanner {
  async scan(fileName: string): Promise<"CLEAN" | "INFECTED"> {
    return /eicar/i.test(fileName) ? "INFECTED" : "CLEAN";
  }
}

export interface DocumentConverter {
  toPdf(ext: string): Promise<{ status: "skipped" | "queued"; note: string }>;
}

export class MockDocumentConverter implements DocumentConverter {
  async toPdf(ext: string): Promise<{ status: "skipped" | "queued"; note: string }> {
    if (ext === "pdf") return { status: "skipped", note: "already-pdf" };
    return { status: "queued", note: "تبدیل به PDF در استقرار با LibreOffice انجام می‌شود" };
  }
}

export const channels = {
  SMS: new MockNotificationChannel("SMS"),
  SHAD: new MockNotificationChannel("SHAD"),
  BALE: new MockNotificationChannel("BALE"),
  EMAIL: new MockNotificationChannel("EMAIL"),
};
