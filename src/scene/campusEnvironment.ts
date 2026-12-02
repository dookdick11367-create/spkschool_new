import * as THREE from 'three';
import { CAMPUS_ROADS } from '../data/campusData';
import {
  createContactShadowTexture,
  createGateBannerTexture,
  createRoadSignTexture,
  createSchoolSignTexture,
  createStadiumTexture,
  createThaiFlagTexture,
} from './textures';

export interface CampusEnvironmentHandle {
  lampBulbMaterial: THREE.MeshStandardMaterial;
  lampHaloMaterial: THREE.MeshBasicMaterial;
  signFloodMaterial: THREE.MeshStandardMaterial;
  nightPointLights: THREE.PointLight[];
  flagMesh: THREE.Mesh;
  flagRestPositions: Float32Array;
  clickableTargets: THREE.Object3D[];
  starsPoints: THREE.Points;
  starsMaterial: THREE.PointsMaterial;
  dispose: () => void;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = false,
  receiveShadow = true
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

export function buildCampusEnvironment(
  scene: THREE.Scene,
  maxAnisotropy: number
): CampusEnvironmentHandle {
  const root = new THREE.Group();
  root.name = 'CampusEnvironment';
  scene.add(root);

  const clickableTargets: THREE.Object3D[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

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

  // 1. Extended rolling countryside ground
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x76c45a,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const outerPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(620, 620)),
    outerGroundMat
  );
  outerPlane.rotation.x = -Math.PI / 2;
  outerPlane.position.y = 0;
  outerPlane.receiveShadow = true;
  root.add(outerPlane);

