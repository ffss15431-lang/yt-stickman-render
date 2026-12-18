import * as THREE from 'three';
import {
  makeRng,
  makeStitchedLeatherTextures,
  makeWovenFabricTexture,
  makeRoadTextures,
  makeCarPaintTexture,
  makeFacadeBrickTexture,
  makeWoodTexture,
  makeGrassTexture,
  makeRiverTexture,
  makeHazardStripeTexture,
  makeSignTexture,
  makeGpsScreenTexture,
  makeWarRoomChalkboardTexture,
  makeStudyRugTexture,
} from './ep3_textures.js';

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  return m;
}

export function buildSkyDome(scene) {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x3a6fa8) },
    uMidColor: { value: new THREE.Color(0x88bfe8) },
    uHorizonColor: { value: new THREE.Color(0xe8f3fa) },
    uSunDir: { value: new THREE.Vector3(-0.2, 0.25, -1.0).normalize() },
    uSunColor: { value: new THREE.Color(0xffe1a0) },
    uSunGlow: { value: 0.65 },
    uCloudOpacity: { value: 0.45 },
    uTime: { value: 0.0 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform vec3 uTopColor, uMidColor, uHorizonColor, uSunDir, uSunColor;
      uniform float uSunGlow, uCloudOpacity, uTime;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
        return v;
      }
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.25, 0.85, h));
        if (uCloudOpacity > 0.01 && d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.18) * 1.3 + vec2(uTime * 0.018, uTime * 0.007);
          float cl = smoothstep(0.48, 0.78, fbm(uv));
          vec3 cloudCol = mix(uHorizonColor, vec3(1.0), 0.55);
          col = mix(col, cloudCol, cl * uCloudOpacity * smoothstep(0.02, 0.22, h));
        }
        float sd = max(0.0, dot(d, normalize(uSunDir)));
        col += uSunColor * pow(sd, 10.0) * uSunGlow * 0.65;
        col += uSunColor * pow(sd, 120.0) * uSunGlow * 1.15;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 24), mat);
  scene.add(dome);
  return { dome, uniforms };
}

function buildTree(woodMat, leafMat, scale = 1.0) {
  const g = new THREE.Group();
  addMesh(g, new THREE.CylinderGeometry(0.11, 0.18, 1.5, 10), woodMat, 0, 0.75, 0);
  for (const [px, py, pz, r] of [[0, 1.9, 0, 0.78], [-0.42, 1.65, 0.2, 0.52], [0.44, 1.72, -0.15, 0.54]]) {
    addMesh(g, new THREE.IcosahedronGeometry(r, 2), leafMat, px, py, pz);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildSculptedCar(baseHex, hiHex, darkHex, seed = 4001) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paintMat = new THREE.MeshStandardMaterial({ map: makeCarPaintTexture(baseHex, hiHex, darkHex, seed), roughness: 0.25, metalness: 0.22 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.55, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.18, metalness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7cb6e8, roughness: 0.08, metalness: 0.45, emissive: 0x162b42, emissiveIntensity: 0.35 });

  const lowerSh = new THREE.Shape();
  lowerSh.moveTo(-1.80, 0.26); lowerSh.lineTo(-1.82, 0.66); lowerSh.lineTo(-1.68, 0.76);
  lowerSh.lineTo(1.70, 0.74); lowerSh.lineTo(1.84, 0.56); lowerSh.lineTo(1.82, 0.26);
  lowerSh.closePath();
  const lowerGeo = new THREE.ExtrudeGeometry(lowerSh, { depth: 1.54, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
  lowerGeo.translate(0, 0, -0.77); lowerGeo.rotateY(-Math.PI / 2);
  addMesh(body, lowerGeo, paintMat);

  const cabSh = new THREE.Shape();
  cabSh.moveTo(-1.02, 0.74); cabSh.lineTo(-0.56, 1.22); cabSh.lineTo(0.42, 1.24); cabSh.lineTo(0.92, 0.74);
  cabSh.closePath();
  const cabGeo = new THREE.ExtrudeGeometry(cabSh, { depth: 1.30, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 });
  cabGeo.translate(0, 0, -0.65); cabGeo.rotateY(-Math.PI / 2);
  addMesh(body, cabGeo, paintMat);

  addMesh(body, new THREE.BoxGeometry(1.44, 0.32, 1.15), glassMat, 0, 0.99, -0.06, 0, 0, 0, false, false);
  addMesh(body, new THREE.BoxGeometry(1.72, 0.16, 0.16), trimMat, 0, 0.30, 1.84);
  addMesh(body, new THREE.BoxGeometry(1.72, 0.16, 0.16), trimMat, 0, 0.30, -1.82);

  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe49e, emissiveIntensity: 2.6 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xff4433, emissive: 0xff2211, emissiveIntensity: 1.8 });
  for (const sx of [-0.58, 0.58]) {
    addMesh(body, new THREE.BoxGeometry(0.28, 0.13, 0.08), hlMat, sx, 0.56, 1.84, 0, 0, 0, false, false);
    addMesh(body, new THREE.BoxGeometry(0.32, 0.14, 0.08), tlMat, sx, 0.60, -1.82, 0, 0, 0, false, false);
  }

  const wheels = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x191b1f, roughness: 0.82 });
  for (const wx of [-0.80, 0.80]) {
    for (const wz of [-1.12, 1.12]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.34, wz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 20), tireMat);
      tire.rotation.z = Math.PI / 2; tire.castShadow = true; wg.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.23, 16), chromeMat);
      rim.rotation.z = Math.PI / 2; wg.add(rim);
      root.add(wg);
      wheels.push(wg);
    }
  }
  return { root, body, wheels, tlMat, hlMat };
}

