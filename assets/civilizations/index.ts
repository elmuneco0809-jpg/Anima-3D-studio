import type { HistoricalCivilizationStudioState } from './civilizationTypes';
import { createDefaultCrowdConfig } from './crowdSystem';

export * from './civilizationTypes';
export * from './civilizationTextures';
export * from './historicalWardrobeData';
export * from './historicalWardrobeBuilder';
export * from './historicalAnimations';
export * from './historicalProps';
export * from './navalBuilder';
export * from './tradeRoutes';
export * from './progressiveConstruction';
export * from './crowdSystem';
export * from './animaExport';
export * from './scenarios/ConstantinopleBuilder';
export * from './scenarios/RomanForumBuilder';
export * from './scenarios/LegionCampBuilder';
export * from './scenarios/ModernBathroomBuilder';
export * from './scenarios/ImperialDiplomacyBuilder';

export function createDefaultHistoricalStudioState(): HistoricalCivilizationStudioState {
  return {
    constantinople: {
      sectors: {
        murallas: true,
        ciudad_interior: true,
        puerto_comercial: true,
        monumental: true,
      },
      cameraView: 'general',
      seaWaveMotion: true,
    },
    forumCamera: 'general',
    campCamera: 'general',
    construction: {
      presetId: 'muralla_romana',
      progressPct: 68,
      timelapsePlaying: false,
      timelapseSpeed: 1,
      cameraView: 'general',
    },
    bathroom: {
      faucetOpen: true,
      activeAction: 'lavarse_cara',
      actorCharacterId: 'daniel',
      actionTimeSec: 0,
      actionPlaying: true,
      soapFoamLevel: 0.75,
      comicSparkleEnabled: true,
      reflectionMode: 'optimizado',
      waterSplashActive: true,
    },
    crowd: createDefaultCrowdConfig(),
    naval: {
      playing: true,
      waveIntensity: 0.65,
      windStrength: 0.6,
      rowSpeed: 1.0,
      shipProgress: 0.35,
      cargoTransferActive: true,
    },
    renderDistanceScale: 1.0,
    shadowsEnabled: true,
  };
}
