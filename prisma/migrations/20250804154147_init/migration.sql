-- CreateTable
CREATE TABLE "users" (
    "user_id" UUID NOT NULL,
    "nid_hash" TEXT NOT NULL,
    "totp_secret_encrypted" BYTEA NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMP(3),
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_nid_hash_key" ON "users"("nid_hash");
