-- CreateTable
CREATE TABLE "tbl_007_movimentacoes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "occurredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tbl_007_movimentacoes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tbl_001_usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tbl_008_ordens" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "assetId" INTEGER NOT NULL,
    "side" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "limitPriceCents" INTEGER,
    "status" TEXT NOT NULL,
    "filledPriceCents" INTEGER,
    "feesCents" INTEGER NOT NULL DEFAULT 0,
    "tradeId" TEXT,
    "rejectReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "filledAt" DATETIME,
    CONSTRAINT "tbl_008_ordens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tbl_001_usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tbl_008_ordens_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "tbl_002_ativos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tbl_009_favoritos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "assetId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tbl_009_favoritos_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tbl_001_usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tbl_009_favoritos_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "tbl_002_ativos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "tbl_007_movimentacoes_userId_occurredAt_idx" ON "tbl_007_movimentacoes"("userId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_008_ordens_tradeId_key" ON "tbl_008_ordens"("tradeId");

-- CreateIndex
CREATE INDEX "tbl_008_ordens_userId_createdAt_idx" ON "tbl_008_ordens"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "tbl_008_ordens_status_idx" ON "tbl_008_ordens"("status");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_009_favoritos_userId_assetId_key" ON "tbl_009_favoritos"("userId", "assetId");
