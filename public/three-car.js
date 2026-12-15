import * as THREE from 'three';

const ARCHETYPE_BY_ID = {
  'perodua-myvi': 'hatch',
  'civic-type-r': 'hatch',
  'vw-golf-r': 'hatch',
  'mazda-miata': 'roadster',
  'mustang-gt': 'muscle',
  'camaro-ss': 'muscle',
  'dodge-challenger-hellcat': 'muscle',
  'subaru-wrx-sti': 'sedan',
  'audi-rs3': 'sedan',
  'alfa-romeo-giulia-qv': 'sedan',
  'mercedes-amg': 'sedan',
  'tesla-model-3': 'sedan',
  'tesla-model-s-plaid': 'sedan',
  'toyota-supra': 'coupe',
  'toyota-gr86': 'coupe',
  'nissan-370z': 'coupe',
  'bmw-m4': 'coupe',
  'bmw-m2': 'coupe',
  'lexus-rcf': 'coupe',
  'aston-martin-vantage': 'coupe',
  'mercedes-amg-gt-r': 'coupe',
  'nissan-gtr': 'supercar',
  'acura-nsx': 'supercar',
  'chevrolet-corvette-c8': 'supercar',
  'audi-r8-v10': 'supercar',
  'porsche-911-gt3': 'supercar',
  'porsche-911-turbo-s': 'supercar',
  'bugatti-chiron': 'supercar',
  'lamborghini-huracan': 'exotic',
  'mclaren-720s': 'exotic',
  'ferrari-488-pista': 'exotic',
  'ford-gt': 'exotic',
  'koenigsegg-jesko': 'exotic'
};

const RIM_COLORS = {
  stock: 0xcbd5e1,
  te37: 0xb45309,
  bbs: 0xfacc15,
  carbon: 0x334155
};

// Side-profile control points (z from rear -L/2 to front +L/2, y from sill to roof)
const ARCHETYPE_SHAPES = {
  hatch: {
    width: 1.84, length: 4.1, wheelR: 0.33,
    pts: [[-2.02, 0.24], [-2.05, 0.78], [-1.72, 1.38], [-0.55, 1.44], [0.45, 0.96], [1.65, 0.80], [2.04, 0.50], [2.02, 0.24]],
    glassPts: [[-1.62, 0.94], [-1.42, 1.32], [-0.52, 1.37], [0.38, 0.94]]
  },
  roadster: {
    width: 1.78, length: 3.95, wheelR: 0.32,
    pts: [[-1.95, 0.22], [-1.98, 0.72], [-1.25, 0.82], [-0.92, 1.18], [-0.15, 1.18], [0.35, 0.84], [1.68, 0.72], [1.98, 0.44], [1.95, 0.22]],
    glassPts: [[-0.85, 0.84], [-0.72, 1.13], [-0.18, 1.13], [0.24, 0.84]]
  },
  muscle: {
    width: 1.96, length: 4.68, wheelR: 0.35,
    pts: [[-2.32, 0.24], [-2.34, 0.86], [-1.70, 0.92], [-1.10, 1.32], [0.05, 1.32], [0.65, 0.92], [2.15, 0.82], [2.34, 0.50], [2.30, 0.24]],
    glassPts: [[-1.50, 0.92], [-1.04, 1.26], [0.02, 1.26], [0.54, 0.92]]
  },
  sedan: {
    width: 1.90, length: 4.58, wheelR: 0.34,
    pts: [[-2.26, 0.24], [-2.28, 0.82], [-1.75, 0.92], [-1.15, 1.35], [0.15, 1.35], [0.75, 0.92], [2.05, 0.78], [2.28, 0.46], [2.24, 0.24]],
    glassPts: [[-1.58, 0.92], [-1.10, 1.29], [0.12, 1.29], [0.66, 0.92]]
  },
  coupe: {
    width: 1.92, length: 4.46, wheelR: 0.34,
    pts: [[-2.20, 0.22], [-2.24, 0.78], [-1.75, 0.88], [-0.95, 1.26], [0.05, 1.26], [0.65, 0.86], [2.02, 0.72], [2.24, 0.42], [2.20, 0.22]],
    glassPts: [[-1.55, 0.88], [-0.92, 1.21], [0.02, 1.21], [0.56, 0.86]]
  },
  supercar: {
    width: 2.00, length: 4.54, wheelR: 0.35,
    pts: [[-2.24, 0.20], [-2.28, 0.76], [-1.65, 0.86], [-0.75, 1.18], [0.22, 1.18], [0.85, 0.80], [2.08, 0.62], [2.28, 0.34], [2.24, 0.20]],
    glassPts: [[-1.40, 0.86], [-0.72, 1.13], [0.18, 1.13], [0.76, 0.80]]
  },
  exotic: {
    width: 2.04, length: 4.60, wheelR: 0.35,
    pts: [[-2.26, 0.18], [-2.30, 0.72], [-1.50, 0.84], [-0.55, 1.12], [0.42, 1.10], [1.15, 0.72], [2.15, 0.48], [2.32, 0.28], [2.26, 0.18]],
    glassPts: [[-1.20, 0.84], [-0.52, 1.07], [0.38, 1.05], [1.02, 0.72]]
  }
};

