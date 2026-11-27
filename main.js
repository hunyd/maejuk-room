import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// ---- 공간 치수 (m) ----
const ROOM_R = 7.0;          // 곡면 벽 반지름
const ROOM_H = 5.8;          // 대숲 캐노피(천장) 높이
const GROVE_IN = 4.4;        // 대숲이 시작되는 반지름
const DAIS_R = 1.2;          // 원형 단 반지름
const DAIS_H = 0.14;
const FENCE_R = 1.78;        // 펜스 반지름 (단과 0.58m 여유)
const PEDESTAL_H = 0.95;     // 매병 전시대 높이
const CAM_MAX_R = 4.05;      // 카메라가 대숲·벽 안쪽에 머무르도록

const isMobile = matchMedia('(pointer: coarse)').matches;
const rand = mulberry32(20261127);

// ---- 렌더러 · 씬 ----
const renderer = new THREE.WebGLRenderer({ antialias: !isMobile || devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.setAttribute('aria-label', '대숲 속 청자 매병 전시 공간. 드래그로 회전, 휠 또는 두 손가락으로 확대·축소');
renderer.domElement.setAttribute('role', 'img');
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const FOG = new THREE.Color(0xc4d1c8);
scene.background = FOG.clone();
scene.fog = new THREE.FogExp2(FOG, 0.11);

const portrait = () => innerWidth < innerHeight;
const camera = new THREE.PerspectiveCamera(portrait() ? 62 : 40, innerWidth / innerHeight, 0.05, 40);
if (portrait()) camera.position.set(0, 2.9, 2.75); else camera.position.set(0, 2.05, 3.55);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.15, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = false;
controls.rotateSpeed = 0.5;
controls.zoomSpeed = 0.8;
controls.minDistance = 0.65;
controls.maxDistance = CAM_MAX_R;
controls.minPolarAngle = 0.3;
controls.maxPolarAngle = 1.6;
controls.update();

// 유약 반사용 환경맵 (약하게만 사용)
const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const manager = new THREE.LoadingManager();
const loaderEl = document.getElementById('loader');
manager.onProgress = (_, loaded, total) => loaderEl.setAttribute('aria-valuenow', String(Math.round(loaded / total * 100)));

// ---- 조명 ----
scene.add(new THREE.HemisphereLight(0xf2f6ef, 0x8a7a66, 2.2));
const sun = new THREE.DirectionalLight(0xfff8ea, 1.4);
sun.position.set(0.6, 6, 0.4);
scene.add(sun);

const key = new THREE.SpotLight(0xfff6ea, 22, 9, 0.24, 0.75, 2);
key.position.set(1.1, 4.6, 2.0);
key.castShadow = true;
key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
key.shadow.camera.near = 2; key.shadow.camera.far = 8;
key.shadow.bias = -0.0002; key.shadow.normalBias = 0.02;
scene.add(key, key.target);

const rim = new THREE.SpotLight(0xe6f0ea, 12, 9, 0.3, 0.8, 2);
rim.position.set(-1.6, 4.0, -2.4);
scene.add(rim, rim.target);

const fill = new THREE.PointLight(0xd9c9b0, 0.9, 5, 2);
fill.position.set(-1.2, 1.6, 2.2);
scene.add(fill);

// ---- 바닥: 어두운 목재 ----
const floorTex = canvasTexture(1024, 1024, drawWood);
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
floorTex.repeat.set(5, 5);
floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(ROOM_R, 96),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.68, metalness: 0, envMap, envMapIntensity: 0.15 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// ---- 벽: 곡면 미장 + 상단 간접광 ----
const wallMap = canvasTexture(512, 512, drawPlaster);
wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping;
wallMap.repeat.set(10, 2);
const wallGlow = canvasTexture(4, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0.0, '#f4f7f1');
  gr.addColorStop(0.08, '#ffffff');
  gr.addColorStop(0.35, '#dde7df');
  gr.addColorStop(0.75, '#b9c8bd');
  gr.addColorStop(1.0, '#a9b6aa');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(ROOM_R, ROOM_R, ROOM_H, 128, 1, true),
  new THREE.MeshStandardMaterial({ color: 0xb8b4a6, map: wallMap, roughness: 0.95, emissive: 0xffffff, emissiveMap: wallGlow, emissiveIntensity: 0.8, side: THREE.BackSide, fog: false })
);
wall.position.y = ROOM_H / 2;
scene.add(wall);

// ---- 천장: 대숲 캐노피 (잎 그림자 패턴 + 드문 빛 틈) ----
const canopyTex = canvasTexture(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048, drawCanopy);
const canopy = new THREE.Mesh(new THREE.CircleGeometry(ROOM_R, 96), new THREE.MeshBasicMaterial({ map: canopyTex, fog: false }));
canopy.rotation.x = Math.PI / 2;
canopy.position.y = ROOM_H;
scene.add(canopy);

// ---- 대숲 ----
const bambooTex = canvasTexture(64, 512, drawBamboo);
bambooTex.wrapT = THREE.RepeatWrapping;
bambooTex.repeat.set(1, 6);
const stalkGeo = new THREE.CylinderGeometry(1, 1, 1, 9, 1, true).translate(0, 0.5, 0);
const stalkPos = scatterAnnulus(GROVE_IN, ROOM_R - 0.15, isMobile ? 170 : 230, 0.3);
const stalks = new THREE.InstancedMesh(stalkGeo, new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.55 }), stalkPos.length);
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
stalkPos.forEach(([x, z], i) => {
  const r = 0.03 + rand() * 0.04;
  e.set((rand() - 0.5) * 0.09, 0, (rand() - 0.5) * 0.09);
  q.setFromEuler(e);
  m4.compose(p.set(x, 0, z), q, s.set(r, ROOM_H + 0.3, r));
  stalks.setMatrixAt(i, m4);
  stalks.setColorAt(i, c.setHSL(0.26 + rand() * 0.06, 0.14 + rand() * 0.1, 0.6 + rand() * 0.2));
});
scene.add(stalks);

