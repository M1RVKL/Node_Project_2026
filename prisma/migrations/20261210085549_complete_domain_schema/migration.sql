/*
  Warnings:

  - You are about to drop the column `created_at` on the `matches` table. All the data in the column will be lost.
  - You are about to drop the column `capacity` on the `tournaments` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `tournaments` table. All the data in the column will be lost.
  - Added the required column `player1_id` to the `matches` table without a default value. This is not possible if the table is not empty.
  - Added the required column `player2_id` to the `matches` table without a default value. This is not possible if the table is not empty.
  - Added the required column `max_players` to the `tournaments` table without a default value. This is not possible if the table is not empty.
  - Added the required column `title` to the `tournaments` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "matches" DROP COLUMN "created_at",
ADD COLUMN     "player1_id" TEXT NOT NULL,
ADD COLUMN     "player2_id" TEXT NOT NULL,
ADD COLUMN     "round" INTEGER,
ADD COLUMN     "score_player1" INTEGER,
ADD COLUMN     "score_player2" INTEGER;

-- AlterTable
ALTER TABLE "tournaments" DROP COLUMN "capacity",
DROP COLUMN "name",
ADD COLUMN     "current_players" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "max_players" INTEGER NOT NULL,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN     "title" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "registrations" (
    "id" TEXT NOT NULL,
    "tournament_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "registered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "response_payload" JSONB,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "registrations_tournament_id_user_id_key" ON "registrations"("tournament_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_key_user_id_match_id_key" ON "idempotency_keys"("key", "user_id", "match_id");

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_player1_id_fkey" FOREIGN KEY ("player1_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_player2_id_fkey" FOREIGN KEY ("player2_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
