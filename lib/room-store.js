'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {serialize, deserialize} = require('node:v8');

const TTL = 60 * 60 * 1000;
const codePattern = /^[A-Z2-9]{5}$/;

// One private snapshot per room and phase of the hand-off (lobby or game).
// V8 preserves nested Maps, Buffers and shared references in the game data.
// Only read files written by this server, never from a public or shared directory.
function createRoomStore(dir) {
  fs.mkdirSync(dir, {recursive:true, mode:0o700});
  fs.accessSync(dir, fs.constants.W_OK);
  function file(kind, code) {
    if (!codePattern.test(code)) throw new Error('Invalid room code');
    return path.join(dir, kind + '-' + code + '.room');
  }
  function warn(action, error) {
    console.error('Room storage: ' + action + ' failed (' + (error.code || 'invalid snapshot') + ')');
  }
  function save(kind, room) {
    const {timer, clients, module, generation, ...data} = room;
    const dest = file(kind, data.code);
    const temp = dest + '.tmp';
    try {
      const bytes = serialize({version:1, kind, data});
      fs.writeFileSync(temp, bytes, {mode:0o600, flag:'wx'});
      fs.renameSync(temp, dest);
    } catch (err) {
      if (err.code !== 'EEXIST') {
        try { fs.unlinkSync(temp); } catch {}
      }
      warn('save', err);
    }
  }
  function remove(kind, code) {
    try { fs.rmSync(file(kind, code), {force:true}); }
    catch (err) { warn('remove', err); }
  }
  function touch(kind, code) {
    const now = new Date();
    try { fs.utimesSync(file(kind, code), now, now); }
    catch (err) { warn('touch', err); }
  }
  function load(kind) {
    const recovered = new Map();
    for (const name of fs.readdirSync(dir)) {
      const match = /^(lobby|party|duel)-([A-Z2-9]{5})\.room(\.tmp)?$/.exec(name);
      if (!match || match[1] !== kind) continue;
      const full = path.join(dir, name);
      try {
        const stat = fs.lstatSync(full);
        if (!stat.isFile()) continue;
        if (match[3] || Date.now() - stat.mtimeMs >= TTL) {
          fs.unlinkSync(full);
          continue;
        }
        const snapshot = deserialize(fs.readFileSync(full));
        const r = snapshot.data;
        if (snapshot.version !== 1 || snapshot.kind !== kind || r?.code !== match[2] ||
            !Array.isArray(r.players) || !r.players.length) throw new Error();
        if (kind === 'duel') r.lastActive = stat.mtimeMs;
        else r.active = stat.mtimeMs;
        recovered.set(r.code, r);
      } catch (err) {
        warn('restore', err);
      }
    }
    return recovered;
  }
  return {save, remove, load, touch};
}
module.exports = {createRoomStore, TTL};
