import * as THREE from 'three';
import { CAMPUS_PLACES, CampusPlace } from '../data/campusData';
import { createClockFaceTexture, createContactShadowTexture } from './textures';

export interface CampusBuildingsHandle {
  warmWindowMat: THREE.MeshStandardMaterial;
  coolWindowMat: THREE.MeshStandardMaterial;
  doorGlassMat: THREE.MeshStandardMaterial;
  clickableTargets: THREE.Object3D[];
  selectionRings: Map<string, THREE.Mesh>;
  buildingGroups: Map<string, THREE.Group>;
  dispose: () => void;
}

export function buildCampusBuildings(
  scene: THREE.Scene,
  maxAnisotropy: number
): CampusBuildingsHandle {
  const root = new THREE.Group();
  root.name = 'CampusBuildings';
  scene.add(root);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const clickableTargets: THREE.Object3D[] = [];
  const selectionRings = new Map<string, THREE.Mesh>();
  const buildingGroups = new Map<string, THREE.Group>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTexs.push(t);
    return t;
  };

  // Shared materials
  const plinthMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85, metalness: 0.05 })
  );
  const trimWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, metalness: 0.05 })
  );
  const warmWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0xffcf5c,
      emissiveIntensity: 0.0,
      roughness: 0.18,
      metalness: 0.45,
    })
  );
  const coolWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.0,
      roughness: 0.15,
      metalness: 0.5,
    })
  );
  const doorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.0,
      roughness: 0.2,
      metalness: 0.4,
    })
  );

  const clockTex = trackTex(createClockFaceTexture(maxAnisotropy));
  const clockMat = trackMat(
    new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.4 })
  );
  const shadowTex = trackTex(createContactShadowTexture());
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.38,
    })
  );

  const colorMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getMat = (hex: number, roughness = 0.72, metalness = 0.05) => {
    const key = hex * 100 + Math.round(roughness * 10);
    let m = colorMatCache.get(key);
    if (!m) {
      m = trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness,
          metalness,
        })
      );
      colorMatCache.set(key, m);
    }
    return m;
  };

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parent.add(mesh);
    return mesh;
  };

  // Helper: Hip or Pitched Roof using ExtrudeGeometry / Cone
  const addHipRoof = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    yBase: number,
    mat: THREE.Material,
    overhang = 0.9
  ) => {
    // Use beveled triangular prism + end hips via scaled 4-sided pyramid or extruded gable
    const rw = w + overhang;
    const rd = d + overhang;
    const shape = new THREE.Shape();
    shape.moveTo(-rd / 2, 0);
    shape.lineTo(0, h);
    shape.lineTo(rd / 2, 0);
    shape.closePath();

    const geo = trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: rw,
        bevelEnabled: false,
      })
    );
    geo.rotateY(Math.PI / 2);
    geo.translate(-rw / 2, yBase, 0);
    const roof = new THREE.Mesh(geo, mat);
    roof.castShadow = true;
    roof.receiveShadow = true;
    parent.add(roof);
    return roof;
  };

  const addPyramidRoof = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    yBase: number,
    mat: THREE.Material,
    overhang = 0.9
  ) => {
    const geo = trackGeo(new THREE.ConeGeometry(1, h, 4));
    geo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(geo, mat);
    roof.scale.set((w + overhang) / Math.SQRT2, 1, (d + overhang) / Math.SQRT2);
    roof.position.y = yBase + h / 2;
    roof.castShadow = true;
    roof.receiveShadow = true;
    parent.add(roof);
    return roof;
  };

  const addWindowGrid = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    floors: number,
    winMat: THREE.Material,
    skipCenterCol = false
  ) => {
    const cols = Math.max(2, Math.floor((w - 2) / 2.2));
    const stepX = (w - 2.4) / Math.max(1, cols - 1);
    const floorH = h / floors;

    for (let f = 0; f < floors; f++) {
      const wy = 0.65 + f * floorH + floorH * 0.48;
      for (let c = 0; c < cols; c++) {
        const wx = cols === 1 ? 0 : -((w - 2.4) / 2) + c * stepX;
        if (skipCenterCol && Math.abs(wx) < 1.6) continue;
        // Front & Back windows
        addBox(parent, 1.15, 1.35, 0.16, wx, wy, d / 2 + 0.04, winMat, false, false);
        addBox(parent, 1.15, 1.35, 0.16, wx, wy, -d / 2 - 0.04, winMat, false, false);
      }
      // Side end windows
      addBox(parent, 0.16, 1.3, 1.4, w / 2 + 0.04, wy, 0, winMat, false, false);
      addBox(parent, 0.16, 1.3, 1.4, -w / 2 - 0.04, wy, 0, winMat, false, false);
    }
  };

  const addCentralPediment = (
    parent: THREE.Object3D,
    w: number,
    bodyH: number,
    d: number,
    wallMat: THREE.Material,
    roofMat: THREE.Material,
    withClock: boolean
  ) => {
    const pw = Math.min(5.2, w * 0.28);
    const pd = 1.4;
    // Protruding central portico
    addBox(parent, pw, bodyH + 0.5, pd, 0, 0.5 + (bodyH + 0.5) / 2, d / 2 + pd / 2 - 0.1, wallMat);
    // White columns
    addBox(parent, 0.35, bodyH, 0.35, -pw / 2 + 0.35, 0.5 + bodyH / 2, d / 2 + pd, trimWhiteMat);
    addBox(parent, 0.35, bodyH, 0.35, pw / 2 - 0.35, 0.5 + bodyH / 2, d / 2 + pd, trimWhiteMat);
    // Entrance glass door + steps
    addBox(parent, 1.9, 2.2, 0.25, 0, 1.6, d / 2 + pd - 0.05, doorGlassMat, false);
    addBox(parent, pw * 0.7, 0.45, 1.0, 0, 0.25, d / 2 + pd + 0.3, plinthMat);

    // Gable triangle above portico
    const gShape = new THREE.Shape();
    gShape.moveTo(-pw / 2 - 0.4, 0);
    gShape.lineTo(0, 2.6);
    gShape.lineTo(pw / 2 + 0.4, 0);
    gShape.closePath();
    const gGeo = trackGeo(
      new THREE.ExtrudeGeometry(gShape, { depth: pd + 0.8, bevelEnabled: false })
    );
    gGeo.translate(0, bodyH + 0.9, d / 2 - 0.3);
    const gable = new THREE.Mesh(gGeo, roofMat);
    gable.castShadow = true;
    parent.add(gable);

    if (withClock) {
      const clock = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.15, 16)), clockMat);
      clock.rotation.x = Math.PI / 2;
      clock.position.set(0, bodyH + 1.85, d / 2 + pd + 0.45);
      parent.add(clock);
    }
  };

  // Build every numbered building (skip landmarks which are built in campusEnvironment)
  for (const place of CAMPUS_PLACES) {
    if (place.isLandmark) {
      // Still add selection ring for landmarks
      const ringGeo = trackGeo(new THREE.RingGeometry(
        Math.max(place.size[0], place.size[2]) * 0.52,
        Math.max(place.size[0], place.size[2]) * 0.58,
        36
      ));
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
        })
      );
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(place.position[0], 0.24, place.position[2]);
      root.add(ring);
      selectionRings.set(place.id, ring);
      continue;
    }

    const group = new THREE.Group();
    group.position.set(place.position[0], place.position[1], place.position[2]);
    if (place.rotationY) group.rotation.y = place.rotationY;
    root.add(group);
    buildingGroups.set(place.id, group);

    const [w, h, d] = place.size;

    // Ground contact shadow plane
    const cs = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w + 4, d + 4)), contactShadowMat);
    cs.rotation.x = -Math.PI / 2;
    cs.position.y = 0.17;
    group.add(cs);

    // Ground selection ring
    const radiusBase = Math.hypot(w, d) * 0.55;
    const ringGeo = trackGeo(new THREE.RingGeometry(radiusBase, radiusBase + 0.85, 36));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.25;
    group.add(ring);
    selectionRings.set(place.id, ring);

    // Base plinth
    addBox(group, w + 0.7, 0.55, d + 0.7, 0, 0.28, 0, plinthMat);

    const bodyH = h - 2.6;

    // Style-specific 3-12 part procedural low-poly architecture
    switch (place.style) {
      case 'academic-blue': {
        const wall = getMat(0x3b9ae1, 0.68);
        const roof = getMat(0x1e40af, 0.75);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.3, 0.28, d + 0.3, 0, 0.55 + bodyH / 2, 0, trimWhiteMat);
        addHipRoof(group, w, 2.7, d, 0.55 + bodyH, roof, 1.1);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, true);
        addCentralPediment(group, w, bodyH, d, wall, roof, true);
        break;
      }
      case 'academic-orange': {
        const wall = getMat(0xeb7836, 0.72);
        const roof = getMat(0x7c2d12, 0.78);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.25, 0.26, d + 0.25, 0, 0.55 + bodyH / 2, 0, trimWhiteMat);
        addHipRoof(group, w, 2.5, d, 0.55 + bodyH, roof, 1.0);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, true);
        addCentralPediment(group, w, bodyH, d, wall, roof, false);
        break;
      }
      case 'academic-purple': {
        const wall = getMat(0xa56be2, 0.7);
        const roof = getMat(0x5b21b6, 0.76);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.25, 0.25, d + 0.25, 0, 0.55 + bodyH / 2, 0, trimWhiteMat);
        addHipRoof(group, w, 2.4, d, 0.55 + bodyH, roof, 1.0);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, true);
        addCentralPediment(group, w, bodyH, d, wall, roof, true);
        break;
      }
      case 'academic-green': {
        const wall = getMat(0x52c445, 0.72);
        const roof = getMat(0x78350f, 0.78);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.25, 0.25, d + 0.25, 0, 0.55 + bodyH / 2, 0, trimWhiteMat);
        addHipRoof(group, w, 2.5, d, 0.55 + bodyH, roof, 1.0);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, true);
        addCentralPediment(group, w, bodyH, d, wall, roof, true);
        break;
      }
      case 'academic-pink-blue': {
        // อาคาร 5: อาคารสีชมพูพาสเทล หลังคาสีฟ้าตามคำขอ
        const wall = getMat(0xf48fb1, 0.7);
        const roof = getMat(0x0284c7, 0.7);
        const ridge = getMat(0x38bdf8, 0.55);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.28, 0.28, d + 0.28, 0, 0.55 + bodyH / 2, 0, trimWhiteMat);
        addHipRoof(group, w, 2.8, d, 0.55 + bodyH, roof, 1.1);
        addBox(group, w + 0.8, 0.25, 0.35, 0, 0.55 + bodyH + 2.8, 0, ridge);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, true);
        addCentralPediment(group, w, bodyH, d, wall, roof, true);
        break;
      }
      case 'academic-cream': {
        const wall = getMat(0xf5deb3, 0.74);
        const roof = getMat(0x6b3e4e, 0.78);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.25, 0.26, d + 0.25, 0, 0.55 + bodyH / 2, 0, trimWhiteMat);
        addHipRoof(group, w, 2.5, d, 0.55 + bodyH, roof, 1.0);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, true);
        addCentralPediment(group, w, bodyH, d, wall, roof, false);
        break;
      }
      case 'academic-yellow': {
        const wall = getMat(0xfde68a, 0.74);
        const roof = getMat(0x9a3412, 0.78);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.25, 0.26, d + 0.25, 0, 0.55 + bodyH / 2, 0, trimWhiteMat);
        addHipRoof(group, w, 2.5, d, 0.55 + bodyH, roof, 1.0);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, true);
        addCentralPediment(group, w, bodyH, d, wall, roof, false);
        break;
      }
      case 'computer-blue': {
        const wall = getMat(0x2563eb, 0.66);
        const roof = getMat(0x1e3a8a, 0.74);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.28, 0.28, d + 0.28, 0, 0.55 + bodyH / 2, 0, trimWhiteMat);
        addHipRoof(group, w, 2.7, d, 0.55 + bodyH, roof, 1.1);
        addWindowGrid(group, w, bodyH, d, 2, coolWindowMat, true);
        addCentralPediment(group, w, bodyH, d, wall, roof, true);
        break;
      }
      case 'home-econ': {
        const wall = getMat(0x6ee7b7, 0.72);
        const roof = getMat(0x0d9488, 0.75);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addHipRoof(group, w, 2.6, d, 0.55 + bodyH, roof, 1.0);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, false);
        addBox(group, 2.4, 2.1, 0.3, 0, 1.6, d / 2 + 0.05, doorGlassMat, false);
        addBox(group, 3.6, 0.3, 1.6, 0, 2.9, d / 2 + 0.7, roof);
        break;
      }
      case 'ict-center': {
        const wall = getMat(0xf3d19c, 0.72);
        const roof = getMat(0x7c2d12, 0.78);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addHipRoof(group, w, 2.6, d, 0.55 + bodyH, roof, 0.9);
        addWindowGrid(group, w, bodyH, d, 2, coolWindowMat, false);
        addBox(group, 2.2, 2.0, 0.25, 0, 1.55, d / 2 + 0.04, doorGlassMat, false);
        break;
      }
      case 'isan-house': {
        // Elevated traditional Thai/Isan stilt house
        const woodMat = getMat(0x854d0e, 0.82);
        const darkWoodMat = getMat(0x451a03, 0.84);
        const goldAccent = getMat(0xfbbf24, 0.35, 0.7);
        // 6 wooden stilts
        for (const sx of [-w * 0.36, 0, w * 0.36]) {
          for (const sz of [-d * 0.34, d * 0.34]) {
            addBox(group, 0.48, 2.1, 0.48, sx, 1.5, sz, darkWoodMat);
          }
        }
        // Main timber deck & upper hall
        addBox(group, w + 0.6, 0.35, d + 1.2, 0, 2.6, 0.3, darkWoodMat);
        addBox(group, w - 0.4, 2.7, d - 0.6, 0, 4.1, -0.2, woodMat);
        // Front veranda railing + stairs
        addBox(group, w + 0.2, 0.7, 0.18, 0, 3.1, d / 2 + 0.75, woodMat);
        addBox(group, 2.2, 0.3, 1.8, 0, 1.4, d / 2 + 1.2, woodMat);
        // Steep Isan gable roof + golden chofah finials
        addHipRoof(group, w + 0.4, 3.1, d + 0.4, 5.45, darkWoodMat, 1.2);
        addBox(group, 0.35, 1.0, 0.35, -w / 2 - 0.2, 8.6, 0, goldAccent);
        addBox(group, 0.35, 1.0, 0.35, w / 2 + 0.2, 8.6, 0, goldAccent);
        addWindowGrid(group, w - 0.6, 2.6, d - 0.6, 1, warmWindowMat, false);
        break;
      }
      case 'dome-hall': {
        // Grand arched dome auditorium (หอประชุมโดม)
        const wall = getMat(0xf8fafc, 0.68);
        const domeBlue = getMat(0x0ea5e9, 0.55, 0.15);
        const domeTrim = getMat(0xfacc15, 0.45, 0.3);
        const hallH = 5.4;
        addBox(group, w, hallH, d, 0, 0.55 + hallH / 2, 0, wall);
        // Barrel vault curved dome roof along X
        const cylGeo = trackGeo(
          new THREE.CylinderGeometry(d * 0.54, d * 0.54, w + 0.8, 18, 1, false, 0, Math.PI)
        );
        cylGeo.rotateZ(Math.PI / 2);
        cylGeo.rotateX(Math.PI / 2);
        const domeMesh = new THREE.Mesh(cylGeo, domeBlue);
        domeMesh.scale.set(1, 0.65, 1);
        domeMesh.position.y = 0.55 + hallH;
        domeMesh.castShadow = true;
        domeMesh.receiveShadow = true;
        group.add(domeMesh);

        // Side architectural pilasters
        for (let px = -w * 0.4; px <= w * 0.4; px += w * 0.2) {
          addBox(group, 0.65, hallH + 0.2, d + 0.5, px, 0.55 + hallH / 2, 0, trimWhiteMat);
        }
        // Bright glazed front foyer & yellow emblem band
        addBox(group, w * 0.42, 3.2, 0.3, 0, 2.2, d / 2 + 0.08, doorGlassMat, false);
        addBox(group, w * 0.6, 0.55, 0.2, 0, hallH + 0.2, d / 2 + 0.12, domeTrim);
        addWindowGrid(group, w, hallH, d, 1, warmWindowMat, true);
        break;
      }
      case 'canteen-100': {
        // Tall 3-story 100-year auditorium & canteen
        const wall = getMat(0xfde047, 0.72);
        const roof = getMat(0x334155, 0.78);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w + 0.4, 0.35, d + 0.4, 0, 0.55 + bodyH * 0.36, 0, trimWhiteMat);
        addBox(group, w + 0.4, 0.35, d + 0.4, 0, 0.55 + bodyH * 0.7, 0, trimWhiteMat);
        addHipRoof(group, w, 3.0, d, 0.55 + bodyH, roof, 1.1);
        addWindowGrid(group, w, bodyH, d, 3, warmWindowMat, false);
        addBox(group, 3.4, 2.6, 0.3, 0, 1.8, d / 2 + 0.08, doorGlassMat, false);
        break;
      }
      case 'gymnasium': {
        const wall = getMat(0x38bdf8, 0.68);
        const roof = getMat(0xef4444, 0.72);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addHipRoof(group, w, 2.6, d, 0.55 + bodyH, roof, 1.0);
        addWindowGrid(group, w, bodyH, d, 1, warmWindowMat, false);
        addBox(group, 3.2, 2.5, 0.25, 0, 1.8, d / 2 + 0.06, doorGlassMat, false);
        break;
      }
      case 'sala-red': {
        // ศาลา 103 ปี & ศาลาขุนวานิชกศึกษากร (cream + bright red roof)
        const wall = getMat(0xfef3c7, 0.72);
        const roof = getMat(0xdc2626, 0.72);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addHipRoof(group, w, 2.4, d, 0.55 + bodyH, roof, 1.2);
        addWindowGrid(group, w, bodyH, d, 1, warmWindowMat, false);
        // Colonnade porch along front
        for (let px = -w * 0.44; px <= w * 0.44; px += 3.6) {
          addBox(group, 0.32, bodyH, 0.32, px, 0.55 + bodyH / 2, d / 2 + 0.55, trimWhiteMat);
        }
        break;
      }
      case 'info-bank': {
        const wall = getMat(0xfef9c3, 0.72);
        const roof = getMat(0xf97316, 0.72);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addPyramidRoof(group, w, 2.2, d, 0.55 + bodyH, roof, 1.0);
        addBox(group, 2.6, 1.8, 0.2, 0, 1.8, d / 2 + 0.05, warmWindowMat, false);
        break;
      }
      case 'guardhouse': {
        const wall = getMat(0xfef2f2, 0.72);
        const roof = getMat(0xe11d48, 0.72);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addPyramidRoof(group, w, 2.0, d, 0.55 + bodyH, roof, 0.9);
        addBox(group, w * 0.65, 1.3, d + 0.16, 0, 2.0, 0, warmWindowMat, false);
        addBox(group, w + 0.16, 1.3, d * 0.65, 0, 2.0, 0, warmWindowMat, false);
        break;
      }
      case 'industrial': {
        // อาคารอุตสาหกรรม (glass & modern orange-gold roof)
        const wall = getMat(0xe2e8f0, 0.65);
        const roof = getMat(0xf59e0b, 0.7);
        const frame = getMat(0x0284c7, 0.55);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addBox(group, w * 0.86, bodyH * 0.68, d + 0.18, 0, 0.55 + bodyH * 0.52, 0, coolWindowMat, false);
        addBox(group, w * 0.9, 0.4, d + 0.3, 0, 0.55 + bodyH, 0, frame);
        addHipRoof(group, w, 2.4, d, 0.55 + bodyH + 0.2, roof, 1.0);
        break;
      }
      case 'workshop': {
        const wall = getMat(0xfef08a, 0.74);
        const roof = getMat(0x0f766e, 0.75);
        addBox(group, w, bodyH, d, 0, 0.55 + bodyH / 2, 0, wall);
        addHipRoof(group, w, 2.5, d, 0.55 + bodyH, roof, 1.0);
        addWindowGrid(group, w, bodyH, d, 2, warmWindowMat, false);
        addBox(group, 3.0, 2.2, 0.25, 0, 1.65, d / 2 + 0.05, doorGlassMat, false);
        break;
      }
      default:
        break;
    }

    // Simplified invisible raycast hitbox on Layer 1
    const hitbox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 1.5, h + 1.5, d + 1.5)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitbox.position.y = (h + 1.5) / 2;
    hitbox.layers.set(1);
    hitbox.userData.buildingId = place.id;
    group.add(hitbox);
    clickableTargets.push(hitbox);
  }

  // Extra scenic campus details from the map:
  // 1) Open-bay timber workshop annex next to Industrial (#19) at x=32, z=-45
  const annex = new THREE.Group();
  annex.position.set(32, 0, -45);
  root.add(annex);
  addBox(annex, 22, 0.45, 8.5, 0, 0.22, 0, plinthMat);
  addBox(annex, 21, 4.4, 7.6, 0, 2.6, 0, getMat(0xd97706, 0.8));
  addHipRoof(annex, 21, 2.2, 7.6, 4.8, getMat(0x7c2d12, 0.78), 1.0);
  addWindowGrid(annex, 21, 4.4, 7.6, 1, warmWindowMat, false);

  // 2) Small Thai garden sala / shrine right of Building 2 at x=64, z=6
  const shrine = new THREE.Group();
  shrine.position.set(64, 0, 6);
  root.add(shrine);
  addBox(shrine, 4.2, 0.5, 4.2, 0, 0.25, 0, plinthMat);
  for (const sx of [-1.4, 1.4]) {
    for (const sz of [-1.4, 1.4]) {
      addBox(shrine, 0.28, 2.8, 0.28, sx, 1.9, sz, getMat(0xfef3c7, 0.7));
    }
  }
  addPyramidRoof(shrine, 4.0, 2.4, 4.0, 3.3, getMat(0xb45309, 0.75), 0.8);

  return {
    warmWindowMat,
    coolWindowMat,
    doorGlassMat,
    clickableTargets,
    selectionRings,
    buildingGroups,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
