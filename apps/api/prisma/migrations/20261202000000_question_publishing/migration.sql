CREATE TYPE "QuestionPackKind" AS ENUM ('PRACTICE', 'MOCK');

ALTER TABLE "Question"
  ALTER COLUMN "year" DROP NOT NULL,
  ALTER COLUMN "paper" DROP NOT NULL,
  ALTER COLUMN "number" DROP NOT NULL,
  ADD COLUMN "packKind" "QuestionPackKind",
  ADD COLUMN "packRevision" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE "PublishedQuestionPack" (
  "version" SERIAL NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "content" JSONB NOT NULL,
  CONSTRAINT "PublishedQuestionPack_pkey" PRIMARY KEY ("version")
);

CREATE UNIQUE INDEX "PublishedQuestionPack_fingerprint_key"
  ON "PublishedQuestionPack"("fingerprint");

INSERT INTO "Subject" ("id", "examId", "slug", "name", "createdAt", "updatedAt")
SELECT '7276aeec-7749-414a-8e97-a7e0db7ddef2', "id", 'general-mathematics', 'General Mathematics', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "ExamCategory" WHERE "slug" = 'senior-waec'
ON CONFLICT ("examId", "slug") DO NOTHING;
