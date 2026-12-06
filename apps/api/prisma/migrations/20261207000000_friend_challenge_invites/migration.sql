-- Friend challenges: a code to join, and the shared question set.
ALTER TABLE "ChallengeSession" ADD COLUMN "code" TEXT;
ALTER TABLE "ChallengeSession" ADD COLUMN "questionSet" TEXT;
ALTER TABLE "ChallengeSession" ADD COLUMN "questionIndices" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
CREATE UNIQUE INDEX "ChallengeSession_code_key" ON "ChallengeSession"("code");

-- When each player submitted their score.
ALTER TABLE "ChallengeParticipant" ADD COLUMN "finishedAt" TIMESTAMP(3);