export function buildAllEp3Worlds(scene, makeStickRig, drawStickmanPose) {
  const leatherMat = new THREE.MeshStandardMaterial({ map: makeStitchedLeatherTextures(), roughness: 0.55 });
  const seatMat = new THREE.MeshStandardMaterial({ map: makeWovenFabricTexture('#2d333d', '#404856'), roughness: 0.85 });
  const roadTex = makeRoadTextures(1, 6);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex.map, roughnessMap: roadTex.roughnessMap, roughness: 0.9 });
  const grassMat = new THREE.MeshStandardMaterial({ map: makeGrassTexture(10, 10), roughness: 0.92 });
  const riverTex = makeRiverTexture();
  const riverMat = new THREE.MeshStandardMaterial({ map: riverTex, roughness: 0.18, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb2becb, roughness: 0.22, metalness: 0.82 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.48, metalness: 0.55 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a844, roughness: 0.24, metalness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#6b4327', '#422613', '#99673f', 5011), roughness: 0.58 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture('#3f2616', '#25150b', '#5e3c25', 5012), roughness: 0.62 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x457d47, roughness: 0.78 });
  const hazMat = new THREE.MeshStandardMaterial({ map: makeHazardStripeTexture(), roughness: 0.55 });
  const brickTex = makeFacadeBrickTexture(['#8e4838', '#7d3e30', '#9c5442'], '#4e3c33', 2, 3, 3011);

  // ==========================================================
  // A. SUNSET OVERPASS RIBBON CUTTING (Beat 1: 0.00s - 7.87s)
  // ==========================================================
  const gOverpass = new THREE.Group(); scene.add(gOverpass);
  addMesh(gOverpass, new THREE.PlaneGeometry(11, 70), roadMat, 0, 0, -24, -Math.PI / 2, 0, 0, false, true);
  // Concrete bridge parapets & guardrails
  for (const px of [-5.6, 5.6]) {
    addMesh(gOverpass, new THREE.BoxGeometry(0.45, 0.95, 70), new THREE.MeshStandardMaterial({ color: 0x7c828c, roughness: 0.85 }), px, 0.45, -24);
    addMesh(gOverpass, new THREE.BoxGeometry(0.14, 0.16, 70), steelMat, px * 0.95, 1.05, -24);
  }
  // Streetlamps along overpass rail (click ON during dusk jam)
  const overpassBulbs = [];
  for (let i = 0; i < 6; i++) {
    const lz = -4 - i * 9.5;
    const sx = i % 2 === 0 ? -5.3 : 5.3;
    const dir = i % 2 === 0 ? 1 : -1;
    addMesh(gOverpass, new THREE.CylinderGeometry(0.08, 0.11, 4.6, 10), darkMetalMat, sx, 2.3, lz);
    addMesh(gOverpass, new THREE.BoxGeometry(1.1, 0.08, 0.08), darkMetalMat, sx + dir * 0.5, 4.55, lz);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe4aa, emissive: 0xffa833, emissiveIntensity: 0.2 });
    addMesh(gOverpass, new THREE.SphereGeometry(0.20, 12, 12), bulbMat, sx + dir * 1.0, 4.42, lz, 0, 0, 0, false, false);
    overpassBulbs.push(bulbMat);
  }
  // Overhead green interstate gantry + digital billboard flipping to GRIDLOCK
  addMesh(gOverpass, new THREE.CylinderGeometry(0.14, 0.16, 6.2, 10), steelMat, -5.4, 3.1, -9.5);
  addMesh(gOverpass, new THREE.CylinderGeometry(0.14, 0.16, 6.2, 10), steelMat, 5.4, 3.1, -9.5);
  addMesh(gOverpass, new THREE.BoxGeometry(11.2, 0.22, 0.22), steelMat, 0, 6.0, -9.5);
  const signShortcutTex = makeSignTexture('NEW SHORTCUT', 'OPENING TODAY ↑', '#155c38');
  const signGridlockTex = makeSignTexture('GRIDLOCK !', 'ALL LANES BLOCKED', '#8f1d18');
  const overpassSignMat = new THREE.MeshStandardMaterial({ map: signShortcutTex, emissiveMap: signShortcutTex, emissive: 0xffffff, emissiveIntensity: 0.35 });
  addMesh(gOverpass, new THREE.BoxGeometry(5.8, 1.9, 0.18), overpassSignMat, 0, 5.3, -9.35);

  // Brass Stanchions + Splittable Red Ribbon
  for (const sx of [-1.25, 1.25]) {
    addMesh(gOverpass, new THREE.CylinderGeometry(0.24, 0.28, 0.08, 16), brassMat, sx, 0.04, 1.3);
    addMesh(gOverpass, new THREE.CylinderGeometry(0.045, 0.055, 1.15, 12), brassMat, sx, 0.62, 1.3);
    addMesh(gOverpass, new THREE.SphereGeometry(0.08, 12, 12), brassMat, sx, 1.24, 1.3);
  }
  const ribMat = new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.38 });
  const leftRibbon = new THREE.Group(); leftRibbon.position.set(-1.25, 1.08, 1.3);
  addMesh(leftRibbon, new THREE.BoxGeometry(1.26, 0.12, 0.03), ribMat, 0.63, 0, 0);
  gOverpass.add(leftRibbon);
  const rightRibbon = new THREE.Group(); rightRibbon.position.set(1.25, 1.08, 1.3);
  addMesh(rightRibbon, new THREE.BoxGeometry(1.26, 0.12, 0.03), ribMat, -0.63, 0, 0);
  gOverpass.add(rightRibbon);

  // Stickman Mayor + Giant Golden Scissors
  const mayorRig = makeStickRig(drawStickmanPose);
  mayorRig.mesh.position.set(-0.42, 1.15, 2.05);
  gOverpass.add(mayorRig.mesh);
  const scissorsGroup = new THREE.Group();
  scissorsGroup.position.set(-0.04, 1.14, 1.42);
  const bladeA = new THREE.Group();
  addMesh(bladeA, new THREE.BoxGeometry(0.55, 0.07, 0.03), brassMat, 0.22, 0.02, 0);
  addMesh(bladeA, new THREE.TorusGeometry(0.09, 0.022, 8, 16), brassMat, -0.10, 0.07, 0);
  const bladeB = new THREE.Group();
  addMesh(bladeB, new THREE.BoxGeometry(0.55, 0.07, 0.03), brassMat, 0.22, -0.02, 0.02);
  addMesh(bladeB, new THREE.TorusGeometry(0.09, 0.022, 8, 16), brassMat, -0.10, -0.07, 0.02);
  scissorsGroup.add(bladeA); scissorsGroup.add(bladeB);
  gOverpass.add(scissorsGroup);

  // 8 Overpass Cars + Distant Sunset Skyline + Birds
  const overpassCars = [];
  const carPalettes = [['#d64c38', '#f07d69', '#8c281c'], ['#3f73a8', '#689fd6', '#21456b'], ['#d49c35', '#f2c464', '#8f6215'], ['#478f6a', '#6fc498', '#27593f']];
  for (let i = 0; i < 8; i++) {
    const pal = carPalettes[i % carPalettes.length];
    const c = buildSculptedCar(pal[0], pal[1], pal[2], 4200 + i);
    const laneX = (i % 2 === 0) ? -2.2 : 2.2;
    const baseZ = -4.2 - Math.floor(i / 2) * 5.2;
    c.root.position.set(laneX, 0, baseZ);
    gOverpass.add(c.root);
    overpassCars.push({ car: c, laneX, baseZ });
  }
  const skyCityMat = new THREE.MeshStandardMaterial({ color: 0x323b4d, roughness: 0.85 });
  const cityWinGlow = new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffb347, emissiveIntensity: 0.9 });
  for (let i = -5; i <= 5; i++) {
    const bh = 14 + Math.abs(Math.sin(i * 1.7)) * 22;
    addMesh(gOverpass, new THREE.BoxGeometry(6.5, bh, 6.5), skyCityMat, i * 8.0, bh * 0.5 - 6, -64 - (Math.abs(i) % 2) * 9, 0, 0, 0, false, false);
    addMesh(gOverpass, new THREE.BoxGeometry(4.2, bh * 0.5, 0.2), cityWinGlow, i * 8.0, bh * 0.5 - 4, -60.6 - (Math.abs(i) % 2) * 9, 0, 0, 0, false, false);
  }
  const birdsGroup = new THREE.Group();
  for (let b = 0; b < 3; b++) {
    addMesh(birdsGroup, new THREE.BoxGeometry(0.45, 0.05, 0.14), darkMetalMat, b * 1.1, b * 0.4, 0, 0, 0, 0.25, false, false);
  }
  birdsGroup.position.set(-10, 9.5, -35);
  gOverpass.add(birdsGroup);

  // ==========================================================
  // B. MORNING VALLEY TWO-ROUTE SPLIT (Beat 2 & Beat 5b)
  // ==========================================================
  const gValley = new THREE.Group(); scene.add(gValley);
  addMesh(gValley, new THREE.PlaneGeometry(58, 58), grassMat, 0, 0, 0, -Math.PI / 2, 0, 0, false, true);
  // Central turquoise river + Steel Arch Bridge
  addMesh(gValley, new THREE.PlaneGeometry(5.5, 58), riverMat, 0, 0.03, 0, -Math.PI / 2, 0, 0, false, true);
  addMesh(gValley, new THREE.BoxGeometry(6.4, 0.35, 3.6), new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.7 }), 0, 0.22, 0);
  addMesh(gValley, new THREE.TorusGeometry(2.6, 0.16, 10, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x3b7896, roughness: 0.4 }), 0, 0.35, -1.6);
  addMesh(gValley, new THREE.TorusGeometry(2.6, 0.16, 10, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x3b7896, roughness: 0.4 }), 0, 0.35, 1.6);

  // Route A (Upper curved asphalt strip) & Route B (Lower curved asphalt strip) + Center Shortcut
  addMesh(gValley, new THREE.BoxGeometry(18, 0.08, 2.4), roadMat, 0, 0.06, -6.5);
  addMesh(gValley, new THREE.BoxGeometry(18, 0.08, 2.4), roadMat, 0, 0.06, 6.5);
  // Connecting end ramps ("HOME" left at x=-8.2, "WORK" right at x=+8.2)
  addMesh(gValley, new THREE.BoxGeometry(2.4, 0.08, 15.2), roadMat, -8.2, 0.06, 0);
  addMesh(gValley, new THREE.BoxGeometry(2.4, 0.08, 15.2), roadMat, 8.2, 0.06, 0);
  // Center shortcut linking Route A & Route B
  const valleyShortcut = new THREE.Group();
  addMesh(valleyShortcut, new THREE.BoxGeometry(2.4, 0.12, 11.2), roadMat, 0, 0.08, 0);
  gValley.add(valleyShortcut);
  const valleyClosedBar = new THREE.Group();
  addMesh(valleyClosedBar, new THREE.BoxGeometry(3.0, 0.75, 0.35), hazMat, 0, 0.50, 2.8);
  addMesh(valleyClosedBar, new THREE.BoxGeometry(2.8, 0.85, 0.18), new THREE.MeshStandardMaterial({ map: makeSignTexture('CLOSED', '', '#b8251e') }), 0, 1.38, 2.8);
  gValley.add(valleyClosedBar);

  // Left: "HOME" Red-Roofed Cottages | Right: "WORK" Glass Towers
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xc24938, roughness: 0.72 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xede5d8, roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const hx = -10.8 - (i % 2) * 1.8;
    const hz = -3.8 + i * 2.4;
    addMesh(gValley, new THREE.BoxGeometry(1.4, 1.1, 1.4), wallMat, hx, 0.55, hz);
    addMesh(gValley, new THREE.ConeGeometry(1.1, 0.85, 4), roofMat, hx, 1.52, hz, 0, Math.PI / 4, 0);
  }
  const glassTowerMat = new THREE.MeshStandardMaterial({ color: 0x5684ab, roughness: 0.15, metalness: 0.6, emissive: 0x1a334d, emissiveIntensity: 0.35 });
  for (let i = 0; i < 4; i++) {
    const tx = 10.8 + (i % 2) * 2.0;
    const tz = -3.8 + i * 2.4;
    const th = 3.2 + (i % 3) * 1.8;
    addMesh(gValley, new THREE.BoxGeometry(1.6, th, 1.6), glassTowerMat, tx, th * 0.5, tz);
  }
  // Floating Tech City Time Billboard ("45 MIN" vs "65 MIN")
  const sign45Tex = makeSignTexture('45 MIN', 'SMOOTH FLOW', '#155c38');
  const sign65Tex = makeSignTexture('65 MIN', 'GRIDLOCKED', '#9c201a');
  const valleyClockMat = new THREE.MeshStandardMaterial({ map: sign45Tex, emissiveMap: sign45Tex, emissive: 0xffffff, emissiveIntensity: 0.4 });
  addMesh(gValley, new THREE.CylinderGeometry(0.10, 0.10, 5.2, 8), steelMat, 9.5, 2.6, -6.5);
  addMesh(gValley, new THREE.BoxGeometry(4.2, 1.55, 0.18), valleyClockMat, 9.5, 5.4, -6.5);

  // Dynamic Hilltop Wind Turbines + River Sailboats + Pine Trees
  const turbines = [];
  for (const [wx, wz] of [[-7, -14.5], [0, -15.5], [7, -14.5]]) {
    addMesh(gValley, new THREE.CylinderGeometry(0.10, 0.16, 3.6, 10), new THREE.MeshStandardMaterial({ color: 0xf0f2f5, roughness: 0.4 }), wx, 1.8, wz);
    const rotor = new THREE.Group(); rotor.position.set(wx, 3.55, wz + 0.2);
    for (let b = 0; b < 3; b++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.04), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      bl.position.set(Math.sin((b * 2 * Math.PI) / 3) * 0.68, Math.cos((b * 2 * Math.PI) / 3) * 0.68, 0);
      bl.rotation.z = -(b * 2 * Math.PI) / 3;
      rotor.add(bl);
    }
    gValley.add(rotor);
    turbines.push(rotor);
  }
  const sailboats = [];
  for (const sz of [-5.0, 5.0]) {
    const sb = new THREE.Group();
    addMesh(sb, new THREE.BoxGeometry(0.65, 0.22, 1.25), woodMat, 0, 0.12, 0);
    addMesh(sb, new THREE.ConeGeometry(0.45, 1.15, 3), new THREE.MeshStandardMaterial({ color: 0xfaf6ee }), 0, 0.78, 0);
    sb.position.set(0, 0.05, sz);
    gValley.add(sb);
    sailboats.push(sb);
  }
  for (const [tx, tz] of [[-6, -3.5], [6, -3.8], [-7, 4.2], [7, 4.2], [-4, -12], [5, 12]]) {
    const tr = buildTree(darkWoodMat, leafMat, 0.9); tr.position.set(tx, 0, tz); gValley.add(tr);
  }
  const valleyCars = [];
  for (let i = 0; i < 6; i++) {
    const pal = carPalettes[i % carPalettes.length];
    const c = buildSculptedCar(pal[0], pal[1], pal[2], 4300 + i);
    c.root.scale.set(0.65, 0.65, 0.65);
    gValley.add(c.root);
    valleyCars.push(c);
  }

  // ==========================================================
  // C. SHORTCUT LEVER & BARRIER OPENING (Beat 3: 17.23s - 26.02s)
  // ==========================================================
  const gLever = new THREE.Group(); scene.add(gLever);
  addMesh(gLever, new THREE.PlaneGeometry(60, 60), grassMat, 0, -0.05, -12, -Math.PI / 2, 0, 0, false, true);
  addMesh(gLever, new THREE.PlaneGeometry(8.5, 58), roadMat, 1.8, 0.0, -14, -Math.PI / 2, 0, 0, false, true);
  addMesh(gLever, new THREE.BoxGeometry(5.5, 0.3, 4.2), new THREE.MeshStandardMaterial({ color: 0x6f7782 }), 1.8, 0.15, -6.5);
  // Overhead LED Gantry ("SHORTCUT OPEN")
  addMesh(gLever, new THREE.CylinderGeometry(0.14, 0.16, 5.8, 10), steelMat, -2.2, 2.9, -4.5);
  addMesh(gLever, new THREE.CylinderGeometry(0.14, 0.16, 5.8, 10), steelMat, 5.8, 2.9, -4.5);
  addMesh(gLever, new THREE.BoxGeometry(8.4, 0.22, 0.22), steelMat, 1.8, 5.6, -4.5);
  const gantryOpenMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('SHORTCUT OPEN', 'SAVE 5 MIN →', '#142638', '#74e8ff', '#45b6ff'),
    emissive: 0x52c4ff, emissiveIntensity: 0.2,
  });
  addMesh(gLever, new THREE.BoxGeometry(5.4, 1.7, 0.18), gantryOpenMat, 1.8, 4.8, -4.35);

  // Barrier Gate Arm
  addMesh(gLever, new THREE.BoxGeometry(0.55, 1.05, 0.55), new THREE.MeshStandardMaterial({ color: 0xe6a825 }), -1.8, 0.52, -1.6);
  const barrierPivot = new THREE.Group();
  barrierPivot.position.set(-1.6, 0.92, -1.6);
  addMesh(barrierPivot, new THREE.BoxGeometry(5.6, 0.16, 0.12), hazMat, 2.8, 0, 0);
  gLever.add(barrierPivot);

  // Pedestal + Red-Handled Industrial Lever + Beacon + Engineer + Cones + Toolbox
  addMesh(gLever, new THREE.BoxGeometry(0.68, 1.05, 0.62), steelMat, -0.35, 0.52, 1.5);
  const leverBeaconMat = new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0xff7700, emissiveIntensity: 2.2 });
  addMesh(gLever, new THREE.SphereGeometry(0.12, 12, 12), leverBeaconMat, -0.35, 1.14, 1.5, 0, 0, 0, false, false);
  const leverPivot = new THREE.Group(); leverPivot.position.set(-0.35, 0.85, 1.82);
  addMesh(leverPivot, new THREE.CylinderGeometry(0.035, 0.035, 0.85, 10), steelMat, 0, 0.42, 0);
  addMesh(leverPivot, new THREE.CylinderGeometry(0.06, 0.06, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xd93025 }), 0, 0.82, 0);
  gLever.add(leverPivot);

  const engRig = makeStickRig(drawStickmanPose);
  engRig.mesh.position.set(-1.25, 1.15, 1.55);
  gLever.add(engRig.mesh);
  for (const [cx, cz] of [[-1.6, 0.6], [0.4, 2.1], [-2.1, 2.3]]) {
    addMesh(gLever, new THREE.ConeGeometry(0.22, 0.65, 14), new THREE.MeshStandardMaterial({ color: 0xff6b22 }), cx, 0.32, cz);
  }
  addMesh(gLever, new THREE.BoxGeometry(0.55, 0.28, 0.32), new THREE.MeshStandardMaterial({ color: 0xb83228 }), -0.75, 0.14, 2.2);
  for (let i = -3; i <= 3; i++) {
    const th = 12 + Math.abs(Math.sin(i * 2.1)) * 16;
    addMesh(gLever, new THREE.BoxGeometry(5.5, th, 5.5), skyCityMat, i * 7.5, th * 0.5, -44, 0, 0, 0, false, false);
  }
  const leverCars = [];
  for (let i = 0; i < 4; i++) {
    const pal = carPalettes[i % carPalettes.length];
    const c = buildSculptedCar(pal[0], pal[1], pal[2], 4400 + i);
    c.root.position.set(1.8, 0, -4.0 - i * 4.8);
    gLever.add(c.root);
    leverCars.push(c);
  }

  // ==========================================================
  // D. STRICT INTERIOR COCKPIT POV (Beat 4: 26.02s - 34.56s)
  // ==========================================================
  const gCockpit = new THREE.Group(); scene.add(gCockpit);
  // Enclosed cabin walls, floor, stitched dash, GPS, steering wheel, driver seat
  addMesh(gCockpit, new THREE.BoxGeometry(3.4, 0.18, 4.2), darkMetalMat, 0, 0, 0.3, 0, 0, 0, false, true);
  addMesh(gCockpit, new THREE.BoxGeometry(3.3, 0.72, 0.95), leatherMat, 0, 0.55, -0.78);
  addMesh(gCockpit, new THREE.BoxGeometry(3.3, 0.14, 0.85), leatherMat, 0, 0.96, -0.75, 0.05, 0, 0);
  // Center Console + Gear Shifter + Cupholder
  addMesh(gCockpit, new THREE.BoxGeometry(0.58, 0.52, 2.1), leatherMat, 0.38, 0.32, 0.35);
  addMesh(gCockpit, new THREE.CylinderGeometry(0.025, 0.025, 0.28, 10), steelMat, 0.38, 0.70, -0.05);
  addMesh(gCockpit, new THREE.SphereGeometry(0.065, 12, 12), darkMetalMat, 0.38, 0.85, -0.05);
  // Glowing Center GPS Screen ("65 MIN +20 DELAY")
  const gpsTex = makeGpsScreenTexture('65 MIN', '+20 DELAY');
  addMesh(gCockpit, new THREE.BoxGeometry(0.68, 0.44, 0.06), darkMetalMat, 0.18, 1.02, -0.58, 0, -0.18, 0);
  addMesh(gCockpit, new THREE.PlaneGeometry(0.60, 0.36), new THREE.MeshStandardMaterial({
    map: gpsTex, emissiveMap: gpsTex, emissive: 0xffffff, emissiveIntensity: 1.15,
  }), 0.17, 1.02, -0.54, 0, -0.18, 0, false, false);
  // Properly scaled Steering Wheel (radius 0.28m, zero oversized airbag!)
  const wheelGrp = new THREE.Group(); wheelGrp.position.set(-0.42, 1.02, -0.34); wheelGrp.rotation.x = -0.22;
  addMesh(wheelGrp, new THREE.TorusGeometry(0.28, 0.036, 14, 30), darkMetalMat, 0, 0, 0);
  addMesh(wheelGrp, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 18), leatherMat, 0, 0, 0, Math.PI / 2, 0, 0);
  addMesh(wheelGrp, new THREE.BoxGeometry(0.52, 0.04, 0.025), steelMat, 0, 0, -0.01);
  addMesh(wheelGrp, new THREE.BoxGeometry(0.04, 0.26, 0.025), steelMat, 0, -0.13, -0.01);
  gCockpit.add(wheelGrp);

  // Cabin A-Pillars, Roof Liner, Rearview Mirror, Windshield + Animated Wipers
  for (const sx of [-1.52, 1.52]) {
    addMesh(gCockpit, new THREE.BoxGeometry(0.16, 2.0, 0.20), leatherMat, sx, 1.72, -0.82, 0.30, 0, 0);
    addMesh(gCockpit, new THREE.BoxGeometry(0.20, 0.85, 3.2), leatherMat, sx, 0.50, 0.55);
  }
  addMesh(gCockpit, new THREE.BoxGeometry(3.2, 0.16, 3.2), leatherMat, 0, 2.52, 0.55);
  addMesh(gCockpit, new THREE.BoxGeometry(0.48, 0.14, 0.05), darkMetalMat, 0.10, 2.18, -0.68);
  const wsGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.5), new THREE.MeshStandardMaterial({ color: 0x9ec8e8, transparent: true, opacity: 0.08, roughness: 0.08, depthWrite: false }));
  wsGlass.position.set(0, 1.70, -0.96); wsGlass.rotation.x = -0.30; gCockpit.add(wsGlass);
  const wiperA = new THREE.Group(); wiperA.position.set(-0.55, 1.02, -1.16);
  addMesh(wiperA, new THREE.BoxGeometry(0.04, 0.82, 0.03), darkMetalMat, 0, 0.40, 0);
  gCockpit.add(wiperA);
  const wiperB = new THREE.Group(); wiperB.position.set(0.35, 1.02, -1.16);
  addMesh(wiperB, new THREE.BoxGeometry(0.04, 0.82, 0.03), darkMetalMat, 0, 0.40, 0);
  gCockpit.add(wiperB);

  // Driver seat strictly BEHIND driver (z=0.52) so passenger-side camera is never blocked!
  addMesh(gCockpit, new THREE.BoxGeometry(0.86, 0.95, 0.20), seatMat, -0.42, 1.05, 0.52, -0.10, 0, 0);
  const cockpitDriver = makeStickRig(drawStickmanPose);
  cockpitDriver.mesh.scale.set(0.72, 0.72, 0.72);
  cockpitDriver.mesh.position.set(-0.42, 1.12, 0.05);
  gCockpit.add(cockpitDriver.mesh);

  // Exterior Highway Tunnel & Jammed Cars strictly outside windshield (z < -2.4)
  addMesh(gCockpit, new THREE.PlaneGeometry(14, 60), roadMat, 0, 0.0, -30, -Math.PI / 2, 0, 0, false, true);
  // Concrete tunnel arch ahead at z = -14
  addMesh(gCockpit, new THREE.BoxGeometry(12, 5.5, 8), new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.85 }), -7.5, 2.75, -18);
  addMesh(gCockpit, new THREE.BoxGeometry(12, 5.5, 8), new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.85 }), 7.5, 2.75, -18);
  addMesh(gCockpit, new THREE.BoxGeometry(14, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x454d59, roughness: 0.85 }), 0, 5.2, -18);
  for (let i = 0; i < 6; i++) {
    const pal = carPalettes[i % carPalettes.length];
    const jc = buildSculptedCar(pal[0], pal[1], pal[2], 4500 + i);
    jc.tlMat.emissiveIntensity = 4.2;
    jc.root.position.set((i % 2 === 0 ? -0.35 : 1.75), 0, -5.2 - Math.floor(i / 2) * 4.5);
    gCockpit.add(jc.root);
  }
  // Rain streaks strictly outside windshield (z ∈ [-2.2, -15])
  const cRainCount = 260;
  const cRainPos = new Float32Array(cRainCount * 6);
  const cRainSeeds = [];
  const cRnd = makeRng(707);
  for (let i = 0; i < cRainCount; i++) {
    const rx = (cRnd() - 0.5) * 10;
    const ry = cRnd() * 7;
    const rz = -2.2 - cRnd() * 13;
    cRainSeeds.push([rx, ry, rz]);
    cRainPos[i * 6] = rx; cRainPos[i * 6 + 1] = ry; cRainPos[i * 6 + 2] = rz;
    cRainPos[i * 6 + 3] = rx - 0.04; cRainPos[i * 6 + 4] = ry - 0.38; cRainPos[i * 6 + 5] = rz;
  }
  const cRainGeo = new THREE.BufferGeometry();
  cRainGeo.setAttribute('position', new THREE.BufferAttribute(cRainPos, 3));
  const cRainMat = new THREE.LineBasicMaterial({ color: 0xaad4ff, transparent: true, opacity: 0.45 });
  const cRainLines = new THREE.LineSegments(cRainGeo, cRainMat);
  gCockpit.add(cRainLines);

  // ==========================================================
  // E. WAR ROOM TABLE MAP & CHALKBOARD (Beat 5a: 34.56s - 39.20s)
  // ==========================================================
  const gWarRoom = new THREE.Group(); scene.add(gWarRoom);
  addMesh(gWarRoom, new THREE.PlaneGeometry(18, 18), woodMat, 0, 0, 0, -Math.PI / 2, 0, 0, false, true);
  addMesh(gWarRoom, new THREE.PlaneGeometry(5.6, 4.2), new THREE.MeshStandardMaterial({ map: makeStudyRugTexture(), roughness: 0.9 }), 0, 0.015, 0.2, -Math.PI / 2, 0, 0, false, true);
  const wrWallMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.85 });
  addMesh(gWarRoom, new THREE.BoxGeometry(14, 8, 0.4), wrWallMat, 0, 4, -2.9, 0, 0, 0, false, true);
  addMesh(gWarRoom, new THREE.BoxGeometry(14, 1.4, 0.45), darkWoodMat, 0, 0.7, -2.86, 0, 0, 0, false, true);
  // Framed Chalkboard
  const cbTex = makeWarRoomChalkboardTexture();
  addMesh(gWarRoom, new THREE.BoxGeometry(3.25, 2.05, 0.14), darkWoodMat, 0.0, 2.45, -2.62);
  addMesh(gWarRoom, new THREE.PlaneGeometry(3.0, 1.84), new THREE.MeshStandardMaterial({ map: cbTex, emissiveMap: cbTex, emissive: 0x325e49, emissiveIntensity: 0.45 }), 0.0, 2.45, -2.54, 0, 0, 0, false, false);
  // Mahogany Desk + Banker's Lamp + Globe + 3D Miniature Valley Table Model
  addMesh(gWarRoom, new THREE.BoxGeometry(3.2, 0.14, 1.65), woodMat, 0, 0.88, -0.2);
  for (const dx of [-1.35, 1.35]) addMesh(gWarRoom, new THREE.BoxGeometry(0.45, 0.82, 1.35), darkWoodMat, dx, 0.41, -0.2);
  addMesh(gWarRoom, new THREE.CylinderGeometry(0.14, 0.18, 0.05, 16), brassMat, -1.25, 0.98, -0.55);
  addMesh(gWarRoom, new THREE.CylinderGeometry(0.03, 0.03, 0.48, 10), brassMat, -1.25, 1.22, -0.55);
  addMesh(gWarRoom, new THREE.CylinderGeometry(0.16, 0.20, 0.42, 14, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x28995a, emissive: 0x1c7a42, emissiveIntensity: 1.4 }), -1.20, 1.46, -0.55, 0, 0, Math.PI / 2);
  addMesh(gWarRoom, new THREE.SphereGeometry(0.20, 16, 12), new THREE.MeshStandardMaterial({ color: 0x4b7fa8, roughness: 0.5 }), 1.20, 1.22, -0.65);

  // Miniature 3D highway loop map on desk + Red "CLOSED" stamp
  addMesh(gWarRoom, new THREE.BoxGeometry(1.75, 0.08, 1.15), new THREE.MeshStandardMaterial({ color: 0xc29a68, roughness: 0.7 }), -0.1, 0.98, 0.05);
  const loopGlowMat = new THREE.MeshStandardMaterial({ color: 0x4be884, emissive: 0x2ed46a, emissiveIntensity: 1.2 });
  addMesh(gWarRoom, new THREE.BoxGeometry(1.45, 0.05, 0.12), loopGlowMat, -0.1, 1.03, -0.32);
  addMesh(gWarRoom, new THREE.BoxGeometry(1.45, 0.05, 0.12), loopGlowMat, -0.1, 1.03, 0.42);
  addMesh(gWarRoom, new THREE.BoxGeometry(0.62, 0.24, 0.06), new THREE.MeshStandardMaterial({ map: makeSignTexture('CLOSED', '', '#c9241a') }), -0.1, 1.14, 0.05, -0.5, 0, 0);

  const plannerRig = makeStickRig(drawStickmanPose);
  plannerRig.mesh.scale.set(0.84, 0.84, 0.84);
  plannerRig.mesh.position.set(0.65, 1.25, -0.92);
  gWarRoom.add(plannerRig.mesh);

  return {
    gOverpass, gValley, gLever, gCockpit, gWarRoom,
    overpassBulbs, overpassSignMat, signShortcutTex, signGridlockTex,
    leftRibbon, rightRibbon, mayorRig, scissorsGroup, bladeA, bladeB, overpassCars, birdsGroup,
    riverTex, valleyShortcut, valleyClosedBar, valleyClockMat, sign45Tex, sign65Tex, turbines, sailboats, valleyCars,
    gantryOpenMat, barrierPivot, leverBeaconMat, leverPivot, engRig, leverCars,
    wheelGrp, wiperA, wiperB, cockpitDriver, cRainLines, cRainSeeds, cRainMat,
    plannerRig,
  };
}