  // Subtle low-poly background hillocks beyond roads for natural horizon depth
  const hillMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x67b64d,
      roughness: 0.92,
      flatShading: true,
    })
  );
  const hillSpecs: [number, number, number, number][] = [
    [-165, -145, 38, 12],
    [-85, -170, 44, 15],
    [45, -165, 50, 14],
    [155, -135, 36, 11],
    [-175, 25, 34, 10],
    [175, 45, 36, 11],
    [-145, 160, 42, 12],
    [135, 155, 40, 12],
  ];
  for (const [hx, hz, radius, height] of hillSpecs) {
    const hillGeo = trackGeo(new THREE.ConeGeometry(radius, height, 7));
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(hx, height / 2 - 0.5, hz);
    hill.rotation.y = hx * 0.13;
    hill.receiveShadow = true;
    root.add(hill);
  }

  // 2. Campus main lawn inside perimeter (-76..+76, -58..+58)
  const campusLawnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x82d665,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  addBox(root, 152, 0.12, 116, 0, 0.04, 0, campusLawnMat, false, true);

  // 3. Surrounding 4 asphalt roads + crosswalks + center dashes
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.85,
    })
  );
  const roadLineWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.7,
    })
  );
  const roadLineYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.65,
    })
  );

  // Outer perimeter sidewalks
  addBox(root, 178, 0.14, 140, 0, 0.05, 0, sidewalkMat, false, true);
  // Cut-in campus lawn slightly higher than sidewalk
  addBox(root, 152, 0.16, 116, 0, 0.06, 0, campusLawnMat, false, true);

  // 4 Outer Asphalt Roads
  // Front (ถนนนพมาศบำรุง, Z = +65)
  addBox(root, 194, 0.16, 12, 0, 0.06, 65.5, asphaltMat, false, true);
  // Back (ถนนศรีสวัสดิ์ดำเนิน, Z = -64.5)
  addBox(root, 194, 0.16, 11, 0, 0.06, -64.5, asphaltMat, false, true);
  // Left (ถนนดำเนินนารถ, X = -82.5)
  addBox(root, 11, 0.16, 142, -82.5, 0.06, 0.5, asphaltMat, false, true);
  // Right (ถนนนพมาศบำรุง, X = +82.5)
  addBox(root, 11, 0.16, 142, 82.5, 0.06, 0.5, asphaltMat, false, true);

  // Dashed yellow lines along roads
  for (let x = -84; x <= 84; x += 6.5) {
    addBox(root, 3.2, 0.03, 0.35, x, 0.16, 65.5, roadLineYellowMat, false, false);
    addBox(root, 3.2, 0.03, 0.35, x, 0.16, -64.5, roadLineYellowMat, false, false);
  }
  for (let z = -60; z <= 60; z += 6.5) {
    addBox(root, 0.35, 0.03, 3.2, -82.5, 0.16, z, roadLineYellowMat, false, false);
    addBox(root, 0.35, 0.03, 3.2, 82.5, 0.16, z, roadLineYellowMat, false, false);
  }

  // Zebra crosswalks near gates
  const addCrosswalk = (cx: number, cz: number, horizontal: boolean) => {
    for (let i = -2; i <= 2; i++) {
      if (horizontal) {
        addBox(root, 1.0, 0.03, 5.2, cx + i * 1.8, 0.16, cz, roadLineWhiteMat, false, false);
      } else {
        addBox(root, 5.2, 0.03, 1.0, cx, 0.16, cz + i * 1.8, roadLineWhiteMat, false, false);
      }
    }
  };
  addCrosswalk(-10, 65.5, true);
  addCrosswalk(-82.5, 13.5, false);
  addCrosswalk(82.5, 13.5, false);
  addCrosswalk(16, -64.5, true);

  // 4. Internal Campus Avenues & Plazas
  const campusRoadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.85,
    })
  );
  const plazaStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.82,
    })
  );

  // Avenue 1 (Z = -35.5)
  addBox(root, 148, 0.06, 4.6, 0, 0.15, -35.5, campusRoadMat, false, true);
  // Avenue 2 (Z = -15.5)
  addBox(root, 148, 0.06, 4.8, 0, 0.15, -15.5, campusRoadMat, false, true);
  // Avenue 3 (Front academic avenue Z = +12.5 connecting Left Gate to Right Gate)
  addBox(root, 154, 0.06, 5.2, 0, 0.15, 12.5, campusRoadMat, false, true);
  // Left-Center Vertical Avenue (X = -32.5)
  addBox(root, 4.6, 0.06, 70, -32.5, 0.15, -22, campusRoadMat, false, true);
  // Right-Center Vertical Avenue (X = +16.5 from Back Gate Z=-58 to Z=+12.5)
  addBox(root, 4.8, 0.06, 73, 16.5, 0.15, -22, campusRoadMat, false, true);
  // Side avenue on Right edge serving #13 & #14
  addBox(root, 4.4, 0.06, 44, 53.5, 0.15, 34, campusRoadMat, false, true);

  // Flagpole Roundabout Plaza (X = -8, Z = +12)
  const roundaboutGeo = trackGeo(new THREE.CylinderGeometry(8.8, 9.0, 0.14, 28));
  const roundaboutMesh = new THREE.Mesh(roundaboutGeo, campusRoadMat);
  roundaboutMesh.position.set(-8, 0.15, 12);
  roundaboutMesh.receiveShadow = true;
  root.add(roundaboutMesh);

  // Right-zone Circular Garden Plaza between #9 & #20 (X = +44.5, Z = -26)
  const rightPlazaMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(6.8, 7.0, 0.12, 24)),
    plazaStoneMat
  );
  rightPlazaMesh.position.set(44.5, 0.16, -26);
  rightPlazaMesh.receiveShadow = true;
  root.add(rightPlazaMesh);

  // 5. Central Flagpole & Animated Thai Flag (Landmark: lm-flag)
  const flagGroup = new THREE.Group();
  flagGroup.position.set(-8, 0, 12);
  root.add(flagGroup);

  const curbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }));
  const gardenSoilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x57a645, roughness: 0.9 }));
  const flowerColors = [0xf43f5e, 0xfbbf24, 0xec4899, 0xf97316];

  const curbMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(5.4, 5.7, 0.45, 24)),
    curbMat
  );
  curbMesh.position.y = 0.25;
  curbMesh.receiveShadow = true;
  curbMesh.castShadow = true;
  flagGroup.add(curbMesh);

  const bedMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.9, 4.9, 0.52, 24)),
    gardenSoilMat
  );
  bedMesh.position.y = 0.28;
  bedMesh.receiveShadow = true;
  flagGroup.add(bedMesh);

  // Colorful low-poly flower tufts around the roundabout
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const r = 3.6 + (i % 2) * 0.5;
    const flowerMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: flowerColors[i % flowerColors.length],
        roughness: 0.75,
        flatShading: true,
      })
    );
    const tuft = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.45, 0)),
      flowerMat
    );
    tuft.position.set(Math.cos(angle) * r, 0.72, Math.sin(angle) * r);
    tuft.castShadow = true;
    flagGroup.add(tuft);
  }

  // Flagpole base plinth
  addBox(flagGroup, 2.2, 0.85, 2.2, 0, 0.68, 0, curbMat, true, true);
  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.6, roughness: 0.25 })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 })
  );
  const pole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 14.2, 12)),
    poleMat
  );
  pole.position.y = 8.0;
  pole.castShadow = true;
  flagGroup.add(pole);

  const finial = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.32, 12, 12)),
    goldMat
  );
  finial.position.y = 15.2;
  flagGroup.add(finial);

  // Animated Thai Flag
  const flagTex = trackTex(createThaiFlagTexture(maxAnisotropy));
  const flagGeo = trackGeo(new THREE.PlaneGeometry(4.4, 2.8, 14, 6));
  // Shift geometry so left edge attaches to the pole
  flagGeo.translate(2.2, 0, 0);
  const flagRestPositions = new Float32Array(flagGeo.attributes.position.array);
  const flagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: flagTex,
      side: THREE.DoubleSide,
      roughness: 0.75,
    })
  );
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0.14, 13.4, 0);
  flagMesh.castShadow = true;
  flagGroup.add(flagMesh);

  // Invisible raycast hitbox for Flagpole
  const flagHitbox = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(5.5, 5.5, 16, 12)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  flagHitbox.position.y = 8;
  flagHitbox.layers.set(1);
  flagHitbox.userData.buildingId = 'lm-flag';
  flagGroup.add(flagHitbox);
  clickableTargets.push(flagHitbox);

  // 6. Sports Stadium & Covered Grandstand (Landmark: lm-stadium)
  const stadiumGroup = new THREE.Group();
  stadiumGroup.position.set(-10, 0, 38.5);
  root.add(stadiumGroup);

  const stadiumTex = trackTex(createStadiumTexture(maxAnisotropy));
  const stadiumMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stadiumTex,
      roughness: 0.88,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const stadiumPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(76, 33)),
    stadiumMat
  );
  stadiumPlane.rotation.x = -Math.PI / 2;
  stadiumPlane.position.y = 0.17;
  stadiumPlane.receiveShadow = true;
  stadiumGroup.add(stadiumPlane);

  // Soccer Goalposts (Left & Right)
  const goalPostMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.3 })
  );
  const addGoal = (gx: number, dir: number) => {
    const gGroup = new THREE.Group();
    gGroup.position.set(gx, 0.18, 0);
    addBox(gGroup, 0.16, 1.8, 0.16, 0, 0.9, -2.2, goalPostMat, true);
    addBox(gGroup, 0.16, 1.8, 0.16, 0, 0.9, 2.2, goalPostMat, true);
    addBox(gGroup, 0.16, 0.16, 4.56, 0, 1.8, 0, goalPostMat, true);
    // Back net frame
    addBox(gGroup, 0.9, 0.1, 4.4, dir * 0.45, 0.1, 0, goalPostMat, false);
    addBox(gGroup, 0.1, 1.75, 4.4, dir * 0.85, 0.9, 0, trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.38, wireframe: true })
    ));
    stadiumGroup.add(gGroup);
  };
  addGoal(-16.5, -1);
  addGoal(16.5, 1);

  // Covered Grandstand along North/Top edge of stadium (z = -15.5 relative to stadium center)
  const standGroup = new THREE.Group();
  standGroup.position.set(0, 0, -15.5);
  stadiumGroup.add(standGroup);

  const concreteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 }));
  const seatRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.65 }));
  const seatBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 }));
  const canopyRoofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5, metalness: 0.2 }));

  // 4 tiered bleacher steps
  for (let tier = 0; tier < 4; tier++) {
    const tierMat = tier % 2 === 0 ? seatBlueMat : seatRedMat;
    addBox(
      standGroup,
      38,
      0.55,
      1.1,
      0,
      0.35 + tier * 0.52,
      1.5 - tier * 0.9,
      tierMat,
      true,
      true
    );
  }
  addBox(standGroup, 38.6, 2.4, 0.6, 0, 1.2, -1.7, concreteMat, true, true);
  // Roof pillars & tilted canopy
  for (let px = -16; px <= 16; px += 8) {
    addBox(standGroup, 0.35, 4.4, 0.35, px, 2.4, -1.6, concreteMat, true);
  }
  const canopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(39.5, 0.24, 5.2)),
    canopyRoofMat
  );
  canopy.position.set(0, 4.6, 0.1);
  canopy.rotation.x = 0.14;
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  standGroup.add(canopy);

  // Stadium hitbox
  const stadiumHitbox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(74, 5, 32)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  stadiumHitbox.position.y = 2.5;
  stadiumHitbox.layers.set(1);
  stadiumHitbox.userData.buildingId = 'lm-stadium';
  stadiumGroup.add(stadiumHitbox);
  clickableTargets.push(stadiumHitbox);

  // 7. Perimeter School Fence & 4 Gates + Front School Sign
  const wallBaseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82 }));
  const pillarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }));
  const fenceRailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e40af, metalness: 0.4, roughness: 0.45 }));

  const addFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const angle = Math.atan2(dx, dz);
    const fGroup = new THREE.Group();
    fGroup.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    fGroup.rotation.y = angle;
    addBox(fGroup, 0.45, 0.85, len, 0, 0.45, 0, wallBaseMat, true, true);
    addBox(fGroup, 0.12, 0.9, len, 0, 1.35, 0, fenceRailMat, true, false);
    const pillarCount = Math.max(2, Math.floor(len / 7) + 1);
    for (let i = 0; i < pillarCount; i++) {
      const t = pillarCount === 1 ? 0 : (i / (pillarCount - 1) - 0.5) * len;
      addBox(fGroup, 0.65, 2.1, 0.65, 0, 1.05, t, pillarMat, true, true);
    }
    root.add(fGroup);
  };

  // Back fence (Z = -58), opening at X = +12.5..+20.5 for Back Gate
  addFenceSegment(-76, -58, 12.5, -58);
  addFenceSegment(20.5, -58, 76, -58);

  // Left fence (X = -76), opening at Z = +9..+17 for Left Gate
  addFenceSegment(-76, -58, -76, 9);
  addFenceSegment(-76, 17, -76, 58);

  // Right fence (X = +76), opening at Z = +9..+17 for Right Gate
  addFenceSegment(76, -58, 76, 9);
  addFenceSegment(76, 17, 76, 58);

  // Front fence (Z = +58), opening at X = -20..0 for School Sign & Front Entrance
  addFenceSegment(-76, 58, -20, 58);
  addFenceSegment(0, 58, 76, 58);

  // Gate Arch Builder
  const gateBannerTex = trackTex(createGateBannerTexture('ประตูทางเข้า', maxAnisotropy));
  const gateBannerMat = trackMat(new THREE.MeshStandardMaterial({ map: gateBannerTex, roughness: 0.5 }));
  const addGateArch = (gx: number, gz: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    g.rotation.y = rotY;
    addBox(g, 1.1, 4.4, 1.1, -4.2, 2.2, 0, pillarMat, true, true);
    addBox(g, 1.1, 4.4, 1.1, 4.2, 2.2, 0, pillarMat, true, true);
    addBox(g, 9.6, 1.3, 0.8, 0, 4.6, 0, fenceRailMat, true, true);
    const plaque = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 1.1)), gateBannerMat);
    plaque.position.set(0, 4.6, 0.42);
    g.add(plaque);
    const plaqueBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 1.1)), gateBannerMat);
    plaqueBack.position.set(0, 4.6, -0.42);
    plaqueBack.rotation.y = Math.PI;
    g.add(plaqueBack);
    root.add(g);
  };
  addGateArch(-76, 13, Math.PI / 2);   // Left Gate (ถนนดำเนินนารถ)
  addGateArch(76, 13, -Math.PI / 2);   // Right Gate (ถนนนพมาศบำรุง)
  addGateArch(16.5, -58, Math.PI);     // Back Gate (ถนนศรีสวัสดิ์ดำเนิน)

  // Grand Front School Marquee Sign ("โรงเรียนสารคามพิทยาคม") at X = -10, Z = +58.2
  const signGroup = new THREE.Group();
  signGroup.position.set(-10, 0, 58.2);
  root.add(signGroup);

  const signStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }));
  const signFloodMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfde68a,
      emissiveIntensity: 0.0,
      roughness: 0.35,
    })
  );
  addBox(signGroup, 19.5, 0.7, 2.2, 0, 0.35, 0, signStoneMat, true, true);
  addBox(signGroup, 1.4, 3.8, 1.4, -8.8, 2.1, 0, signStoneMat, true, true);
  addBox(signGroup, 1.4, 3.8, 1.4, 8.8, 2.1, 0, signStoneMat, true, true);
  addBox(signGroup, 16.4, 3.4, 0.8, 0, 2.35, 0, trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 })
  ), true, true);

  const schoolSignTex = trackTex(createSchoolSignTexture(maxAnisotropy));
  const schoolSignFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: schoolSignTex,
      roughness: 0.42,
      emissive: 0x1e3a8a,
      emissiveMap: schoolSignTex,
      emissiveIntensity: 0.08,
    })
  );
  const signFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(15.6, 3.1)), schoolSignFaceMat);
  signFront.position.set(0, 2.35, 0.42);
  signGroup.add(signFront);
  const signBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(15.6, 3.1)), schoolSignFaceMat);
  signBack.position.set(0, 2.35, -0.42);
  signBack.rotation.y = Math.PI;
  signGroup.add(signBack);

  // Small spotlight bars on school sign
  for (const lx of [-5, 0, 5]) {
    addBox(signGroup, 0.8, 0.22, 0.4, lx, 0.8, 1.1, signFloodMaterial);
  }

  const signHitbox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19, 4.5, 3)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  signHitbox.position.y = 2.25;
  signHitbox.layers.set(1);
  signHitbox.userData.buildingId = 'lm-sign';
  signGroup.add(signHitbox);
  clickableTargets.push(signHitbox);

  // 8. 3D Road Name Signboards along all 4 perimeter roads
  for (const road of CAMPUS_ROADS) {
    const rGroup = new THREE.Group();
    const isSide = Math.abs(road.position[0]) > 50;
    const offsetZ = road.position[2] > 0 ? 7.2 : road.position[2] < 0 ? -7.0 : 0;
    const offsetX = road.position[0] > 0 ? 7.0 : road.position[0] < 0 ? -7.0 : 0;
    rGroup.position.set(
      isSide ? road.position[0] + offsetX : 34,
      0,
      isSide ? -10 : road.position[2] + offsetZ
    );
    rGroup.rotation.y = road.rotationY;

    const rTex = trackTex(createRoadSignTexture(road.name, road.directionLabel, maxAnisotropy));
    const rMat = trackMat(new THREE.MeshStandardMaterial({ map: rTex, roughness: 0.45 }));
    addBox(rGroup, 0.25, 3.6, 0.25, -4.2, 1.8, 0, poleMat, true);
    addBox(rGroup, 0.25, 3.6, 0.25, 4.2, 1.8, 0, poleMat, true);
    addBox(rGroup, 9.6, 2.9, 0.22, 0, 3.7, 0, trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f3c78, roughness: 0.5 })
    ), true);

    const faceF = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.4, 2.7)), rMat);
    faceF.position.z = 0.12;
    faceF.position.y = 3.7;
    rGroup.add(faceF);
    const faceB = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.4, 2.7)), rMat);
    faceB.position.z = -0.12;
    faceB.position.y = 3.7;
    faceB.rotation.y = Math.PI;
    rGroup.add(faceB);
    root.add(rGroup);
  }

  // 9. Low-Poly Trees via InstancedMesh (2 varieties + perimeter tree line + courtyard trees)
  const treeCoords: [number, number][] = [];
  // Dense perimeter tree line outside & inside fences
  for (let x = -72; x <= 72; x += 9.5) {
    if (Math.abs(x + 10) > 12) treeCoords.push([x, 55.8]); // front inside fence
    if (Math.abs(x - 16.5) > 7) treeCoords.push([x, -55.8]); // back inside fence
    treeCoords.push([x, 73.5]); // far side of front road
    treeCoords.push([x, -72.5]); // far side of back road
  }
  for (let z = -50; z <= 50; z += 10) {
    if (Math.abs(z - 13) > 7) {
      treeCoords.push([-73.8, z]);
      treeCoords.push([73.8, z]);
    }
    treeCoords.push([-90.5, z]);
    treeCoords.push([90.5, z]);
  }
  // Campus garden trees (matching map)
  const gardenTrees: [number, number][] = [
    [-34, -39], [-34, -29], [-34, -19], [-34, -10], [-34, 1],
    [19, -42], [19, -30], [19, -19], [19, -10], [19, 1],
    [39, -31], [50, -31], [39, -21], [50, -21], // Right plaza
    [37, -45], [46, -45],
    [-21, 10], [5, 10], [-21, 15], [5, 15], // Flagpole courtyard flank
    [-58, 22], [-58, 32], [-58, 44], [48, 25], [48, 40], // Stadium flanks
    [-112, -92], [112, -92], [-115, 78], [115, 78], [-125, 0], [125, 0],
  ];
  treeCoords.push(...gardenTrees);

  const count = treeCoords.length;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 2.4, 7));
  trunkGeo.translate(0, 1.2, 0);
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.9, flatShading: true })
  );
  const canopyGeo = trackGeo(new THREE.IcosahedronGeometry(2.05, 1));
  canopyGeo.translate(0, 3.6, 0);
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, flatShading: true })
  );

  const trunkInstances = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const canopyInstances = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
  trunkInstances.castShadow = true;
  canopyInstances.castShadow = true;
  canopyInstances.receiveShadow = true;

  const shadowTex = trackTex(createContactShadowTexture());
  const treeShadowGeo = trackGeo(new THREE.PlaneGeometry(4.2, 4.2));
  treeShadowGeo.rotateX(-Math.PI / 2);
  treeShadowGeo.translate(0, 0.16, 0);
  const treeShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  const treeShadowInstances = new THREE.InstancedMesh(treeShadowGeo, treeShadowMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const foliagePalette = [0x38a146, 0x45b84d, 0x57c954, 0x2f913d, 0x67cf59];

  treeCoords.forEach(([tx, tz], i) => {
    const scaleJitter = 0.85 + ((i * 37) % 30) / 100; // ±15%
    dummy.position.set(tx, 0.08, tz);
    dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    dummy.scale.set(scaleJitter, scaleJitter * (0.95 + (i % 3) * 0.08), scaleJitter);
    dummy.updateMatrix();
    trunkInstances.setMatrixAt(i, dummy.matrix);
    canopyInstances.setMatrixAt(i, dummy.matrix);
    treeShadowInstances.setMatrixAt(i, dummy.matrix);

    color.setHex(foliagePalette[i % foliagePalette.length]);
    canopyInstances.setColorAt(i, color);
  });
  trunkInstances.instanceMatrix.needsUpdate = true;
  canopyInstances.instanceMatrix.needsUpdate = true;
  treeShadowInstances.instanceMatrix.needsUpdate = true;
  if (canopyInstances.instanceColor) canopyInstances.instanceColor.needsUpdate = true;
  trunkInstances.computeBoundingSphere();
  canopyInstances.computeBoundingSphere();
  treeShadowInstances.computeBoundingSphere();

  root.add(trunkInstances, canopyInstances, treeShadowInstances);

  // 10. Street Lamps & Campus Walk Lamps (Illuminates brightly at night!)
  const lampPostCoords: [number, number][] = [
    // Front main road (ถนนนพมาศบำรุง)
    [-64, 59.5], [-40, 59.5], [-22, 59.5], [2, 59.5], [28, 59.5], [52, 59.5],
    // Back road (ถนนศรีสวัสดิ์ดำเนิน)
    [-58, -59.2], [-24, -59.2], [8, -59.2], [44, -59.2],
    // Left road (ถนนดำเนินนารถ)
    [-77.2, -38], [-77.2, -12], [-77.2, 24], [-77.2, 46],
    // Right road (ถนนนพมาศบำรุง)
    [77.2, -38], [77.2, -12], [77.2, 24], [77.2, 46],
    // Internal campus avenues & roundabouts
    [-20, 12], [4, 12], [-32.5, -5], [-32.5, -26], [16.5, -5], [16.5, -26],
    [44.5, -26], [-10, 21], [-38, 21], [20, 21],
  ];

  const lampPostMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 })
  );
  const lampBulbMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xffd166,
      emissiveIntensity: 0.0,
      roughness: 0.25,
    })
  );
  const lampHaloMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );

  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 4.6, 8));
  lampPoleGeo.translate(0, 2.3, 0);
  const lampBulbGeo = trackGeo(new THREE.SphereGeometry(0.38, 10, 8));
  lampBulbGeo.translate(0, 4.75, 0);
  const lampHaloGeo = trackGeo(new THREE.CircleGeometry(3.8, 16));
  lampHaloGeo.rotateX(-Math.PI / 2);
  lampHaloGeo.translate(0, 0.22, 0);

  const lampPoleInst = new THREE.InstancedMesh(lampPoleGeo, lampPostMat, lampPostCoords.length);
  const lampBulbInst = new THREE.InstancedMesh(lampBulbGeo, lampBulbMaterial, lampPostCoords.length);
  const lampHaloInst = new THREE.InstancedMesh(lampHaloGeo, lampHaloMaterial, lampPostCoords.length);
  lampPoleInst.castShadow = true;

  lampPostCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 0.08, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoleInst.setMatrixAt(i, dummy.matrix);
    lampBulbInst.setMatrixAt(i, dummy.matrix);
    lampHaloInst.setMatrixAt(i, dummy.matrix);
  });
  lampPoleInst.instanceMatrix.needsUpdate = true;
  lampBulbInst.instanceMatrix.needsUpdate = true;
  lampHaloInst.instanceMatrix.needsUpdate = true;
  lampPoleInst.computeBoundingSphere();
  lampBulbInst.computeBoundingSphere();
  lampHaloInst.computeBoundingSphere();
  root.add(lampPoleInst, lampBulbInst, lampHaloInst);

  // Strategic warm PointLights (cost-effective count, rich warm pools at night)
  const nightPointLights: THREE.PointLight[] = [];
  const lightZones: [number, number, number, number][] = [
    [-8, 11, 12, 34],   // Flagpole roundabout
    [-10, 8, 56, 34],   // Front school sign
    [-52, 9, -8, 36],   // Left academic zone
    [44, 9, -8, 36],    // Right academic zone
    [-10, 11, 38, 48],  // Stadium field
    [-8, 9, -34, 34],   // Back center zone
    [58, 9, 34, 32],    // Canteen / Gym corner
  ];
  for (const [x, y, z, dist] of lightZones) {
    const pl = new THREE.PointLight(0xffcf70, 0, dist, 1.5);
    pl.position.set(x, y, z);
    root.add(pl);
    nightPointLights.push(pl);
  }

  // 11. Night Sky Stars
  const starCount = 320;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const rad = 240 + Math.random() * 40;
    starPositions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = rad * Math.cos(phi) + 25;
    starPositions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starsMaterial = trackMat(
    new THREE.PointsMaterial({
      color: 0xfef9c3,
      size: 1.6,
      transparent: true,
      opacity: 0,
      fog: false,
    })
  );
  const starsPoints = new THREE.Points(starGeo, starsMaterial);
  root.add(starsPoints);

  return {
    lampBulbMaterial,
    lampHaloMaterial,
    signFloodMaterial,
    nightPointLights,
    flagMesh,
    flagRestPositions,
    clickableTargets,
    starsPoints,
    starsMaterial,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
