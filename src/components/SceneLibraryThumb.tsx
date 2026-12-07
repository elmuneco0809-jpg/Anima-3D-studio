import type { EditablePropId } from '../sceneEditor/sceneEditorState';

export type ThumbnailItemId = EditablePropId | 'laptop';

interface SceneLibraryThumbProps {
  itemId: ThumbnailItemId;
  className?: string;
}

/**
 * Crisp bespoke vector thumbnails matching the real 3D palette & silhouette of every
 * library item (El Último Tren flora, Casa furniture, Pedro's tech kit, and road props).
 */
export default function SceneLibraryThumb({
  itemId,
  className = 'w-8 h-8',
}: SceneLibraryThumbProps) {
  switch (itemId) {
    case 'pino_ocote':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="16" y="21" width="4" height="12" rx="1" fill="#6d4c36" />
          <path d="M18 3 L28 15 H23 L30 22 H6 L13 15 H8 Z" fill="#2f5a38" />
          <path d="M18 4 L25 13 H11 Z" fill="#477a4a" />
          <ellipse cx="18" cy="33" rx="7" ry="1.6" fill="#94a3b8" opacity="0.35" />
        </svg>
      );

    case 'encino':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M16 33 L16.5 21 L12 16 L14 15 L17.5 18.5 L21 15 L23 16.5 L19.5 21 L20 33 Z" fill="#5c4636" />
          <circle cx="13" cy="14" r="6.5" fill="#4c6b3b" />
          <circle cx="23" cy="14" r="6" fill="#3f5d32" />
          <circle cx="18" cy="10" r="6.5" fill="#638246" />
          <ellipse cx="18" cy="33" rx="7" ry="1.6" fill="#94a3b8" opacity="0.35" />
        </svg>
      );

    case 'oyamel':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="16.5" y="24" width="3" height="9" rx="1" fill="#58463a" />
          <polygon points="18,3 25,12 11,12" fill="#3b6e58" />
          <polygon points="18,8 27,18 9,18" fill="#2b5a49" />
          <polygon points="18,14 29,26 7,26" fill="#1e463a" />
          <ellipse cx="18" cy="33" rx="7" ry="1.6" fill="#94a3b8" opacity="0.35" />
        </svg>
      );

    case 'arbusto_sierra':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M18 31 L14 23 M18 31 L22 23" stroke="#5c4636" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="12" cy="22" r="6" fill="#46633b" />
          <circle cx="24" cy="22" r="5.8" fill="#3d5734" />
          <circle cx="18" cy="18" r="6.6" fill="#65804b" />
          <ellipse cx="18" cy="32" rx="9" ry="1.6" fill="#94a3b8" opacity="0.35" />
        </svg>
      );

    case 'pasto_sierra':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M18 31 Q15 21 10 15 Q17 20 18 31 Z" fill="#5b7c3e" />
          <path d="M18 31 Q21 20 27 14 Q20 21 18 31 Z" fill="#4a6b35" />
          <path d="M18 31 Q18 19 18 11 Q20 20 18 31 Z" fill="#7c964c" />
          <path d="M12 31 Q9 24 6 20 Q11 23 14 31 Z" fill="#8b8352" />
          <path d="M24 31 Q27 24 30 20 Q25 23 22 31 Z" fill="#9a8d57" />
          <circle cx="14" cy="17" r="1.4" fill="#f7f1d5" />
          <circle cx="23" cy="16" r="1.3" fill="#f7f1d5" />
        </svg>
      );

    case 'mesa_casa':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="6" y="13" width="24" height="4.5" rx="1.5" fill="#bb8d65" stroke="#2b272d" strokeWidth="1.2" />
          <rect x="9" y="17.5" width="3" height="13" rx="0.8" fill="#866449" />
          <rect x="24" y="17.5" width="3" height="13" rx="0.8" fill="#866449" />
          <rect x="10.5" y="17.5" width="15" height="2.4" fill="#9c7352" />
        </svg>
      );

    case 'silla_casa':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="11" y="7" width="14" height="11" rx="1.8" fill="#b78766" stroke="#2b272d" strokeWidth="1.2" />
          <rect x="10" y="18" width="16" height="3.8" rx="1.2" fill="#d0a17b" stroke="#2b272d" strokeWidth="1.2" />
          <rect x="12" y="21.8" width="2.8" height="9.5" rx="0.8" fill="#8b6b51" />
          <rect x="21.2" y="21.8" width="2.8" height="9.5" rx="0.8" fill="#8b6b51" />
        </svg>
      );

    case 'lampara_casa':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <polygon points="12,8 24,8 28,20 8,20" fill="#f7e3b2" stroke="#2b272d" strokeWidth="1.2" strokeLinejoin="round" />
          <rect x="16.8" y="20" width="2.4" height="5" fill="#d8ae63" />
          <rect x="12.5" y="24.5" width="11" height="7" rx="3" fill="#6f8d88" stroke="#2b272d" strokeWidth="1.2" />
        </svg>
      );

    case 'escritorio':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="5" y="12" width="26" height="3.8" rx="1" fill="#c79b6f" stroke="#475569" strokeWidth="1" />
          <rect x="7" y="15.8" width="2.5" height="15" fill="#334155" />
          <rect x="26.5" y="15.8" width="2.5" height="15" fill="#334155" />
          <rect x="9.5" y="15.8" width="17" height="3" fill="#475569" opacity="0.65" />
        </svg>
      );

    case 'silla':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="11.5" y="6" width="13" height="11" rx="2.5" fill="#334155" />
          <rect x="10.5" y="18" width="15" height="3.5" rx="1.5" fill="#475569" />
          <rect x="17" y="21.5" width="2" height="7" fill="#64748b" />
          <path d="M11 30.5 L18 28 L25 30.5" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );

    case 'router':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <line x1="11" y1="20" x2="9" y2="8" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="25" y1="20" x2="27" y2="8" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="6" y="20" width="24" height="8.5" rx="2.2" fill="#1e293b" />
          <circle cx="11.5" cy="24.2" r="1.4" fill="#22c55e" />
          <circle cx="16" cy="24.2" r="1.4" fill="#22c55e" />
          <circle cx="20.5" cy="24.2" r="1.4" fill="#38bdf8" />
        </svg>
      );

    case 'celular':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="11" y="5" width="14" height="26" rx="3" fill="#429784" stroke="#2b272d" strokeWidth="1.2" />
          <rect x="12.8" y="7.2" width="10.4" height="21.6" rx="1.6" fill="#161c24" />
          <rect x="13.8" y="8.6" width="8.4" height="18.6" rx="1" fill="#2e4459" />
          <rect x="16" y="7.6" width="4" height="0.9" rx="0.4" fill="#64748b" />
        </svg>
      );

    case 'herramientas':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="12" y="8" width="2.8" height="11" rx="1.2" fill="#e66a1f" />
          <rect x="16.8" y="6.5" width="2.8" height="12.5" rx="1.2" fill="#e4b728" />
          <rect x="21.4" y="8.5" width="2.8" height="10.5" rx="1.2" fill="#c93a32" />
          <path d="M9.5 16 H26.5 L25.2 30 Q18 33 10.8 30 Z" fill="#6b4226" stroke="#3b2416" strokeWidth="1.2" />
          <circle cx="13" cy="19" r="1.1" fill="#cbd5e1" />
          <circle cx="23" cy="19" r="1.1" fill="#cbd5e1" />
        </svg>
      );

    case 'laptop':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="8" y="9" width="20" height="14" rx="2" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2.5 2" />
          <path d="M5 24 H31 L29 27.5 H7 Z" fill="#cbd5e1" />
        </svg>
      );

    case 'monitor':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="5" y="7" width="26" height="17" rx="2" fill="#1e293b" />
          <rect x="7" y="9" width="22" height="13" rx="1" fill="#38bdf8" opacity="0.7" />
          <rect x="16" y="24" width="4" height="4" fill="#475569" />
          <rect x="12" y="28" width="12" height="2.2" rx="1" fill="#334155" />
        </svg>
      );

    case 'teclado':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="4" y="13" width="28" height="11" rx="2" fill="#334155" />
          <rect x="7" y="16" width="4" height="2" rx="0.5" fill="#cbd5e1" />
          <rect x="12.5" y="16" width="4" height="2" rx="0.5" fill="#cbd5e1" />
          <rect x="18" y="16" width="4" height="2" rx="0.5" fill="#cbd5e1" />
          <rect x="23.5" y="16" width="5.5" height="2" rx="0.5" fill="#cbd5e1" />
          <rect x="10" y="20" width="16" height="2" rx="0.5" fill="#94a3b8" />
        </svg>
      );

    case 'raton':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="11.5" y="7" width="13" height="22" rx="6.5" fill="#334155" />
          <rect x="17" y="10.5" width="2" height="5" rx="1" fill="#94a3b8" />
        </svg>
      );

    case 'paquete_datos':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <polygon points="18,6 29,12 18,18 7,12" fill="#fb923c" />
          <polygon points="7,12 18,18 18,30 7,24" fill="#ea580c" />
          <polygon points="29,12 18,18 18,30 29,24" fill="#c2410c" />
        </svg>
      );

    case 'auto':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M9 19 L12 12 H24 L27 19 Z" fill="#60a5fa" />
          <rect x="5" y="18" width="26" height="7" rx="2.5" fill="#2563eb" />
          <circle cx="11" cy="26" r="3" fill="#1e293b" />
          <circle cx="25" cy="26" r="3" fill="#1e293b" />
        </svg>
      );

    case 'camioneta':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M6 18 H17 V12 H24 L27 18 H31 V25 H6 Z" fill="#0f766e" />
          <rect x="19" y="13.5" width="5" height="4" rx="0.8" fill="#99f6e4" />
          <circle cx="11.5" cy="26" r="3" fill="#1e293b" />
          <circle cx="25.5" cy="26" r="3" fill="#1e293b" />
        </svg>
      );

    case 'tramo_recto':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="9" y="5" width="18" height="26" rx="1.5" fill="#475569" />
          <line x1="18" y1="8" x2="18" y2="28" stroke="#facc15" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      );

    case 'estrechamiento':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <polygon points="6,5 30,5 24,31 12,31" fill="#475569" />
          <line x1="18" y1="8" x2="18" y2="28" stroke="#facc15" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      );
  }
}
