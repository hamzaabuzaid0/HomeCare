-- CreateTable
CREATE TABLE "UsageLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsageLimit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "UsageLimit_resetAt_idx" ON "UsageLimit"("resetAt");

