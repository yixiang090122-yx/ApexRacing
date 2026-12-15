import * as THREE from 'three';
import { createThreeCar } from '/three-car.js';

// Sepang International Circuit inspired closed-loop 3D control points (in meters)
const SEPANG_POINTS = [
  [0, 0],       // Start/Finish Main Straight
  [0, 140],     // End of Main Straight -> Turn 1 braking
  [28, 175],    // Turn 1 (right-hander)
  [18, 205],    // Turn 2 (left-hander)
  [55, 240],    // Turn 3 sweeping right
  [125, 235],   // Turn 4
  [155, 195],   // Turn 5 fast right
  [135, 150],   // Turn 6 left
  [175, 115],   // Turn 7-8 Esses
  [190, 60],    // Turn 9 hairpin entry
  [150, 35],    // Turn 9 exit
  [115, 70],    // Turn 10-11
  [85, 45],     // Turn 12-13 fast sweepers
  [70, -65],    // Back Straight
  [50, -145],   // Turn 15 Hairpin braking
  [10, -155],   // Turn 15 Apex
  [-6, -110]    // Final corner onto Main Straight
];

export class RaceEngine {
  constructor(canvas, onFinish, onCameraChange) {
    this.canvas = canvas;
    this.onFinish = onFinish;
    this.onCameraChange = onCameraChange;
    this.running = false;
    this.countdown = 0;
    this.trackType = '402'; // '402' | '804' | '1200' | 'sepang'
    this.trackDistance = 402;
    this.targetLaps = 1;
    this.timeLeft = 0;
    this.keys = new Set();
    this.lastTime = 0;
    this.rafId = null;

    this.p1 = null;
    this.p2 = null;
    this.p1Mesh = null;
    this.p2Mesh = null;
    this.mode = 'bot';
    this.gearMode = 'automatic';
    this.cameraMode = 'chase'; // 'chase' | 'side' | 'hood'
    this.smokeParticles = [];

    // Right-click orbit state for Chase mode
    this.camYaw = 0;
    this.camPitch = 0;
    this.orbitDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    // Sepang spline
    this.sepangCurve = null;
    this.sepangSamples = [];

    this._initThree();
    this._bindKeys();
    this._bindMouseOrbit();
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.canvas.clientWidth || 1100, 420, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060913);
    this.scene.fog = new THREE.FogExp2(0x060913, 0.0032);

