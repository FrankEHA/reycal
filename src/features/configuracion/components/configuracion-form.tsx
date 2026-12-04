// Parámetros generales editables por el administrador.
"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { generarMensajeAviso } from "@/lib/whatsapp";
import { Mensajes } from "@/features/usuarios/components/usuario-form";
import { guardarConfiguracionAction } from "../actions";

export type ConfiguracionDatos = {
  vigenciaCotizacionDias: number;
  adelantoMinimoPorcentaje: number;
  plantillaAviso: string;
  permitirEntregaConSaldo: boolean;
};

export function ConfiguracionForm({ inicial }: { inicial: ConfiguracionDatos }) {
  const [plantilla, setPlantilla] = useState(inicial.plantillaAviso);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState("");

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true);
    setErrores([]);
    setMensaje("");
    const r = await guardarConfiguracionAction({
      vigenciaCotizacionDias: Number(f.get("vigencia")),
      adelantoMinimoPorcentaje: Number(f.get("adelanto")),
      plantillaAviso: plantilla,
      permitirEntregaConSaldo: f.get("conSaldo") === "on",
    });
    setEnviando(false);
    if (!r.ok) return setErrores(r.errores.length ? r.errores : [r.error]);
    setMensaje("Configuración guardada.");
  }

  const ejemplo = { cliente: "Club Deportivo Huancayo Juniors", numero: "0128" };
  return (
    <form className="ad-form" onSubmit={guardar}>
      <h3 className="ad-subtitulo">Cotizaciones y pagos</h3>
      <div className="ad-form-grid">
        <label>
          Vigencia por defecto de una cotización (días)
          <input name="vigencia" type="number" min={1} max={90} required defaultValue={inicial.vigenciaCotizacionDias} />
          <small className="ad-hint">Una cotización pendiente vence al pasar esta cantidad de días.</small>
        </label>
        <label>
          Adelanto mínimo (% del total)
          <input name="adelanto" type="number" min={0} max={100} required defaultValue={inicial.adelantoMinimoPorcentaje} />
          <small className="ad-hint">Un primer pago menor requiere la autorización de un administrador.</small>
        </label>
      </div>
      <h3 className="ad-subtitulo">Aviso por WhatsApp y entrega</h3>
      <label>
        Mensaje del aviso
        <textarea rows={3} maxLength={600} value={plantilla} onChange={(e) => setPlantilla(e.target.value)} />
        <small className="ad-hint">
          Usa {"{cliente}"}, {"{numero}"} y {"{saldo}"}. Si el saldo es 0, la oración del saldo se cambia por “Su pedido
          está cancelado.”
        </small>
      </label>
      <div className="ad-vista-previa">
        <p>
          <b>Con saldo:</b> {generarMensajeAviso({ ...ejemplo, saldoCentimos: 50000 }, plantilla)}
        </p>
        <p>
          <b>Pagado:</b> {generarMensajeAviso({ ...ejemplo, saldoCentimos: 0 }, plantilla)}
        </p>
      </div>
      <label className="ad-check">
        <input type="checkbox" name="conSaldo" defaultChecked={inicial.permitirEntregaConSaldo} />
        Permitir registrar la entrega aunque el pedido tenga saldo pendiente
      </label>
      <Mensajes errores={errores} mensaje={mensaje} />
      <div className="ad-form-actions">
        <button type="submit" className="ad-btn ad-btn-primary" disabled={enviando}>
          <Save size={17} /> {enviando ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
