import * as THREE from 'three';
import { createThreeCar } from '/three-car.js';

export class GarageShowroom3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.carMesh = null;
    this.angle = 0.7;
    this.pitch = 0.35;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;

    this._init();
    this._bindDrag();
    this._animate();
  }

  _init() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.canvas.clientWidth || 520, 260, false);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, (this.canvas.clientWidth || 520) / 260, 0.1, 50);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.9);
    this.scene.add(hemi);

    const spot = new THREE.SpotLight(0xffffff, 45, 25, Math.PI / 4, 0.4);
    spot.position.set(3, 7, 4);
    this.scene.add(spot);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
    rimLight.position.set(-4, 3, -4);
    this.scene.add(rimLight);

    // Turntable Platform + Neon Ring
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.1, 3.3, 0.16, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.25 })
    );
    disc.position.y = -0.08;
    this.scene.add(disc);

    const neonRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.05, 0.035, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    neonRing.rotation.x = Math.PI / 2;
    neonRing.position.y = 0.01;
    this.scene.add(neonRing);

    this.carHolder = new THREE.Group();
    this.scene.add(this.carHolder);
  }

  _bindDrag() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.angle -= dx * 0.012;
      this.pitch = Math.max(0.15, Math.min(0.85, this.pitch + dy * 0.008));
    });
    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
  }

  setCar(carId, opts) {
    while (this.carHolder.children.length > 0) {
      this.carHolder.remove(this.carHolder.children[0]);
    }
    this.carMesh = createThreeCar(carId, opts);
    this.carHolder.add(this.carMesh);
  }

  resize() {
    const w = this.canvas.parentElement?.clientWidth || 520;
    const h = 260;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    if (!this.dragging) {
      this.angle += 0.006;
    }
    const radius = 6.2;
    this.camera.position.set(
      Math.sin(this.angle) * Math.cos(this.pitch) * radius,
      Math.sin(this.pitch) * radius + 0.5,
      Math.cos(this.angle) * Math.cos(this.pitch) * radius
    );
    this.camera.lookAt(0, 0.65, 0);
    this.renderer.render(this.scene, this.camera);
  }
}

// Shared single-context 3D thumbnail renderer for Dealership cards
const _thumbCache = new Map();
let _thumbRenderer = null;
let _thumbScene = null;
let _thumbCam = null;

export function renderCarThumbnail3D(carId, color) {
  const key = `${carId}:${color}`;
  if (_thumbCache.has(key)) return _thumbCache.get(key);

  if (!_thumbRenderer) {
    _thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    _thumbRenderer.setSize(320, 150, false);
    _thumbScene = new THREE.Scene();
    _thumbCam = new THREE.PerspectiveCamera(38, 320 / 150, 0.1, 40);
    _thumbCam.position.set(4.5, 1.9, 4.7);
    _thumbCam.lookAt(0, 0.55, 0);

    _thumbScene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.0));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(5, 8, 6);
    _thumbScene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-5, 3, -5);
    _thumbScene.add(rimLight);
  }

  const car = createThreeCar(carId, { color });
  _thumbScene.add(car);
  _thumbRenderer.render(_thumbScene, _thumbCam);
  const dataUrl = _thumbRenderer.domElement.toDataURL('image/png');
  _thumbScene.remove(car);

  _thumbCache.set(key, dataUrl);
  return dataUrl;
}
