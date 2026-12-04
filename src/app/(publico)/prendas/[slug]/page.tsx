// Página de detalle de prendas.
export default function Page({ params }: {
  params: Promise<{ slug: string }>;
}) {
  // El placeholder no necesita resolver los parámetros de la solicitud.
  void params;
  return <div>Detalle de prendas — En construcción</div>;
}
