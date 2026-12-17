import * as THREE from 'three';
import {
  makeRng,
  makeStitchedLeatherTextures,
  makeWovenFabricTexture,
  makeDigitalClusterTexture,
  makeRoadTextures,
  makeSidewalkTextures,
  makeFacadeBrickTexture,
  makeCarPaintTexture,
  makeWoodTexture,
  makeLabPanelTexture,
  makeLabFloorTexture,
  makeBlueprintScreenTexture,
  makeChalkboardTexture,
  makeSpeedoDialTexture,
  makeTachDialTexture,
  makeHazardStripeTexture,
  makePegboardTexture,
  makeStoreSignTexture,
  makeHighwaySignTexture,
  makeRoadSignTexture,
  makeCrashTargetTexture,
  makeStudyRugTexture,
  makeStudyChartTexture,
  makeGrassTexture,
} from './ep1_textures.js';

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = recv;
  parent.add(m);
  return m;
}

export function makeVolumetricCone(rTop, rBot, height, hexColor, opacity = 0.25) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, 28, 1, true);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      uniform vec3 uColor; uniform float uOpacity;
      void main() {
        float vert = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.35);
        gl_FragColor = vec4(uColor, vert * edge * uOpacity);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/** Gradient Sky Dome with clouds, sun/moon glow, and night stars (eliminates flat void backgrounds). */
export function buildSkyDome(scene) {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x3a6fa8) },
    uMidColor: { value: new THREE.Color(0x88bfe8) },
    uHorizonColor: { value: new THREE.Color(0xe8f3fa) },
    uSunDir: { value: new THREE.Vector3(-0.2, 0.25, -1.0).normalize() },
    uSunColor: { value: new THREE.Color(0xffe1a0) },
    uSunGlow: { value: 0.65 },
    uCloudOpacity: { value: 0.45 },
    uStars: { value: 0.0 },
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
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunGlow;
      uniform float uCloudOpacity;
      uniform float uStars;
      uniform float uTime;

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

        // Soft drifting clouds
        if (uCloudOpacity > 0.01 && d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.18) * 1.3 + vec2(uTime * 0.015, uTime * 0.006);
          float cl = smoothstep(0.48, 0.78, fbm(uv));
          vec3 cloudCol = mix(uHorizonColor, vec3(1.0), 0.55);
          col = mix(col, cloudCol, cl * uCloudOpacity * smoothstep(0.02, 0.22, h));
        }

        // Subtle night stars
        if (uStars > 0.01 && d.y > 0.06) {
          vec2 suv = floor(d.xz / (d.y + 0.2) * 140.0);
          float st = step(0.992, hash(suv));
          col += vec3(0.85, 0.92, 1.0) * st * uStars * smoothstep(0.06, 0.35, d.y);
        }

        // Sun/Moon atmospheric glow
        float sd = max(0.0, dot(d, normalize(uSunDir)));
        col += uSunColor * pow(sd, 10.0) * uSunGlow * 0.65;
        col += uSunColor * pow(sd, 120.0) * uSunGlow * 1.15;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 24), mat);
  scene.add(dome);
  return { dome, uniforms };
}

/** Stylized tree prop (tapered painted trunk + multi-sphere beveled foliage). */
function buildTree(woodMat, leafMat, scale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 1.6, 10), woodMat);
  trunk.position.y = 0.8; trunk.castShadow = true; trunk.receiveShadow = true; g.add(trunk);

  const puffs = [
    [0, 2.05, 0, 0.82],
    [-0.45, 1.75, 0.22, 0.56],
    [0.48, 1.82, -0.18, 0.58],
    [0.08, 2.55, 0.12, 0.54],
  ];
  for (const [px, py, pz, r] of puffs) {
    const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), leafMat);
    lf.position.set(px, py, pz);
    lf.castShadow = true; lf.receiveShadow = true;
    g.add(lf);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Sculpted Beveled 3D Sedan Car with clean curved body, honeycomb grille, 5-spoke wheels, and headlights. */
export function buildSculptedCar(baseHex, hiHex, darkHex, seed = 4001) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paintMat = new THREE.MeshStandardMaterial({
    map: makeCarPaintTexture(baseHex, hiHex, darkHex, seed),
    roughness: 0.25,
    metalness: 0.22,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.55, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.18, metalness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x7cb6e8,
    roughness: 0.08,
    metalness: 0.45,
    emissive: 0x162b42,
    emissiveIntensity: 0.35,
  });

  // Lower beveled chassis body (extruded cleanly without side-seam artifacts)
  const lowerSh = new THREE.Shape();
  lowerSh.moveTo(-1.84, 0.26);
  lowerSh.lineTo(-1.86, 0.66);
  lowerSh.lineTo(-1.72, 0.76);
  lowerSh.lineTo(1.74, 0.74);
  lowerSh.lineTo(1.88, 0.56);
  lowerSh.lineTo(1.86, 0.26);
  lowerSh.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerSh, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  lowerGeo.translate(0, 0, -0.78);
  lowerGeo.rotateY(-Math.PI / 2);
  addMesh(body, lowerGeo, paintMat, 0, 0, 0);

  // Upper sculpted cabin greenhouse
  const cabSh = new THREE.Shape();
  cabSh.moveTo(-1.05, 0.74);
  cabSh.lineTo(-0.58, 1.24);
  cabSh.lineTo(0.42, 1.26);
  cabSh.lineTo(0.95, 0.74);
  cabSh.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabSh, {
    depth: 1.34,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  cabGeo.translate(0, 0, -0.67);
  cabGeo.rotateY(-Math.PI / 2);
  addMesh(body, cabGeo, paintMat, 0, 0, 0);

  // Clean inset cabin side windows + sloped windshield/rear glass
  addMesh(body, new THREE.BoxGeometry(1.48, 0.34, 1.18), glassMat, 0, 1.00, -0.08, 0, 0, 0, false, false);
  addMesh(body, new THREE.BoxGeometry(1.24, 0.38, 0.06), glassMat, 0, 1.00, 0.68, -0.78, 0, 0, false, false);
  addMesh(body, new THREE.BoxGeometry(1.24, 0.38, 0.06), glassMat, 0, 1.00, -0.82, 0.78, 0, 0, false, false);

  // Front & rear bumpers + honeycomb grille + license plate
  addMesh(body, new THREE.BoxGeometry(1.76, 0.16, 0.16), trimMat, 0, 0.30, 1.88);
  addMesh(body, new THREE.BoxGeometry(1.76, 0.16, 0.16), trimMat, 0, 0.30, -1.86);
  addMesh(body, new THREE.BoxGeometry(0.96, 0.18, 0.06), trimMat, 0, 0.48, 1.90);
  addMesh(body, new THREE.BoxGeometry(1.02, 0.22, 0.04), chromeMat, 0, 0.48, 1.88);

  // Side mirrors & door handles
  for (const sx of [-0.90, 0.90]) {
    addMesh(body, new THREE.BoxGeometry(0.16, 0.11, 0.18), paintMat, sx, 0.84, 0.56);
    addMesh(body, new THREE.BoxGeometry(0.05, 0.05, 0.18), chromeMat, sx * 0.96, 0.68, 0.12);
  }

  // Glowing headlights & taillights
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe49e, emissiveIntensity: 3.0 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xff4433, emissive: 0xff2211, emissiveIntensity: 2.8 });
  for (const sx of [-0.60, 0.60]) {
    addMesh(body, new THREE.BoxGeometry(0.28, 0.13, 0.08), hlMat, sx, 0.56, 1.88, 0, 0, 0, false, false);
    addMesh(body, new THREE.BoxGeometry(0.32, 0.14, 0.08), tlMat, sx, 0.60, -1.86, 0, 0, 0, false, false);
  }

  // 4 Detailed Rotating Wheels (tire + 5-spoke alloy rim + brake rotor)
  const wheels = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x191b1f, roughness: 0.82 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x8f9aa8, roughness: 0.35, metalness: 0.78 });
  for (const wx of [-0.82, 0.82]) {
    for (const wz of [-1.14, 1.14]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.34, wz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 24), tireMat);
      tire.rotation.z = Math.PI / 2; tire.castShadow = true; wg.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.23, 18), chromeMat);
      rim.rotation.z = Math.PI / 2; wg.add(rim);
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 16), rotorMat);
      rotor.rotation.z = Math.PI / 2; wg.add(rotor);
      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.045, 0.36), trimMat);
        spoke.rotation.x = (s / 5) * Math.PI;
        wg.add(spoke);
      }
      root.add(wg);
      wheels.push(wg);
    }
  }

  return { root, body, wheels, tlMat, hlMat };
}

