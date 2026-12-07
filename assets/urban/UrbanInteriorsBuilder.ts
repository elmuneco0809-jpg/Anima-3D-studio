import * as THREE from 'three';
import {
  type HomeInteriorControls,
  type NarrativeInteriorId,
} from './urbanCatalog';
import {
  createTvBroadcastScreen,
  type TvBroadcastScreenHandle,
} from './TvBroadcastSystem';

export interface NarrativeInteriorHandle {
  interiorId: NarrativeInteriorId;
  group: THREE.Group;
  tvScreen: TvBroadcastScreenHandle | null;
  applyHomeControls?: (controls: HomeInteriorControls) => void;
  applySupermarketStock?: (stockPct: number) => void;
  applySubjectiveIllusion?: (showSilhouette: boolean, objectShiftMeters: number) => void;
  setClockDisplay?: (clockText: string, phoneText?: string, phoneRaised?: boolean) => void;
  update: (timeSec: number) => void;
  dispose: () => void;
}

function createDigitalDisplayTexture(
  width: number,
  height: number,
  drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): { texture: THREE.CanvasTexture; redraw: (fn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => void } {
  const hasDom = typeof document !== 'undefined';
  const canvas = hasDom ? document.createElement('canvas') : null;
  if (canvas) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas ? canvas.getContext('2d') : null;
  const texture = canvas
    ? new THREE.CanvasTexture(canvas)
    : new THREE.CanvasTexture({ width: 2, height: 2 } as unknown as HTMLCanvasElement);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (ctx && canvas) {
    drawFn(ctx, width, height);
    texture.needsUpdate = true;
  }
  return {
    texture,
    redraw: (fn) => {
      if (!ctx || !canvas) return;
      fn(ctx, width, height);
      texture.needsUpdate = true;
    },
  };
}

export function buildNarrativeInterior(interiorId: NarrativeInteriorId): NarrativeInteriorHandle {
  const group = new THREE.Group();
  group.name = `Interior_${interiorId}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  let tvScreen: TvBroadcastScreenHandle | null = null;
  let applyHomeControls: ((c: HomeInteriorControls) => void) | undefined;
  let applySupermarketStock: ((pct: number) => void) | undefined;
  let applySubjectiveIllusion: ((showSilhouette: boolean, shift: number) => void) | undefined;
  let setClockDisplay: ((clockText: string, phoneText?: string, phoneRaised?: boolean) => void) | undefined;
  let onUpdate: ((timeSec: number) => void) | undefined;

  const makeRoomShell = (
    w: number,
    h: number,
    d: number,
    floorHex: number,
    wallHex: number,
    skipLeftWall = false
  ) => {
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ color: floorHex, roughness: 0.84 }));
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.88 }));
    const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, d)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.22)), wallMat);
    backWall.position.set(0, h * 0.5, -d * 0.5);
    backWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, h, d)), wallMat);
    rightWall.position.set(w * 0.5, h * 0.5, 0);
    rightWall.receiveShadow = true;
    group.add(floor, backWall, rightWall);
    if (!skipLeftWall) {
      const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, h, d)), wallMat);
      leftWall.position.set(-w * 0.5, h * 0.5, 0);
      leftWall.receiveShadow = true;
      group.add(leftWall);
    }
    return { wallMat };
  };

  if (interiorId === 'vivienda_daniel_elena') {
    const { wallMat } = makeRoomShell(9.2, 3.2, 7.2, 0x524034, 0x333c4d, true);

    // Ceiling & baseboard trim for grounded architectural depth
    const ceilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262e3d, roughness: 0.92 }));
    const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.2, 7.2)), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.2;
    group.add(ceiling);

    // Left wall with REAL recessed window opening (x = -4.6, window z in [-1.15 .. +0.95], y in [0.95 .. 2.55])
    const leftBackSeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 3.2, 2.45)), wallMat);
    leftBackSeg.position.set(-4.6, 1.6, -2.375);
    const leftFrontSeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 3.2, 2.65)), wallMat);
    leftFrontSeg.position.set(-4.6, 1.6, 2.275);
    const leftBelowWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.95, 2.1)), wallMat);
    leftBelowWin.position.set(-4.6, 0.475, -0.1);
    const leftAboveWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.65, 2.1)), wallMat);
    leftAboveWin.position.set(-4.6, 2.875, -0.1);
    group.add(leftBackSeg, leftFrontSeg, leftBelowWin, leftAboveWin);

    // Window frame & mullions
    const frameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.55 }));
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.08, 2.24)), frameMat);
    sill.position.set(-4.56, 0.95, -0.1);
    const topTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.08, 2.24)), frameMat);
    topTrim.position.set(-4.56, 2.55, -0.1);
    const mullionV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.6, 0.06)), frameMat);
    mullionV.position.set(-4.58, 1.75, -0.1);
    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ec5f0,
        transparent: true,
        opacity: 0.14,
        roughness: 0.12,
        metalness: 0.2,
      })
    );
    const glassPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.06, 1.56)), glassMat);
    glassPane.rotation.y = Math.PI / 2;
    glassPane.position.set(-4.6, 1.75, -0.1);
    group.add(sill, topTrim, mullionV, glassPane);

    // Matching exterior nocturnal residential street visible right outside the bedroom window (spatial continuity §8!)
    const exteriorBackdrop = new THREE.Group();
    exteriorBackdrop.name = 'BedroomWindowStreetView';
    const nightSkyBackdrop = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(18, 11)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x0c1528 }))
    );
    nightSkyBackdrop.rotation.y = Math.PI / 2;
    nightSkyBackdrop.position.set(-14.5, 3.2, -0.1);
    exteriorBackdrop.add(nightSkyBackdrop);

    const extRoad = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(10, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.9 }))
    );
    extRoad.rotation.x = -Math.PI / 2;
    extRoad.position.set(-9.6, -1.6, -0.1);
    exteriorBackdrop.add(extRoad);

    const extWarmWinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffcf70, emissiveIntensity: 1.55 })
    );
    const extHouseColors = [0x4b423d, 0x525a69, 0x5d4f48];
    for (let i = 0; i < 3; i++) {
      const hz = -3.8 + i * 3.8;
      const house = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.8, 5.4, 3.1)),
        trackMat(new THREE.MeshStandardMaterial({ color: extHouseColors[i], roughness: 0.85 }))
      );
      house.position.set(-12.6, 1.1, hz);
      exteriorBackdrop.add(house);
      for (const wy of [0.8, 2.5]) {
        for (const wz of [-0.75, 0.75]) {
          const wMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.82, 0.72)), extWarmWinMat);
          wMesh.position.set(-11.18, wy, hz + wz);
          exteriorBackdrop.add(wMesh);
        }
      }
    }
    // Streetlamp glow outside window
    const extLampPole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6)),
      frameMat
    );
    extLampPole.position.set(-8.6, 0.5, -1.2);
    const extLampBulb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.22, 8, 8)),
      extWarmWinMat
    );
    extLampBulb.position.set(-8.6, 2.65, -1.2);
    exteriorBackdrop.add(extLampPole, extLampBulb);
    group.add(exteriorBackdrop);

    // Moonlight shaft entering bedroom from left window
    const moonlight = new THREE.PointLight(0x82aee8, 1.15, 9.5);
    moonlight.position.set(-3.8, 2.2, -0.1);
    group.add(moonlight);

    // Animated sliding curtains on left wall
    const curtainRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 8)), frameMat);
    curtainRod.rotation.x = Math.PI / 2;
    curtainRod.position.set(-4.4, 2.64, -0.1);
    const curtainMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b485e, roughness: 0.9 }));
    const curtainL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.98, 1.06)), curtainMat);
    curtainL.position.set(-4.42, 1.65, -0.63);
    const curtainR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.98, 1.06)), curtainMat);
    curtainR.position.set(-4.42, 1.65, 0.43);
    group.add(curtainRod, curtainL, curtainR);

    // Rug under bed + framed wall art above headboard for depth & framing
    const rug = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.4, 2.9)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x3e4756, roughness: 0.95 }))
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-0.3, 0.01, -0.6);
    const wallArtFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.72, 0.05)), frameMat);
    wallArtFrame.position.set(-0.3, 1.92, -3.46);
    const wallArtCanvas = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.28, 0.58)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x4b6382, roughness: 0.8 }))
    );
    wallArtCanvas.position.set(-0.3, 1.92, -3.43);
    group.add(rug, wallArtFrame, wallArtCanvas);

    // Double bed (bedroom zone centered at x = -0.3, z = -0.8; mattress top = y 0.56)
    const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3426, roughness: 0.78 }));
    const mattressMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.9 }));
    const blanketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c3e58, roughness: 0.86 }));
    const pillowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xebe6dd, roughness: 0.85 }));

    const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 0.34, 2.35)), woodMat);
    bedFrame.position.set(-0.3, 0.17, -0.8);
    bedFrame.castShadow = true;
    bedFrame.receiveShadow = true;
    const headboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 1.15, 0.16)), woodMat);
    headboard.position.set(-0.3, 0.62, -1.94);
    const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.12, 0.24, 2.18)), mattressMat);
    mattress.position.set(-0.3, 0.44, -0.78);
    const blanket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.14, 1.48)), blanketMat);
    blanket.position.set(-0.3, 0.54, -0.44);
    const p1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.16, 0.44)), pillowMat);
    p1.position.set(-0.82, 0.62, -1.56);
    const p2 = p1.clone();
    p2.position.x = 0.22;
    group.add(bedFrame, headboard, mattress, blanket, p1, p2);

    // Nightstands + warm bedside lamps
    const nsL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.56, 0.48)), woodMat);
    nsL.position.set(-1.76, 0.28, -1.62);
    const nsR = nsL.clone();
    nsR.position.x = 1.16;
    const lampMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff1cc, emissive: 0xffc66e, emissiveIntensity: 1.0 })
    );
    const lampL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.32, 0.26)), lampMat);
    lampL.position.set(-1.76, 0.74, -1.62);
    const lampR = lampL.clone();
    lampR.position.x = 1.16;
    const lampLightL = new THREE.PointLight(0xffb968, 1.35, 6.5);
    lampLightL.position.set(-1.76, 1.05, -1.5);
    const lampLightR = new THREE.PointLight(0xffb968, 1.25, 6.5);
    lampLightR.position.set(1.16, 1.05, -1.5);
    group.add(nsL, nsR, lampL, lampR, lampLightL, lampLightR);

    // Real readable digital alarm clock (03:00) with CanvasTexture
    const drawClockFace = (txt: string) => (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#ff3b3b';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
      ctx.font = 'bold 64px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, w * 0.5, h * 0.54);
    };
    const clockDisplay = createDigitalDisplayTexture(256, 128, drawClockFace('03:00'));
    textures.push(clockDisplay.texture);
    const clockBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.14, 0.11)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.45 }))
    );
    clockBody.position.set(-1.58, 0.63, -1.44);
    clockBody.rotation.y = 0.26;
    const clockFace = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.24, 0.11)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: clockDisplay.texture,
          emissive: 0xffffff,
          emissiveMap: clockDisplay.texture,
          emissiveIntensity: 1.35,
          roughness: 0.25,
        })
      )
    );
    clockFace.position.set(0, 0, 0.058);
    clockBody.add(clockFace);
    group.add(clockBody);

    // Real 3D Smartphone Prop with readable 03:17 lockscreen CanvasTexture
    const drawPhoneScreen = (txt: string) => (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0a1628');
      grad.addColorStop(0.55, '#132743');
      grad.addColorStop(1, '#08101c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle status bar
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('5G', 20, 32);
      ctx.textAlign = 'right';
      ctx.fillText('84%', w - 20, 32);

      // Date + glowing 03:17 time
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 22px sans-serif';
      ctx.fillText('Martes', w * 0.5, 118);

      ctx.fillStyle = '#f8fafc';
      ctx.shadowColor = '#7dd3fc';
      ctx.shadowBlur = 16;
      ctx.font = 'bold 88px sans-serif';
      ctx.fillText(txt, w * 0.5, 206);
      ctx.shadowBlur = 0;

      // Subtle lockscreen bar
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.fillRect(w * 0.32, h - 26, w * 0.36, 6);
    };
    const phoneDisplay = createDigitalDisplayTexture(256, 460, drawPhoneScreen('03:17'));
    textures.push(phoneDisplay.texture);

    const phoneGroup = new THREE.Group();
    phoneGroup.name = 'DanielSmartphoneProp';
    const phoneCase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.21, 0.014)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.65 }))
    );
    const phoneScreen = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.098, 0.194)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: phoneDisplay.texture,
          emissive: 0xffffff,
          emissiveMap: phoneDisplay.texture,
          emissiveIntensity: 1.45,
          roughness: 0.15,
        })
      )
    );
    phoneScreen.position.z = 0.008;
    const phoneGlowLight = new THREE.PointLight(0x93c5fd, 0.45, 2.2);
    phoneGlowLight.position.set(0, 0, 0.16);
    phoneGroup.add(phoneCase, phoneScreen, phoneGlowLight);
    // Default resting on Daniel's nightstand
    phoneGroup.position.set(-1.62, 0.57, -1.68);
    phoneGroup.rotation.set(-Math.PI / 2, 0, 0.22);
    group.add(phoneGroup);

    // Articulated bedroom door
    const doorPivot = new THREE.Group();
    doorPivot.position.set(2.5, 0, -3.48);
    const doorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 2.18, 0.08)), woodMat);
    doorPanel.name = 'HomeBedroomDoor';
    doorPanel.position.set(0.46, 1.09, 0);
    doorPivot.add(doorPanel);
    group.add(doorPivot);

    // Living room area (right side) with functional 3D TV + coffee mugs
    tvScreen = createTvBroadcastScreen();
    const tvFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.56, 0.92, 0.1)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 }))
    );
    tvFrame.name = 'LivingRoomTV';
    tvFrame.position.set(3.2, 1.38, -2.5);
    const tvPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.42, 0.8)), tvScreen.material);
    tvPlane.position.set(3.2, 1.38, -2.44);
    const tvStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.55, 0.5)), woodMat);
    tvStand.position.set(3.2, 0.275, -2.5);
    group.add(tvFrame, tvPlane, tvStand);

    const clutterGroup = new THREE.Group();
    clutterGroup.name = 'HomeClutterProps';
    const mugMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
    for (let i = 0; i < 6; i++) {
      const prop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 8)), mugMat);
      prop.position.set(2.3 + i * 0.28, 0.61, -2.42 + (i % 2) * 0.14);
      clutterGroup.add(prop);
    }
    group.add(clutterGroup);

    let lastClockTxt = '03:00';
    let lastPhoneTxt = '03:17';

    setClockDisplay = (clockText: string, phoneText?: string, phoneRaised?: boolean) => {
      if (clockText !== lastClockTxt) {
        lastClockTxt = clockText;
        clockDisplay.redraw(drawClockFace(clockText));
      }
      if (phoneText && phoneText !== lastPhoneTxt) {
        lastPhoneTxt = phoneText;
        phoneDisplay.redraw(drawPhoneScreen(phoneText));
      }
      if (phoneRaised !== undefined) {
        if (phoneRaised) {
          // Held cleanly in front of Daniel's chest/hands with unobstructed OLED view
          phoneGroup.position.set(-0.78, 1.24, -0.22);
          phoneGroup.rotation.set(-0.14, 0.22, 0.02);
          phoneGroup.scale.setScalar(1.35);
          phoneGlowLight.intensity = 1.1;
        } else {
          phoneGroup.position.set(-1.62, 0.57, -1.68);
          phoneGroup.rotation.set(-Math.PI / 2, 0, 0.22);
          phoneGroup.scale.setScalar(1.0);
          phoneGlowLight.intensity = 0.14;
        }
      }
    };

    applyHomeControls = (controls: HomeInteriorControls) => {
      const l = 0.22 + controls.interiorLightLevel * 1.55;
      lampLightL.intensity = l;
      lampLightR.intensity = l * 0.9;
      lampMat.emissiveIntensity = 0.25 + controls.interiorLightLevel * 1.1;
      doorPivot.rotation.y = controls.doorOpen * 1.35;
      // Curtains open wide from center of window (z=-0.1) to clear the night street view
      curtainL.position.z = -0.63 - controls.curtainsOpen * 0.72;
      curtainR.position.z = 0.43 + controls.curtainsOpen * 0.72;
      curtainL.scale.z = 1 - controls.curtainsOpen * 0.38;
      curtainR.scale.z = 1 - controls.curtainsOpen * 0.38;
      moonlight.intensity = 0.45 + controls.curtainsOpen * 1.35;
      tvScreen?.setConfig({ enabled: controls.tvOn });
      clutterGroup.children.forEach((child, idx) => {
        child.visible = idx / clutterGroup.children.length < controls.clutterLevel + 0.18;
      });
      // objectLayoutShift >= 0.5 lifts Daniel's glowing 03:17 smartphone for close-up inspection
      setClockDisplay?.(
        controls.objectLayoutShift >= 0.4 ? '03:17' : '03:00',
        '03:17',
        controls.objectLayoutShift >= 0.5
      );
    };
  } else if (interiorId === 'hospital') {
    makeRoomShell(10.5, 3.3, 8.2, 0xd8e0e6, 0xdfe7ed);

    const bandMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f5257, roughness: 0.7 }));
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.2, 0.42, 0.06)), bandMat);
    band.position.set(0, 1.35, -3.98);
    group.add(band);

    const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.45 }));
    const bedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.75 }));
    const examBed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.65, 0.95)), steelMat);
    examBed.position.set(0.25, 0.325, -0.35);
    const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.02, 0.14, 0.9)), bedMat);
    pad.position.set(0.25, 0.72, -0.35);
    const stand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.85, 8)), steelMat);
    stand.position.set(-1.1, 0.925, -0.9);
    const monitorScreen = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.54, 0.4, 0.08)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.95 }))
    );
    monitorScreen.position.set(0.15, 1.68, -1.65);
    group.add(examBed, pad, stand, monitorScreen);

    const chairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 }));
    for (let i = 0; i < 4; i++) {
      const ch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.45, 0.5)), chairMat);
      ch.position.set(-3.6 + i * 0.78, 0.225, -2.9);
      group.add(ch);
    }

    const clinicalLight = new THREE.PointLight(0xeef6ff, 1.65, 11);
    clinicalLight.position.set(0, 2.9, 0.5);
    group.add(clinicalLight);
  } else if (interiorId === 'estudio_noticias') {
    makeRoomShell(10.0, 3.6, 8.0, 0x1e293b, 0x111c30);
    tvScreen = createTvBroadcastScreen({
      headline: 'ESPECIAL INFORMATIVO: INSOMNIO GLOBAL A LAS 03:00 AM',
      alertBanner: 'EMISIÓN FICTICIA · EN DIRECTO',
    });

    const desk = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 0.85, 1.05)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.35, metalness: 0.3 }))
    );
    desk.position.set(0, 0.425, -0.4);
    const bigScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.8, 2.5)), tvScreen.material);
    bigScreen.position.set(0, 1.85, -3.7);

    const camBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.65)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }))
    );
    camBody.position.set(1.85, 1.45, 1.9);
    camBody.rotation.y = 0.42;
    const tripod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.05, 0.34, 1.35, 6)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }))
    );
    tripod.position.set(1.85, 0.675, 1.9);
    const keyLight = new THREE.PointLight(0xdbeafe, 1.8, 10);
    keyLight.position.set(0, 3.1, 1.8);
    group.add(desk, bigScreen, camBody, tripod, keyLight);
  } else if (interiorId === 'laboratorio_cientifico') {
    makeRoomShell(9.5, 3.3, 7.6, 0xcbd5e1, 0xe2e8f0);
    const benchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
    const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.9, 1.1)), benchMat);
    bench.position.set(0, 0.45, -1.1);
    const scope = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 0.48, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }))
    );
    scope.position.set(-0.6, 1.14, -1.1);
    const screen = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 0.62, 0.08)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.95 }))
    );
    screen.position.set(0.8, 1.32, -1.3);
    const labLight = new THREE.PointLight(0xe0f2fe, 1.75, 10);
    labLight.position.set(0, 2.9, 0);
    group.add(bench, scope, screen, labLight);
  } else if (interiorId === 'supermercado') {
    makeRoomShell(11.0, 3.6, 9.6, 0xd6d3d1, 0xe7e5e4);
    const shelfMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 }));
    const itemColors = [0xdc2626, 0x2563eb, 0xeab308, 0x16a34a, 0x9333ea];
    const stockItems: THREE.Mesh[] = [];
    const itemGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.26, 0.22));
    for (const sx of [-2.4, 2.4]) {
      const rack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 2.1, 5.6)), shelfMat);
      rack.position.set(sx, 1.05, -0.8);
      group.add(rack);
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 10; col++) {
          const item = new THREE.Mesh(
            itemGeo,
            trackMat(new THREE.MeshStandardMaterial({ color: itemColors[(row + col) % itemColors.length], roughness: 0.6 }))
          );
          item.position.set(sx + (sx < 0 ? 0.36 : -0.36), 0.55 + row * 0.58, -3.1 + col * 0.52);
          group.add(item);
          stockItems.push(item);
        }
      }
    }
    const checkout = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 0.9, 0.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }))
    );
    checkout.position.set(0, 0.45, 2.8);
    const marketLight = new THREE.PointLight(0xf8fafc, 1.8, 12);
    marketLight.position.set(0, 3.2, 0);
    group.add(checkout, marketLight);

    applySupermarketStock = (stockPct: number) => {
      const ratio = Math.max(0, Math.min(1, stockPct));
      stockItems.forEach((mesh, idx) => {
        mesh.visible = idx / stockItems.length < ratio;
      });
    };
  } else if (interiorId === 'pasillo_oscuro') {
    makeRoomShell(3.2, 2.9, 9.6, 0x262933, 0x1f2533);

    const doorLightFrame = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.18, 2.12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x4b6b94, emissive: 0x3b5c86, emissiveIntensity: 0.85 }))
    );
    doorLightFrame.position.set(0, 1.12, -4.64);
    group.add(doorLightFrame);

    const wallFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.58)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }))
    );
    wallFrame.position.set(-1.46, 1.55, -1.2);
    group.add(wallFrame);

    const silhouetteGroup = new THREE.Group();
    silhouetteGroup.name = 'SubjectiveAmbiguousSilhouette';
    silhouetteGroup.visible = false;
    const silMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.95, transparent: true, opacity: 0.88 })
    );
    const silBody = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.24, 0.95, 4, 8)), silMat);
    silBody.position.set(0, 0.86, -4.15);
    const silHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), silMat);
    silHead.position.set(0, 1.58, -4.15);
    silhouetteGroup.add(silBody, silHead);
    group.add(silhouetteGroup);

    const hallLight = new THREE.PointLight(0x88a8d8, 0.85, 8);
    hallLight.position.set(0, 2.45, -3.9);
    const warmBulb = new THREE.PointLight(0xffcf94, 0.55, 7);
    warmBulb.position.set(0, 2.55, 1.6);
    group.add(hallLight, warmBulb);

    applySubjectiveIllusion = (showSilhouette: boolean, shiftMeters: number) => {
      silhouetteGroup.visible = showSilhouette;
      wallFrame.position.z = -1.2 + (showSilhouette ? shiftMeters : 0);
      wallFrame.rotation.x = showSilhouette ? shiftMeters * 0.45 : 0;
    };
  }

  onUpdate = (timeSec: number) => {
    tvScreen?.update(timeSec);
  };

  return {
    interiorId,
    group,
    tvScreen,
    applyHomeControls,
    applySupermarketStock,
    applySubjectiveIllusion,
    setClockDisplay,
    update: (timeSec) => onUpdate?.(timeSec),
    dispose: () => {
      tvScreen?.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      group.parent?.remove(group);
    },
  };
}
