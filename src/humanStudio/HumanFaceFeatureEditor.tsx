/**
 * HP2.2 — Editor de rostro por rasgos (estilo «crear un Sim»): elige el rasgo, aplica un tipo (nariz respingada,
 * aguileña…, ojos rasgados…, mentón prominente…) y afina con sliders. Toda la lógica vive en
 * humanFaceFeaturePresets.ts (probada); aquí solo la interfaz, táctil (botones ≥ 34 px para iPhone).
 */
import { useState } from 'react';
import type { StudioExperienceMode } from '../app/navigation';
import type { HumanCharacterProfile } from './humanTypes';
import {
  FACE_ARCHETYPES,
  FACE_FEATURES,
  activeFaceFeaturePreset,
  applyFaceArchetype,
  applyFaceFeaturePreset,
  getFaceParam,
  randomizeFaceFeature,
  setFaceParam,
  type FaceFeatureId,
} from './humanFaceFeaturePresets';

export default function HumanFaceFeatureEditor({
  profile,
  experienceMode,
  commitProfile,
}: {
  profile: HumanCharacterProfile;
  experienceMode: StudioExperienceMode;
  commitProfile: (mutator: (draft: HumanCharacterProfile) => void) => void;
}) {
  const [featureId, setFeatureId] = useState<FaceFeatureId>('nariz');
  const feature = FACE_FEATURES.find((f) => f.id === featureId) ?? FACE_FEATURES[0]!;
  const active = activeFaceFeaturePreset(profile, feature.id);
  const sliders = feature.sliders.filter((s) => !s.pro || experienceMode === 'pro');

  return (
    <div className="space-y-3" data-testid="face-feature-editor">
      {/* dic-08: arquetipos = un tipo por rasgo (incl. «Galán cincelado»: mandíbula marcada, mirada de cazador) */}
      <div className="space-y-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Arquetipos</div>
        <div className="flex flex-wrap gap-1.5" data-testid="face-archetypes">
          {FACE_ARCHETYPES.map((a) => (
            <button
              key={a.id}
              type="button"
              data-testid={`face-archetype-${a.id}`}
              onClick={() => commitProfile((d) => applyFaceArchetype(d, a.id))}
              className="min-h-[30px] rounded-lg border border-slate-300 px-2 text-[11px] font-semibold dark:border-slate-700"
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Rasgo del rostro">
        {FACE_FEATURES.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={f.id === feature.id}
            onClick={() => setFeatureId(f.id)}
            className={`min-h-[34px] rounded-full border px-3 text-[11px] font-semibold ${
              f.id === feature.id
                ? 'border-orange-500 bg-orange-500 text-white'
                : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tipo de {feature.label.toLowerCase()}
          </span>
          <button
            type="button"
            onClick={() => commitProfile((d) => randomizeFaceFeature(d, feature.id))}
            className="min-h-[30px] rounded-lg border border-slate-300 px-2.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            title="Variación aleatoria plausible de este rasgo"
          >
            Aleatorio
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {feature.presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => commitProfile((d) => applyFaceFeaturePreset(d, feature.id, p.id))}
              className={`min-h-[34px] rounded-lg border px-1 text-[11px] font-semibold ${
                active === p.id
                  ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                  : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 pt-1 border-t border-slate-200 dark:border-slate-800">
        {sliders.map((s) => {
          const value = getFaceParam(profile, s.key);
          return (
            <label key={s.key} className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-slate-300">
                <span>{s.label}</span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{Number(value).toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={0.01}
                value={value}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  commitProfile((d) => setFaceParam(d, s.key, v));
                }}
                className="w-full accent-orange-500 h-2 rounded-lg cursor-pointer"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}
