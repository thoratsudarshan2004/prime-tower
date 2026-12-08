// "Walk with me": an automatic tour that glides through every room in turn.

const STEP_MS = 4800;

/**
 * @param {ReadonlyArray<object>} rooms
 * @param {{ onRoom: (room: object, index: number) => void, onEnd: () => void }} handlers
 */
export function createGuide(rooms, { onRoom, onEnd }) {
  let timer = null;
  let index = 0;

  function step() {
    if (index >= rooms.length) {
      stop();
      onEnd();
      return;
    }
    onRoom(rooms[index], index);
    index += 1;
    timer = setTimeout(step, STEP_MS);
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
  }

  return {
    start() {
      stop();
      index = 0;
      step();
    },
    /** Starts at a given room index (wraps to 0 past the end). */
    startFrom(i) {
      stop();
      index = i >= 0 && i < rooms.length ? i : 0;
      step();
    },
    stop,
    get running() { return timer !== null; },
  };
}
