// Exportación del reporte a Excel (RF-09). Usa el mismo objeto que la pantalla,
// así los totales del archivo son exactamente los mostrados.
import * as XLSX from "xlsx";
import { formatearFecha } from "@/lib/fechas";
import { ETIQUETA_ESTADO } from "@/lib/pedidos/estados";
import type { Reporte } from "@/features/reportes/servicio";

/** Céntimos a número con 2 decimales exactos para la celda. */
const monto = (c: number) => Math.round(c) / 100;

export function reporteAExcel(r: Reporte): Uint8Array {
  const libro = XLSX.utils.book_new();
  const i = r.indicadores;
  const resumen = XLSX.utils.aoa_to_sheet([
    ["Reporte Reycal", `${formatearFecha(r.desde)} al ${formatearFecha(r.hasta)}`],
    [],
    ["Indicador", "Valor"],
    ["Pedidos del periodo", i.pedidos],
    ["Ingresos cobrados (S/)", monto(i.ingresosCentimos)],
    ["Pagos registrados", i.pagos],
    ["Saldos pendientes al día (S/)", monto(i.saldosPendientesCentimos)],
    ["Pedidos con saldo", i.pedidosConSaldo],
    ["Pedidos entregados en el periodo", i.entregados],
    ["Entregados a tiempo", i.entregadosATiempo],
    ["Entregas a tiempo (%)", i.porcentajeATiempo],
  ]);
  resumen["!cols"] = [{ wch: 34 }, { wch: 26 }];
  XLSX.utils.book_append_sheet(libro, resumen, "Resumen");

  XLSX.utils.book_append_sheet(
    libro,
    XLSX.utils.aoa_to_sheet([["Estado", "Pedidos"], ...r.porEstado.map((e) => [ETIQUETA_ESTADO[e.estado], e.cantidad])]),
    "Pedidos por estado",
  );
  XLSX.utils.book_append_sheet(
    libro,
    XLSX.utils.aoa_to_sheet([
      ["Semana (desde)", "Ingresos (S/)"],
      ...r.ingresosPorSemana.map((s) => [formatearFecha(s.semana), monto(s.centimos)]),
      ["Total", monto(r.ingresosPorSemana.reduce((s, x) => s + x.centimos, 0))],
    ]),
    "Ingresos por semana",
  );
  const saldos = XLSX.utils.aoa_to_sheet([
    ["N.° pedido", "Cliente", "Entrega", "Estado", "Total (S/)", "Saldo (S/)"],
    ...r.saldos.map((s) => [
      s.numero,
      s.cliente,
      formatearFecha(s.fechaEntrega),
      ETIQUETA_ESTADO[s.estado],
      monto(s.totalCentimos),
      monto(s.saldoCentimos),
    ]),
  ]);
  saldos["!cols"] = [{ wch: 10 }, { wch: 36 }, { wch: 12 }, { wch: 18 }, { wch: 12 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(libro, saldos, "Clientes con saldo");
  return new Uint8Array(XLSX.write(libro, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}
