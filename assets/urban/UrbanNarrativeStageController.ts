import * as THREE from 'three';
import {
  createAnimaCharacter,
  createCharacterFromConfig,
  type AnimaCharacterHandle,
} from '../characters/AnimaCharacterBuilder';
import {
  buildBrainSleepScienceStage,
  type BrainSleepScienceHandle,
  type BrainVisualModeId,
} from './BrainSleepScienceBuilder';
import { buildModularCityStage, type ModularCityHandle } from './ModularCityBuilder';
import {
  buildNarrativeInterior,
  type NarrativeInteriorHandle,
} from './UrbanInteriorsBuilder';
import {
  createUrbanArchetypeConfig,
  createUrbanWardrobeOutfit,
  getTimeOfDayPreset,
  getUrbanPerformanceProfile,
  type NarrativeInteriorId,
  type NarrativeStageMode,
  type UrbanWardrobePresetId,
} from './urbanCatalog';
import {
  evaluateAlteredPerception,
  evaluateCharacterInteraction,
  evaluateDialogueForCharacterAtTime,
  evaluateNarrativeFacialState,
  evaluateNarrativeGaze,
  evaluateUrbanAnimationPose,
  type EvaluatedNarrativeFrame,
  type EvaluatedPerceptionOutput,
  type ExpressionMixEntry,
  type PersistentCharacterState,
  type UrbanNarrativeProject,
} from '../../src/narrative';

interface ManagedActorEntry {
  id: string;
  key: string;
  wardrobe: UrbanWardrobePresetId;
  handle: AnimaCharacterHandle;
}

export interface AppliedStageLighting {
  perception: EvaluatedPerceptionOutput;
  skyHex: string;
  fogHex: string;
  fogDensity: number;
  sunHex: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  activeActorCount: number;
  activeMode: NarrativeStageMode;
}

export class UrbanNarrativeStageController {
  public readonly root = new THREE.Group();
  private cityHandle: ModularCityHandle | null = null;
  private interiorHandle: NarrativeInteriorHandle | null = null;
  private activeInteriorId: NarrativeInteriorId | null = null;
  private brainHandle: BrainSleepScienceHandle | null = null;
  private actors = new Map<string, ManagedActorEntry>();
  private rainGroup: THREE.Group | null = null;
  private rainDrops: THREE.InstancedMesh | null = null;
  private rainSeeds: { x: number; y: number; z: number; speed: number }[] = [];
  private dummy = new THREE.Object3D();

  private brainMode: BrainVisualModeId = 'ciclo_circadiano';
  private brainSymbolicVisible = true;
  private brainHeadTransition = 0.72;
  private secondaryExpressionMix: ExpressionMixEntry | null = null;

  constructor() {
    this.root.name = 'UrbanNarrativeRoot';
  }

  public setBrainConfig(params: {
    mode: BrainVisualModeId;
    symbolicVisible: boolean;
    headTransition: number;
  }): void {
    this.brainMode = params.mode;
    this.brainSymbolicVisible = params.symbolicVisible;
    this.brainHeadTransition = params.headTransition;
    if (this.brainHandle) {
      this.brainHandle.setMode(this.brainMode);
      this.brainHandle.setSymbolicLayerVisible(this.brainSymbolicVisible);
      this.brainHandle.setHeadTransition(this.brainHeadTransition);
    }
  }

  public setSecondaryExpressionMix(entry: ExpressionMixEntry | null): void {
    this.secondaryExpressionMix = entry;
  }

  private ensureStageMode(mode: NarrativeStageMode, interiorId: NarrativeInteriorId): void {
    if (mode !== 'ciudad_exterior' && this.cityHandle) {
      this.cityHandle.dispose();
      this.cityHandle = null;
    }
    if ((mode !== 'interior' || this.activeInteriorId !== interiorId) && this.interiorHandle) {
      this.interiorHandle.dispose();
      this.interiorHandle = null;
      this.activeInteriorId = null;
    }
    if (mode !== 'ciencia_cerebro' && this.brainHandle) {
      this.brainHandle.dispose();
      this.brainHandle = null;
    }

    if (mode === 'ciudad_exterior' && !this.cityHandle) {
      this.cityHandle = buildModularCityStage();
      this.root.add(this.cityHandle.group);
    } else if (mode === 'interior' && !this.interiorHandle) {
      this.interiorHandle = buildNarrativeInterior(interiorId);
      this.activeInteriorId = interiorId;
      this.root.add(this.interiorHandle.group);
    } else if (mode === 'ciencia_cerebro' && !this.brainHandle) {
      this.brainHandle = buildBrainSleepScienceStage();
      this.brainHandle.setMode(this.brainMode);
      this.brainHandle.setSymbolicLayerVisible(this.brainSymbolicVisible);
      this.brainHandle.setHeadTransition(this.brainHeadTransition);
      this.root.add(this.brainHandle.group);
    }
  }