// 대나무 잎 (인스턴스 평면 + 바람에 흔들림)
const leafTex = canvasTexture(256, 256, drawLeaves);
const leafMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, color: 0xa3b5a6 });
const sway = { value: 0 };
leafMat.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = sway;
  sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec3 ip = instanceMatrix[3].xyz;
    float ph = ip.x * 1.7 + ip.z * 1.3;
    transformed.x += sin(uTime * 0.9 + ph) * 0.05 * (position.y + 0.5);
    transformed.z += cos(uTime * 0.7 + ph) * 0.04 * (position.y + 0.5);`);
};
const leafCount = isMobile ? 420 : 700;
const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.1), leafMat, leafCount);
for (let i = 0; i < leafCount; i++) {
  const [x, z] = stalkPos[Math.floor(rand() * stalkPos.length)];
  const y = 2.6 + Math.pow(rand(), 0.6) * (ROOM_H - 2.8);
  e.set((rand() - 0.5) * 0.8, rand() * Math.PI * 2, (rand() - 0.5) * 0.6);
  q.setFromEuler(e);
  const k = 0.7 + rand() * 0.7;
  m4.compose(p.set(x + (rand() - 0.5) * 0.6, y, z + (rand() - 0.5) * 0.6), q, s.set(k, k, k));
  leaves.setMatrixAt(i, m4);
  leaves.setColorAt(i, c.setHSL(0.3, 0.1 + rand() * 0.1, 0.5 + rand() * 0.35));
}
scene.add(leaves);

// ---- 위에서 가늘게 내려오는 빛줄기 (가산 블렌딩 원뿔) ----
const shaftMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uColor: { value: new THREE.Color(0xfffbef) }, uStrength: { value: 0.11 } },
  vertexShader: `varying vec2 vUv; varying float vFacing;
    void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0);
      vec3 n = normalize(normalMatrix * normal); vFacing = abs(dot(n, normalize(-mv.xyz)));
      gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying vec2 vUv; varying float vFacing;
    void main(){ float a = pow(vFacing, 2.5) * smoothstep(0.0, 0.85, vUv.y) * uStrength; gl_FragColor = vec4(uColor * a, 1.0); }`,
});
[[0, 0, 0.42, 1.0], [2.6, -1.4, 0.3, 0.55], [-2.2, -2.3, 0.26, 0.5], [-3.0, 1.6, 0.22, 0.4], [1.4, 2.9, 0.2, 0.35]].forEach(([x, z, r, k]) => {
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r, ROOM_H, 24, 1, true).translate(0, ROOM_H / 2, 0), shaftMat.clone());
  shaft.material.uniforms.uStrength.value = 0.32 * k;
  shaft.position.set(x, 0, z);
  shaft.renderOrder = 2;
  scene.add(shaft);
});

// ---- 원형 단 ----
const daisMat = new THREE.MeshStandardMaterial({ color: 0x8f877a, roughness: 0.78, envMap, envMapIntensity: 0.15 });
const daisProfile = [];
daisProfile.push(new THREE.Vector2(0, 0.0));
daisProfile.push(new THREE.Vector2(DAIS_R - 0.12, 0.0));   // 하부: 살짝 들어간 받침
daisProfile.push(new THREE.Vector2(DAIS_R - 0.12, 0.035));
daisProfile.push(new THREE.Vector2(DAIS_R - 0.03, 0.04));
for (let i = 0; i <= 8; i++) {                               // 부드러운 둥근 가장자리
  const a = -Math.PI / 2 + (i / 8) * Math.PI;
  daisProfile.push(new THREE.Vector2(DAIS_R - 0.05 + Math.cos(a) * 0.05, 0.09 + Math.sin(a) * 0.05));
}
daisProfile.push(new THREE.Vector2(0, DAIS_H));
const dais = new THREE.Mesh(new THREE.LatheGeometry(daisProfile, 128), daisMat);
dais.receiveShadow = true;
scene.add(dais);

// ---- 펜스: 가는 원형 난간 + 바깥으로 기운 지지대 ----
const fenceMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.5, metalness: 0.4, envMap, envMapIntensity: 0.2 });
const RAIL_H = 0.62, LEAN = 0.07, POSTS = 20;
const rail = new THREE.Mesh(new THREE.TorusGeometry(FENCE_R + RAIL_H * Math.tan(LEAN), 0.009, 8, 192), fenceMat);
rail.rotation.x = Math.PI / 2;
rail.position.y = RAIL_H;
scene.add(rail);
const postGeo = new THREE.CylinderGeometry(0.007, 0.009, RAIL_H / Math.cos(LEAN), 8).translate(0, RAIL_H / Math.cos(LEAN) / 2, 0);
const posts = new THREE.InstancedMesh(postGeo, fenceMat, POSTS);
for (let i = 0; i < POSTS; i++) {
  const a = (i / POSTS) * Math.PI * 2 + Math.PI / POSTS;
  const obj = new THREE.Object3D();
  obj.position.set(Math.cos(a) * FENCE_R, 0, Math.sin(a) * FENCE_R);
  obj.rotation.y = -a;
  obj.rotateZ(-LEAN);                   // 바깥쪽으로 기울임
  obj.updateMatrix();
  posts.setMatrixAt(i, obj.matrix);
}
scene.add(posts);

// ---- 떠다니는 매화 꽃잎 ----
const PETALS = isMobile ? 60 : 110;
const petalGeo = new THREE.BufferGeometry();
const petalArr = new Float32Array(PETALS * 3), petalSeed = new Float32Array(PETALS);
for (let i = 0; i < PETALS; i++) {
  const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 3.8;
  petalArr.set([Math.cos(a) * r, rand() * ROOM_H, Math.sin(a) * r], i * 3);
  petalSeed[i] = rand() * 100;
}
petalGeo.setAttribute('position', new THREE.BufferAttribute(petalArr, 3));
const petals = new THREE.Points(petalGeo, new THREE.PointsMaterial({
  size: 0.03, map: canvasTexture(32, 32, drawPetal), color: 0xf6dfe0, transparent: true, opacity: 0.9, depthWrite: false,
}));
scene.add(petals);

// ---- 매병 + 전시대 ----
const gltf = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
const normalTex = new THREE.TextureLoader(manager).load('assets/maebyeong_normal.jpg', (t) => { t.flipY = false; t.needsUpdate = true; });
normalTex.flipY = false;

gltf.load('assets/maebyeong.glb', ({ scene: model }) => {
  model.scale.setScalar(0.001);                  // mm → m (원본 비율 유지)
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());

  model.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material;
    old.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    o.material = new THREE.MeshPhysicalMaterial({
      map: old.map, normalMap: normalTex, normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.32, clearcoat: 0.85, clearcoatRoughness: 0.14, envMap, envMapIntensity: 0.4,
    });
    old.dispose();
    o.castShadow = true;
    o.receiveShadow = true;
  });

  // 전시대: 지름 = 가로·깊이 중 큰 값 × 1.16, 무광 검정
  const dia = Math.max(size.x, size.z) * 1.16;
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(dia / 2, dia / 2, PEDESTAL_H, 64),
    new THREE.MeshStandardMaterial({ color: 0x232422, roughness: 0.92 })
  );
  pedestal.position.y = DAIS_H + PEDESTAL_H / 2;
  pedestal.castShadow = pedestal.receiveShadow = true;
  scene.add(pedestal);

  // 모델 바닥을 전시대 상단에 정확히 접지
  const top = DAIS_H + PEDESTAL_H;
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, top - box.min.y, -center.z);
  scene.add(model);

  const vaseMid = new THREE.Vector3(0, top + size.y * 0.5, 0);
  key.target.position.copy(vaseMid);
  rim.target.position.copy(vaseMid);
  key.shadow.camera.updateProjectionMatrix();

  window.__exhibit = { vaseHeight: size.y, vaseBottom: new THREE.Box3().setFromObject(model).min.y, pedestalTop: top, pedestalDia: dia };
});

manager.onLoad = () => {
  loaderEl.classList.add('done');
  document.getElementById('fade').classList.add('done');
};

// ---- 배경음 ----
const bgm = document.getElementById('bgm');
const btn = document.getElementById('sound');
bgm.volume = 0.45;
btn.addEventListener('click', async () => {
  if (bgm.paused) {
    try { await bgm.play(); } catch (err) { console.warn(err); }
  } else {
    bgm.pause();
  }
});
const syncBtn = () => {
  const on = !bgm.paused;
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? '배경음 일시정지' : '배경음 재생');
};
bgm.addEventListener('play', syncBtn);
bgm.addEventListener('pause', syncBtn);

// ---- 루프 ----
const clock = new THREE.Clock();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (!reduceMotion) {
    sway.value = t;
    const arr = petalGeo.attributes.position.array;
    for (let i = 0; i < PETALS; i++) {
      arr[i * 3 + 1] -= dt * (0.05 + (petalSeed[i] % 1) * 0.05);
      arr[i * 3] += Math.sin(t * 0.4 + petalSeed[i]) * dt * 0.04;
      if (arr[i * 3 + 1] < 0.02) arr[i * 3 + 1] = ROOM_H - 0.2;
    }
    petalGeo.attributes.position.needsUpdate = true;
  }
  controls.update();
  clampCamera();
  renderer.render(scene, camera);
});

function clampCamera() {
  const pos = camera.position;
  const hr = Math.hypot(pos.x, pos.z);
  if (hr > CAM_MAX_R) { pos.x *= CAM_MAX_R / hr; pos.z *= CAM_MAX_R / hr; }
  pos.y = THREE.MathUtils.clamp(pos.y, 0.3, ROOM_H - 0.8);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = portrait() ? 62 : 40;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ================= 절차적 텍스처 =================
function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function drawWood(g, w, h) {
  const planks = 10, pw = w / planks;
  for (let i = 0; i < planks; i++) {
    let y = -rand() * h;
    while (y < h) {
      const len = h * (0.45 + rand() * 0.5);
      const l = 36 + rand() * 6;
      g.fillStyle = `hsl(${28 + rand() * 6}, ${14 + rand() * 6}%, ${l}%)`;
      g.fillRect(i * pw, y, pw, len);
      // 은은한 나뭇결
      for (let k = 0; k < 26; k++) {
        const x0 = i * pw + rand() * pw;
        g.strokeStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '120,80,50'},${0.05 + rand() * 0.08})`;
        g.lineWidth = 0.6 + rand() * 1.4;
        g.beginPath();
        g.moveTo(x0, y);
        for (let yy = 0; yy <= len; yy += 16) g.lineTo(x0 + Math.sin(yy * 0.02 + k) * 2.2, y + yy);
        g.stroke();
      }
      // 판 끝 이음매
      g.fillStyle = 'rgba(60,40,25,.45)';
      g.fillRect(i * pw, y + len - 1.5, pw, 1.5);
      y += len;
    }
    // 판 사이 이음매
    g.fillStyle = 'rgba(60,40,25,.5)';
    g.fillRect(i * pw, 0, 2, h);
    g.fillStyle = 'rgba(255,220,180,.04)';
    g.fillRect(i * pw + 2, 0, 1, h);
  }
}

