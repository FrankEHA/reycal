// Página de detalle de seguimiento de pedido (RF-13).
export default function Page({ params }: {
  params: Promise<{ codigo: string }>;
}) {
  // El placeholder no necesita resolver los parámetros de la solicitud.
  void params;
  return <div>Detalle de seguimiento de pedido — En construcción</div>;
}
