// 2D floor-plan map showing the visitor's position and facing direction.
const BOUNDS = { minX: -1.3, maxX: 9.3, minZ: -1.8, maxZ: 11.8 };
const PAD = 8;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {ReadonlyArray<{id:string,name:string,x:number[],z:number[],floor:number}>} rooms
 */
export function createMinimap(canvas, rooms) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const scale = Math.min((W - PAD * 2) / (BOUNDS.maxX - BOUNDS.minX), (H - PAD * 2) / (BOUNDS.maxZ - BOUNDS.minZ));
  const toX = (x) => PAD + (x - BOUNDS.minX) * scale;
  const toY = (z) => PAD + (z - BOUNDS.minZ) * scale;

  function drawRooms() {
    ctx.lineWidth = 1.5;
    ctx.font = '600 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const r of rooms) {
      const x = toX(r.x[0]);
      const y = toY(r.z[0]);
      const w = (r.x[1] - r.x[0]) * scale;
      const h = (r.z[1] - r.z[0]) * scale;
      ctx.fillStyle = `#${r.floor.toString(16).padStart(6, '0')}55`;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#33404d';
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = '#33404d';
      ctx.fillText(r.short ?? r.name.split(' ')[0], x + w / 2, y + h / 2);
    }
  }

  function drawPlayer(pos, yaw) {
    const px = toX(pos.x);
    const py = toY(pos.z);
    const dirX = -Math.sin(yaw);
    const dirY = -Math.cos(yaw);
    ctx.fillStyle = 'rgba(21, 101, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    const spread = 0.6;
    const len = 34;
    for (const a of [-spread, spread]) {
      const c = Math.cos(a);
      const s = Math.sin(a);
      ctx.lineTo(px + (dirX * c - dirY * s) * len, py + (dirX * s + dirY * c) * len);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1565ff';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    draw(pos, yaw) {
      ctx.clearRect(0, 0, W, H);
      drawRooms();
      drawPlayer(pos, yaw);
    },
  };
}
