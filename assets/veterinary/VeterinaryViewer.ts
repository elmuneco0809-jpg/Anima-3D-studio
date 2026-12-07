/**
 * VeterinaryViewer.ts
 * Species-aware camera framing helpers for Veterinary Anatomy and Comparative Anatomy modes.
 * Calibrated to frame every specimen cleanly between the top navigation bar and bottom dock.
 */

import type { AnatomyCameraPose } from '../anatomy/AnatomyViewer';
import {
  SPECIES_PHYSIOLOGY,
  type ComparativeAnatomyConfig,
  type VeterinaryAnatomyConfig,
} from './VeterinaryAnatomyConfig';
import { computeComparativeScales } from './ComparativeAnatomy';
import type { EvaluatedVetSequenceFrame } from './VeterinaryAnimations';

export function computeVeterinaryCamera(
  config: VeterinaryAnatomyConfig,
  sequenceFrame?: EvaluatedVetSequenceFrame | null,
): AnatomyCameraPose {
  const effectiveViewMode = sequenceFrame ? sequenceFrame.viewMode : config.viewMode;

  // Magnified Sensory Macro stage sits at (0, 0.85, 0)
  if (effectiveViewMode === 'camara_macro') {
    const ty = 0.72;
    if (config.sensoryStructure === 'oido_canino') {
      return { position: [0.32, ty + 0.24, 2.75], target: [0.02, ty - 0.04, 0] };
    }
    if (config.sensoryStructure === 'nariz_canina') {
      return { position: [0.55, ty + 0.28, 2.68], target: [0, ty - 0.04, 0] };
    }
    // 3/4 view showcases cornea + vertical/horizontal pupil + internal cutaway retina/tapetum/pecten
    return { position: [1.18, ty + 0.34, 2.48], target: [0, ty - 0.04, 0] };
  }

  const phys = SPECIES_PHYSIOLOGY[config.species];
  const h = phys.heightMeters;
  const l = phys.bodyLengthMeters;
  // Account for taller cranial/ear/crest silhouettes above shoulder height
  const effectiveHeight = h * (config.species === 'caballo' || config.species === 'perro' ? 1.38 : 1.28);
  const span = Math.max(effectiveHeight * 1.22, l * 1.12);

  // Cinematic sequence camera override
  if (sequenceFrame) {
    const azRad = (sequenceFrame.cameraAzimuthDeg * Math.PI) / 180;
    const elRad = (sequenceFrame.cameraElevationDeg * Math.PI) / 180;
    const dist = span * 2.55 * sequenceFrame.cameraDistanceFactor;
    const ty = h * sequenceFrame.targetYNormalized - h * 0.14;
    const horiz = Math.cos(elRad) * dist;
    return {
      position: [Math.sin(azRad) * horiz, ty + Math.sin(elRad) * dist, Math.cos(azRad) * horiz],
      target: [0, ty, 0],
    };
  }

  const explodeBoost =
    effectiveViewMode === 'vista_explosionada' ? 1 + config.explodeAmount * 0.42 : 1;
  const macroScale =
    config.cameraPreset === 'macro' || effectiveViewMode === 'organo_aislado' ? 0.64 : 1;
  const dist = span * 2.68 * explodeBoost * macroScale;
  // Slightly lower targetY lifts the animal gently into the clear upper-middle viewport band above the dock
  const targetY = h * 0.34;

  switch (config.cameraPreset) {
    case 'frontal':
      return { position: [dist * 0.22, targetY + h * 0.2, dist], target: [0, targetY, 0] };
    case 'posterior':
      return { position: [dist * 0.18, targetY + h * 0.2, -dist], target: [0, targetY, 0] };
    case 'dorsal':
      return {
        position: [dist * 0.15, targetY + dist * 0.94, dist * 0.2],
        target: [0, targetY, 0],
      };
    case 'macro':
      return {
        position: [dist * 0.92, targetY + h * 0.14, dist * 0.38],
        target: [0, targetY + h * 0.1, l * 0.08],
      };
    case 'lateral':
    case 'libre':
    default:
      return {
        position: [dist * 0.95, targetY + h * 0.2, dist * 0.28],
        target: [0, targetY, 0],
      };
  }
}

export function computeComparativeCamera(config: ComparativeAnatomyConfig): AnatomyCameraPose {
  const scales = computeComparativeScales(
    config.leftSpecies,
    config.rightSpecies,
    config.scaleMode,
  );
  const h = scales.framingHeightMeters;
  const focusZoom =
    config.focus === 'craneos' || config.focus === 'denticion' || config.focus === 'cerebros'
      ? 0.84
      : config.focus === 'corazones'
        ? 0.88
        : 1.0;

  // Lower targetY slightly so both specimens and their top labels sit well clear of the top nav & bottom dock
  const targetY =
    config.focus === 'craneos' || config.focus === 'denticion' || config.focus === 'cerebros'
      ? h * 0.56
      : h * 0.34;
  const dist =
    Math.max(3.4, scales.totalWidthMeters * 1.48, h * 2.85) * focusZoom;

  return {
    position: [0, targetY + h * 0.16, dist],
    target: [0, targetY, 0],
  };
}
