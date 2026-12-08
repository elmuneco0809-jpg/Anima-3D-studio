/** Elenco de «La ciencia de sentarse»: Daniel (identidad y ropa intactas) y dos científicos de la fábrica. */
import { resolveCastCharacterProfile } from '../elUltimoGolpe/elUltimoGolpeProduction';
import { applyOutfitPresetPreservingIdentity, createHumanProfileFromBaseMesh, UNIVERSAL_OUTFIT_PRESETS } from '../../humanStudio/humanPresets';
import type { HumanCharacterProfile } from '../../humanStudio/humanTypes';
import type { SillaActorId } from './sillaDirector';

const labCoat = (p: HumanCharacterProfile) => {
  const preset = UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === 'outfit-preset-cientifico');
  return preset ? applyOutfitPresetPreservingIdentity(p, preset) : p;
};

export function createSillaCastProfiles(): Record<SillaActorId, HumanCharacterProfile> {
  return {
    daniel: resolveCastCharacterProfile('daniel'),
    cientifica: labCoat(createHumanProfileFromBaseMesh('mujer_adulta', 'Dra. Ríos')),
    cientifico: labCoat(createHumanProfileFromBaseMesh('adulto_mayor_m', 'Dr. Ibarra')),
  };
}
