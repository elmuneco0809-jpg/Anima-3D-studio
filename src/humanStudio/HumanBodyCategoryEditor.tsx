/**
 * HBD 4.1 — Editor del cuerpo por categorías: Edad y sexo · Tipo de cuerpo · Proporciones · Composición ·
 * Forma local · Física. Solo UI: toda la lógica vive en los módulos compartidos (humanBodyPresets, humanBodyShape,
 * humanBodyComposition), que también usan la fábrica de humanos y las producciones.
 */
import { useState, type ReactNode } from 'react';
import type { StudioExperienceMode } from '../app/navigation';
import type { HumanBodyShapeConfig, HumanCharacterProfile, HumanFatDistributionId } from './humanTypes';
import { Chip, SliderRow } from './HumanStudioControls';
import {
  AGE_PRESETS,
  agePresetOf,
  applyAgePreset,
  applyBodySex,
  applyHumanBodyType,
  bodySexOf,
  bodyTypesFor,
  isMinorAgePreset,
  type BodySex,
} from './humanBodyPresets';
import {
  applyBodyShapePreset,
  BODY_SHAPE_PRESETS,
  disableBodyComposition,
  enableBodyComposition,
  resolveBodyShape,
  resolveBodyShapeBase,
  resolveBodyTone,
  shapeMuscle,
} from './humanBodyShape';
import { BODY_FAT_PERCENT_RANGE, BODY_WEIGHT_RANGE_KG } from './humanBodyComposition';
import { HUMAN_COMPLEXIONS, type BodyCompositionCalibration } from './humanPresets';
import { isAdultBody } from './humanFaceAge';

export type BodyCategoryId = 'edad' | 'tipo' | 'proporciones' | 'composicion' | 'forma' | 'fisica';

export const BODY_CATEGORIES: readonly { id: BodyCategoryId; label: string }[] = [
  { id: 'edad', label: 'Edad y sexo' },
  { id: 'tipo', label: 'Tipo de cuerpo' },
  { id: 'proporciones', label: 'Proporciones' },
  { id: 'composicion', label: 'Composición' },
  { id: 'forma', label: 'Forma local' },
  { id: 'fisica', label: 'Física y revisión' },
];

const FAT_DISTRIBUTIONS: { id: HumanFatDistributionId; label: string }[] = [
  { id: 'uniforme', label: 'Uniforme' },
  { id: 'manzana', label: 'Abdomen' },
  { id: 'pera', label: 'Cadera' },
];

type Commit = (mutator: (draft: HumanCharacterProfile) => void) => void;

function Section({
  id,
  label,
  summary,
  open,
  onToggle,
  children,
}: {
  id: BodyCategoryId;
  label: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-700" data-testid={`body-cat-${id}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full min-h-[40px] items-center justify-between gap-2 px-2.5 text-left"
      >
        <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">{label}</span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[10px] text-slate-500 dark:text-slate-400">{summary}</span>
          <span className="text-[10px] text-slate-400" aria-hidden>
            {open ? '▲' : '▼'}
          </span>
        </span>
      </button>
      {open && <div className="space-y-2 border-t border-slate-200 p-2.5 dark:border-slate-700">{children}</div>}
    </section>
  );
}

