-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RolPersonal" AS ENUM ('ADMIN', 'ATENCION');

-- CreateEnum
CREATE TYPE "EstadoSolicitudCotizacion" AS ENUM ('NUEVA', 'CONTACTADA', 'CONVERTIDA', 'DESCARTADA');

-- CreateTable
CREATE TABLE "UsuarioPersonal" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "rol" "RolPersonal" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsuarioPersonal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolicitudCotizacion" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "estado" "EstadoSolicitudCotizacion" NOT NULL DEFAULT 'NUEVA',
    "prendaSlug" TEXT NOT NULL,
    "prendaNombre" TEXT NOT NULL,
    "precioBaseCentimos" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "material" TEXT NOT NULL,
    "personalizacion" TEXT NOT NULL,
    "tallas" JSONB NOT NULL,
    "listaPosterior" BOOLEAN NOT NULL,
    "detalles" TEXT NOT NULL DEFAULT '',
    "fechaNecesaria" DATE NOT NULL,
    "tipoCliente" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "email" TEXT,
    "aceptaContacto" BOOLEAN NOT NULL,
    "consentimientoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subtotalCentimos" INTEGER NOT NULL,
    "descuentoPorcentaje" INTEGER NOT NULL,
    "totalCentimos" INTEGER NOT NULL,
    "notasInternas" TEXT NOT NULL DEFAULT '',
    "contactadaEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SolicitudCotizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntentoEnvio" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntentoEnvio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UsuarioPersonal_email_key" ON "UsuarioPersonal"("email");

-- CreateIndex
CREATE UNIQUE INDEX "SolicitudCotizacion_codigo_key" ON "SolicitudCotizacion"("codigo");

-- CreateIndex
CREATE INDEX "SolicitudCotizacion_estado_creadoEn_idx" ON "SolicitudCotizacion"("estado", "creadoEn");

-- CreateIndex
CREATE INDEX "SolicitudCotizacion_creadoEn_idx" ON "SolicitudCotizacion"("creadoEn");

-- CreateIndex
CREATE INDEX "IntentoEnvio_clave_creadoEn_idx" ON "IntentoEnvio"("clave", "creadoEn");

-- Reglas invariantes: el importe se expresa en céntimos y el consentimiento es obligatorio.
ALTER TABLE "SolicitudCotizacion" ADD CONSTRAINT "solicitud_datos_validos" CHECK ("cantidad" BETWEEN 1 AND 10000 AND "whatsapp" ~ '^9[0-9]{8}$' AND "aceptaContacto" = true AND "precioBaseCentimos" >= 0 AND "subtotalCentimos" = "precioBaseCentimos" * "cantidad" AND "descuentoPorcentaje" = CASE WHEN "cantidad" >= 25 THEN 10 ELSE 0 END AND "totalCentimos" = round("subtotalCentimos"::numeric * (100 - "descuentoPorcentaje") / 100)::integer);
