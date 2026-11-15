import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import { Response } from "express";
import { PrismaService } from "./prisma.service";
import { DomainError } from "./errors";

@Catch()
export class HttpFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpFilter.name);

  constructor(private readonly prisma: PrismaService) {}

  async catch(exception: unknown, host: ArgumentsHost): Promise<void> {
    const res = host.switchToHttp().getResponse<Response>();
    if (exception instanceof DomainError) {
      res.status(exception.status).json({
        statusCode: exception.status,
        message: exception.message,
        code: exception.code,
        ...(exception.extra ?? {}),
      });
      return;
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message =
        typeof body === "string"
          ? body
          : Array.isArray((body as { message?: unknown }).message)
            ? ((body as { message: string[] }).message.join("، "))
            : ((body as { message?: string }).message ?? "درخواست نامعتبر است");
      res.status(status).json({ statusCode: status, message });
      return;
    }
    this.logger.error(exception instanceof Error ? exception.stack : exception);
    try {
      await this.prisma.errorLog.create({
        data: {
          source: "api",
          message: exception instanceof Error ? exception.message : "unknown",
          detail: exception instanceof Error ? exception.stack?.slice(0, 2000) : undefined,
        },
      });
    } catch {
      /* پایگاه ممکن است هنوز آماده نباشد */
    }
    res.status(500).json({ statusCode: 500, message: "خطای داخلی سامانه. رخداد برای بررسی ثبت شد." });
  }
}
