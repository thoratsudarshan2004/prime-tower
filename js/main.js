import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBuilding } from './building.js';
import { createInterior, ROOMS, TOUR_ROOMS, roomAt } from './interior.js';
import { createLevelView } from './levelView.js';
import { createWalker } from './walker.js';
import { createMinimap } from './minimap.js';
import { createRoomLabels, createFlatPins, roomDims } from './overlays.js';
import { createGuide } from './guide.js';
import { createPanorama } from './panorama.js';
import { themeFor } from './themes.js';
import { createExplore } from './explore.js';
import { createEnquiry } from './enquiry.js';
import {
  PROJECT, FLOORS, UNITS_PER_FLOOR, FLATS,
  STATUS_LABELS, findFlat, flatAt, ordinal, RENDERS_360, CONTACT,
} from './data.js';

const $ = (id) => document.getElementById(id);
const FLAT_CAMERA_OFFSET = new THREE.Vector3(6, 4, 24);
const LEVEL_CAMERA_OFFSET = new THREE.Vector3(26, 4, 70);
const TWEEN_SECONDS = 0.9;
const MOBILE_BREAKPOINT = 760;
const PANEL_WIDTH = 316;
const WHEEL_THROTTLE_MS = 180;
const LOADER_MS = 1100;
const CLICK_SLOP_PX = 5;
const START_LEVEL = 5;

// ---------- renderer & scenes ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
$('viewport').appendChild(renderer.domElement);
const canvas = renderer.domElement;

const building = createBuilding();
const interior = createInterior(renderer);
/** Room camera, with the current flat theme's override (e.g. to face its bed). */
const viewOf = (room) => interior.theme.views?.[room.id] ?? room;
const levelView = createLevelView(interior);

const extCamera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
extCamera.position.set(42, 30, 72);
const controls = new OrbitControls(extCamera, canvas);
controls.target.copy(building.center);
controls.enableDamping = true;
controls.enableZoom = false; // the wheel moves between levels, as in the reference
controls.maxPolarAngle = Math.PI / 2 - 0.05;

const levelControls = new OrbitControls(levelView.camera, canvas);
Object.assign(levelControls, { enableDamping: true, enabled: false, minDistance: 22, maxDistance: 95, maxPolarAngle: 1.25 });

const intCamera = new THREE.PerspectiveCamera(70, 1, 0.05, 600);
const layoutCamera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
const layoutControls = new OrbitControls(layoutCamera, canvas);
Object.assign(layoutControls, { enableDamping: true, enabled: false, minDistance: 8, maxDistance: 35, maxPolarAngle: 1.2 });

const walker = createWalker(intCamera, canvas, () => interior.colliders);
const pano = createPanorama(canvas);
const TURN_STEP = 0.35;
const minimap = createMinimap($('minimap'), ROOMS);

const state = {
  mode: 'building', selected: null, level: START_LEVEL, tween: null,
  currentRoom: null, tourView: 'walk', lastWheel: 0, photoRoom: null,
};

// ---------- camera tween (building view) ----------
function tweenCameraTo(target, offset) {
  state.tween = {
    t: 0,
    fromPos: extCamera.position.clone(),
    fromTarget: controls.target.clone(),
    toPos: target.clone().add(offset),
    toTarget: target.clone(),
  };
}

function updateTween(dt) {
  const tw = state.tween;
  if (!tw) return;
  tw.t = Math.min(1, tw.t + dt / TWEEN_SECONDS);
  const k = 1 - (1 - tw.t) ** 3;
  extCamera.position.lerpVectors(tw.fromPos, tw.toPos, k);
  controls.target.lerpVectors(tw.fromTarget, tw.toTarget, k);
  if (tw.t >= 1) state.tween = null;
}

// ---------- levels ----------
const flatsOn = (level) => FLATS.filter((f) => f.floor === level);

function levelSummary(level) {
  const flats = flatsOn(level);
  const free = flats.filter((f) => f.status === 'available').length;
  return `${flats.length} homes · 2 BHK · ${free} available`;
}

