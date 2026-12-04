-- CreateEnum
CREATE TYPE "ConceptoPago" AS ENUM ('ADELANTO', 'PAGO_PARCIAL', 'CANCELACION');

-- CreateEnum
CREATE TYPE "MedioPago" AS ENUM ('EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA');

-- AlterTable
ALTER TABLE "Configuracion" ADD COLUMN     "adelantoMinimoPorcentaje" INTEGER NOT NULL DEFAULT 40,
ADD COLUMN     "permitirEntregaConSaldo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "plantillaAviso" TEXT NOT NULL DEFAULT 'Hola {cliente}, su pedido N.° {numero} de Reycal ya está listo para recoger. Saldo pendiente: S/ {saldo}. ¡Gracias por su preferencia!';

-- CreateTable
CREATE TABLE "Pago" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,
    "concepto" "ConceptoPago" NOT NULL,
    "medio" "MedioPago" NOT NULL,
    "fecha" DATE NOT NULL,
    "observacion" TEXT NOT NULL DEFAULT '',
    "registradoPorId" TEXT NOT NULL,
    "autorizadoPorId" TEXT,
    "anulado" BOOLEAN NOT NULL DEFAULT false,
    "motivoAnulacion" TEXT,
    "anuladoPorId" TEXT,
    "anuladoEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AvisoWhatsapp" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AvisoWhatsapp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Entrega" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "recibidoPor" TEXT NOT NULL,
    "dniRecibe" TEXT,
    "observacion" TEXT NOT NULL DEFAULT '',
    "usuarioId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Entrega_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Pago_pedidoId_fecha_idx" ON "Pago"("pedidoId", "fecha");

-- CreateIndex
CREATE INDEX "Pago_fecha_idx" ON "Pago"("fecha");

-- CreateIndex
CREATE INDEX "AvisoWhatsapp_pedidoId_creadoEn_idx" ON "AvisoWhatsapp"("pedidoId", "creadoEn");

-- CreateIndex
CREATE UNIQUE INDEX "Entrega_pedidoId_key" ON "Entrega"("pedidoId");

-- CreateIndex
CREATE INDEX "Entrega_creadoEn_idx" ON "Entrega"("creadoEn");

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "UsuarioPersonal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_autorizadoPorId_fkey" FOREIGN KEY ("autorizadoPorId") REFERENCES "UsuarioPersonal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_anuladoPorId_fkey" FOREIGN KEY ("anuladoPorId") REFERENCES "UsuarioPersonal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvisoWhatsapp" ADD CONSTRAINT "AvisoWhatsapp_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvisoWhatsapp" ADD CONSTRAINT "AvisoWhatsapp_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "UsuarioPersonal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entrega" ADD CONSTRAINT "Entrega_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entrega" ADD CONSTRAINT "Entrega_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "UsuarioPersonal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reglas invariantes en la base de datos.
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_monto_check" CHECK ("monto" > 0);
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_anulacion_check" CHECK (NOT "anulado" OR ("motivoAnulacion" IS NOT NULL AND "anuladoPorId" IS NOT NULL));
ALTER TABLE "Configuracion" ADD CONSTRAINT "Configuracion_adelanto_check" CHECK ("adelantoMinimoPorcentaje" BETWEEN 0 AND 100);
