import { Injectable, Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../common/prisma.service";
import { SettingsService } from "../settings/settings.service";
import { channels, ChannelCode } from "../integration/adapters";

export interface Notice {
  recipientIds: string[];
  eventCode: string;
  title: string;
  body: string;
  inquiryId?: string;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  /** درون‌سامانه در همان تراکنش. کانال بیرونی فقط ردیف PENDING است تا rollback پیامک نفرستد. */
  async fanout(tx: Prisma.TransactionClient, notice: Notice): Promise<void> {
    const settings = await this.settings.get();
    const ids = [...new Set(notice.recipientIds)].filter(Boolean);
    for (const recipientId of ids) {
      await tx.notification.create({
        data: {
          recipientId,
          eventCode: notice.eventCode,
          channel: "IN_APP",
          status: "SENT",
          title: notice.title,
          body: notice.body,
          inquiryId: notice.inquiryId,
        },
      });
      for (const channel of settings.channels) {
        if (channel === "IN_APP") continue;
        await tx.notification.create({
          data: {
            recipientId,
            eventCode: notice.eventCode,
            channel,
            status: "PENDING",
            title: notice.title,
            body: notice.body,
            inquiryId: notice.inquiryId,
          },
        });
      }
    }
  }

  async flushExternal(): Promise<void> {
    const pending = await this.prisma.notification.findMany({
      where: { status: "PENDING", channel: { not: "IN_APP" } },
      take: 50,
    });
    for (const row of pending) {
      const adapter = channels[row.channel as ChannelCode];
      if (!adapter) continue;
      try {
        const result = await adapter.send({ to: row.recipientId, title: row.title, body: row.body });
        await this.prisma.notification.update({ where: { id: row.id }, data: { status: result.ok ? "SENT" : "FAILED" } });
      } catch (error) {
        this.logger.warn(`کانال ${row.channel} خطا داد: ${(error as Error).message}`);
        await this.prisma.notification.update({ where: { id: row.id }, data: { status: "FAILED" } });
      }
    }
  }
}
