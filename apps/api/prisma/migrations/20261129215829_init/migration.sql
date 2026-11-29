-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('PENDING', 'APPROVED', 'FEATURED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ShareAccess" AS ENUM ('VIEW', 'REMIX');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT,
    "googleId" TEXT,
    "role" "Role" NOT NULL DEFAULT 'STUDENT',
    "college" TEXT,
    "major" TEXT,
    "gradYear" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Template" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "art" TEXT NOT NULL,
    "style" TEXT NOT NULL,
    "college" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "palette" TEXT,
    "fonts" TEXT NOT NULL,
    "pos" TEXT NOT NULL,
    "logo" BOOLEAN NOT NULL DEFAULT false,
    "upper" BOOLEAN NOT NULL DEFAULT false,
    "headlineSize" INTEGER,
    "status" "TemplateStatus" NOT NULL DEFAULT 'APPROVED',
    "useCount" INTEGER NOT NULL DEFAULT 0,
    "submittedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Banner" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "design" JSONB NOT NULL,
    "shareCode" TEXT,
    "shareAccess" "ShareAccess" NOT NULL DEFAULT 'VIEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Banner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BannerVersion" (
    "id" TEXT NOT NULL,
    "bannerId" TEXT NOT NULL,
    "n" INTEGER NOT NULL,
    "design" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BannerVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");

-- CreateIndex
CREATE UNIQUE INDEX "Template_slug_key" ON "Template"("slug");

-- CreateIndex
CREATE INDEX "Template_status_useCount_idx" ON "Template"("status", "useCount");

-- CreateIndex
CREATE UNIQUE INDEX "Banner_shareCode_key" ON "Banner"("shareCode");

-- CreateIndex
CREATE INDEX "Banner_userId_updatedAt_idx" ON "Banner"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "BannerVersion_bannerId_n_key" ON "BannerVersion"("bannerId", "n");

-- AddForeignKey
ALTER TABLE "Template" ADD CONSTRAINT "Template_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Banner" ADD CONSTRAINT "Banner_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Banner" ADD CONSTRAINT "Banner_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BannerVersion" ADD CONSTRAINT "BannerVersion_bannerId_fkey" FOREIGN KEY ("bannerId") REFERENCES "Banner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