    const w = this.canvas.clientWidth || 1100;
    const h = 420;
    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.1, 800);
    this.camera.position.set(2.4, 2.85, -7.6);
    this.camera.lookAt(2.4, 0.9, 0);
    this.cameraP2 = new THREE.PerspectiveCamera(54, (w / 2) / h, 0.1, 800);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.8);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.45);
    dirLight.position.set(35, 65, -20);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    this.trackGroup = new THREE.Group();
    this.scene.add(this.trackGroup);

    this.carGroup = new THREE.Group();
    this.scene.add(this.carGroup);

    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);

    this._buildDragTrack(402);

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = this.canvas.parentElement?.clientWidth || this.canvas.clientWidth || 1100;
    const h = 420;
    if (w > 0) {
      this.renderer.setSize(w, h, false);
    }
  }

  setMode(mode) {
    this.mode = mode;
    if (!this.running && this.p1 && this.p2) {
      this._draw();
    }
  }

  _bindMouseOrbit() {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2 && this.cameraMode === 'chase') {
        this.orbitDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.orbitDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.camYaw -= dx * 0.009;
      this.camPitch = Math.max(-0.2, Math.min(0.65, this.camPitch + dy * 0.006));
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.orbitDragging = false;
    });
  }

  _buildDragTrack(dist) {
    this.sepangCurve = null;
    while (this.trackGroup.children.length > 0) {
      this.trackGroup.remove(this.trackGroup.children[0]);
    }

    const totalLen = dist + 80;
    const midZ = totalLen / 2 - 20;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, totalLen),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, midZ);
    this.trackGroup.add(ground);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, totalLen),
      new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.72, metalness: 0.1 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, midZ);
    road.receiveShadow = true;
    this.trackGroup.add(road);

    const dashGeo = new THREE.PlaneGeometry(0.18, 4);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (let z = -10; z < dist + 20; z += 9) {
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.015, z);
      this.trackGroup.add(dash);
    }

    const curbGeo = new THREE.BoxGeometry(0.6, 0.1, 4);
    const redCurb = new THREE.MeshStandardMaterial({ color: 0xe11d48 });
    const whiteCurb = new THREE.MeshStandardMaterial({ color: 0xf8fafc });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

    for (let z = -10; z < dist + 30; z += 4) {
      const mat = Math.floor(z / 4) % 2 === 0 ? redCurb : whiteCurb;
      [-5.9, 5.9].forEach((cx) => {
        const curb = new THREE.Mesh(curbGeo, mat);
        curb.position.set(cx, 0.05, z);
        this.trackGroup.add(curb);
      });
    }

    [-6.6, 6.6].forEach((wx) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, totalLen), wallMat);
      wall.position.set(wx, 0.45, midZ);
      this.trackGroup.add(wall);
    });

    // Spectator crowds standing behind the barriers
    const dragCrowd = [];
    for (let z = 6; z < dist + 10; z += 5.5) {
      [-7.9, 7.9, -9.1, 9.1].forEach((cx) => {
        dragCrowd.push({ x: cx + (Math.random() - 0.5) * 0.6, z: z + (Math.random() - 0.5) * 1.4 });
      });
    }
    this._addCrowdInstances(dragCrowd);

    const gantryMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    for (let z = 30; z < dist + 20; z += 65) {
      [-7.2, 7.2].forEach((px) => {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.5, 0.35), gantryMat);
        pole.position.set(px, 3.75, z);
        this.trackGroup.add(pole);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(15, 0.35, 0.35), gantryMat);
      beam.position.set(0, 7.4, z);
      this.trackGroup.add(beam);

      [-3.5, 3.5].forEach((bx) => {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.5), bulbMat);
        lamp.position.set(bx, 7.15, z);
        this.trackGroup.add(lamp);
      });

      [-22, 24].forEach((tx, idx) => {
        const h = 14 + ((z * (idx + 3)) % 24);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(8, h, 8), towerMat);
        tower.position.set(tx + (idx === 0 ? -4 : 4), h / 2, z + 15);
        this.trackGroup.add(tower);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, h * 0.75, 0.25), winMat);
        strip.position.set(tx + (idx === 0 ? 0.1 : -0.1), h / 2, z + 15);
        this.trackGroup.add(strip);
      });
    }

    const startLine = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 0.5), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    startLine.rotation.x = -Math.PI / 2;
    startLine.position.set(0, 0.02, 2.2);
    this.trackGroup.add(startLine);

    for (let i = 0; i < 14; i++) {
      const sq = new THREE.Mesh(
        new THREE.PlaneGeometry(0.8, 1.2),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf8fafc : 0x0f172a })
      );
      sq.rotation.x = -Math.PI / 2;
      sq.position.set(-5.2 + i * 0.8, 0.025, dist);
      this.trackGroup.add(sq);
    }

    const archMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x881337, emissiveIntensity: 0.4 });
    [-6.2, 6.2].forEach((ax) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.5, 0.7), archMat);
      pillar.position.set(ax, 3.25, dist);
      this.trackGroup.add(pillar);
    });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.4, 0.6), archMat);
    banner.position.set(0, 6.2, dist);
    this.trackGroup.add(banner);
  }

  _buildSepangTrack() {
    while (this.trackGroup.children.length > 0) {
      this.trackGroup.remove(this.trackGroup.children[0]);
    }

    const pts3 = SEPANG_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.sepangCurve = new THREE.CatmullRomCurve3(pts3, true, 'catmullrom', 0.35);

    const N = 360;
    this.sepangSamples = [];
    for (let i = 0; i < N; i++) {
      const t = i / N;
      this.sepangSamples.push({
        t,
        pt: this.sepangCurve.getPointAt(t),
        tan: this.sepangCurve.getTangentAt(t)
      });
    }

    // Grass infield / terrain
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(700, 700),
      new THREE.MeshStandardMaterial({ color: 0x0a1912, roughness: 0.95 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(80, -0.04, 50);
    this.trackGroup.add(grass);

    // Build Ribbon Road Geometry + Curbs
    const halfW = 7.2;
    const curbW = 0.8;
    const roadPositions = [];
    const roadIndices = [];
    const redCurbMat = new THREE.MeshStandardMaterial({ color: 0xe11d48 });
    const whiteCurbMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });

    for (let i = 0; i <= N; i++) {
      const s = this.sepangSamples[i % N];
      const right = new THREE.Vector3(-s.tan.z, 0, s.tan.x).normalize();
      const leftPt = s.pt.clone().addScaledVector(right, -halfW);
      const rightPt = s.pt.clone().addScaledVector(right, halfW);
      roadPositions.push(leftPt.x, 0.01, leftPt.z, rightPt.x, 0.01, rightPt.z);

      if (i < N) {
        const b = i * 2;
        roadIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }

      // Curbs every 2 samples
      if (i < N && i % 2 === 0) {
        const mat = (i / 2) % 2 === 0 ? redCurbMat : whiteCurbMat;
        [-halfW - curbW * 0.5, halfW + curbW * 0.5].forEach((offset) => {
          const cPos = s.pt.clone().addScaledVector(right, offset);
          const curb = new THREE.Mesh(new THREE.BoxGeometry(curbW, 0.1, 3.2), mat);
          curb.position.set(cPos.x, 0.05, cPos.z);
          curb.rotation.y = Math.atan2(s.tan.x, s.tan.z);
          this.trackGroup.add(curb);
        });
      }
    }

    // Solid 3D Barriers & Crowds around entire Sepang loop
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.35 });
    const sepangCrowd = [];
    for (let i = 0; i < N; i += 2) {
      const s = this.sepangSamples[i];
      const right = new THREE.Vector3(-s.tan.z, 0, s.tan.x).normalize();
      const rotY = Math.atan2(s.tan.x, s.tan.z);
      [-halfW - 1.1, halfW + 1.1].forEach((bOff) => {
        const bPos = s.pt.clone().addScaledVector(right, bOff);
        const barrier = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.05, 5.2), barrierMat);
        barrier.position.set(bPos.x, 0.52, bPos.z);
        barrier.rotation.y = rotY;
        this.trackGroup.add(barrier);
      });

      if (i % 4 === 0) {
        [-halfW - 2.3, halfW + 2.3, -halfW - 3.4, halfW + 3.4].forEach((cOff) => {
          const cPos = s.pt.clone().addScaledVector(right, cOff);
          sepangCrowd.push({
            x: cPos.x + (Math.random() - 0.5) * 0.7,
            z: cPos.z + (Math.random() - 0.5) * 0.7
          });
        });
      }
    }
    this._addCrowdInstances(sepangCrowd);

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.72, side: THREE.DoubleSide })
    );
    roadMesh.receiveShadow = true;
    this.trackGroup.add(roadMesh);

    // Start/Finish Gantry & Grandstand at t = 0
    const archMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x881337, emissiveIntensity: 0.45 });
    [-7.8, 7.8].forEach((ax) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6.5, 0.8), archMat);
      pillar.position.set(ax, 3.25, 0);
      this.trackGroup.add(pillar);
    });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(16.4, 1.5, 0.7), archMat);
    banner.position.set(0, 6.3, 0);
    this.trackGroup.add(banner);

    // Iconic Sepang Main Grandstand Roof
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(14, 10, 85),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    stand.position.set(-19, 5, 45);
    this.trackGroup.add(stand);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.8, 90),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    roof.position.set(-17, 11.5, 45);
    roof.rotation.z = -0.15;
    this.trackGroup.add(roof);
  }

  _addCrowdInstances(positions) {
    if (!positions.length) return;
    const count = positions.length;
    const bodyGeo = new THREE.CylinderGeometry(0.22, 0.26, 1.15, 7);
    const headGeo = new THREE.SphereGeometry(0.18, 7, 7);
    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });

    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
    const heads = new THREE.InstancedMesh(headGeo, headMat, count);
    const dummy = new THREE.Object3D();
    const palette = [0xe11d48, 0x38bdf8, 0xfacc15, 0x10b981, 0xf97316, 0xa855f7, 0xf8fafc];
    const color = new THREE.Color();

    positions.forEach((p, idx) => {
      const hScale = 0.88 + Math.random() * 0.25;
      dummy.position.set(p.x, 0.58 * hScale, p.z);
      dummy.scale.set(1, hScale, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(idx, dummy.matrix);
      bodies.setColorAt(idx, color.setHex(palette[idx % palette.length]));

      dummy.position.set(p.x, 1.32 * hScale, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      heads.setMatrixAt(idx, dummy.matrix);
    });

    bodies.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    this.trackGroup.add(bodies);
    this.trackGroup.add(heads);
  }

  _getNearestSepangSample(x, z) {
    let best = this.sepangSamples[0];
    let bestDist = Infinity;
    for (let i = 0; i < this.sepangSamples.length; i++) {
      const s = this.sepangSamples[i];
      const dx = x - s.pt.x;
      const dz = z - s.pt.z;
      const d = dx * dx + dz * dz;
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return { sample: best, distSq: bestDist };
  }

  cycleCamera() {
    const order = ['chase', 'side', 'hood'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.camYaw = 0;
    this.camPitch = 0;
    if (this.onCameraChange) this.onCameraChange(next);
    return next;
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (code === 'KeyC' && (this.running || this.countdown > 0 || this.p1)) {
        this.cycleCamera();
        return;
      }
      if (!this.running && this.countdown <= 0) return;

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }

      if (!this.keys.has(code)) {
        this.keys.add(code);
        if (code === 'Space') {
          this.emergencyStop();
          return;
        }
        this._handleKeyPress(code);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  _handleKeyPress(code) {
    if (!this.running || !this.p1) return;
    const p1 = this.p1;

    if (!p1.isElectric && (this.gearMode === 'realistic' || this.gearMode === 'manual')) {
      if (code === 'KeyE' || code === 'KeyQ') {
        if (this.gearMode === 'manual' && !this.keys.has('ShiftLeft')) {
          p1.stalled = true;
          p1.rpm = 0;
          window.SFX?.stall();
          return;
        }
        if (code === 'KeyE' && p1.gear < p1.maxGears) { p1.gear++; window.SFX?.gearShift(p1.hasTurbo); }
        if (code === 'KeyQ' && p1.gear > 0) { p1.gear--; window.SFX?.gearShift(p1.hasTurbo); }
      }
    }

    if (p1.stalled && this.keys.has('ShiftLeft') && this.keys.has('KeyS') && code === 'KeyF') {
      p1.stalled = false;
      p1.rpm = 1200;
      p1.gear = 1;
      window.SFX?.restartEngine();
    }
  }

  _buildRacer(carSpec, modState, isBot = false, laneX = -2.4, forceNitro = false) {
    const turboHp = modState?.turbo ? 75 : 0;
    const scHp = modState?.supercharger ? 95 : 0;
    const bodyHp = modState?.bodykit ? 15 : 0;
    const totalHp = carSpec.hp + turboHp + scHp + bodyHp;

    const tyreGripMap = { street: 1.0, sport: 1.08, semislick: 1.16, dragslick: 1.25 };
    const grip = tyreGripMap[modState?.tyres || 'street'] || 1.0;

    const hpRatio = totalHp / carSpec.hp;
    const baseAccel = (26.82 / carSpec.zeroToSixty) * hpRatio * grip;
    const topSpeedMps = (carSpec.topSpeedMph * 0.44704) * (1 + (hpRatio - 1) * 0.35);

    return {
      carId: carSpec.id,
      name: carSpec.name,
      isElectric: carSpec.category === 'Electric',
      color: modState?.color || carSpec.color,
      rims: modState?.rims || 'stock',
      tyres: modState?.tyres || 'street',
      hasBodykit: !!modState?.bodykit,
      hasCrown: !!modState?.crown,
      hasTurbo: !!modState?.turbo,
      hasSupercharger: !!modState?.supercharger,
      hasNitro: forceNitro || !!(modState?.nitro && carSpec.transmission === 'automatic'),
      nitro: 100,
      nitroActive: false,
      braking: false,
      totalHp,
      baseAccel,
      topSpeedMps,
      x: laneX,
      z: 0,
      heading: 0,
      distance: 0,
      lapT: 0,
      lapsCompleted: 0,
      speedMps: 0,
      wheelRot: 0,
      gear: 1,
      maxGears: carSpec.gears || 6,
      rpm: 900,
      stalled: false,
      finished: false,
      finishTime: 0,
      isBot
    };
  }

  _spawnCarsInScene() {
    while (this.carGroup.children.length > 0) {
      this.carGroup.remove(this.carGroup.children[0]);
    }
    this.p1Mesh = createThreeCar(this.p1.carId, {
      color: this.p1.color,
      rims: this.p1.rims,
      tyres: this.p1.tyres,
      bodykit: this.p1.hasBodykit,
      crown: this.p1.hasCrown
    });
    this.p1Mesh.position.set(this.p1.x, 0, this.p1.z);
    this.carGroup.add(this.p1Mesh);

    this.p2Mesh = createThreeCar(this.p2.carId, {
      color: this.p2.color,
      rims: this.p2.rims,
      tyres: this.p2.tyres,
      bodykit: this.p2.hasBodykit,
      crown: this.p2.hasCrown
    });
    this.p2Mesh.position.set(this.p2.x, 0, this.p2.z);
    this.carGroup.add(this.p2Mesh);
  }

  previewCars(p1Spec, p1Mod, p2Spec) {
    // Player 1 on Left (+2.4), Player 2 / Bot on Right (-2.4)
    this.p1 = this._buildRacer(p1Spec, p1Mod, false, 2.4, false);
    this.p2 = this._buildRacer(p2Spec, {}, true, -2.4, false);
    this._spawnCarsInScene();
    this._draw();
  }

  start({ p1Spec, p1Mod, p2Spec, p2Mod, mode, gearMode, trackDistance, sepangLaps }) {
    this.mode = mode;
    this.gearMode = gearMode;
    this.trackType = String(trackDistance);

    if (this.trackType === 'sepang') {
      this.targetLaps = Number(sepangLaps) || 1;
      // 3 mins (180s) for 1 lap, 4 mins (240s) for 2 laps, 5 mins (300s) for 3 laps
      this.timeLeft = this.targetLaps === 1 ? 180 : this.targetLaps === 2 ? 240 : 300;
      this._buildSepangTrack();
    } else {
      this.trackDistance = Number(trackDistance) || 402;
      this.targetLaps = 1;
      this.timeLeft = 0;
      this._buildDragTrack(this.trackDistance);
    }

    // Player 1 on Left (+2.4), Player 2 / Bot on Right (-2.4)
    this.p1 = this._buildRacer(p1Spec, p1Mod, false, 2.4, false);
    // Give Player 2 regular nitro in 2-player mode to be fair!
    this.p2 = this._buildRacer(p2Spec, p2Mod, mode === 'bot', -2.4, mode === '1v1');
    this._spawnCarsInScene();

    this.running = false;
    this.raceElapsed = 0;
    this.smokeParticles = [];
    while (this.particleGroup.children.length > 0) {
      this.particleGroup.remove(this.particleGroup.children[0]);
    }

    const overlay = document.getElementById('race-overlay');
    const overlayText = document.getElementById('race-overlay-text');
    overlay.classList.remove('hidden');

    let count = 3;
    overlayText.textContent = count;
    this.countdown = count;
    this._updateHud();
    this._draw();
    window.SFX?.countdownBeep(false);

    const timer = setInterval(() => {
      count--;
      if (count > 0) {
        overlayText.textContent = count;
        window.SFX?.countdownBeep(false);
      } else if (count === 0) {
        overlayText.textContent = 'GO!';
        window.SFX?.countdownBeep(true);
        if (!this.p1.isElectric) {
          window.SFX?.startEngine({ hasTurbo: this.p1.hasTurbo, hasSupercharger: this.p1.hasSupercharger });
        }
        this.running = true;
        this.lastTime = performance.now();
        this.rafId = requestAnimationFrame((t) => this._loop(t));
      } else {
        clearInterval(timer);
        overlay.classList.add('hidden');
        this.countdown = 0;
      }
    }, 750);
    this._countdownTimer = timer;
  }

  emergencyStop() {
    if (!this.running && this.countdown <= 0) return;
    this.running = false;
    this.countdown = 0;
    if (this._countdownTimer) clearInterval(this._countdownTimer);
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.SFX?.stopEngine();
    window.SFX?.error();
    if (this.p1) {
      this.p1.speedMps = 0;
      this.p1.rpm = 0;
      this.p1.nitroActive = false;
      this.p1.braking = true;
    }
    if (this.p2) {
      this.p2.speedMps = 0;
      this.p2.rpm = 0;
      this.p2.nitroActive = false;
      this.p2.braking = true;
    }
    this._updateHud();
    this._draw();
    const overlay = document.getElementById('race-overlay');
    const overlayText = document.getElementById('race-overlay-text');
    overlayText.innerHTML = '🛑 EMERGENCY STOP<br><small style="font-size:1.1rem">Race aborted</small>';
    overlay.classList.remove('hidden');
    setTimeout(() => overlay.classList.add('hidden'), 1800);
  }

  _spawnSmoke3D(x, z) {
    if (this.smokeParticles.length > 45) return;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22 + Math.random() * 0.18, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.45 })
    );
    mesh.position.set(x + (Math.random() - 0.5) * 1.1, 0.22, z - 1.2);
    this.particleGroup.add(mesh);
    this.smokeParticles.push({ mesh, life: 0.55, maxLife: 0.55 });
  }

  _updateRacer(r, dt, gas, brake, steer, useNitro) {
    if (r.finished) return;

    r.braking = !!brake;

    if (!r.isBot && r.stalled && this.keys.has('ShiftLeft') && this.keys.has('KeyS') && this.keys.has('KeyF')) {
      r.stalled = false;
      r.rpm = 1200;
      r.gear = 1;
      window.SFX?.restartEngine();
    }

    if (r.stalled) {
      r.speedMps = Math.max(0, r.speedMps - 8 * dt);
      r.rpm = 0;
      r.z += Math.cos(r.heading) * r.speedMps * dt;
      r.x += Math.sin(r.heading) * r.speedMps * dt;
      r.distance += r.speedMps * dt;
      r.wheelRot += r.speedMps * dt * 2.4;
      return;
    }

    const topMph = r.topSpeedMps * 2.23694;
    const gCount = r.maxGears || 6;
    const gearOptimal = (r.gear / gCount) * topMph * 1.05;
    const gearRatio = 3.2 - ((r.gear - 1) / Math.max(1, gCount - 1)) * 2.35;

    if (!r.isElectric && (r.isBot || this.gearMode === 'automatic' || (r === this.p2 && this.mode === '1v1'))) {
      const mph = r.speedMps * 2.23694;
      if (gas && r.gear < gCount && mph > gearOptimal * 0.80) {
        r.gear++;
        if (!r.isBot && r === this.p1) window.SFX?.gearShift(r.hasTurbo);
      } else if (r.gear > 1 && mph < ((r.gear - 1) / gCount) * topMph * 0.65) {
        r.gear--;
        if (!r.isBot && r === this.p1) window.SFX?.gearShift(r.hasTurbo);
      }
    }

    r.nitroActive = false;
    let nitroMult = 1.0;
    let nitroTopMult = 1.0;
    const isKingMyvi = r.carId === 'perodua-myvi';
    if (useNitro && r.hasNitro && r.nitro > 0 && gas) {
      r.nitroActive = true;
      r.nitro = isKingMyvi ? 100 : Math.max(0, r.nitro - 25 * dt);
      nitroMult = isKingMyvi ? 6.5 : 2.15;
      nitroTopMult = isKingMyvi ? 3.5 : 1.0;
    } else if (!isKingMyvi && r.hasNitro && r.nitro < 100) {
      r.nitro = Math.min(100, r.nitro + 18 * dt);
    }

    if (gas && r.gear > 0) {
      const mph = r.speedMps * 2.23694;
      if (r.isElectric) {
        const accel = r.baseAccel * nitroMult;
        r.speedMps = Math.min(r.topSpeedMps * nitroTopMult, r.speedMps + accel * dt + (r.nitroActive ? 14 * dt : 0));
        r.rpm = Math.round((r.speedMps / (r.topSpeedMps * nitroTopMult)) * 16000);
      } else {
        const efficiency = (isKingMyvi && r.nitroActive) ? 1.0 : (mph > gearOptimal ? 0.35 : 1.0);
        const accel = r.baseAccel * (gearRatio / 2.2) * efficiency * nitroMult;
        const finalGearNitroBoost = (!isKingMyvi && r.nitroActive && r.gear === gCount) ? 1.30 : 1.0;
        const gearCapMps = isKingMyvi ? (r.topSpeedMps * nitroTopMult) : (Math.min(r.topSpeedMps, gearOptimal / 2.23694) * finalGearNitroBoost);
        r.speedMps = Math.min(gearCapMps, r.speedMps + accel * dt + (r.nitroActive ? 14 * dt : 0));
        r.rpm = Math.min(8200, 1200 + (mph / gearOptimal) * 6500);
      }

      if (mph < 38 && Math.random() < 0.45) {
        this._spawnSmoke3D(r.x, r.z);
      }
    } else if (brake) {
      r.speedMps = Math.max(0, r.speedMps - 28 * dt);
      r.rpm = Math.max(800, r.rpm - 4000 * dt);
    } else {
      r.speedMps = Math.max(0, r.speedMps - 2.5 * dt);
      r.rpm = Math.max(800, r.rpm - 2500 * dt);
    }

    if (this.trackType === 'sepang') {
      // Steering in Sepang mode
      if (steer !== 0 && r.speedMps > 1) {
        const turnRate = 1.65 * Math.min(1, r.speedMps / 18);
        r.heading += steer * turnRate * dt;
      }
      r.x += Math.sin(r.heading) * r.speedMps * dt;
      r.z += Math.cos(r.heading) * r.speedMps * dt;

      const { sample } = this._getNearestSepangSample(r.x, r.z);
      const t = sample.t;
      // Hard barrier collision: prevent leaving asphalt onto grass or cutting corners
      const right = new THREE.Vector3(-sample.tan.z, 0, sample.tan.x).normalize();
      const relX = r.x - sample.pt.x;
      const relZ = r.z - sample.pt.z;
      const lat = relX * right.x + relZ * right.z;
      const maxLat = 6.35;
      if (Math.abs(lat) > maxLat) {
        const clampedLat = Math.sign(lat) * maxLat;
        r.x = sample.pt.x + right.x * clampedLat;
        r.z = sample.pt.z + right.z * clampedLat;
        r.speedMps *= 0.90;
        const trackHeading = Math.atan2(sample.tan.x, sample.tan.z);
        let diff = trackHeading - r.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        r.heading += diff * 0.35;
      }
      // Lap detection
      if (r.lapT > 0.85 && t < 0.15) {
        r.lapsCompleted++;
      } else if (r.lapT < 0.15 && t > 0.85 && r.lapsCompleted > 0) {
        r.lapsCompleted--;
      }
      r.lapT = t;
      r.distance = r.lapsCompleted + r.lapT;

      if (r.lapsCompleted >= this.targetLaps) {
        r.finished = true;
        r.finishTime = this.raceElapsed;
      }
    } else {
      r.z += r.speedMps * dt;
      r.distance = r.z;
      if (r.distance >= this.trackDistance) {
        r.distance = this.trackDistance;
        r.z = this.trackDistance;
        r.finished = true;
        r.finishTime = this.raceElapsed;
      }
    }

    r.wheelRot += r.speedMps * dt * 2.5;
  }

  _computeBotSepangControls(r) {
    const lookT = (r.lapT + 0.025) % 1;
    const target = this.sepangCurve.getPointAt(lookT);
    const desiredHeading = Math.atan2(target.x - r.x, target.z - r.z);
    let diff = desiredHeading - r.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, diff * 2.2));
    const sharpTurn = Math.abs(diff) > 0.45 && r.speedMps > 32;
    return { gas: !sharpTurn, brake: sharpTurn, steer };
  }

  _loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.raceElapsed += dt;

    if (this.trackType === 'sepang') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
    }

    const p1Gas = this.keys.has('KeyW');
    const p1Brake = this.keys.has('KeyS');
    const p1Steer = (this.keys.has('KeyA') ? 1 : 0) + (this.keys.has('KeyD') ? -1 : 0);
    const p1Nitro = this.keys.has('ShiftLeft');
    this._updateRacer(this.p1, dt, p1Gas, p1Brake, p1Steer, p1Nitro);

    if (this.mode === 'bot') {
      if (this.trackType === 'sepang') {
        const botCtrl = this._computeBotSepangControls(this.p2);
        const botNitro = this.p2.hasNitro && botCtrl.gas && Math.abs(botCtrl.steer) < 0.2;
        this._updateRacer(this.p2, dt, botCtrl.gas, botCtrl.brake, botCtrl.steer, botNitro);
      } else {
        const botNitro = this.p2.hasNitro && this.p2.distance > this.trackDistance * 0.4;
        this._updateRacer(this.p2, dt, true, false, 0, botNitro);
      }
    } else {
      const p2Gas = this.keys.has('ArrowUp');
      const p2Brake = this.keys.has('ArrowDown');
      const p2Steer = (this.keys.has('ArrowLeft') ? 1 : 0) + (this.keys.has('ArrowRight') ? -1 : 0);
      const p2Nitro = this.keys.has('ShiftRight'); // Right Shift for Player 2!
      this._updateRacer(this.p2, dt, p2Gas, p2Brake, p2Steer, p2Nitro);
    }

    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const pt = this.smokeParticles[i];
      pt.life -= dt;
      pt.mesh.position.y += 1.4 * dt;
      pt.mesh.scale.multiplyScalar(1 + 1.8 * dt);
      pt.mesh.material.opacity = Math.max(0, (pt.life / pt.maxLife) * 0.45);
      if (pt.life <= 0) {
        this.particleGroup.remove(pt.mesh);
        this.smokeParticles.splice(i, 1);
      }
    }

    this._updateHud();
    this._draw();
    if (!this.p1.isElectric) {
      window.SFX?.updateEngine(this.p1.rpm, this.p1.stalled, this.p1.nitroActive);
    }

    const timeExpired = this.trackType === 'sepang' && this.timeLeft <= 0;
    if (this.p1.finished || this.p2.finished || timeExpired) {
      this.running = false;
      let p1Won = false;
      let isTie = false;
      if (timeExpired) {
        const p1Prog = this.p1.lapsCompleted + this.p1.lapT;
        const p2Prog = this.p2.lapsCompleted + this.p2.lapT;
        if (Math.abs(p1Prog - p2Prog) < 0.01) {
          isTie = true;
        } else {
          p1Won = p1Prog > p2Prog;
        }
      } else if (this.p1.finished && this.p2.finished && (this.p1.finishTime.toFixed(1) === this.p2.finishTime.toFixed(1) || Math.abs(this.p1.finishTime - this.p2.finishTime) < 0.05)) {
        isTie = true;
      } else {
        p1Won = this.p1.finished && (!this.p2.finished || this.p1.finishTime < this.p2.finishTime);
      }
      window.SFX?.finish(p1Won || isTie);
      this.onFinish({
        p1Won,
        isTie,
        p1Time: this.trackType === 'sepang'
          ? `${this.p1.lapsCompleted}/${this.targetLaps} Laps`
          : (this.p1.finished ? `${this.p1.finishTime.toFixed(2)}s` : 'DNF'),
        p2Time: this.trackType === 'sepang'
          ? `${this.p2.lapsCompleted}/${this.targetLaps} Laps`
          : (this.p2.finished ? `${this.p2.finishTime.toFixed(2)}s` : 'DNF')
      });
      return;
    }

    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _updateHud() {
    const p1Kmh = Math.round(this.p1.speedMps * 3.6);
    const p2Kmh = Math.round(this.p2.speedMps * 3.6);

    document.getElementById('p1-speed').textContent = p1Kmh;
    document.getElementById('p1-rpm').textContent = Math.round(this.p1.rpm);
    document.getElementById('p1-gear-badge').textContent = this.p1.isElectric
      ? 'EV'
      : (this.p1.stalled ? 'STALL' : (this.p1.gear === 0 ? 'N' : this.p1.gear));
    const p1MaxRpm = this.p1.isElectric ? 16000 : 8200;
    document.getElementById('p1-rpm-bar').style.width = `${Math.min(100, (this.p1.rpm / p1MaxRpm) * 100)}%`;

    document.getElementById('p1-stall-alert').classList.toggle('hidden', !this.p1.stalled);

    const nitroWrap = document.getElementById('p1-nitro-wrap');
    if (this.p1.hasNitro) {
      nitroWrap.classList.remove('hidden');
      document.getElementById('p1-nitro').value = this.p1.nitro;
    } else {
      nitroWrap.classList.add('hidden');
    }

    document.getElementById('p2-speed').textContent = p2Kmh;
    document.getElementById('p2-rpm').textContent = Math.round(this.p2.rpm);
    document.getElementById('p2-gear-badge').textContent = this.p2.isElectric ? 'EV' : this.p2.gear;
    const p2MaxRpm = this.p2.isElectric ? 16000 : 8200;
    document.getElementById('p2-rpm-bar').style.width = `${Math.min(100, (this.p2.rpm / p2MaxRpm) * 100)}%`;

    const p2NitroWrap = document.getElementById('p2-nitro-wrap');
    if (p2NitroWrap) {
      if (this.p2.hasNitro && this.mode === '1v1') {
        p2NitroWrap.classList.remove('hidden');
        document.getElementById('p2-nitro').value = this.p2.nitro;
      } else {
        p2NitroWrap.classList.add('hidden');
      }
    }

    // Sepang Timer & Laps
    const timerBadge = document.getElementById('sepang-timer-badge');
    if (timerBadge) {
      if (this.trackType === 'sepang') {
        timerBadge.classList.remove('hidden');
        const mins = Math.floor(this.timeLeft / 60);
        const secs = Math.floor(this.timeLeft % 60).toString().padStart(2, '0');
        timerBadge.textContent = `⏱️ ${mins}:${secs} • P1: L${Math.min(this.targetLaps, this.p1.lapsCompleted + 1)}/${this.targetLaps} | P2: L${Math.min(this.targetLaps, this.p2.lapsCompleted + 1)}/${this.targetLaps}`;
      } else {
        timerBadge.classList.add('hidden');
      }
    }

    // Progress Bar below racetrack
    const p1Pct = this.trackType === 'sepang'
      ? Math.min(100, ((this.p1.lapsCompleted + this.p1.lapT) / this.targetLaps) * 100)
      : Math.min(100, (this.p1.distance / this.trackDistance) * 100);
    const p2Pct = this.trackType === 'sepang'
      ? Math.min(100, ((this.p2.lapsCompleted + this.p2.lapT) / this.targetLaps) * 100)
      : Math.min(100, (this.p2.distance / this.trackDistance) * 100);

    const p1Dot = document.getElementById('progress-p1');
    const p2Dot = document.getElementById('progress-p2');
    if (p1Dot) p1Dot.style.left = `${p1Pct}%`;
    if (p2Dot) p2Dot.style.left = `${p2Pct}%`;
  }

  _updateCarMesh(r, mesh) {
    if (!r || !mesh) return;
    mesh.position.set(r.x, 0, r.z);
    mesh.rotation.y = r.heading;
    mesh.userData.wheels.forEach((w) => { w.rotation.x = r.wheelRot; });
    const flames = mesh.userData.nitroFlames;
    flames.visible = r.nitroActive;
    if (r.nitroActive) {
      flames.scale.z = 0.85 + Math.random() * 0.55;
    }
    // Light up brake lights when braking!
    if (mesh.userData.tailMat) {
      mesh.userData.tailMat.color.setHex(r.braking ? 0xff1e42 : 0x6b1018);
    }
  }

  _positionCameraForRacer(cam, r, aspect) {
    const speedRatio = Math.min(1, r.speedMps / 85);
    const fwdX = Math.sin(r.heading);
    const fwdZ = Math.cos(r.heading);

    cam.aspect = aspect;
    if (this.cameraMode === 'chase') {
      const shake = r.nitroActive ? (Math.random() - 0.5) * 0.14 : 0;
      const targetNitroFov = r.nitroActive ? 16 : 0;
      r.fovBoost = (r.fovBoost || 0) + (targetNitroFov - (r.fovBoost || 0)) * 0.14;
      cam.fov = 54 + speedRatio * 20 + r.fovBoost;
      cam.updateProjectionMatrix();

      const isOrbiting = (r === this.p1) && (Math.abs(this.camYaw) > 0.01 || Math.abs(this.camPitch) > 0.01);
      const totalYaw = r.heading + (r === this.p1 ? this.camYaw : 0);
      const pitch = r === this.p1 ? this.camPitch : 0;
      const distBack = isOrbiting ? 6.8 : (7.6 + speedRatio * 1.2 + (r.nitroActive ? 0.9 : 0));
      const camX = r.x - Math.sin(totalYaw) * Math.cos(pitch) * distBack + shake;
      const camY = (isOrbiting ? 2.2 : 2.85) + Math.sin(pitch) * 4.5 + shake * 0.5;
      const camZ = r.z - Math.cos(totalYaw) * Math.cos(pitch) * distBack;

      cam.position.set(camX, camY, camZ);
      // Aim directly at the back/center of the user's car
      cam.lookAt(r.x, 0.9, r.z);
    } else if (this.cameraMode === 'side') {
      // Enhanced cinematic 3/4 side view
      const targetNitroFov = r.nitroActive ? 10 : 0;
      r.fovBoost = (r.fovBoost || 0) + (targetNitroFov - (r.fovBoost || 0)) * 0.14;
      cam.fov = 48 + speedRatio * 10 + r.fovBoost;
      cam.updateProjectionMatrix();
      const sideX = -Math.cos(r.heading);
      const sideZ = Math.sin(r.heading);
      cam.position.set(
        r.x + sideX * 10.5 - fwdX * 2.2,
        2.55,
        r.z + sideZ * 10.5 - fwdZ * 2.2
      );
      cam.lookAt(r.x + fwdX * 3.5, 0.85, r.z + fwdZ * 3.5);
    } else {
      // Hood cam
      const targetNitroFov = r.nitroActive ? 16 : 0;
      r.fovBoost = (r.fovBoost || 0) + (targetNitroFov - (r.fovBoost || 0)) * 0.14;
      cam.fov = 64 + speedRatio * 16 + r.fovBoost;
      cam.updateProjectionMatrix();
      cam.position.set(r.x + fwdX * 1.15, 1.42, r.z + fwdZ * 1.15);
      cam.lookAt(r.x + fwdX * 28, 1.05, r.z + fwdZ * 28);
    }
  }

  _draw() {
    this._updateCarMesh(this.p1, this.p1Mesh);
    this._updateCarMesh(this.p2, this.p2Mesh);

    const size = new THREE.Vector2();
    this.renderer.getSize(size);
    const clientW = this.canvas.clientWidth;
    if (clientW > 0 && Math.abs(clientW - size.x) > 1) {
      this.renderer.setSize(clientW, 420, false);
      this.renderer.getSize(size);
    }
    const w = size.x;
    const h = size.y;

    if (this.mode === '1v1') {
      // Split-screen 2 POVs: P1 Left, P2 Right
      const halfW = Math.floor(w / 2);
      this.renderer.setScissorTest(true);

      this.renderer.setViewport(0, 0, halfW, h);
      this.renderer.setScissor(0, 0, halfW, h);
      this._positionCameraForRacer(this.camera, this.p1, halfW / h);
      this.renderer.render(this.scene, this.camera);

      this.renderer.setViewport(halfW, 0, w - halfW, h);
      this.renderer.setScissor(halfW, 0, w - halfW, h);
      this._positionCameraForRacer(this.cameraP2, this.p2, (w - halfW) / h);
      this.renderer.render(this.scene, this.cameraP2);

      this.renderer.setScissorTest(false);
    } else {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this._positionCameraForRacer(this.camera, this.p1, w / h);
      this.renderer.render(this.scene, this.camera);
    }
  }
}