function setLevel(level, { moveCamera = true } = {}) {
  const next = THREE.MathUtils.clamp(level, 1, FLOORS);
  const changed = next !== state.level;
  state.level = next;
  building.setLevel(next);
  const title = $('levelTitle');
  title.textContent = `Level ${next}`;
  if (changed) {
    title.classList.remove('bump');
    void title.offsetWidth; // restart the CSS animation
    title.classList.add('bump');
  }
  $('levelSub').textContent = levelSummary(next);
  $('openLevelBtn').textContent = `Open level ${next} →`;
  for (const row of document.querySelectorAll('.floor-row')) {
    row.classList.toggle('current', Number(row.dataset.floor) === next);
  }
  if (moveCamera) tweenCameraTo(building.levelFocus(next), LEVEL_CAMERA_OFFSET);
  if (state.mode === 'level') renderLevelHud();
}

// ---------- building mode ----------
function selectFlat(flat, { moveCamera = true } = {}) {
  state.selected = flat;
  building.setSelected(flat?.id ?? null);
  renderInfo(flat);
  for (const btn of document.querySelectorAll('.flat-btn')) {
    btn.setAttribute('aria-selected', String(btn.dataset.id === flat?.id));
  }
  if (flat && flat.floor !== state.level) setLevel(flat.floor, { moveCamera: false });
  if (flat && moveCamera && state.mode === 'building') {
    const side = building.facingSign(flat.id);
    tweenCameraTo(building.focusOf(flat.id), FLAT_CAMERA_OFFSET.clone().multiply(new THREE.Vector3(side, 1, side)));
  }
}

function renderInfo(flat) {
  $('info').hidden = !flat;
  if (!flat) return;
  $('infoTitle').textContent = `Flat ${flat.id} · ${flat.wing}`;
  $('infoType').textContent = flat.type;
  $('infoArea').textContent = `${flat.area} sq.ft carpet`;
  $('infoFloor').textContent = `${ordinal(flat.floor)} floor`;
  $('infoFacing').textContent = `${flat.facing} · ${themeFor(flat.wing).name} interior`;
  const badge = $('infoStatus');
  badge.textContent = STATUS_LABELS[flat.status];
  badge.className = `badge ${flat.status}`;
}

function buildFlatGrid() {
  const grid = $('flatGrid');
  for (let floor = FLOORS; floor >= 1; floor -= 1) {
    const row = document.createElement('div');
    row.className = 'floor-row';
    row.dataset.floor = String(floor);
    row.setAttribute('role', 'row');
    const label = document.createElement('span');
    label.className = 'floor-label';
    label.textContent = `F${floor}`;
    row.appendChild(label);
    for (const flat of flatsOn(floor)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `flat-btn ${flat.status}`;
      btn.dataset.id = flat.id;
      btn.textContent = flat.id;
      btn.title = `${flat.id} · Flat ${flat.wing} · ${flat.type} · ${STATUS_LABELS[flat.status]}`;
      btn.setAttribute('aria-selected', 'false');
      btn.addEventListener('click', () => selectFlat(flat));
      btn.addEventListener('dblclick', () => enterFlat(flat));
      row.appendChild(btn);
    }
    grid.appendChild(row);
  }
}

function moveSelection(dFloor, dUnit) {
  if (!state.selected && dUnit === 0) {
    setLevel(state.level + dFloor);
    return;
  }
  const cur = state.selected ?? flatAt(state.level, 1);
  const floor = THREE.MathUtils.clamp(cur.floor + dFloor, 1, FLOORS);
  const unit = THREE.MathUtils.clamp(cur.unit + dUnit, 1, UNITS_PER_FLOOR);
  selectFlat(state.selected ? flatAt(floor, unit) : cur);
}

// ---------- picking ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let downAt = null;

function setPointer(e, camera) {
  const rect = canvas.getBoundingClientRect();
  pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
}

function pickFlatId(e) {
  setPointer(e, extCamera);
  return raycaster.intersectObjects(building.pickables, false)[0]?.object.userData.flatId ?? null;
}