/** Build detailed Steering Wheel with Chrome Bolt Ring + Machined Spike OR Airbag Pad. */
export function buildSteeringWheel(steelMat, dashMat, cushionMat) {
  const wheelGroup = new THREE.Group();
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.42, metalness: 0.15 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9e4f0, roughness: 0.16, metalness: 0.90 });

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.046, 16, 36), gripMat);
  rim.castShadow = true; wheelGroup.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.145, 0.10, 24), dashMat);
  hub.rotation.x = Math.PI / 2; wheelGroup.add(hub);

  for (const ang of [Math.PI, 0.42, -0.42]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.032), chromeMat);
    sp.rotation.z = ang;
    sp.position.set(-Math.sin(ang) * 0.18, Math.cos(ang) * 0.18, -0.01);
    wheelGroup.add(sp);
  }

  // Chrome 6-bolt mounting ring
  const boltGroup = new THREE.Group();
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.04, 24), chromeMat);
  flange.rotation.x = Math.PI / 2; flange.position.z = 0.055; boltGroup.add(flange);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.03, 6), steelMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(Math.cos(a) * 0.082, Math.sin(a) * 0.082, 0.075);
    boltGroup.add(bolt);
  }
  const spikeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.07, 20), steelMat);
  spikeBase.rotation.x = Math.PI / 2; spikeBase.position.z = 0.095; boltGroup.add(spikeBase);
  const razorSpike = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.54, 24), new THREE.MeshStandardMaterial({
    color: 0xe6eef8, roughness: 0.14, metalness: 0.92, emissive: 0x3b2e1c, emissiveIntensity: 0.45,
  }));
  razorSpike.rotation.x = Math.PI / 2; razorSpike.position.z = 0.37; razorSpike.castShadow = true;
  boltGroup.add(razorSpike);
  wheelGroup.add(boltGroup);

  // Stitched Airbag Pad (replaces spike in Shot 5)
  const airbagGroup = new THREE.Group();
  const bagMain = new THREE.Mesh(new THREE.SphereGeometry(0.21, 22, 16), cushionMat);
  bagMain.scale.set(1.05, 0.88, 0.46); bagMain.position.set(0, 0.01, 0.11);
  airbagGroup.add(bagMain);
  const padEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 18), chromeMat);
  padEmblem.rotation.x = Math.PI / 2; padEmblem.position.set(0, 0.01, 0.21);
  airbagGroup.add(padEmblem);
  wheelGroup.add(airbagGroup);

  return { wheelGroup, boltGroup, airbagGroup };
}