function makeExtruded(pts, depth, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2
  });
  geo.center();
  // Extrude is in XY (X = length along Z, Y = height), depth along Z -> rotate so X->Z
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.y = -Math.PI / 2;
  return mesh;
}

export function createThreeCar(carId, opts = {}) {
  const arch = ARCHETYPE_BY_ID[carId] || 'coupe';
  const spec = ARCHETYPE_SHAPES[arch];
  const colorHex = opts.color || '#e11d48';

  const group = new THREE.Group();
  const wheels = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.5,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });

  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.4,
    roughness: 0.42
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x060c18,
    metalness: 0.15,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.92
  });

  // 1. Sculpted Extruded Main Body
  const bodyMesh = makeExtruded(spec.pts, spec.width - 0.12, paintMat);
  // Compute vertical offset so bottom sits at y = 0.22
  const minY = Math.min(...spec.pts.map(p => p[1]));
  const maxY = Math.max(...spec.pts.map(p => p[1]));
  bodyMesh.position.y = (minY + maxY) / 2;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // 2. Sculpted Cabin Glasshouse
  const glassMesh = makeExtruded(spec.glassPts, spec.width * 0.78, glassMat);
  const gMinY = Math.min(...spec.glassPts.map(p => p[1]));
  const gMaxY = Math.max(...spec.glassPts.map(p => p[1]));
  glassMesh.position.y = (gMinY + gMaxY) / 2;
  // Align glass Z center to its pts centroid
  const gMinZ = Math.min(...spec.glassPts.map(p => p[0]));
  const gMaxZ = Math.max(...spec.glassPts.map(p => p[0]));
  const bMinZ = Math.min(...spec.pts.map(p => p[0]));
  const bMaxZ = Math.max(...spec.pts.map(p => p[0]));
  glassMesh.position.z = ((gMinZ + gMaxZ) / 2) - ((bMinZ + bMaxZ) / 2);
  group.add(glassMesh);

  // 3. Lower Underbody / Diffuser / Side Skirts
  const floorPan = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.94, 0.12, spec.length * 0.96),
    darkCarbonMat
  );
  floorPan.position.y = 0.24;
  group.add(floorPan);

  // Side Mirrors
  [-1, 1].forEach((side) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.14), paintMat);
    mirror.position.set(side * (spec.width * 0.52), gMinY + 0.06, glassMesh.position.z + 0.45);
    group.add(mirror);
  });

  // 4. Headlights (+Z front) & Dynamic Brake Lights (-Z rear)
  const headMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d }); // Dim red when not braking, bright 0xff1e42 when braking

  const frontZ = spec.length * 0.5 + 0.03;
  const rearZ = -spec.length * 0.5 - 0.03;

  [-1, 1].forEach((side) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.07), headMat);
    hl.position.set(side * (spec.width * 0.33), 0.56, frontZ);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.07), tailMat);
    tl.position.set(side * (spec.width * 0.31), 0.66, rearZ);
    group.add(tl);
  });

  // Center rear brake light strip
  const centerBrake = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.045, 0.06), tailMat);
  centerBrake.position.set(0, 0.72, rearZ);
  group.add(centerBrake);

  // Front grille
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.58, 0.20, 0.07),
    darkCarbonMat
  );
  grille.position.set(0, 0.42, frontZ);
  group.add(grille);

  // 5. Dual Exhausts & Nitro Flame Cones
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.25 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 });
  const nitroFlames = new THREE.Group();

  [-0.45, 0.45].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 12), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.26, rearZ - 0.02);
    group.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.15, 12), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(ex, 0.26, rearZ - 0.62);
    nitroFlames.add(flame);
  });
  nitroFlames.visible = false;
  group.add(nitroFlames);

  // 6. Bodykit (Carbon Front Splitter, Side Skirts, GT Wing)
  if (opts.bodykit) {
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 1.07, 0.05, 0.36), darkCarbonMat);
    splitter.position.set(0, 0.19, frontZ + 0.08);
    group.add(splitter);

    [-1, 1].forEach((side) => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, spec.length * 0.72), darkCarbonMat);
      skirt.position.set(side * (spec.width * 0.52), 0.20, 0);
      group.add(skirt);
    });

    const wingDeck = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.98, 0.05, 0.32), darkCarbonMat);
    wingDeck.position.set(0, 1.18, rearZ + 0.18);
    wingDeck.rotation.x = 0.12;
    group.add(wingDeck);

    [-0.48, 0.48].forEach((sx) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.14), darkCarbonMat);
      strut.position.set(sx, 0.96, rearZ + 0.20);
      group.add(strut);
    });
  } else if (arch === 'supercar' || arch === 'exotic' || carId === 'civic-type-r') {
    const stockWing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.82, 0.04, 0.20), paintMat);
    stockWing.position.set(0, 0.96, rearZ + 0.18);
    group.add(stockWing);
  }

  // 7. King of the Road Gold Crown (Perodua Myvi)
  if (opts.crown) {
    const crownGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.18, emissive: 0x854d0e, emissiveIntensity: 0.25 });
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.12, 16), goldMat);
    crownGroup.add(baseRing);
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), goldMat);
      spike.position.set(Math.cos(angle) * 0.2, 0.14, Math.sin(angle) * 0.2);
      crownGroup.add(spike);
    }
    crownGroup.position.set(0, maxY + 0.10, glassMesh.position.z);
    group.add(crownGroup);
  }

  // 8. 4 Detailed 3D Wheels + Wheel Arch Cutouts + Brake Calipers
  const rimColor = RIM_COLORS[opts.rims] || RIM_COLORS.stock;
  const tyreWidth = opts.tyres === 'dragslick' ? 0.34 : opts.tyres === 'semislick' ? 0.30 : 0.26;
  const wheelRadius = spec.wheelR;
  const wheelZFront = spec.length * 0.31;
  const wheelZRear = -spec.length * 0.31;
  const wheelX = spec.width * 0.49;

  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.85, roughness: 0.22 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.4, roughness: 0.3 });

  [
    [wheelX, wheelRadius, wheelZFront],
    [-wheelX, wheelRadius, wheelZFront],
    [wheelX, wheelRadius, wheelZRear],
    [-wheelX, wheelRadius, wheelZRear]
  ].forEach(([wx, wy, wz]) => {
    // Dark wheel well arch
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius + 0.05, wheelRadius + 0.05, tyreWidth + 0.04, 16),
      darkCarbonMat
    );
    well.rotation.z = Math.PI / 2;
    well.position.set(wx * 0.94, wy + 0.02, wz);
    group.add(well);

    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wx, wy, wz);

    const tyre = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius, wheelRadius, tyreWidth, 24),
      tyreMat
    );
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    wheelPivot.add(tyre);

    const rimDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius * 0.66, wheelRadius * 0.66, tyreWidth + 0.015, 16),
      rimMat
    );
    rimDisc.rotation.z = Math.PI / 2;
    wheelPivot.add(rimDisc);

    const spokeCount = opts.rims === 'bbs' ? 8 : 5;
    for (let s = 0; s < spokeCount; s++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(tyreWidth + 0.025, wheelRadius * 1.24, 0.04),
        rimMat
      );
      spoke.rotation.x = (s * Math.PI) / spokeCount;
      wheelPivot.add(spoke);
    }

    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(tyreWidth * 0.7, 0.14, 0.12),
      caliperMat
    );
    caliper.position.set(0, 0.05, 0.08);
    wheelPivot.add(caliper);

    group.add(wheelPivot);
    wheels.push(wheelPivot);
  });

  group.userData = { wheels, nitroFlames, paintMat, tailMat };
  return group;
}