function pickLevelUnit(e) {
  setPointer(e, levelView.camera);
  const hit = raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3());
  return hit ? levelView.unitAt(hit) : null;
}

function isClick(e) {
  if (!downAt) return false;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  return moved <= CLICK_SLOP_PX;
}

canvas.addEventListener('pointerdown', (e) => {
  downAt = { x: e.clientX, y: e.clientY };
  if (state.mode === 'tour') guide.stop();
});
canvas.addEventListener('pointerup', (e) => {
  if (!isClick(e)) return;
  if (state.mode === 'building') {
    const flat = findFlat(pickFlatId(e));
    if (flat && flat.floor === state.level && state.selected?.id === flat.id) openLevel(flat.floor);
    else if (flat) selectFlat(flat);
  } else if (state.mode === 'level') {
    const unit = pickLevelUnit(e);
    if (unit) pickUnit(unit, false);
  }
});
canvas.addEventListener('dblclick', (e) => {
  if (state.mode === 'building') {
    const flat = findFlat(pickFlatId(e));
    if (flat) openLevel(flat.floor);
  } else if (state.mode === 'level') {
    const unit = pickLevelUnit(e);
    if (unit) pickUnit(unit, true);
  }
});
canvas.addEventListener('pointermove', (e) => {
  const tip = $('tooltip');
  if (state.mode !== 'building' || e.buttons) { tip.hidden = true; return; }
  const flat = findFlat(pickFlatId(e));
  building.setHovered(flat?.id ?? null);
  canvas.style.cursor = flat ? 'pointer' : 'grab';
  tip.hidden = !flat;
  if (flat) {
    tip.textContent = `${flat.id} · ${flat.type} · ${STATUS_LABELS[flat.status]}`;
    tip.style.left = `${e.clientX}px`;
    tip.style.top = `${e.clientY}px`;
  }
});
canvas.addEventListener('wheel', (e) => {
  if (state.mode !== 'building') return;
  e.preventDefault();
  const now = performance.now();
  if (now - state.lastWheel < WHEEL_THROTTLE_MS || e.deltaY === 0) return;
  state.lastWheel = now;
  setLevel(state.level + (e.deltaY < 0 ? 1 : -1));
}, { passive: false });

// ---------- level (floor-plate) mode ----------
function fadeThen(fn) {
  const fade = $('fade');
  fade.classList.add('on');
  setTimeout(() => { fn(); fade.classList.remove('on'); }, 350);
}

function showOnly(mode) {
  if (state.mode === 'explore' && mode !== 'explore') explore.stop();
  state.mode = mode;
  $('exploreHud').hidden = mode !== 'explore';
  $('panel').hidden = mode !== 'building';
  $('levelPicker').hidden = mode !== 'building';
  $('levelHint').hidden = mode !== 'building';
  $('moodBtn').hidden = mode !== 'building';
  $('levelHud').hidden = mode !== 'level';
  $('tourHud').hidden = mode !== 'tour';
  $('tooltip').hidden = true;
  controls.enabled = mode === 'building';
  levelControls.enabled = mode === 'level';
  walker.setEnabled(mode === 'tour' && state.tourView === 'walk');
  layoutControls.enabled = mode === 'tour' && state.tourView === 'layout';
  canvas.style.cursor = 'grab';
  document.activeElement?.blur();
}

function renderLevelHud() {
  $('levelHudTitle').textContent = `Level ${state.level}`;
  $('levelHudSub').textContent = levelSummary(state.level);
  const sel = state.selected?.floor === state.level ? state.selected : null;
  pins.setFlats(flatsOn(state.level), sel?.unit ?? null);
  levelView.setSelectedUnit(sel?.unit ?? null);
  $('flatCard').hidden = !sel;
  if (!sel) return;
  $('cardTitle').textContent = `Flat ${sel.id} · ${sel.wing}`;
  $('cardStatus').textContent = STATUS_LABELS[sel.status];
  $('cardStatus').className = `badge ${sel.status}`;
  $('cardMeta').textContent = `${sel.type} · ${sel.area} sq.ft · ${sel.facing} · ${themeFor(sel.wing).name}`;
}

