// Formulario validado, estimación referencial y confirmación persistida por el servidor.
"use client";

import { useRef, useState, useEffect, type FormEvent } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  LoaderCircle,
  MessageCircle,
  Minus,
  Plus,
} from "lucide-react";
import { prendas } from "@/features/sitio/catalogo";
import { whatsappHref } from "@/config/site";
import { calcularEstimado, moneda, textoDescuento } from "../pricing";
import type { RangoDescuento } from "@/lib/cotizaciones/calculo";
import {
  etiquetasPersonalizacion,
  hoyPeru,
  materiales,
  personalizaciones,
  solicitudSchema,
  tallas,
} from "../schemas";

export function SolicitudForm({
  initialSlug,
  initialQuantity,
}: {
  initialSlug?: string;
  initialQuantity: number;
}) {
  const [slug, setSlug] = useState(
    prendas.some((p) => p.slug === initialSlug)
      ? initialSlug!
      : prendas[0].slug,
  );
  const [cantidad, setCantidad] = useState(initialQuantity);
  const [listaPosterior, setListaPosterior] = useState(false);
  const [porTalla, setPorTalla] = useState({ S: 0, M: 0, L: 0, XL: 0, XXL: 0 });
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState<{
    codigo: string;
    totalCentimos: number;
  } | null>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const prenda = prendas.find((p) => p.slug === slug)!;
  const [rangos, setRangos] = useState<RangoDescuento[]>([]);
  const estimate = calcularEstimado(slug, cantidad, rangos);
  const asignadas = Object.values(porTalla).reduce((a, b) => a + b, 0);

  useEffect(() => {
    if (saved) successRef.current?.focus();
  }, [saved]);

  // Rangos de descuento vigentes (los mismos que usa el panel al cotizar).
  useEffect(() => {
    let vigente = true;
    fetch("/api/descuentos-volumen")
      .then((r) => (r.ok ? r.json() : { rangos: [] }))
      .then((d: { rangos?: RangoDescuento[] }) => {
        if (vigente && Array.isArray(d.rangos)) setRangos(d.rangos);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const parsed = solicitudSchema.safeParse({
      prendaSlug: slug,
      cantidad,
      material: form.get("material"),
      personalizacion: form.get("personalizacion"),
      tallas: porTalla,
      listaPosterior,
      detalles: form.get("detalles"),
      fechaNecesaria: form.get("fechaNecesaria"),
      tipoCliente: form.get("tipoCliente"),
      nombre: form.get("nombre"),
      whatsapp: form.get("whatsapp"),
      email: form.get("email"),
      aceptaContacto: form.get("aceptaContacto") === "on",
      website: form.get("website"),
    });
    if (!parsed.success) {
      setErrors([
        ...new Set(parsed.error.issues.map((issue) => issue.message)),
      ]);
      return;
    }
    setErrors([]);
    setPending(true);
    try {
      const response = await fetch("/api/solicitudes-cotizacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();
      if (!response.ok) {
        setErrors([
          result.error || "No pudimos enviar la solicitud",
          ...Object.values(result.fields || {})
            .flat()
            .filter((v): v is string => typeof v === "string"),
        ]);
        return;
      }
      if (
        !/^SC-\d+$/.test(result.codigo) ||
        !Number.isInteger(result.totalCentimos)
      )
        throw new Error("Respuesta inválida");
      setSaved(result);
    } catch {
      setErrors([
        "No pudimos confirmar el envío. Revisa tu conexión e inténtalo nuevamente.",
      ]);
    } finally {
      setPending(false);
    }
  }

  if (saved)
    return (
      <div className="rc-quote-success" role="status">
        <CheckCircle2 size={48} />
        <h2 ref={successRef} tabIndex={-1}>
          ¡Listo! Recibimos tu solicitud N.° {saved.codigo}. Te contactaremos
          por WhatsApp
        </h2>
        <p>
          {prenda.name} · {cantidad} {cantidad === 1 ? "prenda" : "prendas"}
        </p>
        <p>
          Precio referencial: <strong>{moneda(saved.totalCentimos)}</strong>
        </p>
        <a
          href={whatsappHref(
            `Hola, envié la solicitud ${saved.codigo} para ${prenda.name}. Quisiera conversar sobre mi cotización.`,
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="rc-solid-link"
        >
          <MessageCircle size={18} /> Escribir por WhatsApp
        </a>
      </div>
    );

  return (
    <form className="rc-quote-form" onSubmit={submit}>
      <div className="rc-quote-product">
        <Image
          src={`/images/prendas/${prenda.image}`}
          width={82}
          height={88}
          alt={prenda.name}
        />
        <div>
          <strong>{prenda.name}</strong>
          <span>Desde S/ {prenda.price}</span>
          <label htmlFor="quote-product">Cambiar prenda</label>
          <select
            id="quote-product"
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
          >
            {prendas.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="rc-quote-grid">
        <div className="rc-quote-field">
          <label htmlFor="quote-quantity">Cantidad de prendas</label>
          <div className="rc-counter">
            <button
              type="button"
              aria-label="Reducir cantidad"
              disabled={cantidad <= 1}
              onClick={() => setCantidad((v) => v - 1)}
            >
              <Minus size={16} />
            </button>
            <input
              id="quote-quantity"
              type="number"
              inputMode="numeric"
              min={1}
              max={10000}
              value={cantidad}
              onChange={(event) =>
                setCantidad(
                  Math.max(1, Math.min(10000, Number(event.target.value) || 1)),
                )
              }
            />
            <button
              type="button"
              aria-label="Aumentar cantidad"
              disabled={cantidad >= 10000}
              onClick={() => setCantidad((v) => v + 1)}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
        <div className="rc-quote-field">
          <label htmlFor="quote-material">Tela o material</label>
          <select
            id="quote-material"
            name="material"
            defaultValue="No sé, recomiéndenme"
          >
            {materiales.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
        <div className="rc-quote-field">
          <label htmlFor="quote-customization">Personalización</label>
          <select
            id="quote-customization"
            name="personalizacion"
            defaultValue="NINGUNA"
          >
            {personalizaciones.map((p) => (
              <option key={p} value={p}>
                {etiquetasPersonalizacion[p]}
              </option>
            ))}
          </select>
        </div>
        <div className="rc-quote-field">
          <label htmlFor="quote-client-type">Tipo de cliente</label>
          <select id="quote-client-type" name="tipoCliente">
            <option value="PERSONA">Persona</option>
            <option value="INSTITUCION">Institución o equipo</option>
          </select>
        </div>
      </div>
      <fieldset className="rc-quote-sizes">
        <legend>Tallas</legend>
        <label className="rc-quote-check">
          <input
            type="checkbox"
            checked={listaPosterior}
            onChange={(event) => setListaPosterior(event.target.checked)}
          />
          Tengo una lista (colegio o equipo), la envío después
        </label>
        {!listaPosterior && (
          <>
            <div className="rc-size-grid">
              {tallas.map((talla) => (
                <div key={talla}>
                  <strong>{talla}</strong>
                  <div className="rc-counter">
                    <button
                      type="button"
                      disabled={!porTalla[talla]}
                      aria-label={`Quitar talla ${talla}`}
                      onClick={() =>
                        setPorTalla((v) => ({ ...v, [talla]: v[talla] - 1 }))
                      }
                    >
                      <Minus size={13} />
                    </button>
                    <output aria-label={`Cantidad talla ${talla}`}>
                      {porTalla[talla]}
                    </output>
                    <button
                      type="button"
                      disabled={asignadas >= cantidad}
                      aria-label={`Añadir talla ${talla}`}
                      onClick={() =>
                        setPorTalla((v) => ({ ...v, [talla]: v[talla] + 1 }))
                      }
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <p className={asignadas === cantidad ? "rc-sizes-complete" : ""}>
              {asignadas} de {cantidad} prendas distribuidas
            </p>
          </>
        )}
      </fieldset>
      <div className="rc-quote-grid">
        <div className="rc-quote-field">
          <label htmlFor="quote-design">
            Detalles del diseño <small>(opcional)</small>
          </label>
          <textarea
            id="quote-design"
            name="detalles"
            rows={3}
            maxLength={2000}
            placeholder="Colores, logo, nombres o ideas para tu pedido..."
          />
        </div>
        <div className="rc-quote-field">
          <label htmlFor="quote-date">¿Para cuándo lo necesitas?</label>
          <input
            id="quote-date"
            name="fechaNecesaria"
            type="date"
            min={hoyPeru()}
            required
          />
          <small>La fecha se confirmará al revisar tu pedido.</small>
        </div>
      </div>
      <fieldset className="rc-quote-contact">
        <legend>Datos de contacto</legend>
        <div className="rc-quote-grid">
          <div className="rc-quote-field">
            <label htmlFor="quote-name">Nombre *</label>
            <input
              id="quote-name"
              name="nombre"
              autoComplete="name"
              minLength={2}
              maxLength={120}
              required
            />
          </div>
          <div className="rc-quote-field">
            <label htmlFor="quote-phone">WhatsApp *</label>
            <div className="rc-phone-field">
              <span>+51</span>
              <input
                id="quote-phone"
                name="whatsapp"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                pattern="9[0-9]{8}"
                maxLength={9}
                placeholder="9XXXXXXXX"
                title="Celular peruano de 9 dígitos que empiece con 9"
                required
              />
            </div>
          </div>
          <div className="rc-quote-field">
            <label htmlFor="quote-email">
              Correo <small>(opcional)</small>
            </label>
            <input
              id="quote-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
            />
          </div>
        </div>
      </fieldset>
      <div className="rc-quote-honeypot" aria-hidden="true">
        <label htmlFor="quote-website">Sitio web</label>
        <input
          id="quote-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <label className="rc-quote-check">
        <input name="aceptaContacto" type="checkbox" required />
        Acepto que Reycal me contacte
      </label>
      {errors.length > 0 && (
        <ul className="rc-quote-errors" role="alert">
          {[...new Set(errors)].map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <div className="rc-quote-total">
        <div>
          <span>Precio referencial</span>
          <strong aria-live="polite">{moneda(estimate.totalCentimos)}</strong>
          <small>{textoDescuento(rangos, estimate.descuentoPorcentaje)}</small>
        </div>
        <button type="submit" className="rc-solid-link" disabled={pending}>
          {pending && <LoaderCircle size={17} className="rc-spin" />}
          {pending ? "Enviando…" : "Enviar solicitud"}
        </button>
      </div>
    </form>
  );
}
