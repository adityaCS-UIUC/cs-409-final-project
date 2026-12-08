ALTER TABLE "Template"
ADD COLUMN "backgroundId" TEXT,
ADD COLUMN "headlineLabel" TEXT NOT NULL DEFAULT 'Headline',
ADD COLUMN "sublineLabel" TEXT NOT NULL DEFAULT 'Subline',
ADD COLUMN "headlineDefault" TEXT,
ADD COLUMN "sublineDefault" TEXT;
CREATE TABLE "Asset" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "data" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "TemplateUse" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "templateId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "TemplateUse_createdAt_templateId_idx" ON "TemplateUse"("createdAt", "templateId");