function openLevel(level) {
  setLevel(level, { moveCamera: false });
  fadeThen(() => {
    levelView.camera.position.copy(levelView.home.position);
    levelControls.target.copy(levelView.home.target);
    showOnly('level');
    renderLevelHud();
  });
}

function closeLevel() {
  fadeThen(() => {
    showOnly('building');
    tweenCameraTo(building.levelFocus(state.level), LEVEL_CAMERA_OFFSET);
  });
}

function pickUnit(unit, enter) {
  selectFlat(flatAt(state.level, unit), { moveCamera: false });
  renderLevelHud();
  if (enter) enterFlat(state.selected);
}

const pins = createFlatPins($('pins'), levelView.anchors, pickUnit);

// ---------- tour mode ----------
const roomLabels = createRoomLabels($('roomLabels'), TOUR_ROOMS, (room) => goToRoom(room));
const guide = createGuide(TOUR_ROOMS, {
  // Cut between rooms with a fade so the camera never glides through walls.
  onRoom: (room, i) => {
    if (state.tourView === 'photo') {
      fadeThen(() => showPhotoRoom(room));
      return;
    }
    if (i === 0) walker.teleport(viewOf(room).spawn, viewOf(room).look);
    else fadeThen(() => walker.teleport(viewOf(room).spawn, viewOf(room).look, false));
  },
  onEnd: () => setGuideButton(false),
});

function setGuideButton(running) {
  $('guideBtn').textContent = running ? '■ Stop tour' : '▶ Walk with me';
}

function goToRoom(room) {
  guide.stop();
  setGuideButton(false);
  if (state.tourView === 'photo') {
    fadeThen(() => showPhotoRoom(room));
    return;
  }
  if (state.tourView !== 'walk') setTourView('walk');
  walker.teleport(viewOf(room).spawn, viewOf(room).look);
}

/** Stands in the middle of a room for a 360° look-around; walker follows. */
function showPhotoRoom(room) {
  state.photoRoom = room.id;
  pano.standAt(room.view360, room.look);
  const render = RENDERS_360[room.id] ?? null;
  $('photoCredit').textContent = render
    ? 'Photoreal 360° render · drag to look around · tap a room label to move'
    : '360° view · drag to look around · tap a room label to move';
  pano.setPhoto(render, (s) => {
    if (s === 'loading') $('photoCredit').textContent = 'Loading HD 360° render…';
    if (s === 'ready') $('photoCredit').textContent = 'Photoreal 360° render · drag to look around · tap a room label to move';
    if (s === 'failed') $('photoCredit').textContent = 'HD render could not load · showing 3D view';
  });
  $('roomDims').textContent = roomDims(room);
  walker.teleport(viewOf(room).spawn, viewOf(room).look, false);
  $('tourRoom').textContent = room.name;
  for (const btn of $('roomNav').children) {
    btn.setAttribute('aria-current', String(btn.dataset.room === room.id));
  }
}

function setTourView(view) {
  state.tourView = view;
  const layout = view === 'layout';
  const photo = view === 'photo';
  interior.setCutaway(layout);
  walker.setEnabled(view === 'walk');
  layoutControls.enabled = layout;
  pano.setEnabled(photo);
  if (!photo) pano.setPhoto(null);
  $('photoCredit').hidden = !photo;
  $('tourHud').classList.toggle('photo', photo);
  $('layoutBtn').setAttribute('aria-pressed', String(layout));
  $('layoutBtn').textContent = layout ? '◉ Walk inside' : '◈ 3D layout';
  $('photoBtn').setAttribute('aria-pressed', String(photo));
  $('photoBtn').textContent = photo ? '◉ 3D walk' : '◎ 360° view';
  state.currentRoom = '__refresh__';
  if (photo) {
    const here = roomAt(walker.position.x, walker.position.z);
    showPhotoRoom(TOUR_ROOMS.find((r) => r.id === here?.id) ?? TOUR_ROOMS[0]);
  }
  if (layout) {
    guide.stop();
    setGuideButton(false);
    layoutCamera.position.set(-4, 16, -8);
    layoutControls.target.set(4.5, 0, 5);
  }
}

