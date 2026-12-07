import type {
  UniformPresetDescriptor,
  WardrobeCatalogItem,
} from '../../assets/wardrobe';

interface ItemThumbProps {
  item: WardrobeCatalogItem;
  primaryColor?: string;
  secondaryColor?: string;
}

/**
 * Lightweight, crisp vector thumbnail for any wardrobe catalog item (all 10 slots).
 * Renders real item silhouette and actual colors with zero external image requests.
 */
export function WardrobeItemThumb({ item, primaryColor, secondaryColor }: ItemThumbProps) {
  const c1 = primaryColor ?? item.defaultPrimary;
  const c2 = secondaryColor ?? item.defaultSecondary;
  const stroke = '#1e293b';

  return (
    <svg
      viewBox="0 0 48 48"
      className="w-10 h-10 shrink-0"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="2" width="44" height="44" rx="10" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1.2" />
      {item.slot === 'cabeza' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {item.id === 'casco_bombero' ? (
            <>
              <path d="M12 28 C12 16 17 12 24 12 C31 12 36 16 36 28 L40 31 L10 31 Z" fill={c1} />
              <path d="M21 10 L27 10 L26 22 L22 22 Z" fill={c2} />
              <rect x="19" y="21" width="10" height="7" rx="1.5" fill={c2} />
            </>
          ) : item.id === 'casco_construccion' || item.id === 'casco_militar' ? (
            <>
              <path d="M11 29 C11 17 16 13 24 13 C32 13 37 17 37 29 Z" fill={c1} />
              <rect x="9" y="27" width="30" height="4" rx="2" fill={c1} />
              <rect x="21" y="13" width="6" height="14" rx="2" fill={c2} />
            </>
          ) : item.id === 'gorro_chef' ? (
            <>
              <circle cx="17" cy="18" r="6" fill={c1} />
              <circle cx="24" cy="15" r="7" fill={c1} />
              <circle cx="31" cy="18" r="6" fill={c1} />
              <rect x="14" y="22" width="20" height="12" rx="2" fill={c1} />
              <rect x="14" y="30" width="20" height="3" fill={c2} />
            </>
          ) : item.id === 'corona_laurel' ? (
            <>
              <ellipse cx="24" cy="24" rx="13" ry="8" fill="none" stroke={c1} strokeWidth="3.5" />
              <path d="M12 22 L15 16 M16 17 L20 14 M36 22 L33 16 M32 17 L28 14" stroke={c2} strokeWidth="2.5" strokeLinecap="round" />
            </>
          ) : item.id === 'diadema_ciudadana' ? (
            <>
              <path d="M11 28 C13 15 35 15 37 28" fill="none" stroke={c1} strokeWidth="3.2" strokeLinecap="round" />
              <circle cx="24" cy="17" r="3" fill={c2} />
            </>
          ) : item.id === 'casco_legionario' || item.id === 'casco_oficial' || item.id === 'casco_bizantino' ? (
            <>
              {item.id === 'casco_oficial' && (
                <path d="M14 13 C18 8 30 8 34 13 L32 17 L16 17 Z" fill={c2} />
              )}
              {item.id === 'casco_bizantino' ? (
                <path d="M13 28 L24 10 L35 28 Z" fill={c1} />
              ) : (
                <path d="M12 27 C12 16 17 13 24 13 C31 13 36 16 36 27 Z" fill={c1} />
              )}
              <rect x="11" y="24" width="26" height="3.5" rx="1.5" fill={c2} />
              <path d="M12 26 L14 35 L18 33 L17 26 Z" fill={c1} />
              <path d="M36 26 L34 35 L30 33 L31 26 Z" fill={c1} />
            </>
          ) : item.id === 'sombrero_explorador' ? (
            <>
              <ellipse cx="24" cy="30" rx="17" ry="4.5" fill={c1} />
              <path d="M15 29 L17 16 C19 14 29 14 31 16 L33 29 Z" fill={c1} />
              <rect x="15.5" y="25" width="17" height="3.2" fill={c2} />
            </>
          ) : (
            <>
              <path d="M12 28 C12 18 17 14 24 14 C31 14 36 18 36 28 Z" fill={c1} />
              <path d="M12 28 L39 28 C39 31 35 32 24 32 L12 30 Z" fill={c2} />
              <circle cx="24" cy="21" r="2.2" fill={c2} />
            </>
          )}
        </g>
      )}

      {item.slot === 'rostro' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {item.id === 'cubrebocas' || item.id === 'respirador_mascara' ? (
            <>
              <path d="M13 20 Q24 17 35 20 L34 31 Q24 34 14 31 Z" fill={c1} />
              <line x1="15" y1="24" x2="33" y2="24" stroke={c2} strokeWidth="1.2" />
              <line x1="15" y1="28" x2="33" y2="28" stroke={c2} strokeWidth="1.2" />
              <path d="M13 21 C8 21 8 29 14 29" fill="none" stroke={c2} />
              <path d="M35 21 C40 21 40 29 34 29" fill="none" stroke={c2} />
            </>
          ) : (
            <>
              <rect x="10" y="19" width="12" height="9" rx="3" fill={c2} fillOpacity="0.45" stroke={c1} strokeWidth="2" />
              <rect x="26" y="19" width="12" height="9" rx="3" fill={c2} fillOpacity="0.45" stroke={c1} strokeWidth="2" />
              <line x1="22" y1="23" x2="26" y2="23" stroke={c1} strokeWidth="2" />
            </>
          )}
        </g>
      )}

      {item.slot === 'cuello' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {item.id === 'estetoscopio' ? (
            <>
              <path d="M16 12 C12 22 14 30 24 30 C34 30 36 22 32 12" fill="none" stroke={c1} strokeWidth="3" strokeLinecap="round" />
              <line x1="24" y1="30" x2="24" y2="35" stroke={c1} strokeWidth="2.4" />
              <circle cx="24" cy="36" r="4" fill={c2} />
            </>
          ) : item.id === 'corbata' ? (
            <>
              <polygon points="21,11 27,11 26,16 22,16" fill={c2} />
              <polygon points="22,16 26,16 28,33 24,39 20,33" fill={c1} />
            </>
          ) : item.id === 'capa_oficial' || item.id === 'capa_bizantina' ? (
            <>
              <path d="M13 13 L35 13 L39 37 L9 37 Z" fill={c1} />
              <rect x="11" y="33" width="26" height="3.5" fill={c2} stroke="none" />
              <circle cx="16" cy="15" r="2.4" fill={c2} />
              <circle cx="32" cy="15" r="2.4" fill={c2} />
            </>
          ) : (
            <>
              <rect x="13" y="14" width="22" height="10" rx="4" fill={c1} />
              <rect x="24" y="21" width="8" height="16" rx="2.5" fill={c1} />
              <line x1="25" y1="29" x2="31" y2="29" stroke={c2} strokeWidth="2.5" />
            </>
          )}
        </g>
      )}

      {item.slot === 'torso_interior' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {item.id === 'camiseta_sin_mangas' ? (
            <path d="M16 11 L20 11 C21 15 27 15 28 11 L32 11 L34 22 L33 38 L15 38 L14 22 Z" fill={c1} />
          ) : (
            <path d="M15 11 L20 11 C21.5 14 26.5 14 28 11 L33 11 L40 19 L35 24 L33 21 L33 38 L15 38 L15 21 L13 24 L8 19 Z" fill={c1} />
          )}
          <path d="M20 11 C21.5 15 26.5 15 28 11" fill="none" stroke={c2} strokeWidth="2" />
          <line x1="24" y1="15" x2="24" y2="37" stroke={c2} strokeWidth="1" strokeOpacity="0.6" />
        </g>
      )}

      {item.slot === 'torso_exterior' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {item.id === 'chaleco_reflectante' || item.id === 'chaleco_tactico' || item.id === 'chaleco_casual' ? (
            <>
              <path d="M15 11 L20 11 L24 18 L28 11 L33 11 L35 37 L13 37 Z" fill={c1} />
              <rect x="14" y="24" width="20" height="3.2" fill={c2} stroke="none" />
              <rect x="14" y="30" width="20" height="3.2" fill={c2} stroke="none" />
            </>
          ) : item.id === 'overol_trabajo' ? (
            <>
              <rect x="15" y="13" width="4" height="10" fill={c1} />
              <rect x="29" y="13" width="4" height="10" fill={c1} />
              <rect x="14" y="19" width="20" height="19" rx="2" fill={c1} />
              <rect x="19" y="23" width="10" height="6" rx="1" fill={c2} />
            </>
          ) : item.id === 'lorica_segmentata' || item.id === 'lorica_musculata' || item.id === 'klivanion_bizantino' ? (
            <>
              <path d="M14 11 L20 11 L24 15 L28 11 L34 11 L36 36 L12 36 Z" fill={c1} />
              <line x1="13" y1="21" x2="35" y2="21" stroke={c2} strokeWidth="2" />
              <line x1="13" y1="27" x2="35" y2="27" stroke={c2} strokeWidth="2" />
              <line x1="13" y1="32" x2="35" y2="32" stroke={c2} strokeWidth="2" />
            </>
          ) : item.id === 'toga_ceremonial' || item.id === 'stola_romana' ? (
            <>
              <path d="M14 11 L34 11 L36 38 L12 38 Z" fill={c1} />
              <path d="M14 12 L34 36 L29 38 L12 18 Z" fill={c2} />
            </>
          ) : (
            <>
              <path d="M14 10 L20 10 L24 16 L28 10 L34 10 L40 19 L36 30 L33 28 L33 39 L15 39 L15 28 L12 30 L8 19 Z" fill={c1} />
              <line x1="24" y1="16" x2="24" y2="39" stroke={stroke} strokeWidth="1.2" />
              <rect x="16" y="28" width="5" height="5" rx="1" fill={c2} strokeWidth="1" />
              <rect x="27" y="28" width="5" height="5" rx="1" fill={c2} strokeWidth="1" />
            </>
          )}
        </g>
      )}

      {item.slot === 'manos' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {item.id === 'martillo' || item.id === 'martillo_cincel' ? (
            <>
              <rect x="22" y="18" width="4" height="20" rx="1.5" fill={c1} />
              <path d="M14 12 L33 12 L35 17 L14 17 Z" fill={c2} />
            </>
          ) : item.id === 'escudo_scutum' || item.id === 'escudo_bizantino' ? (
            <>
              <rect x="13" y="10" width="22" height="28" rx={item.id === 'escudo_bizantino' ? '11' : '3'} fill={c1} />
              <line x1="24" y1="11" x2="24" y2="37" stroke={c2} strokeWidth="2.4" />
              <line x1="14" y1="24" x2="34" y2="24" stroke={c2} strokeWidth="2.4" />
              <circle cx="24" cy="24" r="4" fill={c2} />
            </>
          ) : item.id === 'cetro_imperial' ? (
            <>
              <line x1="24" y1="14" x2="24" y2="38" stroke={c1} strokeWidth="3.2" strokeLinecap="round" />
              <path d="M18 14 L24 9 L30 14 Z" fill={c1} />
              <circle cx="24" cy="14" r="3" fill={c2} />
            </>
          ) : item.id === 'jabon_barra_mano' ? (
            <>
              <rect x="12" y="17" width="24" height="14" rx="6" fill={c1} />
              <ellipse cx="24" cy="24" rx="7" ry="4" fill={c2} />
            </>
          ) : item.id === 'pergamino_mano' ? (
            <>
              <rect x="11" y="18" width="26" height="12" rx="4" fill={c1} />
              <circle cx="13" cy="24" r="3" fill={c2} />
              <circle cx="35" cy="24" r="3" fill={c2} />
            </>
          ) : item.id === 'llave_inglesa' ? (
            <>
              <rect x="21" y="17" width="6" height="21" rx="2" fill={c1} />
              <path d="M16 11 L20 11 L20 16 L28 16 L28 11 L32 11 L32 19 L16 19 Z" fill={c2} />
            </>
          ) : item.id === 'linterna' ? (
            <>
              <rect x="20" y="19" width="8" height="18" rx="2" fill={c1} />
              <polygon points="17,12 31,12 28,19 20,19" fill={c2} />
            </>
          ) : item.id === 'portapapeles' ? (
            <>
              <rect x="14" y="12" width="20" height="26" rx="2" fill={c1} />
              <rect x="19" y="10" width="10" height="4" rx="1" fill="#94a3b8" />
              <rect x="17" y="16" width="14" height="18" fill={c2} strokeWidth="1" />
            </>
          ) : item.id === 'telefono' ? (
            <>
              <rect x="17" y="11" width="14" height="26" rx="3" fill={c1} />
              <rect x="19" y="14" width="10" height="19" rx="1" fill={c2} stroke="none" />
            </>
          ) : (
            <>
              <path d="M15 24 C15 16 18 13 21 15 L21 12 L24 12 L24 14 L27 12 L29 14 L29 17 L32 17 L32 32 C32 36 28 38 23 38 C17 38 15 34 15 29 Z" fill={c1} />
              <rect x="16" y="33" width="15" height="4" rx="1.5" fill={c2} />
            </>
          )}
        </g>
      )}

      {item.slot === 'cintura' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          <rect x="8" y="19" width="32" height="9" rx="2.5" fill={c1} />
          <rect x="20" y="18" width="8" height="11" rx="1.5" fill={c2} />
          <rect x="11" y="25" width="6" height="8" rx="1.5" fill={c2} />
          <rect x="31" y="25" width="6" height="8" rx="1.5" fill={c2} />
        </g>
      )}

      {item.slot === 'piernas' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {item.id === 'falda_vestido' || item.id === 'faldellin_romano' || item.id === 'faldellin_bizantino' ? (
            <>
              <path d="M16 12 L32 12 L37 37 L11 37 Z" fill={c1} />
              <rect x="14" y="33" width="20" height="4" fill={c2} />
            </>
          ) : item.id === 'short_deportivo' ? (
            <path d="M14 12 L34 12 L36 30 L26 30 L24 22 L22 30 L12 30 Z" fill={c1} />
          ) : (
            <>
              <path d="M14 11 L34 11 L35 38 L26 38 L24 22 L22 38 L13 38 Z" fill={c1} />
              <rect x="14" y="11" width="20" height="3.5" fill={c2} />
            </>
          )}
        </g>
      )}

      {item.slot === 'pies' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M12 16 L22 16 L24 26 L36 28 C38 29 38 34 35 35 L11 35 L11 26 Z" fill={c1} />
          <rect x="11" y="32" width="26" height="3.5" rx="1.5" fill={c2} />
        </g>
      )}

      {item.slot === 'espalda' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinejoin="round">
          {item.id === 'tanque_oxigeno' ? (
            <>
              <rect x="18" y="12" width="12" height="25" rx="5" fill={c1} />
              <rect x="21" y="9" width="6" height="4" rx="1" fill={c2} />
              <rect x="18" y="21" width="12" height="4" fill={c2} />
            </>
          ) : item.id === 'estandarte_aquila' ? (
            <>
              <line x1="24" y1="9" x2="24" y2="39" stroke={c2} strokeWidth="3" />
              <rect x="15" y="15" width="18" height="14" rx="1.5" fill={c1} />
              <polygon points="18,11 30,11 24,7" fill={c2} />
            </>
          ) : (
            <>
              <rect x="13" y="13" width="22" height="25" rx="5" fill={c1} />
              <rect x="17" y="25" width="14" height="9" rx="2.5" fill={c2} />
              <path d="M18 13 C18 9 30 9 30 13" fill="none" stroke={c2} strokeWidth="2" />
            </>
          )}
        </g>
      )}
    </svg>
  );
}

