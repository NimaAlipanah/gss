import { Body, Controller, Get, Param, Post, Put, Query, Req, UploadedFiles, UseInterceptors } from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { Request } from "express";
import {
  applicantInquirySchema,
  commentDecisionSchema,
  commentSchema,
  decisionSchema,
  f01Schema,
  fieldErrors,
  initialRejectSchema,
  referSchema,
  reassignSchema,
  releaseSchema,
  republishSchema,
  responseDraftSchema,
  submitSchema,
  unpublishSchema,
  categorySchema,
} from "@lims/shared";
import { InquiryService, ApplicantDto, F01Dto } from "./inquiry.service";
import { CommentService } from "./comment.service";
import { CategoryService } from "./category.service";
import { AuthUser, CurrentUser, metaOf, Public } from "../common/request";
import { DomainError } from "../common/errors";
import { Uploaded } from "../files/file.service";
import { resolveUploads, stripUploadFields } from "../files/jsonUpload";

@Controller("api")
export class InquiryController {
  constructor(
    private readonly inquiries: InquiryService,
    private readonly comments: CommentService,
    private readonly categories: CategoryService,
  ) {}

  @Public()
  @Get("faq/similar")
  similar(@Query("text") text = "") {
    return this.inquiries.similar(text);
  }

  @Public()
  @Get("faq")
  faq(@Query() query: Record<string, string>) {
    return this.inquiries.faqSearch(query);
  }

  @Public()
  @Get("faq/:id")
  faqOne(@Param("id") id: string) {
    return this.inquiries.faqDetail(id);
  }

  /** Owner-only: login required; non-owner → 404. Not @Public (ACL: 07-track-owner-only-acl.sql). */
  @Get("track/:code")
  track(@CurrentUser() user: AuthUser, @Param("code") code: string) {
    return this.inquiries.track(code, user);
  }

  @Get("inquiries")
  list(@CurrentUser() user: AuthUser, @Query() query: Record<string, string>) {
    return this.inquiries.list(user, query);
  }