function runLoader(onReady) {
  const loader = $('loader');
  const ring = loader.querySelector('.ring');
  loader.hidden = false;
  const start = performance.now();
  let readyCalled = false;
  function step() {
    const p = Math.min(100, Math.round(((performance.now() - start) / LOADER_MS) * 100));
    ring.style.setProperty('--p', String(p));
    $('loaderPct').textContent = `${p}%`;
    if (!readyCalled && p >= 40) { readyCalled = true; onReady(); }
    if (p < 100) requestAnimationFrame(step);
    else setTimeout(() => { loader.hidden = true; }, 150);
  }
  requestAnimationFrame(step);
}

function enterFlat(flat, { roomId = null } = {}) {
  if (!flat || state.mode === 'tour') return;
  selectFlat(flat, { moveCamera: false });
  runLoader(() => {
    interior.setFloor(flat.floor);
    interior.setWing(flat.wing);
    const room = TOUR_ROOMS.find((r) => r.id === roomId);
    const start = room ? viewOf(room) : TOUR_ROOMS[0];
    walker.teleport(start.spawn, start.look, false);
    state.tourView = 'walk';
    showOnly('tour');
    setTourView('walk');
    $('tourFlat').textContent = `${flat.id} · Flat ${flat.wing} · ${themeFor(flat.wing).name}`;
    $('tourStatus').textContent = STATUS_LABELS[flat.status];
    $('tourStatus').className = `badge ${flat.status}`;
    $('exitBtn').textContent = `← Level ${flat.floor}`;
    $('guideCard').hidden = Boolean(room);
    state.currentRoom = null;
  });
}

function exitTour() {
  if (state.mode !== 'tour') return;
  guide.stop();
  setGuideButton(false);
  setTourView('walk');
  openLevel(state.selected?.floor ?? state.level);
}

function buildRoomNav() {
  const nav = $('roomNav');
  for (const room of TOUR_ROOMS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.room = room.id;
    btn.textContent = room.name;
    btn.addEventListener('click', () => goToRoom(room));
    nav.appendChild(btn);
  }
}

function updateRoomChip() {
  if (state.tourView === 'photo') return; // chip is set by showPhotoRoom / pano loading
  const { x, z } = walker.position;
  const room = state.tourView === 'layout' ? null : roomAt(x, z);
  if ((room?.id ?? null) === state.currentRoom) return;
  state.currentRoom = room?.id ?? null;
  $('tourRoom').textContent = room ? room.name : `Flat ${state.selected?.id ?? ''} · 3D layout`;
  $('roomDims').textContent = room ? roomDims(room) : 'Drag to rotate · tap a room';
  for (const btn of $('roomNav').children) {
    btn.setAttribute('aria-current', String(btn.dataset.room === state.currentRoom));
  }
}

function bindTourBar() {
  $('guideBtn').addEventListener('click', () => {
    $('guideCard').hidden = true;
    if (guide.running) {
      guide.stop();
      setGuideButton(false);
      return;
    }
    if (state.tourView === 'layout') setTourView('walk');
    if (state.tourView === 'photo') {
      guide.startFrom(TOUR_ROOMS.findIndex((r) => r.id === state.photoRoom) + 1);
      setGuideButton(true);
      return;
    }
    guide.start();
    setGuideButton(true);
  });
  $('guideStart').addEventListener('click', () => $('guideBtn').click());
  $('guideSkip').addEventListener('click', () => { $('guideCard').hidden = true; });
  $('planBtn').addEventListener('click', () => {
    const big = $('minimap').classList.toggle('big');
    $('planBtn').setAttribute('aria-pressed', String(big));
  });
  $('layoutBtn').addEventListener('click', () => setTourView(state.tourView === 'layout' ? 'walk' : 'layout'));
  $('photoBtn').addEventListener('click', () => {
    guide.stop();
    setGuideButton(false);
    setTourView(state.tourView === 'photo' ? 'walk' : 'photo');
  });
}

