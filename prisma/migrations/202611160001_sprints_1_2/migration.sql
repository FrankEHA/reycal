-- CreateEnum
CREATE TYPE "TipoCliente" AS ENUM ('INDIVIDUAL', 'INSTITUCIONAL');

-- CreateEnum
CREATE TYPE "EstadoPedido" AS ENUM ('REGISTRADO', 'EN_CONFECCION', 'CONTROL_CALIDAD', 'EN_ALMACEN', 'ENTREGADO');

-- CreateEnum
CREATE TYPE "EstadoCotizacion" AS ENUM ('PENDIENTE', 'ACEPTADA', 'CONVERTIDA', 'VENCIDA');

-- CreateEnum
CREATE TYPE "OrigenCotizacion" AS ENUM ('PANEL', 'CATALOGO');

-- AlterEnum
ALTER TYPE "RolPersonal" ADD VALUE 'TALLER';

-- CreateTable
CREATE TABLE "Cliente" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoCliente" NOT NULL,
    "nombre" TEXT NOT NULL,
    "documento" TEXT,
    "telefono" TEXT,
    "email" TEXT,
    "direccion" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prenda" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "precioDesde" DECIMAL(10,2) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Prenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Material" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListaPrecio" (
    "id" SERIAL NOT NULL,
    "prendaId" INTEGER NOT NULL,
    "materialId" INTEGER NOT NULL,
    "precio" DECIMAL(10,2) NOT NULL,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ListaPrecio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DescuentoVolumen" (
    "id" SERIAL NOT NULL,
    "cantidadMinima" INTEGER NOT NULL,
    "porcentaje" INTEGER NOT NULL,

    CONSTRAINT "DescuentoVolumen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Configuracion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "vigenciaCotizacionDias" INTEGER NOT NULL DEFAULT 7,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Configuracion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pedido" (
    "id" SERIAL NOT NULL,
    "numero" TEXT NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "fechaEntrega" DATE NOT NULL,
    "estado" "EstadoPedido" NOT NULL DEFAULT 'REGISTRADO',
    "observaciones" TEXT NOT NULL DEFAULT '',
    "subtotal" DECIMAL(10,2) NOT NULL,
    "porcentajeDescuento" INTEGER NOT NULL DEFAULT 0,
    "descuento" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(10,2) NOT NULL,
    "cotizacionId" INTEGER,
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PedidoItem" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "prendaId" INTEGER NOT NULL,
    "materialId" INTEGER,
    "personalizacion" TEXT NOT NULL DEFAULT '',
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" DECIMAL(10,2) NOT NULL,
    "aLaMedida" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PedidoItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TallaPersona" (
    "id" SERIAL NOT NULL,
    "itemId" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "talla" TEXT NOT NULL,

    CONSTRAINT "TallaPersona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedidaPersona" (
    "id" SERIAL NOT NULL,
    "itemId" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "pecho" DECIMAL(5,1),
    "cintura" DECIMAL(5,1),
    "cadera" DECIMAL(5,1),
    "largo" DECIMAL(5,1),
    "manga" DECIMAL(5,1),
    "observacion" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "MedidaPersona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistorialEstado" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "estadoAnterior" "EstadoPedido",
    "estadoNuevo" "EstadoPedido" NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistorialEstado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cotizacion" (
    "id" SERIAL NOT NULL,
    "numero" TEXT NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "subtotal" DECIMAL(10,2) NOT NULL,
    "porcentajeDescuento" INTEGER NOT NULL,
    "descuento" DECIMAL(10,2) NOT NULL,
    "total" DECIMAL(10,2) NOT NULL,
    "vigenteHasta" DATE NOT NULL,
    "estado" "EstadoCotizacion" NOT NULL DEFAULT 'PENDIENTE',
    "origen" "OrigenCotizacion" NOT NULL DEFAULT 'PANEL',
    "observaciones" TEXT NOT NULL DEFAULT '',
    "solicitudId" INTEGER,
    "creadoPorId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cotizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CotizacionItem" (
    "id" SERIAL NOT NULL,
    "cotizacionId" INTEGER NOT NULL,
    "prendaId" INTEGER NOT NULL,
    "materialId" INTEGER,
    "personalizacion" TEXT NOT NULL DEFAULT '',
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "CotizacionItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_documento_key" ON "Cliente"("documento");

-- CreateIndex
CREATE INDEX "Cliente_nombre_idx" ON "Cliente"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Prenda_slug_key" ON "Prenda"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Material_nombre_key" ON "Material"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "ListaPrecio_prendaId_materialId_key" ON "ListaPrecio"("prendaId", "materialId");

-- CreateIndex
CREATE UNIQUE INDEX "DescuentoVolumen_cantidadMinima_key" ON "DescuentoVolumen"("cantidadMinima");

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_numero_key" ON "Pedido"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_cotizacionId_key" ON "Pedido"("cotizacionId");

-- CreateIndex
CREATE INDEX "Pedido_clienteId_idx" ON "Pedido"("clienteId");

-- CreateIndex
CREATE INDEX "Pedido_estado_fechaEntrega_idx" ON "Pedido"("estado", "fechaEntrega");

-- CreateIndex
CREATE INDEX "Pedido_fechaEntrega_idx" ON "Pedido"("fechaEntrega");

-- CreateIndex
CREATE INDEX "PedidoItem_pedidoId_idx" ON "PedidoItem"("pedidoId");

-- CreateIndex
CREATE INDEX "TallaPersona_itemId_idx" ON "TallaPersona"("itemId");

-- CreateIndex
CREATE INDEX "MedidaPersona_itemId_idx" ON "MedidaPersona"("itemId");

-- CreateIndex
CREATE INDEX "HistorialEstado_pedidoId_creadoEn_idx" ON "HistorialEstado"("pedidoId", "creadoEn");

-- CreateIndex
CREATE UNIQUE INDEX "Cotizacion_numero_key" ON "Cotizacion"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Cotizacion_solicitudId_key" ON "Cotizacion"("solicitudId");

-- CreateIndex
CREATE INDEX "Cotizacion_estado_vigenteHasta_idx" ON "Cotizacion"("estado", "vigenteHasta");

-- CreateIndex
CREATE INDEX "Cotizacion_clienteId_idx" ON "Cotizacion"("clienteId");

-- CreateIndex
CREATE INDEX "CotizacionItem_cotizacionId_idx" ON "CotizacionItem"("cotizacionId");

-- AddForeignKey
ALTER TABLE "ListaPrecio" ADD CONSTRAINT "ListaPrecio_prendaId_fkey" FOREIGN KEY ("prendaId") REFERENCES "Prenda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListaPrecio" ADD CONSTRAINT "ListaPrecio_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_cotizacionId_fkey" FOREIGN KEY ("cotizacionId") REFERENCES "Cotizacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "UsuarioPersonal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoItem" ADD CONSTRAINT "PedidoItem_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoItem" ADD CONSTRAINT "PedidoItem_prendaId_fkey" FOREIGN KEY ("prendaId") REFERENCES "Prenda"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoItem" ADD CONSTRAINT "PedidoItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TallaPersona" ADD CONSTRAINT "TallaPersona_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "PedidoItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedidaPersona" ADD CONSTRAINT "MedidaPersona_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "PedidoItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistorialEstado" ADD CONSTRAINT "HistorialEstado_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistorialEstado" ADD CONSTRAINT "HistorialEstado_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "UsuarioPersonal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cotizacion" ADD CONSTRAINT "Cotizacion_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cotizacion" ADD CONSTRAINT "Cotizacion_solicitudId_fkey" FOREIGN KEY ("solicitudId") REFERENCES "SolicitudCotizacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cotizacion" ADD CONSTRAINT "Cotizacion_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "UsuarioPersonal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CotizacionItem" ADD CONSTRAINT "CotizacionItem_cotizacionId_fkey" FOREIGN KEY ("cotizacionId") REFERENCES "Cotizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CotizacionItem" ADD CONSTRAINT "CotizacionItem_prendaId_fkey" FOREIGN KEY ("prendaId") REFERENCES "Prenda"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CotizacionItem" ADD CONSTRAINT "CotizacionItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Reglas invariantes también en la base de datos.
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_montos_check" CHECK ("subtotal" >= 0 AND "descuento" >= 0 AND "total" >= 0 AND "porcentajeDescuento" BETWEEN 0 AND 100);
ALTER TABLE "PedidoItem" ADD CONSTRAINT "PedidoItem_cantidad_check" CHECK ("cantidad" > 0 AND "precioUnitario" >= 0);
ALTER TABLE "Cotizacion" ADD CONSTRAINT "Cotizacion_montos_check" CHECK ("subtotal" >= 0 AND "descuento" >= 0 AND "total" >= 0 AND "porcentajeDescuento" BETWEEN 0 AND 100);
ALTER TABLE "CotizacionItem" ADD CONSTRAINT "CotizacionItem_cantidad_check" CHECK ("cantidad" > 0 AND "precioUnitario" >= 0);
ALTER TABLE "ListaPrecio" ADD CONSTRAINT "ListaPrecio_precio_check" CHECK ("precio" >= 0);
ALTER TABLE "DescuentoVolumen" ADD CONSTRAINT "DescuentoVolumen_check" CHECK ("cantidadMinima" > 0 AND "porcentaje" BETWEEN 0 AND 100);
ALTER TABLE "Configuracion" ADD CONSTRAINT "Configuracion_unica_check" CHECK ("id" = 1 AND "vigenciaCotizacionDias" BETWEEN 1 AND 365);

-- El descuento de las solicitudes públicas ahora sale de la tabla DescuentoVolumen:
-- se sustituye la regla fija (10 % desde 25) por una que solo exige coherencia.
ALTER TABLE "SolicitudCotizacion" DROP CONSTRAINT "solicitud_datos_validos";
ALTER TABLE "SolicitudCotizacion" ADD CONSTRAINT "solicitud_datos_validos" CHECK ("cantidad" BETWEEN 1 AND 10000 AND "whatsapp" ~ '^9[0-9]{8}$' AND "aceptaContacto" = true AND "precioBaseCentimos" >= 0 AND "subtotalCentimos" = "precioBaseCentimos" * "cantidad" AND "descuentoPorcentaje" BETWEEN 0 AND 100 AND "totalCentimos" = round("subtotalCentimos"::numeric * (100 - "descuentoPorcentaje") / 100)::integer);
