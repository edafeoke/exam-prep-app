ALTER TABLE "User" ADD COLUMN "mobileDeviceHash" TEXT;

CREATE UNIQUE INDEX "User_mobileDeviceHash_key" ON "User"("mobileDeviceHash");
