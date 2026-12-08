import * as THREE from 'three';

// Screen-space HTML markers that follow 3D points: room labels inside the
// flat and flat pins on the floor-plate view.

const OCCLUSION_INTERVAL_MS = 200;
const MAX_LABEL_DISTANCE = 11;
const M_TO_FT = 3.28084;

/** "21'4"" style size for a length in metres. */
export function feetInches(metres) {
  const totalInches = Math.round(metres * M_TO_FT * 12);
  return `${Math.floor(totalInches / 12)}'${totalInches % 12}"`;
}

export function roomDims(room) {
  return `${feetInches(room.x[1] - room.x[0])} × ${feetInches(room.z[1] - room.z[0])}`;
}

const tmp = new THREE.Vector3();

/** Projects a world point; returns null when it is behind the camera. */
function toScreen(point, camera, width, height) {
  tmp.copy(point).project(camera);
  if (tmp.z > 1 || tmp.z < -1) return null;
  return { x: (tmp.x * 0.5 + 0.5) * width, y: (-tmp.y * 0.5 + 0.5) * height };
}

/**
 * Floating room labels ("Kitchen", "Balcony"…) that hide behind walls.
 * @param {HTMLElement} container
 * @param {ReadonlyArray<{id:string,name:string,x:number[],z:number[]}>} rooms
 * @param {(room: object) => void} onPick
 */
export function createRoomLabels(container, rooms, onPick) {
  const raycaster = new THREE.Raycaster();
  const labels = rooms.map((room) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'room-label';
    el.textContent = room.name;
    el.addEventListener('click', () => onPick(room));
    container.appendChild(el);
    // Anchor at the room's spawn point: it sits near the doorway, so the
    // label shows through open doors instead of hiding behind walls.
    const door = new THREE.Vector3(room.spawn[0], 1.3, room.spawn[1]);
    const center = new THREE.Vector3((room.x[0] + room.x[1]) / 2, 0.8, (room.z[0] + room.z[1]) / 2);
    return { room, el, door, center, occluded: false };
  });
  let lastCheck = 0;

  function checkOcclusion(camera, occluders) {
    for (const l of labels) {
      const dir = tmp.copy(l.door).sub(camera.position);
      const dist = dir.length();
      raycaster.set(camera.position, dir.normalize());
      raycaster.far = dist - 0.3;
      l.occluded = raycaster.intersectObjects(occluders, false).length > 0;
    }
  }

  return {
    /**
     * @param {THREE.Camera} camera
     * @param {{ currentRoom: string|null, occluders: THREE.Object3D[]|null }} opts
     */
    update(camera, { currentRoom, occluders }) {
      const now = performance.now();
      if (occluders && now - lastCheck > OCCLUSION_INTERVAL_MS) {
        checkOcclusion(camera, occluders);
        lastCheck = now;
      }
      const { clientWidth: w, clientHeight: h } = container;
      for (const l of labels) {
        // Walking: anchor at the doorway. 3D layout (no occluders): room centre.
        const anchor = occluders ? l.door : l.center;
        const far = occluders && anchor.distanceTo(camera.position) > MAX_LABEL_DISTANCE;
        const hide = l.room.id === currentRoom || (occluders && l.occluded) || far;
        const p = hide ? null : toScreen(anchor, camera, w, h);
        l.el.hidden = !p;
        if (p) l.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
      }
    },
  };
}

/**
 * Pins over each flat on the floor-plate view.
 * @param {HTMLElement} container
 * @param {ReadonlyArray<{unit:number, position:THREE.Vector3}>} anchors
 * @param {(unit:number, dbl:boolean) => void} onPick
 */
export function createFlatPins(container, anchors, onPick) {
  const pins = anchors.map(({ unit, position }) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pin';
    el.setAttribute('aria-pressed', 'false');
    el.addEventListener('click', () => onPick(unit, false));
    el.addEventListener('dblclick', () => onPick(unit, true));
    container.appendChild(el);
    return { unit, position, el };
  });

  return {
    /** @param {Array<{unit:number,id:string,type:string,status:string}>} flats */
    setFlats(flats, selectedUnit) {
      for (const pin of pins) {
        const flat = flats.find((f) => f.unit === pin.unit);
        const dot = document.createElement('i');
        dot.className = `dot ${flat.status}`;
        const small = document.createElement('small');
        small.textContent = flat.type;
        pin.el.replaceChildren(dot, document.createTextNode(flat.id), small);
        pin.el.setAttribute('aria-pressed', String(pin.unit === selectedUnit));
      }
    },
    update(camera) {
      const { clientWidth: w, clientHeight: h } = container;
      for (const pin of pins) {
        const p = toScreen(pin.position, camera, w, h);
        pin.el.hidden = !p;
        if (p) pin.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      }
    },
  };
}