export default function HumanBodyCategoryEditor({
  profile,
  experienceMode,
  commitProfile,
  calibration,
}: {
  profile: HumanCharacterProfile;
  experienceMode: StudioExperienceMode;
  commitProfile: Commit;
  calibration: BodyCompositionCalibration | null;
}) {
  const [open, setOpen] = useState<Record<BodyCategoryId, boolean>>({
    edad: true,
    tipo: true,
    proporciones: false,
    composicion: false,
    forma: false,
    fisica: false,
  });
  const [lastType, setLastType] = useState<string | null>(null);
  const toggle = (id: BodyCategoryId) => setOpen((o) => ({ ...o, [id]: !o[id] }));
  const pro = experienceMode === 'pro';

  const sex = bodySexOf(profile);
  const age = agePresetOf(profile);
  const minor = isMinorAgePreset(age);
  const adult = isAdultBody(profile);
  const types = bodyTypesFor(sex, age);
  const shape = resolveBodyShapeBase(profile);
  const effective = resolveBodyShape(profile);
  const comp = calibration?.comp ?? null;
  const tone = resolveBodyTone(profile);
  const muscle = shapeMuscle(profile);

  /** Reemplaza el perfil entero por el que devuelve una función compartida (edad, sexo, tipo). */
  const commitWhole = (fn: (p: HumanCharacterProfile) => HumanCharacterProfile) =>
    commitProfile((d) => {
      Object.assign(d, fn(d));
    });
  const setShape = (patch: Partial<HumanBodyShapeConfig>) =>
    commitProfile((d) => {
      d.body.shape = { ...resolveBodyShapeBase(d), ...patch };
    });
  const setBody = (fn: (d: HumanCharacterProfile) => void) => commitProfile(fn);
  const delta = (a: number, b: number) => {
    const dd = a - b;
    return Math.abs(dd) < 0.005 ? '' : ` (${dd > 0 ? '+' : ''}${dd.toFixed(2)} por peso)`;
  };
  const ageLabel = AGE_PRESETS.find((a) => a.id === age)?.label ?? age;
  const typeLabel = types.find((t) => t.id === lastType)?.label;

  return (
    <div className="space-y-2" data-testid="body-category-editor">
      <Section
        id="edad"
        label="Edad y sexo"
        summary={`${sex === 'f' ? 'Mujer' : 'Hombre'} · ${ageLabel}`}
        open={open.edad}
        onToggle={() => toggle('edad')}
      >
        <div className="grid grid-cols-2 gap-1">
          {(['f', 'm'] as BodySex[]).map((s) => (
            <Chip key={s} active={sex === s} testId={`body-sex-${s}`} onClick={() => commitWhole((p) => applyBodySex(p, s))}>
              {s === 'f' ? 'Mujer' : 'Hombre'}
            </Chip>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {AGE_PRESETS.map((a) => (
            <Chip key={a.id} active={age === a.id} testId={`body-age-${a.id}`} onClick={() => commitWhole((p) => applyAgePreset(p, a.id))}>
              {a.label}
            </Chip>
          ))}
        </div>
        <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
          Cambiar la edad o el sexo conserva el rostro, la ropa, la grasa y el músculo; la estatura se ajusta a la edad.
          {minor && ' Niños y adolescentes: solo tipos de complexión, siempre con ropa.'}
        </p>
      </Section>

      <Section
        id="tipo"
        label="Tipo de cuerpo"
        summary={typeLabel ?? `${types.length} tipos`}
        open={open.tipo}
        onToggle={() => toggle('tipo')}
      >
        <div className="grid grid-cols-3 gap-1">
          {types.map((t) => (
            <Chip
              key={t.id}
              active={lastType === t.id}
              testId={`body-type-${t.id}`}
              onClick={() => {
                setLastType(t.id);
                commitWhole((p) => applyHumanBodyType(p, t.id));
              }}
            >
              {t.label}
            </Chip>
          ))}
        </div>
        {pro && (
          <>
            <div className="pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Formas clásicas</div>
            <div className="grid grid-cols-3 gap-1">
              {BODY_SHAPE_PRESETS.map((p) => (
                <Chip
                  key={p.id}
                  active={false}
                  onClick={() => {
                    setLastType(null);
                    setShape(applyBodyShapePreset(profile, p.id));
                  }}
                >
                  {p.label}
                </Chip>
              ))}
            </div>
          </>
        )}
        <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
          Un tipo fija grasa, músculo, forma local y proporciones; después todo se puede afinar en las otras categorías.
        </p>
      </Section>

      <Section
        id="proporciones"
        label="Proporciones"
        summary={`${profile.body.heightMeters.toFixed(2)} m`}
        open={open.proporciones}
        onToggle={() => toggle('proporciones')}
      >
        <SliderRow
          label="Estatura real"
          value={profile.body.heightMeters}
          min={0.95}
          max={2.08}
          step={0.01}
          unit=" m"
          onChange={(v) =>
            setBody((d) => {
              d.body.heightMeters = v;
              d.identity.heightMeters = v;
            })
          }
        />
        <SliderRow label="Piernas largas ↔ torso largo" value={shape.torsoLegBalance} min={-1} max={1} onChange={(v) => setShape({ torsoLegBalance: v })} />
        <SliderRow label="Escala cabeza" value={profile.body.headScale} min={0.82} max={1.25} onChange={(v) => setBody((d) => { d.body.headScale = v; })} />
        <SliderRow label="Ancho hombros" value={profile.body.shoulderWidth} min={0.78} max={1.32} onChange={(v) => setBody((d) => { d.body.shoulderWidth = v; })} />
        <SliderRow label="Ancho cintura" value={profile.body.waistWidth} min={0.74} max={1.32} onChange={(v) => setBody((d) => { d.body.waistWidth = v; })} />
        <SliderRow label="Ancho caderas" value={profile.body.hipWidth} min={0.78} max={1.32} onChange={(v) => setBody((d) => { d.body.hipWidth = v; })} />
        {pro && (
          <>
            <SliderRow label="Ancho pecho" value={profile.body.chestWidth} min={0.78} max={1.32} onChange={(v) => setBody((d) => { d.body.chestWidth = v; })} />
            <SliderRow label="Largo torso" value={profile.body.torsoLength} min={0.84} max={1.18} onChange={(v) => setBody((d) => { d.body.torsoLength = v; })} />
            <SliderRow label="Largo cuello" value={profile.body.neckLength} min={0.78} max={1.26} onChange={(v) => setBody((d) => { d.body.neckLength = v; })} />
            <SliderRow label="Grosor cuello" value={profile.body.neckWidth} min={0.8} max={1.25} onChange={(v) => setBody((d) => { d.body.neckWidth = v; })} />
            <SliderRow label="Largo brazos" value={profile.body.armLength} min={0.82} max={1.22} onChange={(v) => setBody((d) => { d.body.armLength = v; })} />
            <SliderRow label="Grosor brazos" value={profile.body.armThickness} min={0.76} max={1.32} onChange={(v) => setBody((d) => { d.body.armThickness = v; })} />
            <SliderRow label="Tamaño manos" value={profile.body.handSize} min={0.8} max={1.25} onChange={(v) => setBody((d) => { d.body.handSize = v; })} />
            <SliderRow label="Largo piernas" value={profile.body.legLength} min={0.82} max={1.22} onChange={(v) => setBody((d) => { d.body.legLength = v; })} />
            <SliderRow label="Grosor muslos" value={profile.body.thighThickness} min={0.78} max={1.32} onChange={(v) => setBody((d) => { d.body.thighThickness = v; })} />
            <SliderRow label="Grosor pantorrillas" value={profile.body.calfThickness} min={0.78} max={1.32} onChange={(v) => setBody((d) => { d.body.calfThickness = v; })} />
            <SliderRow label="Tamaño pies" value={profile.body.footSize} min={0.82} max={1.25} onChange={(v) => setBody((d) => { d.body.footSize = v; })} />
            <SliderRow label="Postura base (encorvada ↔ erguida)" value={profile.body.basePosture} min={-1} max={1} onChange={(v) => setBody((d) => { d.body.basePosture = v; })} />
          </>
        )}
      </Section>

      <Section
        id="composicion"
        label="Composición"
        summary={comp ? `${comp.weightKg.toFixed(0)} kg · ${comp.bodyFatPercent.toFixed(0)} %` : `grasa ${shape.bodyFat.toFixed(2)} · músculo ×${muscle.toFixed(2)}`}
        open={open.composicion}
        onToggle={() => toggle('composicion')}
      >
        <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={comp !== null}
            data-testid="body-weight-mode"
            onChange={(e) => commitProfile((d) => { d.body.shape = e.target.checked ? enableBodyComposition(d) : disableBodyComposition(d); })}
          />
          Peso y % de grasa reales (con la estatura)
        </label>
        {comp ? (
          <div className="space-y-2 rounded-lg bg-slate-50 p-2 dark:bg-slate-900/60">
            <SliderRow label="Peso" value={comp.weightKg} min={BODY_WEIGHT_RANGE_KG.min} max={BODY_WEIGHT_RANGE_KG.max} step={0.5} unit=" kg" onChange={(v) => setShape({ weightKg: v })} />
            <SliderRow
              label="% de grasa corporal"
              value={comp.bodyFatPercent}
              min={BODY_FAT_PERCENT_RANGE.min}
              max={BODY_FAT_PERCENT_RANGE.max}
              step={0.5}
              unit=" %"
              onChange={(v) => setShape({ bodyFatPercent: v })}
            />
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-400">
              <span>IMC {comp.bmi.toFixed(1)}</span>
              <span>Volumen {comp.volumeL.toFixed(0)} L</span>
              <span>Masa grasa {comp.fatMassKg.toFixed(1)} kg</span>
              <span>Masa magra {comp.leanMassKg.toFixed(1)} kg</span>
              <span>Músculo ×{comp.muscle.toFixed(2)} (FFMI {comp.ffmi.toFixed(1)})</span>
              <span>Grasa ×{comp.fatRatio.toFixed(2)} (FMI {comp.fmi.toFixed(1)})</span>
              <span className="col-span-2">
                Referencia a esta estatura: {comp.reference.weightKg.toFixed(0)} kg · {comp.reference.bodyFatPercent.toFixed(0)} % · contorno ×
                {calibration!.girthK.toFixed(2)}
              </span>
            </div>
            <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
              La masa magra da el músculo y la grasa se reparte según la distribución, el sexo y la edad. Modelo visual
              aproximado, no clínico.
            </p>
          </div>
        ) : (
          <>
            {pro && (
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Complexión base (si no hay masa muscular propia)
              </div>
            )}
            {pro && (
            <div className="grid grid-cols-3 gap-1">
              {HUMAN_COMPLEXIONS.map((c) => (
                <Chip key={c.id} active={profile.body.complexion === c.id} onClick={() => setBody((d) => { d.body.complexion = c.id; })}>
                  {c.label}
                </Chip>
              ))}
            </div>
            )}
            <SliderRow label="Grasa corporal" value={shape.bodyFat} min={0} max={1} onChange={(v) => setShape({ bodyFat: v })} />
            <SliderRow label="Masa muscular" value={muscle} min={0.6} max={1.7} onChange={(v) => setShape({ muscle: v })} />
          </>
        )}
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Dónde se acumula la grasa</div>
        <div className="grid grid-cols-3 gap-1">
          {FAT_DISTRIBUTIONS.map((d) => (
            <Chip key={d.id} active={shape.fatDistribution === d.id} onClick={() => setShape({ fatDistribution: d.id })}>
              {d.label}
            </Chip>
          ))}
        </div>
        <SliderRow label="Definición muscular (más lisa ↔ más marcada)" value={shape.definitionBias ?? 0} min={-1} max={1} onChange={(v) => setShape({ definitionBias: v })} />
        <SliderRow label="Suavidad de las formas" value={tone.softness} min={0} max={1} onChange={(v) => setShape({ softness: v })} />
        <SliderRow label="Robustez ósea" value={shape.robustness ?? 0} min={-1} max={1} onChange={(v) => setShape({ robustness: v })} />
      </Section>

      <Section id="forma" label="Forma local" summary={adult ? 'busto, glúteos, tronco' : 'tronco'} open={open.forma} onToggle={() => toggle('forma')}>
        {adult && (
          <>
            <SliderRow label={`Busto${delta(effective.bust, shape.bust)}`} value={shape.bust} min={0} max={1} onChange={(v) => setShape({ bust: v })} />
            <SliderRow label="Firmeza del busto" value={shape.bustFirmness} min={0} max={1} onChange={(v) => setShape({ bustFirmness: v })} />
            <SliderRow label={`Glúteos${delta(effective.glutes, shape.glutes)}`} value={shape.glutes} min={0} max={1} onChange={(v) => setShape({ glutes: v })} />
            <SliderRow label={`Tono de glúteos${delta(effective.gluteTone, shape.gluteTone)}`} value={shape.gluteTone} min={0} max={1} onChange={(v) => setShape({ gluteTone: v })} />
          </>
        )}
        <SliderRow label="Caja torácica" value={shape.ribcage ?? 0} min={-1} max={1} onChange={(v) => setShape({ ribcage: v })} />
        <SliderRow label="Abdomen" value={shape.abdomen ?? 0} min={-1} max={1} onChange={(v) => setShape({ abdomen: v })} />
        <SliderRow label="Abdomen bajo" value={shape.lowerAbdomen ?? 0} min={-1} max={1} onChange={(v) => setShape({ lowerAbdomen: v })} />
        {!adult && (
          <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
            En niños y adolescentes el busto y los glúteos los decide la edad.
          </p>
        )}
      </Section>

      <Section id="fisica" label="Física y revisión" summary={shape.softPhysics ? 'rebote activo' : 'sin rebote'} open={open.fisica} onToggle={() => toggle('fisica')}>
        <label className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={shape.softPhysics} onChange={(e) => setShape({ softPhysics: e.target.checked })} />
          Física de tejido blando (rebote al moverse)
        </label>
        <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
          El cuerpo base siempre lleva ropa interior; la ropa se genera desde esta forma. Para revisarlo usa el conjunto
          «Base Anatómica (Interior)» en Vestuario.
        </p>
      </Section>
    </div>
  );
}
