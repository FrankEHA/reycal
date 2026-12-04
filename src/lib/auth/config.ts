// RNF-07: minutos sin uso tras los que se cierra la sesión del personal.
// SESSION_IDLE_SECONDS permite acortarlo solo para pruebas automáticas.
export const SEGUNDOS_SESION = Number(process.env.SESSION_IDLE_SECONDS) || 30 * 60;
export const MINUTOS_INACTIVIDAD = SEGUNDOS_SESION / 60;
