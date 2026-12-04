// Medios de pago aceptados; información visual, sin procesar cobros.
import Image from "next/image";
import { Banknote, Landmark } from "lucide-react";

export function MetodosPago() {
  return (
    <section className="rc-payments" aria-labelledby="payments-heading">
      <div>
        <h2 id="payments-heading">Medios de pago aceptados</h2>
        <p>Elige cómo pagar tu pedido</p>
      </div>
      <ul>
        <li>
          <Image src="/images/marca/yape.png" width={44} height={44} alt="" />
          <span>Yape</span>
        </li>
        <li>
          <Image src="/images/marca/plin.png" width={44} height={44} alt="" />
          <span>Plin</span>
        </li>
        <li>
          <span className="rc-payment-icon">
            <Banknote size={27} />
          </span>
          <span>Efectivo</span>
        </li>
        <li>
          <span className="rc-payment-icon">
            <Landmark size={26} />
          </span>
          <span>Transferencia</span>
        </li>
      </ul>
    </section>
  );
}
