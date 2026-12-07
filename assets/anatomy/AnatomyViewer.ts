/**
 * AnatomyViewer.ts
 * Pure camera framing helpers, cinematic camera interpolation, and 3D-to-2D projected
 * anatomical label helpers for the Human Anatomy Laboratory.
 */

import * as THREE from 'three';
import { getOrganCatalogEntry } from './AnatomyCatalog';
import type { AnatomyCharacterOption, AnatomyConfig } from './AnatomyConfig';
import type { EvaluatedAnatomySequenceFrame } from './AnatomyAnimations';

export interface AnatomyCameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

/**
 * Computes comfortable framing coordinates for the active camera preset, view mode,
 * selected/isolated organ, or cinematic sequence keyframe.
 * Accounts for the bottom collapsible dock by shifting the look-at target slightly lower
 * so the human figure sits centered cleanly in the visible upper canvas.
 */
export function computeAnatomyCamera(
  config: AnatomyConfig,
  character: AnatomyCharacterOption,
  sequenceFrame?: EvaluatedAnatomySequenceFrame | null,
): AnatomyCameraPose {
  const effectiveViewMode = sequenceFrame ? sequenceFrame.viewMode : config.viewMode;
  const h = character.compatible ? character.proportions.heightMeters : 1.75;
  const hScale = h / 1.75;

  // Magnified micro-structures sit centered at (0, 0.95, 0)
  if (effectiveViewMode === 'vista_ampliada') {
    const ty = 0.88;
    if (config.magnifiedStructure === 'neurona') {
      return { position: [0.15, ty + 0.18, 2.75], target: [0, ty, 0] };
    }
    if (config.magnifiedStructure === 'nefrona') {
      return { position: [0.12, ty + 0.12, 2.35], target: [0.06, ty - 0.04, 0] };
    }
    // Alveoli
    return { position: [0.22, ty + 0.15, 1.95], target: [0, ty + 0.04, 0] };
  }

  // Cinematic sequence camera override
  if (sequenceFrame) {
    const azRad = (sequenceFrame.cameraAzimuthDeg * Math.PI) / 180;
    const elRad = (sequenceFrame.cameraElevationDeg * Math.PI) / 180;
    const baseDist = 2.65 * h * sequenceFrame.cameraDistanceFactor;
    const ty = h * sequenceFrame.targetYNormalized - 0.14;
    const horizontal = Math.cos(elRad) * baseDist;
    return {
      position: [
        Math.sin(azRad) * horizontal,
        ty + Math.sin(elRad) * baseDist,
        Math.cos(azRad) * horizontal,
      ],
      target: [0, ty, 0],
    };
  }

  // Isolated organ or Primer Plano focuses directly on the selected organ
  const focusId =
    effectiveViewMode === 'organo_aislado'
      ? (config.isolatedOrganId ?? config.selectedOrganId)
      : config.cameraPreset === 'primer_plano'
        ? config.selectedOrganId
        : null;

  if (focusId) {
    const entry = getOrganCatalogEntry(focusId);
    if (entry) {
      const tx = entry.focusAnchor[0] * hScale;
      const ty = entry.focusAnchor[1] * hScale - 0.04;
      const tz = entry.focusAnchor[2] * hScale;
      const dist = Math.max(0.55, entry.focusDistance * hScale * 1.25);
      return {
        position: [tx + dist * 0.24, ty + dist * 0.1, tz + dist],
        target: [tx, ty, tz],
      };
    }
  }

  // Standard full-body camera presets (shifted down so head through feet sit cleanly above bottom dock)
  const targetY = h * 0.36;
  const explodeBoost = effectiveViewMode === 'vista_explosionada' ? 1 + config.explodeAmount * 0.32 : 1;
  const dist = 3.12 * h * explodeBoost;

  switch (config.cameraPreset) {
    case 'posterior':
      return { position: [0.0, targetY + 0.16, -dist], target: [0, targetY, 0] };
    case 'lateral':
      return { position: [dist * 0.96, targetY + 0.14, dist * 0.22], target: [0, targetY, 0] };
    case 'primer_plano':
      return { position: [0.22, h * 0.68, 1.15 * hScale], target: [0, h * 0.66, 0.02] };
    case 'frontal':
    case 'libre':
    default:
      return { position: [0.34, targetY + 0.18, dist], target: [0, targetY, 0] };
  }
}

export interface ProjectedAnatomyLabel {
  organId: string;
  label: string;
  xPercent: number;
  yPercent: number;
  visible: boolean;
}

const _projVec = new THREE.Vector3();

/**
 * Projects a 3D world anchor into percentage viewport coordinates [0..100] for lightweight HTML labels.
 */
export function projectWorldPointToPercent(
  worldPos: THREE.Vector3,
  camera: THREE.Camera,
): { xPercent: number; yPercent: number; visible: boolean } {
  _projVec.copy(worldPos).project(camera);
  const inFront = _projVec.z >= -1 && _projVec.z <= 1;
  const xPercent = (_projVec.x * 0.5 + 0.5) * 100;
  const yPercent = (-_projVec.y * 0.5 + 0.5) * 100;
  const inBounds = inFront && xPercent >= 4 && xPercent <= 96 && yPercent >= 8 && yPercent <= 72;
  return { xPercent, yPercent, visible: inBounds };
}