function bindDpad() {
  for (const btn of $('dpad').querySelectorAll('button')) {
    const key = btn.dataset.key;
    const release = () => walker.press(key, false);
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); guide.stop(); walker.press(key, true); });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  }
}

// ---------- player mode ----------
const explore = createExplore({ canvas, building, interior, renderer, fadeThen });

function startExploreAtGate() {
  if (state.mode === 'explore') return;
  fadeThen(() => {
    showOnly('explore');
    explore.startAtGate();
  });
}

/** From the tour: the player appears where the tour camera stands. */
function startExploreHere() {
  const flat = state.selected;
  if (!flat || state.mode !== 'tour') return;
  guide.stop();
  setGuideButton(false);
  setTourView('walk');
  fadeThen(() => {
    showOnly('explore');
    explore.startInFlat(flat, walker.position, walker.yaw);
  });
}

function exitExplore() {
  if (state.mode !== 'explore') return;
  fadeThen(() => showOnly('building'));
}

// ---------- keyboard & form ----------
const BUILDING_KEYS = {
  ArrowUp: () => moveSelection(1, 0),
  ArrowDown: () => moveSelection(-1, 0),
  ArrowLeft: () => moveSelection(0, -1),
  ArrowRight: () => moveSelection(0, 1),
  Enter: () => openLevel(state.level),
};
const LEVEL_KEYS = {
  ArrowUp: () => setLevel(state.level + 1, { moveCamera: false }),
  ArrowDown: () => setLevel(state.level - 1, { moveCamera: false }),
  ArrowLeft: () => pickUnit(Math.max(1, (state.selected?.floor === state.level ? state.selected.unit : 2) - 1), false),
  ArrowRight: () => pickUnit(Math.min(UNITS_PER_FLOOR, (state.selected?.floor === state.level ? state.selected.unit : 0) + 1), false),
  Enter: () => { if (state.selected?.floor === state.level) enterFlat(state.selected); },
  Escape: () => closeLevel(),
};

/** In 360° view: ←→ look around, ↑↓ go to the next / previous room. */
function turn360(key) {
  if (key === 'ArrowLeft') pano.turn(TURN_STEP);
  else if (key === 'ArrowRight') pano.turn(-TURN_STEP);
  else {
    const i = TOUR_ROOMS.findIndex((r) => r.id === state.photoRoom);
    const next = TOUR_ROOMS[(i + (key === 'ArrowUp' ? 1 : TOUR_ROOMS.length - 1)) % TOUR_ROOMS.length];
    fadeThen(() => showPhotoRoom(next));
  }
}

window.addEventListener('keydown', (e) => {
  if (state.mode === 'explore') {
    if (e.key === 'Escape') exitExplore();
    return;
  }
  if (state.mode === 'tour') {
    if (e.key === 'Escape') exitTour();
    else if (e.key.startsWith('Arrow')) {
      guide.stop();
      setGuideButton(false);
      $('guideCard').hidden = true;
      if (state.tourView === 'photo') turn360(e.key);
    }
    return;
  }
  if (e.target instanceof HTMLInputElement) return;
  const action = (state.mode === 'level' ? LEVEL_KEYS : BUILDING_KEYS)[e.key];
  if (!action) return;
  if (e.key === 'Enter' && e.target instanceof HTMLButtonElement) return;
  e.preventDefault();
  action();
});

$('searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('flatInput');
  const flat = findFlat(input.value);
  $('searchMsg').textContent = flat ? '' : `Flat "${input.value.slice(0, 4)}" not found. Try e.g. 501, 304, 902.`;
  if (flat) {
    selectFlat(flat);
    input.blur();
  }
});
$('enterBtn').addEventListener('click', () => enterFlat(state.selected));
$('exitBtn').addEventListener('click', exitTour);
$('exploreBtn').addEventListener('click', startExploreAtGate);
$('playerBtn').addEventListener('click', startExploreHere);
$('exploreExit').addEventListener('click', exitExplore);
$('openLevelBtn').addEventListener('click', () => openLevel(state.level));
$('levelUp').addEventListener('click', () => setLevel(state.level + 1));
$('levelDown').addEventListener('click', () => setLevel(state.level - 1));
$('allLevelsBtn').addEventListener('click', closeLevel);
$('cardEnter').addEventListener('click', () => enterFlat(state.selected));

