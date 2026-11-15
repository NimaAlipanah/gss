import { createHash, randomUUID } from "crypto";
import { mkdir, writeFile, readFile, unlink } from "fs/promises";
import path from "path";
import { Injectable } from "@nestjs/common";
import { AttachmentOwner, Prisma, ScanStatus } from "@prisma/client";
import { extensionOf, validateFiles, canViewInquiry, fieldAccess, APPLICANT_ROLES, Role } from "@lims/shared";
import { PrismaService } from "../common/prisma.service";
import { DomainError } from "../common/errors";
import { AuthUser } from "../common/request";
import { MockDocumentConverter, MockMalwareScanner } from "../integration/adapters";

export interface Uploaded {
  buffer: Buffer;
  originalname: string;
  size: number;
  mimetype: string;
}

@Injectable()
export class FileService {
  private readonly scanner = new MockMalwareScanner();
  private readonly converter = new MockDocumentConverter();
  readonly dir = process.env.UPLOAD_DIR || path.join(process.cwd(), "data", "uploads");

  constructor(private readonly prisma: PrismaService) {}

  async ensureDir(): Promise<void> {
    await mkdir(this.dir, { recursive: true });
  }

  validate(files: Uploaded[]): void {
    const message = validateFiles(files.map((f) => ({ name: f.originalname, size: f.size })));
    if (message) throw new DomainError(message, 400, "FILE");
    for (const file of files) {
      if (!magicOk(file.buffer, extensionOf(file.originalname))) {
        throw new DomainError("فرمت یا حجم فایل مجاز نیست", 400, "FILE");
      }
    }
  }

  async prepare(files: Uploaded[]): Promise<PreparedFile[]> {
    if (!files.length) return [];
    this.validate(files);
    await this.ensureDir();
    const prepared: PreparedFile[] = [];
    try {
      for (const file of files) {
        const scan = await this.scanner.scan(file.originalname);
        if (scan === "INFECTED") throw new DomainError("فایل پیوست توسط پویشگر رد شد", 400, "MALWARE");
        const ext = extensionOf(file.originalname);
        const key = `${randomUUID()}.${ext}`;
        const abs = path.join(this.dir, key);
        await writeFile(abs, file.buffer);
        const conversion = await this.converter.toPdf(ext);
        prepared.push({
          key,
          abs,
          fileName: sanitizeName(file.originalname),
          fileType: ext,
          fileSize: file.size,
          sha256: createHash("sha256").update(file.buffer).digest("hex"),
          scanStatus: scan as ScanStatus,
          conversion: conversion.note,
        });
      }
      return prepared;
    } catch (error) {
      await this.discard(prepared);
      throw error;
    }
  }

  async link(
    tx: Prisma.TransactionClient,
    files: PreparedFile[],
    owner: { type: AttachmentOwner; inquiryId?: string; responseId?: string },
    userId: string,
  ): Promise<void> {
    for (const file of files) {
      await tx.attachment.create({
        data: {
          ownerType: owner.type,
          inquiryId: owner.inquiryId,
          responseId: owner.responseId,
          fileName: file.fileName,
          fileType: file.fileType,
          fileSize: file.fileSize,
          storageKey: file.key,
          sha256: file.sha256,
          scanStatus: file.scanStatus,
          uploadedById: userId,
        },
      });
    }
  }

  async discard(files: PreparedFile[]): Promise<void> {
    await Promise.all(files.map((file) => unlink(file.abs).catch(() => undefined)));
  }

  async openPublic(id: string): Promise<{ abs: string; name: string }> {
    const file = await this.prisma.attachment.findUnique({
      where: { id },
      include: { response: { include: { inquiry: true } } },
    });
    if (file?.response?.approvalStatus !== "APPROVED" || file.response.inquiry.status !== "PUBLISHED") {
      throw new DomainError("فایل یافت نشد", 404, "NOT_FOUND");
    }
    return { abs: path.join(this.dir, file.storageKey), name: file.fileName };
  }

  async open(id: string, user: AuthUser): Promise<{ abs: string; name: string }> {
    const file = await this.prisma.attachment.findUnique({
      where: { id },
      include: { inquiry: true, response: { include: { inquiry: true } } },
    });
    if (!file) throw new DomainError("فایل یافت نشد", 404, "NOT_FOUND");
    const inquiry = file.inquiry ?? file.response?.inquiry;
    if (!inquiry) throw new DomainError("فایل یافت نشد", 404, "NOT_FOUND");
    const allowed = canViewInquiry(
      { id: user.id, role: user.role, scope: user.scope, province: user.province },
      inquiry,
    );
    if (!allowed) throw new DomainError("فایل یافت نشد", 404, "NOT_FOUND");
    const access = fieldAccess({
      role: user.role as Role,
      field: file.responseId ? "responseText" : "attachments",
      status: inquiry.status,
      isAssignee: inquiry.assignedExpertId === user.id,
      responseLocked: false,
    });
    if (access === "hidden" || (file.responseId && APPLICANT_ROLES.includes(user.role) && file.response?.approvalStatus !== "APPROVED")) {
      throw new DomainError("فایل یافت نشد", 404, "NOT_FOUND");
    }
    return { abs: path.join(this.dir, file.storageKey), name: file.fileName };
  }

  async readBuffer(abs: string): Promise<Buffer> {
    return readFile(abs);
  }
}

export interface PreparedFile {
  key: string;
  abs: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  sha256: string;
  scanStatus: ScanStatus;
  conversion: string;
}

function sanitizeName(name: string): string {
  return name.replace(/[^\w.\u0600-\u06FF\s-]/g, "").slice(0, 180) || "file";
}

function magicOk(buf: Buffer, ext: string): boolean {
  if (buf.length < 4) return false;
  if (ext === "pdf") return buf.subarray(0, 4).toString() === "%PDF";
  if (ext === "png") return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (ext === "jpg" || ext === "jpeg") return buf[0] === 0xff && buf[1] === 0xd8;
  if (ext === "zip" || ext === "docx") return buf[0] === 0x50 && buf[1] === 0x4b;
  if (ext === "doc") return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  return false;
}
