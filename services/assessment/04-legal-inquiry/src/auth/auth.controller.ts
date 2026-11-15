import { Body, Controller, Get, Post, Req } from "@nestjs/common";
import { Request } from "express";
import { AuthService } from "./auth.service";
import { CurrentUser, metaOf, Public, AuthUser } from "../common/request";
import { DomainError } from "../common/errors";

@Controller("api/auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get("captcha")
  captcha() {
    return this.auth.captcha();
  }

  @Public()
  @Post("login")
  login(@Body() body: { username?: string }, @Req() req: Request) {
    if (!body?.username) throw new DomainError("شناسه کاربری را وارد کنید", 400, "VALIDATION");
    return this.auth.login(body.username, metaOf(req));
  }

  @Post("logout")
  logout(@CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.auth.logout(user, metaOf(req)).then(() => ({ ok: true }));
  }

  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user);
  }
}