$('moodBtn').addEventListener('click', (e) => {
  const day = building.mood !== 'day';
  building.setMood(day ? 'day' : 'night');
  e.currentTarget.textContent = day ? '🌙 Night' : '☀ Day';
  e.currentTarget.setAttribute('aria-pressed', String(day));
});
// ---------- enquiry / site visit ----------
/** The flat the visitor is looking at right now, if any. */
function flatInView() {
  if (state.mode === 'tour') return state.selected;
  if (state.mode === 'level') return $('flatCard').hidden ? null : state.selected;
  if (state.mode === 'building') return $('info').hidden ? null : state.selected;
  return null;
}
const enquiry = createEnquiry({ getFlat: flatInView });
for (const btn of document.querySelectorAll('[data-enquire]')) {
  btn.addEventListener('click', () => {
    if (state.mode === 'tour') {
      guide.stop();
      setGuideButton(false);
    }
    enquiry.open(btn.dataset.enquire);
  });
}
for (const link of document.querySelectorAll('[data-call]')) link.href = `tel:${CONTACT.phone}`;
$('availabilityToggle').addEventListener('change', (e) => building.setAvailability(e.target.checked));

// ---------- loop ----------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  for (const cam of [extCamera, intCamera, levelView.camera, layoutCamera, pano.camera, explore.camera]) {
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
  // Keep the building centred in the space right of the side panel on desktop.
  const panelShift = w > MOBILE_BREAKPOINT ? PANEL_WIDTH / 2 : 0;
  extCamera.setViewOffset(w, h, -panelShift, 0, w, h);
}
window.addEventListener('resize', resize);

function renderTour(dt) {
  interior.tick(dt);
  if (state.tourView === 'photo') {
    pano.update(dt);
    roomLabels.update(pano.camera, { currentRoom: state.photoRoom, occluders: interior.walls });
    renderer.render(pano.showingPhoto ? pano.photoScene : interior.scene, pano.camera);
    return;
  }
  if (state.tourView === 'layout') {
    layoutControls.update();
    roomLabels.update(layoutCamera, { currentRoom: null, occluders: null });
    renderer.render(interior.scene, layoutCamera);
  } else {
    walker.update(dt);
    roomLabels.update(intCamera, { currentRoom: state.currentRoom, occluders: interior.walls });
    renderer.render(interior.scene, intCamera);
  }
  updateRoomChip();
  minimap.draw(walker.position, walker.yaw);
}

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.mode === 'building') {
    updateTween(dt);
    controls.update();
    renderer.render(building.scene, extCamera);
  } else if (state.mode === 'explore') {
    explore.update(dt);
  } else if (state.mode === 'level') {
    levelControls.update();
    interior.tick(dt);
    pins.update(levelView.camera);
    renderer.render(levelView.scene, levelView.camera);
  } else {
    renderTour(dt);
  }
  requestAnimationFrame(frame);
}

document.title = `${PROJECT.name} ${PROJECT.nameItalic} · 3D Apartment Tour`;
$('projectName').textContent = PROJECT.name;
$('projectNameItalic').textContent = PROJECT.nameItalic;
$('projectDeveloper').textContent = PROJECT.developer;
$('projectTagline').textContent = PROJECT.tagline;
$('projectLocation').textContent = PROJECT.location;
$('levelProject').textContent = `${PROJECT.name} ${PROJECT.nameItalic}`;
buildFlatGrid();
buildRoomNav();
bindTourBar();
bindDpad();
resize();
setLevel(START_LEVEL);
frame();
interior.loadRealModels().then(({ loaded, failed }) => {
  document.body.dataset.models = failed ? `partial:${loaded}/${loaded + failed}` : 'ready';
});
