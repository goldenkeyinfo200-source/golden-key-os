CREATE TABLE "OfficialLetter" (
 "id" TEXT NOT NULL PRIMARY KEY, "direction" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "companyId" TEXT, "year" INTEGER NOT NULL, "number" TEXT, "recipient" TEXT NOT NULL,
 "subject" TEXT NOT NULL, "content" TEXT NOT NULL, "externalNumber" TEXT, "attachmentUrl" TEXT,
 "verificationToken" TEXT, "approvedAt" TIMESTAMP(3), "approvedById" TEXT,
 "createdById" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "OfficialLetter_number_key" ON "OfficialLetter"("number");
CREATE UNIQUE INDEX "OfficialLetter_verificationToken_key" ON "OfficialLetter"("verificationToken");
CREATE INDEX "OfficialLetter_companyId_direction_createdAt_idx" ON "OfficialLetter"("companyId","direction","createdAt");
CREATE TABLE "OfficialLetterSequence" ("id" TEXT NOT NULL PRIMARY KEY, "lastValue" INTEGER NOT NULL DEFAULT 0);
