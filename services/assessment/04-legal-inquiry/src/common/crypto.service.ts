import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "crypto";
import { Injectable, Logger } from "@nestjs/common";
import { normalizePersian } from "@lims/shared";

const DEFAULT_DATA = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const DEFAULT_BLIND = "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";

@Injectable()
export class CryptoService {
  private readonly logger = new Logger(CryptoService.name);
  private readonly key: Buffer;
  private readonly blind: Buffer;
  readonly usingDefaultKey: boolean;

  constructor() {
    const data = process.env.DATA_KEY_HEX || DEFAULT_DATA;
    const blind = process.env.BLIND_KEY_HEX || DEFAULT_BLIND;
    if (!/^[0-9a-fA-F]{64}$/.test(data) || !/^[0-9a-fA-F]{64}$/.test(blind)) {
      throw new Error("DATA_KEY_HEX و BLIND_KEY_HEX باید ۶۴ نویسه هگز باشند");
    }
    this.key = Buffer.from(data, "hex");
    this.blind = Buffer.from(blind, "hex");
    this.usingDefaultKey = data === DEFAULT_DATA;
    if (this.usingDefaultKey) {
      this.logger.warn("کلید رمزنگاری پیش‌فرض توسعه فعال است. در استقرار واقعی آن را عوض کنید.");
    }
  }

  encrypt(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString("base64")}.${tag.toString("base64")}.${enc.toString("base64")}`;
  }

  decrypt(payload: string | null | undefined): string {
    if (!payload) return "";
    const [ivB64, tagB64, dataB64] = payload.split(".");
    if (!ivB64 || !tagB64 || !dataB64) return "";
    const decipher = createDecipheriv("aes-256-gcm", this.key, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const out = Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]);
    return out.toString("utf8");
  }

  blindIndex(plain: string): string {
    return createHmac("sha256", this.blind).update(normalizePersian(plain)).digest("hex");
  }
}
