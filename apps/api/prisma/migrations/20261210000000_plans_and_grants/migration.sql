-- Plans move from code into the database so admins can change prices; admins
-- can also give or take back Premium. Additive only: existing subscriptions
-- keep working (source defaults to PAYMENT, days falls back to the plan).

-- CreateEnum
CREATE TYPE "SubscriptionSource" AS ENUM ('PAYMENT', 'GRANT');

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "days" INTEGER,
ADD COLUMN     "grantedById" UUID,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "revokeReason" TEXT,
ADD COLUMN     "revokedAt" TIMESTAMP(3),
ADD COLUMN     "revokedById" UUID,
ADD COLUMN     "source" "SubscriptionSource" NOT NULL DEFAULT 'PAYMENT';

-- CreateTable
CREATE TABLE "Plan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'NGN',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);


-- The two plans that were in code, with today's prices.
INSERT INTO "Plan" ("id", "name", "description", "days", "amountMinor", "currency", "sortOrder", "updatedAt")
VALUES
  ('monthly', 'Monthly', 'Premium for 30 days.', 30, 150000, 'NGN', 1, CURRENT_TIMESTAMP),
  ('exam-season', 'Exam season pass', 'Premium for 90 days, through exam season.', 90, 400000, 'NGN', 2, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
