-- Segurança: dados pessoais cifrados, sessões revogáveis e bloqueio por tentativas.
--
-- Nome e e-mail saem das colunas em claro. SQL não sabe cifrar, então as linhas existentes
-- são copiadas com o marcador "legacy:" em emailHash; na inicialização da API o
-- UsersService cifra esses valores (AES-256-GCM) e grava o índice cego HMAC.

PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_tbl_001_usuarios" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "emailHash" TEXT NOT NULL,
    "emailEnc" TEXT NOT NULL,
    "nameEnc" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_tbl_001_usuarios" ("id", "emailHash", "emailEnc", "nameEnc", "passwordHash", "createdAt", "updatedAt")
SELECT "id", 'legacy:' || "id", "email", "name", "passwordHash", "createdAt", "updatedAt" FROM "tbl_001_usuarios";
DROP TABLE "tbl_001_usuarios";
ALTER TABLE "new_tbl_001_usuarios" RENAME TO "tbl_001_usuarios";
CREATE UNIQUE INDEX "tbl_001_usuarios_emailHash_key" ON "tbl_001_usuarios"("emailHash");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateTable
CREATE TABLE "tbl_010_sessoes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "prevTokenHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    CONSTRAINT "tbl_010_sessoes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tbl_001_usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "tbl_010_sessoes_tokenHash_key" ON "tbl_010_sessoes"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "tbl_010_sessoes_prevTokenHash_key" ON "tbl_010_sessoes"("prevTokenHash");

-- CreateIndex
CREATE INDEX "tbl_010_sessoes_userId_idx" ON "tbl_010_sessoes"("userId");

-- CreateTable
CREATE TABLE "tbl_011_tentativas_login" (
    "emailHash" TEXT NOT NULL PRIMARY KEY,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "updatedAt" DATETIME NOT NULL
);
