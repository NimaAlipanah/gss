-- DDL کامل نصب تازه — استعلامات حقوقی (lims) روی DB محصول campaign_lims
-- اجرا: psql -d campaign_lims -f databases/assessment/04-legal-inquiry/lims.schema.sql
-- جداول زیر اسکیمای lims ساخته می‌شوند (سرویس با ?schema=lims وصل می‌شود).
-- منبع حقیقت: services/assessment/04-legal-inquiry/prisma/migrations (sync با Prisma migrate)

CREATE SCHEMA IF NOT EXISTS lims;
SET search_path TO lims, public;

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'DIRECTOR_GENERAL', 'LEGAL_EXPERT', 'TEACHER', 'STUDENT', 'PUBLIC', 'AUDITOR');

-- CreateEnum
CREATE TYPE "DataScope" AS ENUM ('NATIONAL', 'PROVINCE');

-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('SUBMITTED', 'IN_REVIEW', 'PENDING_APPROVAL', 'RETURNED', 'APPROVED', 'PUBLISHED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ApplicantType" AS ENUM ('TEACHER', 'STUDENT', 'PUBLIC', 'HEIR', 'STAFF');

-- CreateEnum
CREATE TYPE "InquirySource" AS ENUM ('PORTAL', 'PARGAR', 'EXPERT');

-- CreateEnum
CREATE TYPE "ResponseApproval" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'RETURNED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CommentType" AS ENUM ('NORMAL', 'SUPPLEMENTARY', 'ERROR_REPORT');

-- CreateEnum
CREATE TYPE "CommentStatus" AS ENUM ('PENDING_EXPERT', 'APPROVED', 'REJECTED', 'PENDING_MANAGER');

-- CreateEnum
CREATE TYPE "AttachmentOwner" AS ENUM ('INQUIRY', 'RESPONSE');

-- CreateEnum
CREATE TYPE "ScanStatus" AS ENUM ('PENDING', 'CLEAN', 'INFECTED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "NotifyChannel" AS ENUM ('IN_APP', 'SMS', 'SHAD', 'BALE', 'EMAIL');

-- CreateEnum
CREATE TYPE "NotifyStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "PargarDirection" AS ENUM ('OUTBOUND', 'INBOUND');

-- CreateEnum
CREATE TYPE "PargarStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "scope" "DataScope" NOT NULL DEFAULT 'NATIONAL',
    "province" TEXT,
    "orgUnit" TEXT,
    "email" TEXT,
    "personnelCode" TEXT,
    "nationalCodeEnc" TEXT,
    "nationalCodeBlind" TEXT,
    "phoneEnc" TEXT,
    "phoneBlind" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiries" (
    "id" TEXT NOT NULL,
    "trackingCode" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "searchText" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "submitterId" TEXT NOT NULL,
    "applicantType" "ApplicantType" NOT NULL,
    "province" TEXT NOT NULL,
    "phoneEnc" TEXT,
    "phoneBlind" TEXT,
    "contactEmail" TEXT,
    "nationalCodeEnc" TEXT,
    "nationalCodeBlind" TEXT,
    "personnelCode" TEXT,
    "source" "InquirySource" NOT NULL DEFAULT 'PORTAL',
    "status" "InquiryStatus" NOT NULL,
    "assignedExpertId" TEXT,
    "revisionCount" INTEGER NOT NULL DEFAULT 0,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "tags" TEXT[],
    "publishedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "stepStartedAt" TIMESTAMP(3),
    "stepDueAt" TIMESTAMP(3),
    "remindersSent" INTEGER NOT NULL DEFAULT 0,
    "slaBreachedAt" TIMESTAMP(3),
    "rejectReason" TEXT,
    "rejectNote" TEXT,
    "rejectedByRole" "Role",
    "similarityOverride" TEXT,
    "pargarLetterNo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "response_versions" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "references" JSONB NOT NULL,
    "expertId" TEXT NOT NULL,
    "approvalStatus" "ResponseApproval" NOT NULL DEFAULT 'DRAFT',
    "returnNote" TEXT,
    "returnReason" TEXT,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "signedAt" TIMESTAMP(3),
    "signature" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "response_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "decisions" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "responseVersionId" TEXT,
    "decision" TEXT NOT NULL,
    "reasonCode" TEXT,
    "note" TEXT,
    "decidedById" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" TEXT NOT NULL,
    "ownerType" "AttachmentOwner" NOT NULL,
    "inquiryId" TEXT,
    "responseId" TEXT,
    "fileName" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "scanStatus" "ScanStatus" NOT NULL DEFAULT 'PENDING',
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comments" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "CommentType" NOT NULL,
    "text" TEXT NOT NULL,
    "status" "CommentStatus" NOT NULL DEFAULT 'PENDING_EXPERT',
    "rejectReason" TEXT,
    "expertReply" TEXT,
    "decidedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ratings" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "helpful" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "seq" SERIAL NOT NULL,
    "actionType" TEXT NOT NULL,
    "userId" TEXT,
    "actionAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prevStatus" TEXT,
    "nextStatus" TEXT,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "ip" TEXT,
    "correlationId" TEXT,
    "hashPrev" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("seq")
);

-- CreateTable
CREATE TABLE "workflow_logs" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "actorId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "eventCode" TEXT NOT NULL,
    "channel" "NotifyChannel" NOT NULL,
    "status" "NotifyStatus" NOT NULL DEFAULT 'SENT',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "inquiryId" TEXT,
    "readAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pargar_messages" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT,
    "direction" "PargarDirection" NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "PargarStatus" NOT NULL,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "letterNo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pargar_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sla_timers" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "remindersSent" INTEGER NOT NULL DEFAULT 0,
    "breachedAt" TIMESTAMP(3),

    CONSTRAINT "sla_timers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "key" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "response" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "captchas" (
    "id" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "captchas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "error_logs" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counters" (
    "id" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "counters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_nationalCodeBlind_key" ON "users"("nationalCodeBlind");

-- CreateIndex
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");

-- CreateIndex
CREATE INDEX "categories_parentId_idx" ON "categories"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "inquiries_trackingCode_key" ON "inquiries"("trackingCode");

-- CreateIndex
CREATE INDEX "inquiries_status_assignedExpertId_idx" ON "inquiries"("status", "assignedExpertId");

-- CreateIndex
CREATE INDEX "inquiries_submitterId_createdAt_idx" ON "inquiries"("submitterId", "createdAt");

-- CreateIndex
CREATE INDEX "inquiries_categoryId_createdAt_idx" ON "inquiries"("categoryId", "createdAt");

-- CreateIndex
CREATE INDEX "inquiries_province_status_idx" ON "inquiries"("province", "status");

-- CreateIndex
CREATE INDEX "inquiries_nationalCodeBlind_createdAt_idx" ON "inquiries"("nationalCodeBlind", "createdAt");

-- CreateIndex
CREATE INDEX "response_versions_inquiryId_idx" ON "response_versions"("inquiryId");

-- CreateIndex
CREATE UNIQUE INDEX "response_versions_inquiryId_version_key" ON "response_versions"("inquiryId", "version");

-- CreateIndex
CREATE INDEX "decisions_inquiryId_idx" ON "decisions"("inquiryId");

-- CreateIndex
CREATE INDEX "attachments_inquiryId_idx" ON "attachments"("inquiryId");

-- CreateIndex
CREATE INDEX "attachments_responseId_idx" ON "attachments"("responseId");

-- CreateIndex
CREATE INDEX "comments_inquiryId_status_idx" ON "comments"("inquiryId", "status");

-- CreateIndex
CREATE INDEX "comments_userId_createdAt_idx" ON "comments"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ratings_inquiryId_userId_key" ON "ratings"("inquiryId", "userId");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_actionAt_idx" ON "audit_logs"("actionAt");

-- CreateIndex
CREATE INDEX "workflow_logs_inquiryId_createdAt_idx" ON "workflow_logs"("inquiryId", "createdAt");

-- CreateIndex
CREATE INDEX "notifications_recipientId_readAt_idx" ON "notifications"("recipientId", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "pargar_messages_idempotencyKey_key" ON "pargar_messages"("idempotencyKey");

-- CreateIndex
CREATE INDEX "pargar_messages_status_idx" ON "pargar_messages"("status");

-- CreateIndex
CREATE INDEX "sla_timers_inquiryId_idx" ON "sla_timers"("inquiryId");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_submitterId_fkey" FOREIGN KEY ("submitterId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_assignedExpertId_fkey" FOREIGN KEY ("assignedExpertId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "response_versions" ADD CONSTRAINT "response_versions_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "response_versions" ADD CONSTRAINT "response_versions_expertId_fkey" FOREIGN KEY ("expertId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_responseVersionId_fkey" FOREIGN KEY ("responseVersionId") REFERENCES "response_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_responseId_fkey" FOREIGN KEY ("responseId") REFERENCES "response_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_logs" ADD CONSTRAINT "workflow_logs_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pargar_messages" ADD CONSTRAINT "pargar_messages_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sla_timers" ADD CONSTRAINT "sla_timers_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "inquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TYPE "InquiryStatus" ADD VALUE IF NOT EXISTS 'CLOSED';
ALTER TYPE "InquiryStatus" ADD VALUE IF NOT EXISTS 'UNPUBLISHED';

ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "publishToFaq" BOOLEAN;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "publishProposed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "publicTitle" TEXT;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "publicQuestion" TEXT;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "closeReason" TEXT;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMP(3);
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "rowVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "referralCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "referralHistory" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "expiredStage" TEXT;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "unpublishReason" TEXT;
ALTER TABLE "inquiries" ADD COLUMN IF NOT EXISTS "unpublishNote" TEXT;
-- پایان schema