interface UniformThumbProps {
  preset: UniformPresetDescriptor;
}

/**
 * Crisp miniature silhouette preview for any of the 23 professional uniforms + 6 everyday outfits.
 */
export function UniformPresetThumb({ preset }: UniformThumbProps) {
  const c1 =
    preset.slots.torso_exterior?.primaryColor ??
    preset.slots.torso_interior?.primaryColor ??
    preset.accentColor;
  const c2 = preset.slots.piernas?.primaryColor ?? preset.secondaryColor;
  const c3 = preset.accentColor;
  const hasHat = Boolean(preset.slots.cabeza);
  const hasBackpack = Boolean(preset.slots.espalda);
  const hasOuter = Boolean(preset.slots.torso_exterior);
  const stroke = '#1e293b';

  return (
    <svg
      viewBox="0 0 48 48"
      className="w-10 h-10 shrink-0"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="2" width="44" height="44" rx="10" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1.2" />
      {hasBackpack && (
        <rect x="30" y="18" width="7" height="13" rx="2.5" fill={c3} stroke={stroke} strokeWidth="1.2" />
      )}
      {/* Legs */}
      <path
        d="M18 30 L30 30 L31 43 L25.5 43 L24 35 L22.5 43 L17 43 Z"
        fill={c2}
        stroke={stroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Torso */}
      <path
        d="M16 17 L32 17 L36 24 L32 26 L31 31 L17 31 L16 26 L12 24 Z"
        fill={c1}
        stroke={stroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {hasOuter && (
        <line x1="24" y1="18" x2="24" y2="31" stroke={stroke} strokeWidth="1.1" />
      )}
      {/* Accent stripe / badge */}
      <rect x="19" y="22" width="10" height="3.2" rx="1" fill={c3} />
      {/* Head */}
      <circle cx="24" cy="12" r="4.5" fill="#f2d2bd" stroke={stroke} strokeWidth="1.2" />
      {hasHat && (
        <path
          d="M18.5 10.5 C19 6 29 6 29.5 10.5 L31.5 11.5 L16.5 11.5 Z"
          fill={c3}
          stroke={stroke}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
