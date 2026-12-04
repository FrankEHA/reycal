// Resumen del reporte en PDF (RF-09): indicadores y tablas, desde el mismo objeto que la pantalla.
import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { soles } from "@/lib/format";
import { formatearFecha, formatearFechaHora } from "@/lib/fechas";
import { ETIQUETA_ESTADO } from "@/lib/pedidos/estados";
import type { Reporte } from "../servicio";

// Sin separación en sílabas: con cientos de filas era lo más lento del render
// y en tablas de nombres y montos no aporta.
Font.registerHyphenationCallback((palabra) => [palabra]);

/** El PDF es un resumen: la lista completa de saldos va en el Excel. */
export const FILAS_SALDOS_PDF = 100;

const verde = "#15803d";
const s = StyleSheet.create({
  pagina: { padding: 32, fontSize: 9, fontFamily: "Helvetica", color: "#1c2420" },
  titulo: { fontSize: 18, fontFamily: "Helvetica-Bold", color: verde },
  sub: { fontSize: 10, color: "#6b746f", marginTop: 2, marginBottom: 14 },
  kpis: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  kpi: { width: "23.5%", padding: 8, borderRadius: 6, border: "1pt solid #e4e9e5" },
  kpiT: { fontSize: 8, color: "#6b746f" },
  kpiV: { fontSize: 13, fontFamily: "Helvetica-Bold", marginTop: 3 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 5 },
  fila: { flexDirection: "row", borderBottom: "0.5pt solid #e4e9e5", paddingVertical: 3 },
  cab: { flexDirection: "row", backgroundColor: "#f5f7f6", paddingVertical: 4, fontFamily: "Helvetica-Bold" },
  pie: { position: "absolute", bottom: 18, left: 32, right: 32, fontSize: 7, color: "#6b746f", textAlign: "center" },
});

function Tabla({ cols, filas }: { cols: [string, number, "left" | "right"][]; filas: (string | number)[][] }) {
  return (
    <View>
      <View style={s.cab} fixed>
        {cols.map(([t, w, a]) => (
          <Text key={t} style={{ width: `${w}%`, textAlign: a, paddingHorizontal: 3 }}>
            {t}
          </Text>
        ))}
      </View>
      {filas.map((f, i) => (
        <View key={i} style={s.fila} wrap={false}>
          {f.map((v, j) => (
            <Text key={j} style={{ width: `${cols[j][1]}%`, textAlign: cols[j][2], paddingHorizontal: 3 }}>
              {String(v)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export function ReportePdf({ r }: { r: Reporte }) {
  const i = r.indicadores;
  const totalSemanas = r.ingresosPorSemana.reduce((a, x) => a + x.centimos, 0);
  return (
    <Document title={`Reporte Reycal ${r.desde} a ${r.hasta}`} author="Reycal Confecciones">
      <Page size="A4" style={s.pagina}>
        <Text style={s.titulo}>Reycal Confecciones · Reporte</Text>
        <Text style={s.sub}>
          Periodo: {formatearFecha(r.desde)} al {formatearFecha(r.hasta)} · Generado el {formatearFechaHora(r.generadoEl)}
        </Text>
        <View style={s.kpis}>
          {[
            ["Pedidos del periodo", String(i.pedidos)],
            ["Ingresos cobrados", soles(i.ingresosCentimos)],
            ["Saldos pendientes (al día)", soles(i.saldosPendientesCentimos)],
            ["Entregas a tiempo", `${i.porcentajeATiempo} %`],
          ].map(([t, v]) => (
            <View key={t} style={s.kpi}>
              <Text style={s.kpiT}>{t}</Text>
              <Text style={s.kpiV}>{v}</Text>
            </View>
          ))}
        </View>
        <Text style={s.h2}>Pedidos por estado</Text>
        <Tabla
          cols={[
            ["Estado", 70, "left"],
            ["Pedidos", 30, "right"],
          ]}
          filas={r.porEstado.map((e) => [ETIQUETA_ESTADO[e.estado], e.cantidad])}
        />
        <Text style={s.h2}>Ingresos por semana</Text>
        <Tabla
          cols={[
            ["Semana (desde)", 70, "left"],
            ["Ingresos", 30, "right"],
          ]}
          filas={[...r.ingresosPorSemana.map((x) => [formatearFecha(x.semana), soles(x.centimos)]), ["Total", soles(totalSemanas)]]}
        />
        <Text style={s.h2}>
          Clientes con saldo pendiente ({i.pedidosConSaldo} pedidos · {soles(i.saldosPendientesCentimos)})
        </Text>
        <Tabla
          cols={[
            ["N.°", 10, "left"],
            ["Cliente", 40, "left"],
            ["Entrega", 15, "left"],
            ["Estado", 17, "left"],
            ["Saldo", 18, "right"],
          ]}
          filas={r.saldos.slice(0, FILAS_SALDOS_PDF).map((x) => [`#${x.numero}`, x.cliente, formatearFecha(x.fechaEntrega), ETIQUETA_ESTADO[x.estado], soles(x.saldoCentimos)])}
        />
        {r.saldos.length > FILAS_SALDOS_PDF && (
          <Text style={{ marginTop: 6, color: "#6b746f" }}>
            Se muestran los {FILAS_SALDOS_PDF} pedidos con entrega más próxima. La lista completa está en la exportación a Excel.
          </Text>
        )}
        <Text style={s.pie} fixed render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
      </Page>
    </Document>
  );
}
