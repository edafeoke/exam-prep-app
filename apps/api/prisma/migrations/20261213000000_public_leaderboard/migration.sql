-- Public leaderboard: students choose a public name and appear by default
-- (they can leave). Additive; existing students are switched on.

-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN     "publicName" TEXT,
ALTER COLUMN "leaderboardOptIn" SET DEFAULT true;

UPDATE "UserProfile" p
SET "leaderboardOptIn" = true
FROM "User" u
WHERE u.id = p."userId" AND u.role = 'STUDENT' AND u."deletedAt" IS NULL;
