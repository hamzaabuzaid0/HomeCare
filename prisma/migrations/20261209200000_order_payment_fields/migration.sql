-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "paymobOrderId" INTEGER,
ADD COLUMN     "paymobTransaction" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Order_paymobOrderId_key" ON "Order"("paymobOrderId");

