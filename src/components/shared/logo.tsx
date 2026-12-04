// Identidad de Reycal usando el logo original, sin modificar el recurso.
import Image from "next/image";
import Link from "next/link";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`rc-logo ${light ? "rc-logo-light" : ""}`}
      aria-label="Reycal Confecciones, inicio"
    >
      <span className="rc-logo-crop">
        <Image
          src="/images/logo-reycal.png"
          alt="Reycal Confecciones"
          width={1536}
          height={1024}
          sizes="400px"
          preload
        />
      </span>
      <span className="rc-logo-tagline">Confecciones a tu medida</span>
    </Link>
  );
}