function drawPlaster(g, w, h) {
  g.fillStyle = '#6b6456'; g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 26;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 140; k++) {               // 흙손 자국
    g.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,240,220'},0.035)`;
    g.beginPath();
    g.ellipse(rand() * w, rand() * h, 20 + rand() * 60, 6 + rand() * 14, rand() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
}

function drawCanopy(g, w, h) {
  const cx = w / 2, sc = w / 2048;
  const bg = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
  bg.addColorStop(0, '#fbfcf6'); bg.addColorStop(0.35, '#e3ebe2'); bg.addColorStop(1, '#a9b8ad');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // 잎 그림자 (작고 섬세한 패턴, 가장자리로 갈수록 촘촘)
  for (let k = 0; k < 3200; k++) {
    const a = rand() * Math.PI * 2, r = Math.pow(rand(), 0.45) * w * 0.5;
    const x = cx + Math.cos(a) * r, y = cx + Math.sin(a) * r;
    g.save(); g.translate(x, y); g.rotate(rand() * Math.PI * 2);
    g.fillStyle = `rgba(${90 + rand() * 30},${110 + rand() * 30},${98 + rand() * 25},${0.12 + rand() * 0.25 * (r / (w * 0.5))})`;
    leafPath(g, 0, 0, (14 + rand() * 26) * sc, (2 + rand() * 3) * sc); g.fill();
    g.restore();
  }
  // 드문 빛 틈
  for (let k = 0; k < 60; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * w * 0.46;
    const x = cx + Math.cos(a) * r, y = cx + Math.sin(a) * r, rr = (2 + rand() * 4) * sc;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr * 4);
    gr.addColorStop(0, 'rgba(255,255,250,1)'); gr.addColorStop(0.3, 'rgba(255,252,240,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - rr * 4, y - rr * 4, rr * 8, rr * 8);
  }
  // 작품 위 천창
  const gc = g.createRadialGradient(cx, cx, 0, cx, cx, w * 0.1);
  gc.addColorStop(0, 'rgba(255,255,252,1)'); gc.addColorStop(1, 'rgba(255,255,252,0)');
  g.fillStyle = gc; g.fillRect(0, 0, w, h);
}

function drawBamboo(g, w, h) {
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, '#2b3029'); gr.addColorStop(0.45, '#8a917f'); gr.addColorStop(0.6, '#a2a691'); gr.addColorStop(1, '#2b3029');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 128) {           // 마디
    g.fillStyle = 'rgba(15,18,14,.55)'; g.fillRect(0, y, w, 3);
    g.fillStyle = 'rgba(230,230,210,.25)'; g.fillRect(0, y + 3, w, 2);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, y + 5, w, 10);
  }
  for (let k = 0; k < 40; k++) {               // 세로 결
    g.fillStyle = `rgba(0,0,0,${0.03 + rand() * 0.05})`;
    g.fillRect(rand() * w, 0, 1, h);
  }
}

function drawLeaves(g, w, h) {
  g.clearRect(0, 0, w, h);
  const n = 7 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 0.9 + (i / (n - 1)) * Math.PI * 0.8 + (rand() - 0.5) * 0.2;
    g.save(); g.translate(w * 0.5, h * 0.18); g.rotate(a + Math.PI / 2);
    g.fillStyle = `hsl(${95 + rand() * 25}, ${8 + rand() * 10}%, ${45 + rand() * 25}%)`;
    leafPath(g, 0, 0, h * (0.52 + rand() * 0.22), h * 0.05);
    g.fill(); g.restore();
  }
  g.strokeStyle = '#5a5f52'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(w * 0.5, 0); g.lineTo(w * 0.5, h * 0.2); g.stroke();
}

function leafPath(g, x, y, len, wid) {
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + len * 0.35, y - wid, x + len, y);
  g.quadraticCurveTo(x + len * 0.35, y + wid, x, y);
  g.closePath();
}

function drawPetal(g, w, h) {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

function scatterAnnulus(r0, r1, n, minGap) {
  const pts = [];
  let tries = 0;
  while (pts.length < n && tries++ < n * 40) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0));
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (pts.every(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 > minGap * minGap)) pts.push([x, z]);
  }
  return pts;
}

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