  @Get("inquiries/:id")
  get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.inquiries.get(user, id);
  }

  @Get("inquiries/:id/history")
  history(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.inquiries.history(user, id);
  }

  @Post("inquiries")
  @UseInterceptors(FilesInterceptor("files", 10))
  create(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>, @UploadedFiles() files: Uploaded[] = [], @Req() req: Request) {
    const raw = unwrap(body) as Record<string, unknown>;
    const uploads = resolveUploads(files, raw);
    const dto = parse(applicantInquirySchema, stripUploadFields(raw));
    return this.inquiries.createApplicant(user, dto as ApplicantDto, uploads, metaOf(req, req.body as { rowVersion?: number }));
  }

  @Post("inquiries/f01")
  @UseInterceptors(FilesInterceptor("files", 10))
  f01(@CurrentUser() user: AuthUser, @Body() body: Record<string, unknown>, @UploadedFiles() files: Uploaded[] = [], @Req() req: Request) {
    const raw = unwrap(body) as Record<string, unknown>;
    const uploads = resolveUploads(files, raw);
    const dto = parse(f01Schema, stripUploadFields(raw));
    return this.inquiries.createF01(user, dto as F01Dto, uploads, metaOf(req, req.body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/accept")
  accept(@CurrentUser() user: AuthUser, @Param("id") id: string, @Req() req: Request) {
    return this.inquiries.accept(user, id, metaOf(req, req.body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/reject")
  reject(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.inquiries.rejectInitial(user, id, parse(initialRejectSchema, body), metaOf(req, req.body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/refer")
  refer(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.inquiries.refer(user, id, parse(referSchema, body), metaOf(req, req.body as { rowVersion?: number }));
  }

  @Put("inquiries/:id/response")
  save(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.inquiries.saveResponse(user, id, parse(responseDraftSchema, body), metaOf(req, req.body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/files")
  @UseInterceptors(FilesInterceptor("files", 10))
  addFiles(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() body: Record<string, unknown>,
    @UploadedFiles() files: Uploaded[] = [],
    @Req() req: Request,
  ) {
    const uploads = resolveUploads(files, body);
    return this.inquiries.addResponseFiles(user, id, uploads, metaOf(req, req.body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/submit")
  submit(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    const pub = parse(submitSchema, body ?? {});
    return this.inquiries.submitForApproval(user, id, metaOf(req, body as { rowVersion?: number }), pub);
  }

  @Post("inquiries/:id/decision")
  decide(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.inquiries.decide(user, id, parse(decisionSchema, body), metaOf(req, req.body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/withdraw")
  withdraw(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { rowVersion?: number }, @Req() req: Request) {
    return this.inquiries.withdraw(user, id, metaOf(req, body));
  }

  @Post("inquiries/:id/reassign")
  reassign(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.inquiries.reassign(user, id, parse(reassignSchema, body), metaOf(req, body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/release")
  release(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.inquiries.release(user, id, parse(releaseSchema, body), metaOf(req, body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/unpublish")
  unpublish(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.inquiries.unpublish(user, id, parse(unpublishSchema, body), metaOf(req, body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/republish")
  republish(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.inquiries.republish(user, id, parse(republishSchema, body), metaOf(req, body as { rowVersion?: number }));
  }

  @Post("inquiries/:id/archive")
  archive(@CurrentUser() user: AuthUser, @Param("id") id: string, @Req() req: Request) {
    return this.inquiries.archive(user, id, metaOf(req, req.body as { rowVersion?: number }));
  }

  @Post("faq/:id/use")
  use(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.inquiries.usePublished(user, id);
  }

  @Post("faq/:id/ratings")
  rate(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { helpful?: boolean }) {
    if (typeof body?.helpful !== "boolean") throw new DomainError("انتخاب مفید یا غیرمفید الزامی است", 400, "VALIDATION");
    return this.comments.rate(user, id, body.helpful);
  }

  @Post("faq/:id/comments")
  addComment(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.comments.create(user, id, parse(commentSchema, body), metaOf(req, req.body as { rowVersion?: number }));
  }

  @Public()
  @Get("faq/:id/comments")
  listComments(@Param("id") id: string) {
    return this.comments.publishedFor(id);
  }

  @Get("comments/mine")
  mine(@CurrentUser() user: AuthUser) {
    return this.comments.mine(user);
  }

  @Get("comments/inbox")
  inbox(@CurrentUser() user: AuthUser, @Query("status") status?: string) {
    return this.comments.inbox(user, status);
  }

  @Post("comments/:id/decision")
  commentDecision(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.comments.decide(user, id, parse(commentDecisionSchema, body), metaOf(req, req.body as { rowVersion?: number }));
  }

  @Get("categories")
  listCategories() {
    return this.categories.tree();
  }

  @Post("categories")
  createCategory(@CurrentUser() user: AuthUser, @Body() body: unknown, @Req() req: Request) {
    return this.categories.create(user, parse(categorySchema, body), metaOf(req));
  }

  @Put("categories/:id")
  updateCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: unknown, @Req() req: Request) {
    return this.categories.update(user, id, parse(categorySchema.partial(), body), metaOf(req));
  }

  @Post("categories/:id/delete")
  deleteCategory(@CurrentUser() user: AuthUser, @Param("id") id: string, @Req() req: Request) {
    return this.categories.remove(user, id, metaOf(req));
  }
}

function unwrap(body: Record<string, unknown>): unknown {
  if (typeof body?.payload === "string") return JSON.parse(body.payload);
  return body;
}

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    const fields = fieldErrors(result.error as never);
    const message = Object.values(fields)[0] ?? "لطفاً تمام فیلدهای الزامی را تکمیل کنید";
    throw new DomainError(message, 400, "VALIDATION", { fields });
  }
  return result.data;
}
