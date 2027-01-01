ALTER TYPE "PublicationStatus" ADD VALUE IF NOT EXISTS 'publishing';

ALTER TABLE "SocialAccount" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "Publication" ADD COLUMN IF NOT EXISTS "linkUrl" TEXT;
ALTER TABLE "Publication" ADD COLUMN IF NOT EXISTS "mediaUrl" TEXT;
ALTER TABLE "Publication" ADD COLUMN IF NOT EXISTS "externalId" TEXT;
ALTER TABLE "Publication" ADD COLUMN IF NOT EXISTS "lastError" TEXT;
ALTER TABLE "Publication" ADD COLUMN IF NOT EXISTS "publishAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Interaction" ADD COLUMN IF NOT EXISTS "conversationExternalId" TEXT;

CREATE INDEX IF NOT EXISTS "SocialAccount_organizationId_platform_idx" ON "SocialAccount"("organizationId", "platform");
CREATE INDEX IF NOT EXISTS "Publication_organizationId_externalId_idx" ON "Publication"("organizationId", "externalId");
CREATE INDEX IF NOT EXISTS "Publication_status_scheduledAt_idx" ON "Publication"("status", "scheduledAt");
CREATE INDEX IF NOT EXISTS "Contact_organizationId_sourcePlatform_sourceHandle_idx" ON "Contact"("organizationId", "sourcePlatform", "sourceHandle");
CREATE UNIQUE INDEX IF NOT EXISTS "Interaction_organizationId_externalId_key" ON "Interaction"("organizationId", "externalId");
CREATE INDEX IF NOT EXISTS "Interaction_organizationId_conversationExternalId_idx" ON "Interaction"("organizationId", "conversationExternalId");
CREATE INDEX IF NOT EXISTS "Interaction_organizationId_receivedAt_idx" ON "Interaction"("organizationId", "receivedAt");
