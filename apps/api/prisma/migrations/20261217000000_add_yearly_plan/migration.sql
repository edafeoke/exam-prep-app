INSERT INTO "Plan" ("id", "name", "description", "days", "amountMinor", "currency", "sortOrder", "updatedAt")
VALUES ('yearly', 'Yearly', 'One payment for a full year of Premium.', 365, 1200000, 'NGN', 3, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
