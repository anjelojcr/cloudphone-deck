import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

class ScreenStreamManager {
  constructor() {
    this.subscribers = new Map(); // phoneId -> Set<WebSocket>
    this.loops = new Map(); // phoneId -> { active, serial, adbBin, busy, timer }
    this.latestFrames = new Map(); // phoneId -> Buffer (PNG)
  }

  encodePacket(phoneId, pngBuffer) {
    const idBuf = Buffer.from(phoneId, 'utf8');
    const header = Buffer.alloc(2 + idBuf.length);
    header.writeUInt16BE(idBuf.length, 0);
    idBuf.copy(header, 2);
    return Buffer.concat([header, pngBuffer]);
  }

  subscribe(ws, phoneId, serial, adbBin) {
    if (!phoneId || !serial || !adbBin) return;
    if (!this.subscribers.has(phoneId)) {
      this.subscribers.set(phoneId, new Set());
    }
    this.subscribers.get(phoneId).add(ws);

    // Send cached frame immediately if we already have one
    const cached = this.latestFrames.get(phoneId);
    if (cached && ws.readyState === 1) {
      ws.send(this.encodePacket(phoneId, cached));
    }

    const existing = this.loops.get(phoneId);
    if (existing) {
      existing.serial = serial;
      existing.adbBin = adbBin;
      return;
    }

    const state = { active: true, serial, adbBin, busy: false, timer: null, failCount: 0 };
    this.loops.set(phoneId, state);
    this.scheduleNext(phoneId, 10);
  }

  unsubscribeSocket(ws) {
    for (const [phoneId, set] of this.subscribers.entries()) {
      set.delete(ws);
      if (set.size === 0) {
        this.stopPhone(phoneId);
      }
    }
  }

  unsubscribe(ws, phoneId) {
    const set = this.subscribers.get(phoneId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) {
      this.stopPhone(phoneId);
    }
  }

  stopPhone(phoneId) {
    this.subscribers.delete(phoneId);
    const loop = this.loops.get(phoneId);
    if (loop) {
      loop.active = false;
      clearTimeout(loop.timer);
      this.loops.delete(phoneId);
    }
  }

  triggerNow(phoneId) {
    const loop = this.loops.get(phoneId);
    if (!loop || !loop.active) return;
    clearTimeout(loop.timer);
    if (!loop.busy) {
      this.captureOnce(phoneId);
    }
  }

  scheduleNext(phoneId, delayMs = 180) {
    const loop = this.loops.get(phoneId);
    if (!loop || !loop.active) return;
    clearTimeout(loop.timer);
    loop.timer = setTimeout(() => this.captureOnce(phoneId), delayMs);
  }

  async captureOnce(phoneId) {
    const loop = this.loops.get(phoneId);
    if (!loop || !loop.active || loop.busy) return;
    const subs = this.subscribers.get(phoneId);
    if (!subs || subs.size === 0) {
      this.stopPhone(phoneId);
      return;
    }

    loop.busy = true;
    const t0 = Date.now();
    try {
      const { stdout } = await execFileAsync(
        loop.adbBin,
        ['-s', loop.serial, 'exec-out', 'screencap', '-p'],
        { encoding: 'buffer', timeout: 7000, windowsHide: true, maxBuffer: 20 * 1024 * 1024 },
      );

      // Verify PNG magic header: 89 50 4E 47
      if (stdout && stdout.length > 64 && stdout[0] === 0x89 && stdout[1] === 0x50) {
        loop.failCount = 0;
        this.latestFrames.set(phoneId, stdout);
        const packet = this.encodePacket(phoneId, stdout);
        for (const ws of subs) {
          if (ws.readyState === 1 && ws.bufferedAmount < 2 * 1024 * 1024) {
            ws.send(packet);
          }
        }
      } else {
        loop.failCount += 1;
      }
    } catch {
      loop.failCount += 1;
    } finally {
      loop.busy = false;
      const elapsed = Date.now() - t0;
      const nextDelay = loop.failCount > 3 ? 1500 : Math.max(80, 220 - elapsed);
      if (loop.active) {
        this.scheduleNext(phoneId, nextDelay);
      }
    }
  }
}

export const streamManager = new ScreenStreamManager();