  private ensureRain(rainLevel: number, timeSec: number): void {
    if (rainLevel <= 0.05) {
      if (this.rainGroup) this.rainGroup.visible = false;
      return;
    }
    if (!this.rainGroup) {
      this.rainGroup = new THREE.Group();
      this.rainGroup.name = 'UrbanRainFX';
      const count = 160;
      const geo = new THREE.BoxGeometry(0.015, 0.36, 0.015);
      const mat = new THREE.MeshBasicMaterial({ color: 0x9ec5e8, transparent: true, opacity: 0.42 });
      this.rainDrops = new THREE.InstancedMesh(geo, mat, count);
      this.rainSeeds = Array.from({ length: count }, (_, i) => ({
        x: ((i * 17.3) % 28) - 14,
        y: (i * 2.1) % 14,
        z: ((i * 23.7) % 28) - 14,
        speed: 9 + (i % 5) * 1.4,
      }));
      this.rainGroup.add(this.rainDrops);
      this.root.add(this.rainGroup);
    }
    this.rainGroup.visible = true;
    if (this.rainDrops) {
      const activeCount = Math.round(this.rainSeeds.length * Math.min(1, rainLevel));
      for (let i = 0; i < this.rainSeeds.length; i++) {
        if (i < activeCount) {
          const s = this.rainSeeds[i];
          const y = 14 - (((s.y + timeSec * s.speed) % 14) + 14) % 14;
          this.dummy.position.set(s.x, y, s.z);
          this.dummy.scale.setScalar(1);
        } else {
          this.dummy.position.set(0, -10, 0);
          this.dummy.scale.setScalar(0.001);
        }
        this.dummy.updateMatrix();
        this.rainDrops.setMatrixAt(i, this.dummy.matrix);
      }
      this.rainDrops.instanceMatrix.needsUpdate = true;
    }
  }

  private syncActors(characters: readonly PersistentCharacterState[], hideAll: boolean): void {
    const neededIds = new Set(characters.map((c) => c.id));
    for (const [id, entry] of this.actors.entries()) {
      if (!neededIds.has(id)) {
        entry.handle.dispose();
        this.actors.delete(id);
      }
    }

    for (const ch of characters) {
      const key = `${ch.sourceKind}:${ch.builtInId ?? ch.archetypeId ?? 'ciudadano_hombre'}`;
      let entry = this.actors.get(ch.id);
      if (!entry || entry.key !== key) {
        if (entry) entry.handle.dispose();
        let handle: AnimaCharacterHandle;
        if (ch.sourceKind === 'builtin' && ch.builtInId && ch.builtInId !== 'pedro') {
          handle = createAnimaCharacter(ch.builtInId, { outline: false, castShadow: true });
        } else {
          const cfg = createUrbanArchetypeConfig(ch.archetypeId ?? 'ciudadano_hombre', {
            name: ch.label,
            wardrobe: ch.wardrobe,
          });
          handle = createCharacterFromConfig(cfg, { outline: false, castShadow: true });
        }
        handle.setOutfit?.(createUrbanWardrobeOutfit(ch.wardrobe));
        this.root.add(handle.group);
        entry = { id: ch.id, key, wardrobe: ch.wardrobe, handle };
        this.actors.set(ch.id, entry);
      }
      if (entry.wardrobe !== ch.wardrobe) {
        entry.handle.setOutfit?.(createUrbanWardrobeOutfit(ch.wardrobe));
        entry.wardrobe = ch.wardrobe;
      }
      entry.handle.group.visible = !hideAll && ch.visible;
    }
  }

