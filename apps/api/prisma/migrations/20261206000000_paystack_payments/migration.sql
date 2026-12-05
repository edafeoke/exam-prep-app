-- Student codes let a parent pay on the website for a student's account.
ALTER TABLE "User" ADD COLUMN "studentCode" TEXT;
CREATE UNIQUE INDEX "User_studentCode_key" ON "User"("studentCode");

-- When Paystack confirmed the payment.
ALTER TABLE "PaymentTransaction" ADD COLUMN "paidAt" TIMESTAMP(3);