export function buildAllEp1Worlds(scene, makeStickRig, drawStickmanPose) {
  const leather = makeStitchedLeatherTextures();
  const seatFab = makeWovenFabricTexture('#37404e', '#4c586b');
  const roadTex = makeRoadTextures(1, 5);
  const swTex = makeSidewalkTextures(2, 10);
  const brickA = makeFacadeBrickTexture(['#8e4838', '#7d3e30', '#9c5442', '#703528'], '#4e3c33', 2, 3, 3011);
  const brickB = makeFacadeBrickTexture(['#4b6178', '#3e5266', '#59728c', '#354659'], '#2b333d', 2, 3, 3012);
  const brickC = makeFacadeBrickTexture(['#a88762', '#947553', '#b59670', '#826647'], '#5c4d3e', 2, 3, 3013);
  const wood = makeWoodTexture('#6b4327', '#422613', '#99673f', 1, 1, 5011);
  const darkWood = makeWoodTexture('#402717', '#25150b', '#5e3c25', 1, 1, 5012);

  const dashMat = new THREE.MeshStandardMaterial({ map: leather.map, bumpMap: leather.bumpMap, bumpScale: 0.018, roughness: 0.55 });
  const seatMat = new THREE.MeshStandardMaterial({ map: seatFab, roughness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xaab6c4, roughness: 0.22, metalness: 0.82 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2a303a, roughness: 0.45, metalness: 0.55 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xebe5d8, roughness: 0.78 });
  const woodMat = new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bumpMap, bumpScale: 0.02, roughness: 0.58 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkWood.map, bumpMap: darkWood.bumpMap, bumpScale: 0.02, roughness: 0.62 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x437a46, roughness: 0.78 });

  // ==========================================================
  // A. COCKPIT INTERIOR + MOVING HIGHWAY EXTERIOR (Shots 1, 5, 9b)
  // ==========================================================
  const gCockpit = new THREE.Group(); scene.add(gCockpit);

  // Car floor, sculpted stitched dash, hood, roof liner, A-pillars, side door panel
  addMesh(gCockpit, new THREE.BoxGeometry(4.2, 0.2, 5.2), darkMetalMat, 0, -0.1, 0.2, 0, 0, 0, false, true);
  // Sculpted car hood visible out the windshield
  const hoodMat = new THREE.MeshStandardMaterial({ map: makeCarPaintTexture('#c94d38', '#e6715c', '#8a2b1c', 4020), roughness: 0.24, metalness: 0.28 });
  addMesh(gCockpit, new THREE.BoxGeometry(3.4, 0.22, 2.5), hoodMat, 0, 0.92, -2.05, 0.07, 0, 0);
  // Beveled stitched dashboard tiers
  addMesh(gCockpit, new THREE.BoxGeometry(3.65, 0.78, 1.05), dashMat, 0, 0.62, -0.78);
  addMesh(gCockpit, new THREE.BoxGeometry(3.65, 0.16, 0.95), dashMat, 0, 1.04, -0.75, 0.06, 0, 0);
  // Center console tunnel + armrest + gear shifter + cupholder & takeaway coffee cup
  addMesh(gCockpit, new THREE.BoxGeometry(0.68, 0.56, 2.35), dashMat, -0.78, 0.34, 0.35);
  addMesh(gCockpit, new THREE.BoxGeometry(0.64, 0.12, 0.95), seatMat, -0.78, 0.68, 0.95);
  addMesh(gCockpit, new THREE.CylinderGeometry(0.11, 0.16, 0.14, 16), darkMetalMat, -0.78, 0.69, 0.05);
  addMesh(gCockpit, new THREE.CylinderGeometry(0.025, 0.025, 0.28, 12), steelMat, -0.78, 0.84, 0.05, -0.15, 0, 0);
  addMesh(gCockpit, new THREE.SphereGeometry(0.075, 16, 14), darkMetalMat, -0.78, 0.98, 0.01);
  addMesh(gCockpit, new THREE.CylinderGeometry(0.11, 0.10, 0.06, 18), darkMetalMat, -0.78, 0.64, 0.36);
  addMesh(gCockpit, new THREE.CylinderGeometry(0.085, 0.065, 0.22, 16), new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.7 }), -0.78, 0.75, 0.36);
  addMesh(gCockpit, new THREE.CylinderGeometry(0.092, 0.092, 0.03, 16), new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.5 }), -0.78, 0.87, 0.36);
  // Slatted AC air vents + red glowing hazard triangle switch
  for (const vx of [-0.62, 0.68, 1.32]) {
    addMesh(gCockpit, new THREE.BoxGeometry(0.32, 0.16, 0.06), darkMetalMat, vx, 0.96, -0.27);
    for (let sl = -0.04; sl <= 0.04; sl += 0.04) {
      addMesh(gCockpit, new THREE.BoxGeometry(0.26, 0.015, 0.07), steelMat, vx, 0.96 + sl, -0.26);
    }
  }
  addMesh(gCockpit, new THREE.BoxGeometry(0.11, 0.08, 0.05), new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xd92418, emissiveIntensity: 1.8 }), -0.78, 0.96, -0.26, 0, 0, 0, false, false);

  // Instrument cluster cowling hood + glowing OLED gauge screen
  addMesh(gCockpit, new THREE.BoxGeometry(1.18, 0.34, 0.52), dashMat, -0.08, 1.18, -0.68);
  const clusterSlowTex = makeDigitalClusterTexture(24, 0.32, 'D', true, false);
  const clusterFastTex = makeDigitalClusterTexture(94, 0.88, 'D', false, false);
  const clusterCrawlTex = makeDigitalClusterTexture(2, 0.14, 'D', true, true);
  const clusterMat = new THREE.MeshStandardMaterial({
    map: clusterSlowTex,
    emissiveMap: clusterSlowTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const clusterScreen = addMesh(gCockpit, new THREE.PlaneGeometry(0.98, 0.30), clusterMat, -0.08, 1.16, -0.41, -0.12, 0, 0, false, false);

  // Center infotainment screen + air vents on left side of dash
  const navTex = makeBlueprintScreenTexture();
  addMesh(gCockpit, new THREE.BoxGeometry(0.75, 0.48, 0.08), darkMetalMat, -1.05, 1.08, -0.58, 0, 0.22, 0);
  addMesh(gCockpit, new THREE.PlaneGeometry(0.66, 0.39), new THREE.MeshStandardMaterial({
    map: navTex, emissiveMap: navTex, emissive: 0x7be0ff, emissiveIntensity: 0.95,
  }), -1.04, 1.08, -0.53, 0, 0.22, 0, false, false);

  // Sculpted A-Pillars + Headliner + Sun Visors + Driver Door Panel + Rearview Mirror
  for (const sx of [-1.72, 1.72]) {
    addMesh(gCockpit, new THREE.BoxGeometry(0.18, 2.35, 0.22), dashMat, sx, 1.88, -0.92, 0.30, 0, 0);
    addMesh(gCockpit, new THREE.BoxGeometry(0.18, 2.15, 0.26), dashMat, sx, 1.85, 1.75);
    addMesh(gCockpit, new THREE.BoxGeometry(0.24, 0.95, 3.8), dashMat, sx * 1.02, 0.55, 0.55);
  }
  addMesh(gCockpit, new THREE.BoxGeometry(0.18, 0.14, 1.45), seatMat, 1.56, 0.94, 0.65);
  addMesh(gCockpit, new THREE.BoxGeometry(0.06, 0.06, 0.22), steelMat, 1.58, 1.12, 0.35);
  addMesh(gCockpit, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 18), darkMetalMat, 1.58, 0.52, 0.22, 0, 0, Math.PI / 2);
  addMesh(gCockpit, new THREE.BoxGeometry(3.6, 0.18, 3.6), dashMat, 0, 2.88, 0.65);
  addMesh(gCockpit, new THREE.BoxGeometry(1.15, 0.32, 0.06), seatMat, -0.78, 2.72, -0.82, 0.35, 0, 0);
  addMesh(gCockpit, new THREE.BoxGeometry(1.15, 0.32, 0.06), seatMat, 0.78, 2.72, -0.82, 0.35, 0, 0);
  // Rear cabin bulkhead, speaker shelf & soft tinted rear window
  addMesh(gCockpit, new THREE.BoxGeometry(3.55, 1.15, 0.22), dashMat, 0, 0.62, 2.35);
  addMesh(gCockpit, new THREE.BoxGeometry(3.45, 0.14, 0.72), seatMat, 0, 1.24, 2.08);
  addMesh(gCockpit, new THREE.PlaneGeometry(3.35, 1.55), new THREE.MeshStandardMaterial({
    color: 0x3b4d63, transparent: true, opacity: 0.24, roughness: 0.2,
  }), 0, 2.02, 2.35, 0, Math.PI, 0, false, false);
  // Rearview mirror + dangling air freshener charm
  addMesh(gCockpit, new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8), darkMetalMat, -0.35, 2.68, -0.58, 0.2, 0, 0);
  addMesh(gCockpit, new THREE.BoxGeometry(0.56, 0.16, 0.06), darkMetalMat, -0.35, 2.52, -0.54, 0.08, 0.12, 0);
  addMesh(gCockpit, new THREE.ConeGeometry(0.075, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0x3d9956, roughness: 0.8 }), -0.35, 2.32, -0.52);

  // Tinted translucent windshield glass + wiper blades
  const wsGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(3.35, 1.95),
    new THREE.MeshStandardMaterial({ color: 0xc2e4ff, transparent: true, opacity: 0.09, roughness: 0.06, metalness: 0.65, depthWrite: false })
  );
  wsGlass.position.set(0, 1.85, -1.02); wsGlass.rotation.x = -0.32; gCockpit.add(wsGlass);
  addMesh(gCockpit, new THREE.BoxGeometry(1.15, 0.04, 0.04), darkMetalMat, -0.55, 1.06, -1.28, 0, 0, 0.08);
  addMesh(gCockpit, new THREE.BoxGeometry(1.15, 0.04, 0.04), darkMetalMat, 0.65, 1.06, -1.28, 0, 0, 0.06);

  // 3D Rounded Woven Driver Seat + Side Bolsters + Rounded Headrest behind stickman driver
  const seatGrp = new THREE.Group();
  seatGrp.position.set(0.18, 0.0, 1.25);
  addMesh(seatGrp, new THREE.BoxGeometry(1.06, 0.24, 0.92), seatMat, 0, 0.56, -0.24);
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.48, 0.62); backShape.lineTo(-0.44, 1.72);
  backShape.quadraticCurveTo(0, 1.86, 0.44, 1.72); backShape.lineTo(0.48, 0.62);
  backShape.closePath();
  const backGeo = new THREE.ExtrudeGeometry(backShape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 });
  addMesh(seatGrp, backGeo, seatMat, 0, 0, 0.14, -0.10, 0, 0);
  for (const bx of [-0.46, 0.46]) {
    addMesh(seatGrp, new THREE.BoxGeometry(0.14, 0.92, 0.24), dashMat, bx, 1.16, 0.08, -0.10, 0, 0);
  }
  const headRest = addMesh(seatGrp, new THREE.CapsuleGeometry(0.18, 0.18, 8, 16), seatMat, 0, 1.94, 0.16, 0, 0, Math.PI / 2);
  headRest.scale.set(0.88, 1.15, 0.62);
  gCockpit.add(seatGrp);

  const steering = buildSteeringWheel(steelMat, dashMat, cushionMat);
  steering.wheelGroup.position.set(-0.08, 1.06, 0.04);
  steering.wheelGroup.rotation.x = -0.24;
  addMesh(gCockpit, new THREE.CylinderGeometry(0.08, 0.10, 0.65, 16), darkMetalMat, -0.08, 0.98, -0.28, Math.PI / 2 - 0.24, 0, 0);
  addMesh(gCockpit, new THREE.BoxGeometry(0.32, 0.035, 0.035), darkMetalMat, -0.26, 1.05, -0.12, 0, 0, -0.18);
  addMesh(gCockpit, new THREE.BoxGeometry(0.32, 0.035, 0.035), darkMetalMat, 0.10, 1.05, -0.12, 0, 0, 0.18);
  gCockpit.add(steering.wheelGroup);

  const driverRig = makeStickRig(drawStickmanPose);
  driverRig.mesh.scale.set(0.84, 0.84, 0.84);
  driverRig.mesh.position.set(0.18, 1.16, 0.94);
  gCockpit.add(driverRig.mesh);

  // Moving exterior highway world spanning behind AND ahead of car (visible through rear & side windows!)
  const extRoadTex = makeRoadTextures(1, 10);
  const extRoadMat = new THREE.MeshStandardMaterial({ map: extRoadTex.map, roughnessMap: extRoadTex.roughnessMap, roughness: 1.0 });
  addMesh(gCockpit, new THREE.PlaneGeometry(14, 220), extRoadMat, 0, 0.0, 15, -Math.PI / 2, 0, 0, false, true);
  const grassMat = new THREE.MeshStandardMaterial({ map: makeGrassTexture(16, 22), roughness: 0.92 });
  addMesh(gCockpit, new THREE.PlaneGeometry(200, 220), grassMat, 0, -0.05, 15, -Math.PI / 2, 0, 0, false, true);
  for (const gx of [-6.8, 6.8]) {
    addMesh(gCockpit, new THREE.BoxGeometry(0.18, 0.34, 210), steelMat, gx, 0.72, 15);
  }
  const distSkyMat = new THREE.MeshStandardMaterial({ color: 0x2d3a4e, roughness: 0.92 });
  for (let i = -8; i <= 8; i++) {
    const th = 12 + Math.abs(Math.sin(i * 2.3)) * 18;
    addMesh(gCockpit, new THREE.BoxGeometry(7.5, th, 7.5), distSkyMat, i * 9.5, th * 0.5, 92 + (Math.abs(i) % 2) * 8, 0, 0, 0, false, false);
  }
  const hwSignTex = makeHighwaySignTexture('EXIT 42  DOWNTOWN', '2 MILES  ↗');
  const roadsideItems = [];
  const bldgMatA = new THREE.MeshStandardMaterial({ map: brickA.map, roughness: 0.82 });
  const bldgMatB = new THREE.MeshStandardMaterial({ map: brickB.map, roughness: 0.82 });
  for (let i = 0; i < 14; i++) {
    const grp = new THREE.Group();
    const side = i % 2 === 0 ? -1 : 1;
    addMesh(grp, new THREE.BoxGeometry(0.14, 0.88, 0.14), darkMetalMat, -6.9, 0.44, 0);
    addMesh(grp, new THREE.BoxGeometry(0.14, 0.88, 0.14), darkMetalMat, 6.9, 0.44, 0);
    addMesh(grp, new THREE.BoxGeometry(0.12, 0.24, 0.08), new THREE.MeshStandardMaterial({ color: 0xff8a2b, emissive: 0xff5a12, emissiveIntensity: 0.8 }), side * 6.75, 0.76, 0, 0, 0, 0, false, false);

    const tr = buildTree(darkWoodMat, leafMat, 1.35);
    tr.position.set(side * 9.4, 0, 0);
    grp.add(tr);

    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.6, 10), darkMetalMat);
    lp.position.set(side * 7.4, 2.8, 2.5); grp.add(lp);
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.10, 0.10), darkMetalMat);
    lArm.position.set(side * 6.9, 5.5, 2.5); grp.add(lArm);
    const lHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshStandardMaterial({ color: 0xffe4aa, emissive: 0xffb347, emissiveIntensity: 2.8 }));
    lHead.position.set(side * 6.4, 5.35, 2.5); grp.add(lHead);

    const bh = 8 + (i % 3) * 4.0;
    const bld = new THREE.Mesh(new THREE.BoxGeometry(6.5, bh, 7.5), i % 2 === 0 ? bldgMatA : bldgMatB);
    bld.position.set(side * 15.8, bh * 0.5, 0); grp.add(bld);
    for (let wy = 2.4; wy < bh - 1.5; wy += 2.2) {
      addMesh(grp, new THREE.BoxGeometry(0.16, 1.0, 1.4), new THREE.MeshStandardMaterial({ color: 0xffdf9a, emissive: 0xffb347, emissiveIntensity: 0.55 }), side * 12.5, wy, -1.6, 0, 0, 0, false, false);
      addMesh(grp, new THREE.BoxGeometry(0.16, 1.0, 1.4), new THREE.MeshStandardMaterial({ color: 0x456b8f, roughness: 0.2 }), side * 12.5, wy, 1.6, 0, 0, 0, false, false);
    }

    if (i % 5 === 2) {
      addMesh(grp, new THREE.CylinderGeometry(0.14, 0.16, 7.0, 10), steelMat, -7.2, 3.5, 0);
      addMesh(grp, new THREE.CylinderGeometry(0.14, 0.16, 7.0, 10), steelMat, 7.2, 3.5, 0);
      addMesh(grp, new THREE.BoxGeometry(14.8, 0.25, 0.25), steelMat, 0, 6.7, 0);
      addMesh(grp, new THREE.BoxGeometry(6.8, 2.25, 0.16), new THREE.MeshStandardMaterial({ map: hwSignTex, roughness: 0.45 }), 0, 6.1, 0.15);
    }

    grp.position.z = -18 + i * 9.0;
    gCockpit.add(grp);
    roadsideItems.push(grp);
  }

  // ==========================================================
  // B. PAINTED-3D CITY INTERSECTION & PLAZA (Shots 2, 4, 6b, 8, 9a)
  // ==========================================================
  const gStreet = new THREE.Group(); scene.add(gStreet);
  const asphalt = addMesh(
    gStreet,
    new THREE.PlaneGeometry(16, 120),
    new THREE.MeshStandardMaterial({ map: roadTex.map, roughnessMap: roadTex.roughnessMap, bumpMap: roadTex.bumpMap, bumpScale: 0.025, roughness: 1.0, metalness: 0.12 }),
    0, 0, -28, -Math.PI / 2, 0, 0, false, true
  );

  // Crosswalk stripes + stop line
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xede6d3, roughness: 0.72 });
  for (let sx = -3.0; sx <= 3.0; sx += 1.05) {
    addMesh(gStreet, new THREE.BoxGeometry(0.56, 0.025, 2.4), stripeMat, sx, 0.012, 1.4, 0, 0, 0, false, true);
  }
  addMesh(gStreet, new THREE.BoxGeometry(7.2, 0.025, 0.35), stripeMat, 0, 0.012, -0.6, 0, 0, 0, false, true);

  // Raised sidewalks with beveled curbs
  const swMat = new THREE.MeshStandardMaterial({ map: swTex, roughness: 0.78 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x9e958b, roughness: 0.75 });
  for (const sx of [-1, 1]) {
    addMesh(gStreet, new THREE.BoxGeometry(12, 0.22, 110), swMat, sx * 10.2, 0.11, -24, 0, 0, 0, false, true);
    addMesh(gStreet, new THREE.BoxGeometry(0.32, 0.26, 110), curbMat, sx * 4.35, 0.13, -24, 0, 0, 0, true, true);
  }

  // Detailed Multi-Story City Buildings (recessed windows, awnings, neon signs, flower boxes, AC units, rooftop water tower!)
  const cityWinGlowMat = new THREE.MeshStandardMaterial({ color: 0xffe4ad, emissive: 0xffb94d, emissiveIntensity: 1.4, roughness: 0.2 });
  const cityWinDayMat = new THREE.MeshStandardMaterial({ color: 0x456b8f, roughness: 0.12, metalness: 0.55, emissive: 0x182b3e, emissiveIntensity: 0.45 });
  const awningRedMat = new THREE.MeshStandardMaterial({ color: 0xb83b2e, roughness: 0.75 });
  const awningTealMat = new THREE.MeshStandardMaterial({ color: 0x2a6f7a, roughness: 0.75 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xb3a89a, roughness: 0.78 });
  const signCafeMat = new THREE.MeshStandardMaterial({ map: makeStoreSignTexture('CAFE', '#1b2636', '#ffd269', '#ff7b4a'), emissive: 0xffb347, emissiveIntensity: 0.35 });
  const signAutoMat = new THREE.MeshStandardMaterial({ map: makeStoreSignTexture('24H AUTO', '#1d1f2e', '#74e8ff', '#45b6ff'), emissive: 0x52c4ff, emissiveIntensity: 0.35 });
  const signMartMat = new THREE.MeshStandardMaterial({ map: makeStoreSignTexture('MARKET', '#213022', '#a8ff7a', '#ffcf48'), emissive: 0x7be05a, emissiveIntensity: 0.35 });
  const storeSigns = [signCafeMat, signAutoMat, signMartMat];
  const buildingWinMeshes = [];

  function buildCityBuilding(w, h, d, brickPair, awningMat, seedOffset = 0) {
    const bg = new THREE.Group();
    const wMat = new THREE.MeshStandardMaterial({ map: brickPair.map, bumpMap: brickPair.bumpMap, bumpScale: 0.035, roughness: 0.82 });
    addMesh(bg, new THREE.BoxGeometry(w, h, d), wMat, 0, h * 0.5, 0);
    addMesh(bg, new THREE.BoxGeometry(w + 0.25, 0.7, d + 0.25), stoneTrimMat, 0, 0.35, 0);
    addMesh(bg, new THREE.BoxGeometry(w + 0.42, 0.45, d + 0.42), stoneTrimMat, 0, h - 0.15, 0);
    addMesh(bg, new THREE.BoxGeometry(1.4, 0.8, 1.4), darkMetalMat, -0.6, h + 0.4, 0.8);
    addMesh(bg, new THREE.BoxGeometry(0.9, 1.5, 0.9), wMat, 1.1, h + 0.75, -1.8);
    if (seedOffset % 2 === 0) {
      addMesh(bg, new THREE.CylinderGeometry(0.75, 0.82, 1.5, 14), woodMat, 0.4, h + 1.65, 1.6);
      addMesh(bg, new THREE.ConeGeometry(0.88, 0.65, 14), darkMetalMat, 0.4, h + 2.7, 1.6);
      for (const lx of [-0.45, 0.45]) for (const lz of [-0.45, 0.45]) {
        addMesh(bg, new THREE.BoxGeometry(0.10, 0.95, 0.10), darkMetalMat, 0.4 + lx, h + 0.48, 1.6 + lz);
      }
    }

    const faceX = w * 0.5 + 0.04;
    addMesh(bg, new THREE.BoxGeometry(0.95, 0.45, d * 0.72), awningMat, faceX + 0.35, 2.95, 0, 0, 0, -0.35);
    addMesh(bg, new THREE.BoxGeometry(0.12, 0.85, 2.6), storeSigns[seedOffset % storeSigns.length], faceX + 0.10, 3.62, 0);
    const shopWin = addMesh(bg, new THREE.BoxGeometry(0.08, 1.9, d * 0.46), cityWinGlowMat, faceX, 1.65, -0.8, 0, 0, 0, false, false);
    buildingWinMeshes.push({ mesh: shopWin, lit: true });
    addMesh(bg, new THREE.BoxGeometry(0.12, 2.2, 1.15), darkWoodMat, faceX + 0.02, 1.35, d * 0.25);
    addMesh(bg, new THREE.BoxGeometry(0.16, 0.24, 0.06), steelMat, faceX + 0.08, 1.25, d * 0.20);

    const floors = Math.floor((h - 3.6) / 2.6);
    for (let fl = 0; fl < floors; fl++) {
      const wy = 4.7 + fl * 2.6;
      for (const wz of [-d * 0.26, 0, d * 0.26]) {
        addMesh(bg, new THREE.BoxGeometry(0.14, 1.38, 1.06), stoneTrimMat, faceX, wy, wz);
        addMesh(bg, new THREE.BoxGeometry(0.24, 0.10, 1.20), stoneTrimMat, faceX + 0.06, wy - 0.72, wz);
        const lit = ((fl + Math.round(wz) + seedOffset) % 3) === 0;
        const pane = addMesh(bg, new THREE.BoxGeometry(0.08, 1.18, 0.86), lit ? cityWinGlowMat : cityWinDayMat, faceX + 0.04, wy, wz, 0, 0, 0, false, false);
        buildingWinMeshes.push({ mesh: pane, lit });
        if (fl === 0 && wz === 0) {
          addMesh(bg, new THREE.BoxGeometry(0.28, 0.24, 0.92), woodMat, faceX + 0.16, wy - 0.60, wz);
          addMesh(bg, new THREE.BoxGeometry(0.22, 0.16, 0.80), leafMat, faceX + 0.18, wy - 0.44, wz);
        } else if (fl === 1 && wz < 0) {
          addMesh(bg, new THREE.BoxGeometry(0.45, 0.36, 0.56), darkMetalMat, faceX + 0.24, wy - 0.35, wz);
        }
      }
      if (fl === 1 && seedOffset % 2 === 1) {
        addMesh(bg, new THREE.BoxGeometry(0.75, 0.08, d * 0.56), darkMetalMat, faceX + 0.36, wy - 0.85, 0);
        addMesh(bg, new THREE.BoxGeometry(0.06, 0.55, d * 0.56), darkMetalMat, faceX + 0.72, wy - 0.55, 0);
      }
    }
    return bg;
  }

  for (let i = 0; i < 6; i++) {
    const zPos = 4 - i * 10.5;
    const hL = 12 + (i % 3) * 3.5;
    const bL = buildCityBuilding(6.2, hL, 8.6, i % 2 === 0 ? brickA : brickC, i % 2 === 0 ? awningRedMat : awningTealMat, i);
    bL.position.set(-9.6, 0.22, zPos);
    gStreet.add(bL);

    const hR = 11 + ((i + 1) % 3) * 4.0;
    const bR = buildCityBuilding(6.2, hR, 8.6, i % 2 === 0 ? brickB : brickA, i % 2 === 0 ? awningTealMat : awningRedMat, i + 2);
    bR.rotation.y = Math.PI;
    bR.position.set(9.6, 0.22, zPos);
    gStreet.add(bR);
  }

  // Mid-distance Stone Archway & Clock Tower + Skyline Silhouettes
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4c5460, roughness: 0.88 });
  addMesh(gStreet, new THREE.BoxGeometry(5.8, 12.0, 4.2), stoneMat, -7.2, 6.0, -56);
  addMesh(gStreet, new THREE.BoxGeometry(5.8, 12.0, 4.2), stoneMat, 7.2, 6.0, -56);
  addMesh(gStreet, new THREE.BoxGeometry(20.0, 3.2, 4.0), stoneMat, 0, 10.4, -56);
  const clockTowerMat = new THREE.MeshStandardMaterial({ map: brickA.map, roughness: 0.85 });
  addMesh(gStreet, new THREE.BoxGeometry(4.6, 21.0, 4.6), clockTowerMat, -7.2, 10.5, -56);
  addMesh(gStreet, new THREE.ConeGeometry(3.4, 4.2, 4), darkMetalMat, -7.2, 23.1, -56, 0, Math.PI / 4, 0);
  const clockFaceMat = new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffcf70, emissiveIntensity: 1.6 });
  addMesh(gStreet, new THREE.CylinderGeometry(1.15, 1.15, 0.16, 24), clockFaceMat, -7.2, 17.5, -53.65, Math.PI / 2, 0, 0, false, false);

  const skyTowerMat = new THREE.MeshStandardMaterial({ color: 0x364457, roughness: 0.9 });
  for (let i = -4; i <= 4; i++) {
    const th = 16 + Math.abs(Math.sin(i * 1.9)) * 18;
    addMesh(gStreet, new THREE.BoxGeometry(5.5, th, 5.5), skyTowerMat, i * 6.5, th * 0.5, -76 - (Math.abs(i) % 2) * 8, 0, 0, 0, false, false);
  }

  // Street Trees, Park Benches, Trash Bins, Mailbox, Manhole Covers, Traffic Lights & Streetlamps!
  for (const tz of [2.8, -8.5, -20.0]) {
    const tL = buildTree(darkWoodMat, leafMat, 0.95); tL.position.set(-5.4, 0.22, tz); gStreet.add(tL);
    const tR = buildTree(darkWoodMat, leafMat, 0.95); tR.position.set(5.4, 0.22, tz - 3.5); gStreet.add(tR);
    addMesh(gStreet, new THREE.BoxGeometry(0.55, 0.08, 1.45), woodMat, -5.8, 0.62, tz - 2.6);
    addMesh(gStreet, new THREE.BoxGeometry(0.08, 0.42, 1.45), woodMat, -6.04, 0.85, tz - 2.6, 0, 0, -0.15);
    addMesh(gStreet, new THREE.BoxGeometry(0.45, 0.36, 0.10), darkMetalMat, -5.8, 0.40, tz - 3.2);
    addMesh(gStreet, new THREE.BoxGeometry(0.45, 0.36, 0.10), darkMetalMat, -5.8, 0.40, tz - 2.0);
  }
  const hydMat = new THREE.MeshStandardMaterial({ color: 0xc9382a, roughness: 0.4 });
  addMesh(gStreet, new THREE.CylinderGeometry(0.14, 0.17, 0.65, 12), hydMat, -4.8, 0.54, 3.2);
  addMesh(gStreet, new THREE.SphereGeometry(0.15, 12, 10), hydMat, -4.8, 0.86, 3.2);
  addMesh(gStreet, new THREE.CylinderGeometry(0.24, 0.22, 0.82, 14), darkMetalMat, 4.9, 0.63, 2.2);
  addMesh(gStreet, new THREE.BoxGeometry(0.52, 0.95, 0.52), new THREE.MeshStandardMaterial({ color: 0x2a5c96, roughness: 0.42 }), 5.4, 0.70, -3.2);
  for (const mz of [0.2, -11.0, -23.0]) {
    addMesh(gStreet, new THREE.CylinderGeometry(0.46, 0.46, 0.02, 18), darkMetalMat, 0.35, 0.012, mz, 0, 0, 0, false, true);
  }
  for (const [tlx, tlz, dir] of [[-4.55, -0.4, 1], [4.55, -10.5, -1]]) {
    addMesh(gStreet, new THREE.CylinderGeometry(0.10, 0.14, 5.1, 12), darkMetalMat, tlx, 2.65, tlz);
    addMesh(gStreet, new THREE.BoxGeometry(2.6, 0.14, 0.14), darkMetalMat, tlx + dir * 1.25, 5.05, tlz);
    addMesh(gStreet, new THREE.BoxGeometry(0.36, 0.96, 0.32), darkMetalMat, tlx + dir * 2.1, 4.65, tlz);
    addMesh(gStreet, new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff2211, emissiveIntensity: 3.0 }), tlx + dir * 2.1, 4.92, tlz + 0.16, 0, 0, 0, false, false);
    addMesh(gStreet, new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xffb830, emissive: 0x442800, emissiveIntensity: 0.4 }), tlx + dir * 2.1, 4.65, tlz + 0.16, 0, 0, 0, false, false);
    addMesh(gStreet, new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0x3be87a, emissive: 0x114422, emissiveIntensity: 0.4 }), tlx + dir * 2.1, 4.38, tlz + 0.16, 0, 0, 0, false, false);
  }
  addMesh(gStreet, new THREE.CylinderGeometry(0.045, 0.045, 2.4, 8), steelMat, 4.75, 1.4, 1.2);
  addMesh(gStreet, new THREE.BoxGeometry(0.58, 0.72, 0.05), new THREE.MeshStandardMaterial({ map: makeRoadSignTexture('LIMIT', '35'), roughness: 0.42 }), 4.75, 2.55, 1.2, 0, -0.25, 0);

  // Sculpted Cars on the City Street!
  const heroCar = buildSculptedCar('#d64c38', '#f07d69', '#8c281c', 4101);
  gStreet.add(heroCar.root);
  const car2 = buildSculptedCar('#3f73a8', '#689fd6', '#21456b', 4102);
  car2.root.position.set(1.85, 0, -7.0);
  car2.root.rotation.y = Math.PI;
  gStreet.add(car2.root);

  // Night Headlight Cones + Streetlamps + Animated Rain Streaks + Speed Bump + Diamond Sign
  const headCones = new THREE.Group();
  for (const sx of [-0.60, 0.60]) {
    const hc = makeVolumetricCone(0.15, 1.05, 4.4, 0xffe49a, 0.30);
    hc.rotation.x = Math.PI / 2;
    hc.position.set(sx, 0.54, 4.1);
    headCones.add(hc);
  }
  heroCar.root.add(headCones);

  const lampGroup = new THREE.Group();
  const lampCones = [];
  for (const [lx, lz, dir] of [[4.75, -1.6, -1], [-4.75, -12.5, 1], [4.75, -24.0, -1]]) {
    addMesh(lampGroup, new THREE.CylinderGeometry(0.08, 0.13, 4.2, 12), darkMetalMat, lx, 2.3, lz);
    addMesh(lampGroup, new THREE.BoxGeometry(1.1, 0.10, 0.10), darkMetalMat, lx + dir * 0.55, 4.35, lz);
    addMesh(lampGroup, new THREE.SphereGeometry(0.24, 14, 14), new THREE.MeshStandardMaterial({ color: 0xffe4a8, emissive: 0xffa633, emissiveIntensity: 3.4 }), lx + dir * 1.05, 4.18, lz, 0, 0, 0, false, false);
    const lc = makeVolumetricCone(0.32, 2.1, 4.1, 0xffc66e, 0.20);
    lc.position.set(lx + dir * 1.05, 2.1, lz);
    lampGroup.add(lc);
    lampCones.push(lc);
  }
  gStreet.add(lampGroup);

  const rainCount = 320;
  const rainPos = new Float32Array(rainCount * 6);
  const rainSeeds = [];
  const rrnd = makeRng(909);
  for (let i = 0; i < rainCount; i++) {
    const rx = (rrnd() - 0.5) * 16;
    const ry = rrnd() * 10;
    const rz = -14 + rrnd() * 22;
    rainSeeds.push([rx, ry, rz]);
    rainPos[i * 6] = rx; rainPos[i * 6 + 1] = ry; rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.04; rainPos[i * 6 + 4] = ry - 0.42; rainPos[i * 6 + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaad4ff, transparent: true, opacity: 0.36 }));
  gStreet.add(rainLines);

  const speedBumpGroup = new THREE.Group();
  const bumpMesh = addMesh(
    speedBumpGroup,
    new THREE.CylinderGeometry(0.22, 0.22, 6.8, 20, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ map: makeHazardStripeTexture(), roughness: 0.55 }),
    0, 0.0, 0.8, 0, 0, Math.PI / 2, true, true
  );
  addMesh(speedBumpGroup, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), steelMat, -4.55, 1.4, 0.8);
  const signPlate = addMesh(speedBumpGroup, new THREE.BoxGeometry(0.66, 0.66, 0.05), new THREE.MeshStandardMaterial({ map: makeRoadSignTexture('BUMP'), roughness: 0.4 }), -4.55, 2.55, 0.8, 0, 0.35, Math.PI / 4);
  gStreet.add(speedBumpGroup);

  // Crowd Stickmen + Shot 6b 3D Window Frame + Blinds
  const crowdRigs = [];
  const shirts = ['#d95a42', '#4c9f70', '#e0a938', '#4f7cac', '#9d5ca8', '#e07a5f'];
  for (let i = 0; i < 8; i++) {
    const r = makeStickRig(drawStickmanPose);
    const col = i % 4, row = Math.floor(i / 4);
    const px = -2.4 + col * 1.6 + row * 0.45;
    const pz = -0.8 - row * 2.2;
    r.mesh.scale.set(0.85, 0.85, 0.85);
    r.mesh.position.set(px, 1.05, pz);
    gStreet.add(r.mesh);
    crowdRigs.push({ rig: r, shirt: shirts[i % shirts.length], hair: i % 3 === 0 ? '#2b1e16' : '#63412b', homeX: px, homeZ: pz });
  }
  const blindsGroup = new THREE.Group();
  const winWallMat = new THREE.MeshStandardMaterial({ color: 0xc2b9aa, roughness: 0.85 });
  // Frame upper edge & left/right jambs only so crowd in the street below stays completely unobstructed!
  addMesh(blindsGroup, new THREE.BoxGeometry(0.65, 5.0, 0.4), winWallMat, -2.65, 6.2, 4.35);
  addMesh(blindsGroup, new THREE.BoxGeometry(0.65, 5.0, 0.4), winWallMat, 2.65, 6.2, 4.35);
  for (let y = 0; y < 4; y++) {
    addMesh(blindsGroup, new THREE.BoxGeometry(5.2, 0.055, 0.16), new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.6 }), 0, 5.88 + y * 0.24, 4.35, 0.42, 0, 0);
  }
  gStreet.add(blindsGroup);

  // ==========================================================
  // C. SAFETY ENGINEERING LAB (Shot 3)
  // ==========================================================
  const gLab = new THREE.Group(); scene.add(gLab);
  addMesh(gLab, new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: makeLabFloorTexture(), roughness: 0.52 }), 0, 0, 0, -Math.PI / 2, 0, 0, false, true);
  const labPanelMat = new THREE.MeshStandardMaterial({ map: makeLabPanelTexture(4, 2), roughness: 0.62, metalness: 0.25 });
  addMesh(gLab, new THREE.BoxGeometry(16, 9, 0.4), labPanelMat, 0, 4.5, -4.2, 0, 0, 0, false, true);
  addMesh(gLab, new THREE.BoxGeometry(0.4, 9, 16), labPanelMat, -6.2, 4.5, 0, 0, 0, 0, false, true);
  addMesh(gLab, new THREE.BoxGeometry(0.4, 9, 16), labPanelMat, 6.2, 4.5, 0, 0, 0, 0, false, true);
  for (const bx of [-4.2, 0, 4.2]) {
    addMesh(gLab, new THREE.BoxGeometry(0.28, 9, 0.28), darkMetalMat, bx, 4.5, -3.95);
  }
  addMesh(gLab, new THREE.BoxGeometry(14, 0.28, 0.28), darkMetalMat, 0, 5.2, -1.2);
  addMesh(gLab, new THREE.CylinderGeometry(0.06, 0.06, 12, 10), steelMat, 0, 3.9, -3.88, 0, 0, Math.PI / 2);
  addMesh(gLab, new THREE.CylinderGeometry(0.045, 0.045, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc97b36, roughness: 0.45, metalness: 0.6 }), 0, 3.68, -3.88, 0, 0, Math.PI / 2);
  addMesh(gLab, new THREE.BoxGeometry(3.8, 0.14, 0.55), new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0xc2ebff, emissiveIntensity: 2.6 }), 0, 4.85, -1.2, 0, 0, 0, false, false);
  for (const lx of [-1.2, 1.0]) {
    addMesh(gLab, new THREE.CylinderGeometry(0.02, 0.02, 1.35, 8), darkMetalMat, lx, 4.25, -1.0);
    addMesh(gLab, new THREE.ConeGeometry(0.28, 0.26, 14), darkMetalMat, lx, 3.55, -1.0);
    addMesh(gLab, new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffb84d, emissiveIntensity: 3.0 }), lx, 3.44, -1.0, 0, 0, 0, false, false);
  }

  const bpTex = makeBlueprintScreenTexture();
  addMesh(gLab, new THREE.BoxGeometry(2.85, 1.85, 0.14), darkMetalMat, -1.55, 2.45, -3.92);
  addMesh(gLab, new THREE.PlaneGeometry(2.62, 1.62), new THREE.MeshStandardMaterial({ map: bpTex, emissiveMap: bpTex, emissive: 0xffffff, emissiveIntensity: 1.05 }), -1.55, 2.45, -3.84, 0, 0, 0, false, false);

  addMesh(gLab, new THREE.BoxGeometry(2.45, 1.72, 0.10), new THREE.MeshStandardMaterial({ map: makePegboardTexture(), roughness: 0.78 }), 1.85, 2.42, -3.94);
  for (let i = 0; i < 4; i++) {
    const wx = 1.02 + i * 0.36;
    const wh = 0.62 - i * 0.06;
    addMesh(gLab, new THREE.BoxGeometry(0.08, wh, 0.04), steelMat, wx, 2.48, -3.84);
    addMesh(gLab, new THREE.TorusGeometry(0.075, 0.025, 8, 14, Math.PI * 1.45), steelMat, wx, 2.48 + wh * 0.5 + 0.03, -3.84, 0, 0, 0.7);
  }
  addMesh(gLab, new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.35 }), 2.58, 2.38, -3.72, 0.6, 0, 0);

  const chestMat = new THREE.MeshStandardMaterial({ color: 0xb83228, roughness: 0.38, metalness: 0.3 });
  addMesh(gLab, new THREE.BoxGeometry(1.35, 1.25, 0.85), chestMat, -3.1, 0.625, -2.5);
  for (let d = 0; d < 4; d++) {
    addMesh(gLab, new THREE.BoxGeometry(1.12, 0.05, 0.06), steelMat, -3.1, 0.30 + d * 0.26, -2.06);
  }
  addMesh(gLab, new THREE.CylinderGeometry(0.42, 0.42, 1.15, 18), new THREE.MeshStandardMaterial({ color: 0x2c6096, roughness: 0.45, metalness: 0.35 }), -4.35, 0.575, -2.2);
  addMesh(gLab, new THREE.TorusGeometry(0.24, 0.04, 10, 20), new THREE.MeshStandardMaterial({ color: 0xe6b830, roughness: 0.6 }), -3.72, 1.95, -3.86);
  const hazMat = new THREE.MeshStandardMaterial({ map: makeHazardStripeTexture(), roughness: 0.55 });
  addMesh(gLab, new THREE.BoxGeometry(1.5, 0.95, 0.55), hazMat, 3.35, 0.475, -2.5, 0, -0.25, 0);
  for (const [cx, cz] of [[-2.5, 0.35], [2.45, 0.15]]) {
    addMesh(gLab, new THREE.ConeGeometry(0.20, 0.62, 14), new THREE.MeshStandardMaterial({ color: 0xff6b22, roughness: 0.5 }), cx, 0.31, cz);
    addMesh(gLab, new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14), darkMetalMat, cx, 0.025, cz);
  }

  addMesh(gLab, new THREE.BoxGeometry(4.4, 0.16, 1.85), woodMat, -0.2, 0.92, -1.0);
  for (const lx of [-2.15, 1.75]) for (const lz of [-1.76, -0.24]) {
    addMesh(gLab, new THREE.BoxGeometry(0.18, 0.84, 0.18), darkWoodMat, lx, 0.42, lz);
  }
  const labCar = buildSculptedCar('#478f6a', '#6fc498', '#27593f', 4103);
  labCar.root.scale.set(0.55, 0.55, 0.55);
  labCar.root.position.set(-0.35, 1.00, -0.95);
  labCar.root.rotation.y = 0.52;
  const targetMat = new THREE.MeshStandardMaterial({ map: makeCrashTargetTexture(), roughness: 0.4 });
  addMesh(labCar.body, new THREE.CircleGeometry(0.22, 18), targetMat, 0.88, 0.54, 0.1, 0, Math.PI / 2, 0, false, false);
  addMesh(labCar.body, new THREE.CircleGeometry(0.22, 18), targetMat, -0.88, 0.54, 0.1, 0, -Math.PI / 2, 0, false, false);
  gLab.add(labCar.root);

  const labBags = new THREE.Group();
  const bagSphere = addMesh(labBags, new THREE.SphereGeometry(0.42, 22, 16), cushionMat, 0, 0, 0);
  bagSphere.scale.set(1.15, 0.88, 0.72);
  addMesh(labBags, new THREE.TorusGeometry(0.32, 0.04, 10, 22), cushionMat, 0, 0.02, 0.06);
  labBags.position.set(-0.22, 1.62, -0.78);
  gLab.add(labBags);

  addMesh(gLab, new THREE.BoxGeometry(0.34, 0.04, 0.46), darkWoodMat, -1.75, 1.02, -0.65, 0, 0.28, 0);
  addMesh(gLab, new THREE.BoxGeometry(0.28, 0.05, 0.38), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.85 }), -1.75, 1.03, -0.65, 0, 0.28, 0);
  addMesh(gLab, new THREE.CylinderGeometry(0.08, 0.075, 0.18, 14), new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.4 }), -1.42, 1.09, -0.35);

  const labEng = makeStickRig(drawStickmanPose);
  labEng.mesh.position.set(1.02, 1.24, -0.22);
  gLab.add(labEng.mesh);

  // ==========================================================
  // D. MACRO FOOTWELL & DUAL-GAUGE CLUSTER (Shot 6a)
  // ==========================================================
  const gPedal = new THREE.Group(); scene.add(gPedal);
  addMesh(gPedal, new THREE.BoxGeometry(6.5, 6.5, 6.5), new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.88, side: THREE.BackSide }), 0, 2.2, 0, 0, 0, 0, false, true);
  addMesh(gPedal, new THREE.BoxGeometry(3.4, 0.08, 3.2), darkMetalMat, 0, 0.04, 0);
  addMesh(gPedal, new THREE.BoxGeometry(1.15, 0.09, 0.92), steelMat, 0.12, 0.06, 0.45);
  for (let z = -1.2; z <= 1.2; z += 0.24) {
    addMesh(gPedal, new THREE.BoxGeometry(2.8, 0.04, 0.08), new THREE.MeshStandardMaterial({ color: 0x111419, roughness: 0.9 }), 0, 0.08, z);
  }
  addMesh(gPedal, new THREE.CylinderGeometry(0.08, 0.08, 1.85, 14), darkMetalMat, -0.15, 1.15, -1.12, 0.55, 0, 0);
  addMesh(gPedal, new THREE.BoxGeometry(2.2, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0xff7b42, emissive: 0xff4c24, emissiveIntensity: 2.2 }), 0, 1.38, -1.35, 0, 0, 0, false, false);
  addMesh(gPedal, new THREE.BoxGeometry(0.72, 0.46, 0.12), darkMetalMat, -0.58, 0.96, -0.78, -0.35, 0, 0);
  addMesh(gPedal, new THREE.BoxGeometry(0.62, 0.36, 0.14), steelMat, -0.58, 0.96, -0.77, -0.35, 0, 0);
  const gasPedal = new THREE.Group();
  gasPedal.position.set(0.42, 0.55, -0.82);
  addMesh(gasPedal, new THREE.BoxGeometry(0.10, 0.95, 0.08), darkMetalMat, 0, 0.45, -0.10);
  addMesh(gasPedal, new THREE.BoxGeometry(0.56, 1.18, 0.12), steelMat, 0, 0.48, 0);
  for (const ry of [0.18, 0.48, 0.78]) {
    addMesh(gasPedal, new THREE.CylinderGeometry(0.075, 0.075, 0.14, 12), darkMetalMat, 0, ry, 0.01, Math.PI / 2, 0, 0);
  }
  gasPedal.rotation.x = -0.45;
  gPedal.add(gasPedal);

  const driverBoot = new THREE.Group();
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x523422, roughness: 0.65 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.8 });
  addMesh(driverBoot, new THREE.BoxGeometry(0.54, 0.14, 1.08), soleMat, 0, -0.16, 0);
  addMesh(driverBoot, new THREE.BoxGeometry(0.50, 0.34, 0.88), shoeMat, 0, 0.04, 0.06);
  const toeCap = addMesh(driverBoot, new THREE.SphereGeometry(0.25, 16, 14), shoeMat, 0, 0.02, -0.38);
  toeCap.scale.set(1.0, 0.72, 1.15);
  addMesh(driverBoot, new THREE.CylinderGeometry(0.21, 0.24, 0.45, 14), shoeMat, 0, 0.34, 0.26);
  addMesh(driverBoot, new THREE.CylinderGeometry(0.085, 0.095, 1.85, 12), new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.75 }), 0, 1.32, 0.42, -0.22, 0, 0);
  driverBoot.position.set(0.42, 1.45, 0.22);
  gPedal.add(driverBoot);

  addMesh(gPedal, new THREE.BoxGeometry(3.6, 1.75, 0.75), dashMat, -0.65, 2.02, -1.05);
  const speedDialTex = makeSpeedoDialTexture(true);
  const tachDialTex = makeTachDialTexture();
  addMesh(gPedal, new THREE.CylinderGeometry(0.76, 0.76, 0.14, 32), steelMat, -0.18, 2.00, -0.74, Math.PI / 2, 0, 0);
  addMesh(gPedal, new THREE.CircleGeometry(0.70, 32), new THREE.MeshStandardMaterial({
    map: speedDialTex, emissiveMap: speedDialTex, emissive: 0xffffff, emissiveIntensity: 1.35,
  }), -0.18, 2.00, -0.66, 0, 0, 0, false, false);
  const gaugeNeedle = new THREE.Group();
  gaugeNeedle.position.set(-0.18, 2.00, -0.63);
  addMesh(gaugeNeedle, new THREE.BoxGeometry(0.055, 0.56, 0.03), new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff2211, emissiveIntensity: 2.5 }), 0, 0.22, 0, 0, 0, 0, false, false);
  gPedal.add(gaugeNeedle);

  addMesh(gPedal, new THREE.CylinderGeometry(0.64, 0.64, 0.14, 32), steelMat, -1.58, 2.00, -0.74, Math.PI / 2, 0, 0);
  addMesh(gPedal, new THREE.CircleGeometry(0.58, 32), new THREE.MeshStandardMaterial({
    map: tachDialTex, emissiveMap: tachDialTex, emissive: 0xffffff, emissiveIntensity: 1.25,
  }), -1.58, 2.00, -0.66, 0, 0, 0, false, false);
  const tachNeedle = new THREE.Group();
  tachNeedle.position.set(-1.58, 2.00, -0.63);
  addMesh(tachNeedle, new THREE.BoxGeometry(0.045, 0.46, 0.03), new THREE.MeshStandardMaterial({ color: 0x6fe2ff, emissive: 0x35c8ff, emissiveIntensity: 2.4 }), 0, 0.18, 0, 0, 0, 0, false, false);
  gPedal.add(tachNeedle);

  // ==========================================================
  // E. GORDON TULLOCK'S STUDY (Shot 7)
  // ==========================================================
  const gStudy = new THREE.Group(); scene.add(gStudy);
  addMesh(gStudy, new THREE.PlaneGeometry(18, 18), woodMat, 0, 0, 0, -Math.PI / 2, 0, 0, false, true);
  addMesh(gStudy, new THREE.PlaneGeometry(5.6, 4.2), new THREE.MeshStandardMaterial({ map: makeStudyRugTexture(), roughness: 0.9 }), -0.2, 0.015, 0.2, -Math.PI / 2, 0, 0, false, true);
  const studyWallMat = new THREE.MeshStandardMaterial({ map: brickA.map, roughness: 0.85 });
  addMesh(gStudy, new THREE.BoxGeometry(14, 8, 0.4), studyWallMat, 0, 4, -2.9, 0, 0, 0, false, true);
  addMesh(gStudy, new THREE.BoxGeometry(14, 1.45, 0.46), darkWoodMat, 0, 0.725, -2.86, 0, 0, 0, false, true);
  addMesh(gStudy, new THREE.BoxGeometry(0.4, 8, 12), studyWallMat, -4.6, 4, 0, 0, 0, 0, false, true);
  addMesh(gStudy, new THREE.BoxGeometry(1.45, 1.08, 0.10), darkWoodMat, 2.25, 2.48, -2.64);
  addMesh(gStudy, new THREE.PlaneGeometry(1.26, 0.90), new THREE.MeshStandardMaterial({ map: makeStudyChartTexture(), roughness: 0.7 }), 2.25, 2.48, -2.58, 0, 0, 0, false, false);
  addMesh(gStudy, new THREE.SphereGeometry(0.14, 12, 12), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa633, emissiveIntensity: 2.2 }), 1.55, 3.35, -2.56, 0, 0, 0, false, false);

  addMesh(gStudy, new THREE.BoxGeometry(1.8, 3.8, 0.65), darkWoodMat, -3.1, 1.9, -2.35);
  const bookColors = [0x8c2f2b, 0x2c527a, 0x3b6e4c, 0xa87c2f, 0x5c3c6e];
  for (let sh = 0; sh < 3; sh++) {
    const sy = 1.05 + sh * 0.95;
    addMesh(gStudy, new THREE.BoxGeometry(1.65, 0.08, 0.58), woodMat, -3.1, sy, -2.32);
    for (let b = 0; b < 6; b++) {
      const bh = 0.42 + ((b + sh) % 3) * 0.07;
      addMesh(gStudy, new THREE.BoxGeometry(0.16, bh, 0.40), new THREE.MeshStandardMaterial({ color: bookColors[(b + sh) % bookColors.length], roughness: 0.75 }), -3.68 + b * 0.22, sy + 0.04 + bh * 0.5, -2.26);
    }
  }

  const cbTex = makeChalkboardTexture();
  addMesh(gStudy, new THREE.BoxGeometry(3.15, 2.02, 0.14), darkWoodMat, -0.15, 2.38, -2.62);
  addMesh(gStudy, new THREE.PlaneGeometry(2.92, 1.80), new THREE.MeshStandardMaterial({ map: cbTex, emissiveMap: cbTex, emissive: 0x325e49, emissiveIntensity: 0.45, roughness: 0.85 }), -0.15, 2.38, -2.54, 0, 0, 0, false, false);
  addMesh(gStudy, new THREE.BoxGeometry(3.15, 0.08, 0.24), darkWoodMat, -0.15, 1.36, -2.48);

  addMesh(gStudy, new THREE.BoxGeometry(2.95, 0.14, 1.35), woodMat, -0.35, 0.86, -0.25);
  for (const dx of [-1.55, 0.85]) addMesh(gStudy, new THREE.BoxGeometry(0.45, 0.82, 1.15), darkWoodMat, dx, 0.41, -0.25);
  addMesh(gStudy, new THREE.CylinderGeometry(0.16, 0.20, 0.06, 18), new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.28, metalness: 0.82 }), -1.35, 0.96, -0.45);
  addMesh(gStudy, new THREE.CylinderGeometry(0.03, 0.03, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.28, metalness: 0.82 }), -1.35, 1.24, -0.45);
  addMesh(gStudy, new THREE.CylinderGeometry(0.18, 0.22, 0.46, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x28995a, emissive: 0x1c7a42, emissiveIntensity: 1.4, roughness: 0.2 }), -1.30, 1.52, -0.45, 0, 0, Math.PI / 2);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.28, metalness: 0.82 });
  addMesh(gStudy, new THREE.CylinderGeometry(0.12, 0.15, 0.06, 14), brassMat, 0.65, 0.96, -0.52);
  addMesh(gStudy, new THREE.SphereGeometry(0.22, 18, 14), new THREE.MeshStandardMaterial({ color: 0x4b7fa8, roughness: 0.55 }), 0.65, 1.26, -0.52);
  addMesh(gStudy, new THREE.BoxGeometry(0.46, 0.10, 0.34), new THREE.MeshStandardMaterial({ color: 0x7a2b27, roughness: 0.75 }), 0.38, 0.98, 0.08, 0, 0.22, 0);
  addMesh(gStudy, new THREE.BoxGeometry(0.42, 0.08, 0.32), new THREE.MeshStandardMaterial({ color: 0x2a4f73, roughness: 0.75 }), 0.38, 1.07, 0.08, 0, -0.10, 0);
  addMesh(gStudy, new THREE.CylinderGeometry(0.08, 0.07, 0.16, 14), new THREE.MeshStandardMaterial({ color: 0xeae2d2, roughness: 0.45 }), -0.95, 1.01, 0.12);
  addMesh(gStudy, new THREE.BoxGeometry(0.36, 0.015, 0.44), new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.9 }), -0.05, 0.94, 0.16, 0, -0.18, 0);

  addMesh(gStudy, new THREE.CylinderGeometry(0.22, 0.26, 0.08, 20), steelMat, -0.45, 0.96, 0.08);
  addMesh(gStudy, new THREE.CylinderGeometry(0.05, 0.06, 0.36, 12), steelMat, -0.45, 1.14, 0.08);
  const studyWheel = buildSteeringWheel(steelMat, dashMat, cushionMat);
  studyWheel.airbagGroup.visible = false;
  studyWheel.wheelGroup.position.set(-0.45, 1.36, 0.08);
  studyWheel.wheelGroup.rotation.set(-0.18, 0.82, 0.0);
  studyWheel.wheelGroup.scale.set(0.88, 0.88, 0.88);
  gStudy.add(studyWheel.wheelGroup);

  const profRig = makeStickRig(drawStickmanPose);
  profRig.mesh.scale.set(0.88, 0.88, 0.88);
  profRig.mesh.position.set(1.12, 1.15, -0.55);
  gStudy.add(profRig.mesh);

  // Floating Atmospheric Dust Motes
  const motePos = new Float32Array(110 * 3);
  const mrnd = makeRng(303);
  for (let i = 0; i < 110; i++) {
    motePos[i * 3] = (mrnd() - 0.5) * 9;
    motePos[i * 3 + 1] = 0.3 + mrnd() * 5.0;
    motePos[i * 3 + 2] = (mrnd() - 0.5) * 11;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    color: 0xffeec2, size: 0.045, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  scene.add(motes);

  function setStreetNightMode(isNight) {
    for (const w of buildingWinMeshes) {
      w.mesh.material = isNight ? (w.lit ? cityWinGlowMat : cityWinDayMat) : cityWinDayMat;
    }
    headCones.visible = isNight;
    for (const lc of lampCones) lc.visible = isNight;
    rainLines.visible = isNight;
  }

  return {
    gCockpit, gStreet, gLab, gPedal, gStudy,
    steering, driverRig, clusterScreen, clusterMat, clusterSlowTex, clusterFastTex, clusterCrawlTex,
    roadsideItems, heroCar, car2, headCones, speedBumpGroup, crowdRigs, blindsGroup,
    rainLines, rainSeeds,
    labBags, labCar, labEng, gasPedal, driverBoot, gaugeNeedle, tachNeedle,
    studyWheel, profRig, motes, setStreetNightMode,
  };
}
