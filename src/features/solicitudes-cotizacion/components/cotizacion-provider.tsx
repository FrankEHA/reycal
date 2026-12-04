// Un único modal público para todos los puntos de entrada de cotización.
"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SolicitudForm } from "./solicitud-form";

type Selection = { slug?: string; cantidad: number };
const CotizacionContext = createContext<((value: Selection) => void) | null>(
  null,
);

export function CotizacionProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection | null>(null);
  return (
    <CotizacionContext.Provider value={setSelection}>
      {children}
      <Dialog
        open={selection !== null}
        onOpenChange={(open) => {
          if (!open) setSelection(null);
        }}
      >
        <DialogContent
          className="rc-site rc-quote-dialog"
          showCloseButton={false}
        >
          <div className="rc-quote-heading">
            <DialogTitle>Solicita tu cotización</DialogTitle>
            <DialogDescription>
              Cuéntanos qué necesitas. Te contactaremos por WhatsApp.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <button
              type="button"
              className="rc-quote-close"
              aria-label="Cerrar cotización"
            >
              <X size={20} />
            </button>
          </DialogClose>
          {selection && (
            <SolicitudForm
              initialSlug={selection.slug}
              initialQuantity={selection.cantidad}
            />
          )}
        </DialogContent>
      </Dialog>
    </CotizacionContext.Provider>
  );
}

export function CotizarButton({
  prendaSlug,
  cantidad = 1,
  className,
  children,
}: {
  prendaSlug?: string;
  cantidad?: number;
  className?: string;
  children: ReactNode;
}) {
  const open = useContext(CotizacionContext);
  if (!open) throw new Error("CotizarButton requiere CotizacionProvider");
  return (
    <button
      type="button"
      className={className}
      onClick={() => open({ slug: prendaSlug, cantidad })}
    >
      {children}
    </button>
  );
}
