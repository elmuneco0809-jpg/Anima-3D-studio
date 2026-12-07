/**
 * INFRASTRUCTURE 3.0 (#5) — Spool de paquetes comprimidos.
 *
 * Antes, cada paquete H.264/VP9/AAC/Opus vivía como `Uint8Array` en el heap de JS hasta finalizar, y el muxer WebM
 * lo copiaba 2–3 veces más (bloque, clúster, parte del Blob): pico ≈ 3–4× el tamaño del video, crítico en iPhone.
 * Ahora los paquetes se agrupan en bloques `Blob` de ~4 MB durante la codificación (el navegador gestiona esa
 * memoria y puede llevarla a disco) y los muxers ensamblan el archivo final con trozos (`Blob.slice`) sin copiar
 * los datos al heap.
 */
export type PacketData = Uint8Array | Blob;

export function packetByteLength(d: PacketData): number {
  return d instanceof Uint8Array ? d.byteLength : d.size;
}

export interface SpooledPacketRef {
  readonly chunk: number;
  readonly offset: number;
  readonly size: number;
}

export const DEFAULT_SPOOL_CHUNK_BYTES = 4 * 1024 * 1024;

export class PacketSpool {
  private readonly chunks: Blob[] = [];
  private pending: Uint8Array[] = [];
  private pendingBytes = 0;
  private totalBytes = 0;

  constructor(private readonly chunkBytes = DEFAULT_SPOOL_CHUNK_BYTES) {}

  /**
   * Añade un paquete. Se conserva la referencia hasta el próximo volcado (≤ `chunkBytes`), cuando se copia a un
   * Blob; el llamador no debe modificar `bytes` después (el motor entrega un buffer nuevo por paquete).
   */
  add(bytes: Uint8Array): SpooledPacketRef {
    const ref: SpooledPacketRef = { chunk: this.chunks.length, offset: this.pendingBytes, size: bytes.byteLength };
    this.pending.push(bytes);
    this.pendingBytes += bytes.byteLength;
    this.totalBytes += bytes.byteLength;
    if (this.pendingBytes >= this.chunkBytes) this.flush();
    return ref;
  }

  /** Bytes que siguen en el heap (aún no volcados a Blob). */
  get heapBytes(): number {
    return this.pendingBytes;
  }

  get byteLength(): number {
    return this.totalBytes;
  }

  get chunkCount(): number {
    return this.chunks.length + (this.pending.length > 0 ? 1 : 0);
  }

  flush(): void {
    if (this.pending.length === 0) return;
    this.chunks.push(new Blob(this.pending as BlobPart[]));
    this.pending = [];
    this.pendingBytes = 0;
  }

  /** Trozo del paquete (sin copiar al heap). Vuelca lo pendiente si hace falta. */
  resolve(ref: SpooledPacketRef): Blob {
    if (ref.chunk >= this.chunks.length) this.flush();
    const c = this.chunks[ref.chunk];
    if (!c) throw new Error('PacketSpool: referencia fuera de rango.');
    return c.slice(ref.offset, ref.offset + ref.size);
  }

  /** Libera todo (éxito, error o cancelación). */
  dispose(): void {
    this.chunks.length = 0;
    this.pending = [];
    this.pendingBytes = 0;
    this.totalBytes = 0;
  }
}
