// Esqueletos de carga: imitan cada pantalla para que el cambio se vea al instante.

function B({ w = "100%", h = 14, r = 8 }: { w?: number | string; h?: number; r?: number }) {
  return <span className="ad-sk" style={{ width: w, height: h, borderRadius: r }} />;
}

function Encabezado({ acciones = true }: { acciones?: boolean }) {
  return (
    <div className="ad-page-head" aria-hidden="true">
      <div className="ad-title ad-sk-col">
        <B w={200} h={26} />
        <B w={320} h={13} />
      </div>
      {acciones && <B w={150} h={40} r={12} />}
    </div>
  );
}

function Tabla({ filas = 8, columnas = 6 }: { filas?: number; columnas?: number }) {
  return (
    <section className="ad-card" aria-hidden="true">
      <div className="ad-sk-row ad-sk-filtros">
        {Array.from({ length: 4 }, (_, i) => (
          <B key={i} w={160} h={38} r={10} />
        ))}
      </div>
      <div className="ad-sk-col">
        <B h={36} r={10} />
        {Array.from({ length: filas }, (_, i) => (
          <div key={i} className="ad-sk-row">
            {Array.from({ length: columnas }, (_, j) => (
              <B key={j} w={j === 1 ? "28%" : "12%"} h={18} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function Kpis({ n = 4 }: { n?: number }) {
  return (
    <section className="ad-kpis" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <article key={i} className="ad-kpi">
          <div className="ad-sk-col" style={{ flex: 1 }}>
            <B w="60%" />
            <B w="45%" h={30} />
            <B w="70%" h={12} />
          </div>
          <B w={58} h={58} r={16} />
        </article>
      ))}
    </section>
  );
}

export function EsqueletoTabla({ kpis = false }: { kpis?: boolean }) {
  return (
    <div className="ad-page" role="status" aria-label="Cargando">
      <Encabezado />
      {kpis && <Kpis />}
      <Tabla />
    </div>
  );
}

export function EsqueletoInicio() {
  return (
    <div className="ad-page" role="status" aria-label="Cargando">
      <Encabezado />
      <Kpis />
      <div className="ad-grid">
        <section className="ad-card ad-sk-col" aria-hidden="true">
          <B w="50%" h={20} />
          <B w={220} h={220} r={999} />
        </section>
        <Tabla filas={6} columnas={5} />
      </div>
    </div>
  );
}

export function EsqueletoTablero() {
  return (
    <div className="ad-page" role="status" aria-label="Cargando">
      <Encabezado acciones={false} />
      <div className="ad-kanban ad-kanban-5" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <section key={i} className="ad-kanban-col">
            <B w="70%" h={18} />
            {Array.from({ length: 3 }, (_, j) => (
              <div key={j} className="ad-job ad-sk-col">
                <B w={60} h={22} />
                <B w="80%" />
                <B w="60%" h={12} />
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

export function EsqueletoDetalle() {
  return (
    <div className="ad-page" role="status" aria-label="Cargando">
      <Encabezado />
      <Kpis n={3} />
      <div className="ad-grid ad-grid-rev">
        <Tabla filas={5} columnas={4} />
        <section className="ad-card ad-sk-col" aria-hidden="true">
          <B w="40%" h={20} />
          <B />
          <B w="80%" />
          <B w="60%" />
        </section>
      </div>
    </div>
  );
}

export function EsqueletoFormulario() {
  return (
    <div className="ad-page" role="status" aria-label="Cargando">
      <Encabezado acciones={false} />
      {[0, 1, 2].map((i) => (
        <section key={i} className="ad-card ad-sk-col" aria-hidden="true">
          <B w="30%" h={20} />
          <div className="ad-sk-row">
            <B w="48%" h={40} r={10} />
            <B w="48%" h={40} r={10} />
          </div>
        </section>
      ))}
    </div>
  );
}

export function EsqueletoReporte() {
  return (
    <div className="ad-page" role="status" aria-label="Cargando">
      <Encabezado />
      <Kpis />
      <div className="ad-grid ad-grid-even">
        <section className="ad-card" aria-hidden="true">
          <B h={240} r={12} />
        </section>
        <section className="ad-card" aria-hidden="true">
          <B h={240} r={12} />
        </section>
      </div>
      <Tabla filas={5} columnas={4} />
    </div>
  );
}

/** Menú lateral mientras se verifica la sesión. */
export function EsqueletoLateral() {
  return (
    <aside className="ad-sidebar" aria-hidden="true">
      <div className="ad-sk-col">
        <B w="40%" h={12} />
        {Array.from({ length: 8 }, (_, i) => (
          <B key={i} h={36} r={10} />
        ))}
      </div>
    </aside>
  );
}

export function EsqueletoBarraUsuario() {
  return (
    <div className="ad-userbar" aria-hidden="true">
      <B w={46} h={46} r={12} />
      <B w={150} h={46} r={12} />
    </div>
  );
}
