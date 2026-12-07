/**
 * INF3.0 — «Un solo vuelo»: mientras una tarea asíncrona está en curso, las llamadas siguientes reciben la MISMA
 * promesa (sin trabajo duplicado, p. ej. compilar la mezcla de audio dos veces). Al terminar — con éxito o con
 * error — el vuelo se libera y la siguiente llamada vuelve a ejecutar la tarea (reintento posible).
 */
export interface SingleFlight<T> {
  run(task: () => Promise<T>): Promise<T>;
  readonly inFlight: boolean;
}

export function createSingleFlight<T>(): SingleFlight<T> {
  let current: Promise<T> | null = null;
  return {
    run(task) {
      if (current) return current;
      const p = (async () => {
        try {
          return await task();
        } finally {
          current = null;
        }
      })();
      current = p;
      return p;
    },
    get inFlight() {
      return current !== null;
    },
  };
}
