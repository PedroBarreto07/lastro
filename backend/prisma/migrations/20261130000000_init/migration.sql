-- CreateTable
CREATE TABLE "tbl_001_usuarios" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "tbl_002_ativos" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "ticker" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sector" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "basePriceCents" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE "tbl_003_operacoes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "assetId" INTEGER NOT NULL,
    "side" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "feesCents" INTEGER NOT NULL DEFAULT 0,
    "tradedAt" DATETIME NOT NULL,
    "noteCipher" TEXT,
    "noteIv" TEXT,
    "noteAuthTag" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tbl_003_operacoes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tbl_001_usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tbl_003_operacoes_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "tbl_002_ativos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tbl_004_teses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "assetId" INTEGER NOT NULL,
    "ciphertext" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "authTag" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "tbl_004_teses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tbl_001_usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tbl_004_teses_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "tbl_002_ativos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tbl_005_metas_alocacao" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "sector" TEXT NOT NULL,
    "targetBps" INTEGER NOT NULL,
    CONSTRAINT "tbl_005_metas_alocacao_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tbl_001_usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "tbl_006_alertas" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "assetId" INTEGER NOT NULL,
    "direction" TEXT NOT NULL,
    "targetCents" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "triggeredAt" DATETIME,
    "triggeredPriceCents" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tbl_006_alertas_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tbl_001_usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tbl_006_alertas_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "tbl_002_ativos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "tbl_001_usuarios_email_key" ON "tbl_001_usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_002_ativos_ticker_key" ON "tbl_002_ativos"("ticker");

-- CreateIndex
CREATE INDEX "tbl_003_operacoes_userId_tradedAt_idx" ON "tbl_003_operacoes"("userId", "tradedAt");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_004_teses_userId_assetId_key" ON "tbl_004_teses"("userId", "assetId");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_005_metas_alocacao_userId_sector_key" ON "tbl_005_metas_alocacao"("userId", "sector");

-- CreateIndex
CREATE INDEX "tbl_006_alertas_userId_active_idx" ON "tbl_006_alertas"("userId", "active");