  public applyFrame(
    project: UrbanNarrativeProject,
    frame: EvaluatedNarrativeFrame,
    animTimeSec: number
  ): AppliedStageLighting {
    const { scene } = frame;
    const perf = getUrbanPerformanceProfile(project.performanceProfile);
    this.ensureStageMode(scene.stageMode, scene.interiorId);

    const perception = evaluateAlteredPerception(
      scene.alteredPerception,
      frame.isSubjectivePov,
      animTimeSec
    );

    if (this.cityHandle) {
      this.cityHandle.setActiveSectors(scene.activeSectors);
      this.cityHandle.applyEnvironment({
        cityParams: scene.cityParams,
        trafficState: scene.trafficState,
        timeOfDay: scene.timeOfDay,
        streetLighting: scene.weather.streetLighting,
        maxCrowdCount: perf.maxActiveCrowd,
        maxTrafficCount: perf.maxActiveVehicles,
      });
      this.cityHandle.update(animTimeSec);
    }

    if (this.interiorHandle) {
      this.interiorHandle.applyHomeControls?.(scene.homeControls);
      this.interiorHandle.applySupermarketStock?.(scene.supermarketStockLevel);
      this.interiorHandle.applySubjectiveIllusion?.(
        perception.active && perception.showAmbiguousSilhouette,
        perception.active ? perception.objectShiftMeters : 0
      );
      if (scene.clockDisplayText !== undefined || scene.phoneDisplayText !== undefined || scene.phoneRaised !== undefined) {
        this.interiorHandle.setClockDisplay?.(
          scene.clockDisplayText ?? '03:17',
          scene.phoneDisplayText ?? '03:17',
          scene.phoneRaised ?? scene.homeControls.objectLayoutShift >= 0.5
        );
      }
      this.interiorHandle.update(animTimeSec);
    }

    if (this.brainHandle) {
      if (scene.brainMode !== undefined) {
        this.brainHandle.setMode(scene.brainMode);
      }
      if (scene.brainSymbolicVisible !== undefined) {
        this.brainHandle.setSymbolicLayerVisible(scene.brainSymbolicVisible);
      }
      if (scene.brainHeadTransition !== undefined) {
        this.brainHandle.setHeadTransition(scene.brainHeadTransition);
      }
      this.brainHandle.update(animTimeSec);
    }

    this.ensureRain(scene.stageMode === 'ciudad_exterior' ? scene.weather.rain : 0, animTimeSec);

    const hideActors = scene.stageMode === 'ciencia_cerebro';
    this.syncActors(frame.characters, hideActors);

    // Pre-evaluate synchronized 2-character interaction if active in scene
    const activeInteraction = scene.interaction
      ? (() => {
          const initChar = frame.characters.find((c) => c.id === scene.interaction?.initiatorId);
          const recChar = frame.characters.find((c) => c.id === scene.interaction?.receiverId);
          if (!initChar || !recChar) return null;
          return evaluateCharacterInteraction({
            config: scene.interaction,
            timeSec: animTimeSec,
            initiatorFatigue: initChar.fatigue,
            receiverFatigue: recChar.fatigue,
          });
        })()
      : null;

    frame.characters.forEach((ch, idx) => {
      const entry = this.actors.get(ch.id);
      if (!entry || !entry.handle.group.visible) return;

      let pos: [number, number, number] = ch.position;
      let yaw = ch.yaw;
      let expr = ch.expression;
      let pose = evaluateUrbanAnimationPose({
        actionId: ch.action,
        timeSec: animTimeSec,
        fatigue: ch.fatigue,
        seed: idx + 1,
      });

      if (activeInteraction && scene.interaction) {
        if (ch.id === scene.interaction.initiatorId) {
          pos = activeInteraction.initiatorPos;
          yaw = activeInteraction.initiatorYaw;
          pose = activeInteraction.initiatorPose;
          expr = activeInteraction.initiatorExpression;
        } else if (ch.id === scene.interaction.receiverId) {
          pos = activeInteraction.receiverPos;
          yaw = activeInteraction.receiverYaw;
          pose = activeInteraction.receiverPose;
          expr = activeInteraction.receiverExpression;
        }
      }

      // Maintain seated or lying bed posture when speaking/reacting on the bed in vivienda_daniel_elena
      if (scene.stageMode === 'interior' && scene.interiorId === 'vivienda_daniel_elena') {
        const onBedXZ = pos[0] > -1.45 && pos[0] < 0.85 && pos[2] < -0.15 && pos[2] > -1.8;
        if (onBedXZ) {
          if (pos[1] >= 0.45) {
            pose.lieWeight = 1.0;
            pose.sitWeight = 0;
          } else if (pos[1] >= 0.14 && pos[1] < 0.42) {
            pose.sitWeight = Math.max(pose.sitWeight, 0.9);
            pose.lieWeight = 0;
          }
        }
      }

      entry.handle.group.position.set(pos[0], pos[1], pos[2]);
      entry.handle.group.rotation.y = yaw;

      let gazeTarget: [number, number, number] | undefined;
      if (ch.gazeMode === 'mirar_camara') {
        gazeTarget = frame.cameraPos;
      } else if (ch.gazeMode === 'mirar_otro_personaje' && ch.gazeTargetCharacterId) {
        const other = frame.characters.find((o) => o.id === ch.gazeTargetCharacterId);
        if (other) gazeTarget = [other.position[0], other.position[1] + 1.5, other.position[2]];
      }

      const gaze = evaluateNarrativeGaze({
        mode: ch.gazeMode,
        timeSec: animTimeSec,
        actorPos: pos,
        actorYaw: yaw,
        targetWorldPos: gazeTarget,
        attentionDrift: ch.fatigue.attentionDrift,
        seed: idx + 1,
      });

      const dlg = evaluateDialogueForCharacterAtTime(project.dialogues, ch.id, frame.timeSec);
      const exprList: ExpressionMixEntry[] = [{ expression: expr, weight: 0.9 }];
      if (dlg.listenerReactionExpression) {
        exprList.push({ expression: dlg.listenerReactionExpression, weight: 0.45 });
      }
      if (this.secondaryExpressionMix && this.secondaryExpressionMix.weight > 0.02) {
        exprList.push(this.secondaryExpressionMix);
      }

      const facialState = evaluateNarrativeFacialState({
        expressions: exprList,
        fatigue: ch.fatigue,
        gaze,
        timeSec: animTimeSec,
        visemeOverlay: dlg.visemeOverlay,
        seed: idx + 1,
      });

      if (pose.facialMouthBoost && pose.facialMouthBoost > 0.01) {
        facialState.jawOpen = Math.max(facialState.jawOpen, pose.facialMouthBoost);
      }
      pose.headPitch += dlg.listenerNodOffset;

      entry.handle.setUrbanPerformance?.({ pose, fatigue: ch.fatigue, facialState }, animTimeSec);
    });

    const tod = getTimeOfDayPreset(scene.timeOfDay);
    const isBrain = scene.stageMode === 'ciencia_cerebro';
    const isInterior = scene.stageMode === 'interior';
    const cloudDim = 1 - scene.weather.cloudiness * 0.28;

    const isNightExterior =
      scene.stageMode === 'ciudad_exterior' &&
      (scene.timeOfDay === 'noche' || scene.timeOfDay === 'madrugada');

    return {
      perception,
      skyHex: isBrain ? '#0c1524' : isInterior ? '#182030' : tod.skyHex,
      fogHex: isBrain ? '#0c1524' : isInterior ? '#182030' : tod.fogHex,
      fogDensity: isBrain ? 0.01 : isInterior ? 0.011 : 0.004 + scene.weather.fog * 0.014,
      sunHex: isBrain ? '#d8ecff' : isInterior ? '#cbdcf8' : tod.sunHex,
      sunIntensity: isBrain
        ? 1.85
        : isInterior
          ? 0.72 + scene.weather.interiorLighting * 1.05
          : isNightExterior
            ? Math.max(0.68, tod.sunIntensity * cloudDim * 1.55)
            : tod.sunIntensity * cloudDim,
      sunPosition: isInterior ? [5, 8, 9] : tod.sunPosition,
      hemiSkyHex: isBrain ? '#6488b8' : isInterior ? '#6b84b0' : tod.hemiSkyHex,
      hemiGroundHex: isInterior ? '#3a3444' : isNightExterior ? '#222c42' : tod.hemiGroundHex,
      hemiIntensity: isBrain
        ? 1.15
        : isInterior
          ? 0.92 + scene.weather.interiorLighting * 0.55
          : isNightExterior
            ? Math.max(0.76, tod.hemiIntensity * cloudDim * 1.65)
            : tod.hemiIntensity * cloudDim,
      activeActorCount: frame.characters.filter((c) => c.visible && !hideActors).length,
      activeMode: scene.stageMode,
    };
  }

  public dispose(): void {
    this.cityHandle?.dispose();
    this.cityHandle = null;
    this.interiorHandle?.dispose();
    this.interiorHandle = null;
    this.activeInteriorId = null;
    this.brainHandle?.dispose();
    this.brainHandle = null;
    for (const entry of this.actors.values()) {
      entry.handle.dispose();
    }
    this.actors.clear();
    if (this.rainDrops) {
      this.rainDrops.geometry.dispose();
      (this.rainDrops.material as THREE.Material).dispose();
      this.rainDrops = null;
    }
    if (this.rainGroup) {
      this.rainGroup.parent?.remove(this.rainGroup);
      this.rainGroup = null;
    }
    this.root.parent?.remove(this.root);
  }
}
