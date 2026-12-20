'use strict';
const fs = require('node:fs');
const path = require('node:path');

const defaultDir = () => process.env.PC_AGY_QUOTA_DIR || path.join(__dirname, '..', '.agy-quota');
const storageError = 'provider-quota-storage';
const error = (code, retryAt = null) => Object.assign(new Error(code), {code, retryAt});

// A local cap on CLI attempts, independent of the provider's accounting and reset window.
// No player data, account details, command output or artwork belongs in this file.
function createQuota({dir, now = Date.now} = {}) {
  const file = dir && path.join(dir, 'usage.json');
  let memory = {day:0, used:0, limit:null, blockedUntil:0};
  let knownBlock = 0;

  function read(time) {
    let state = memory;
    if (file) {
      try { state = JSON.parse(fs.readFileSync(file, 'utf8')); }
      catch (err) { if (err.code !== 'ENOENT') throw err; }
    }
    const valid = n => Number.isSafeInteger(n) && n >= 0;
    if (!Number.isSafeInteger(state.day) || !valid(state.used) || !valid(state.blockedUntil) ||
        !(state.limit === null || valid(state.limit))) throw error(storageError);
    const day = new Date(time).setHours(0,0,0,0);
    const blockedUntil = Math.max(knownBlock, state.blockedUntil);
    return {day, used:state.day === day ? state.used : 0, limit:state.limit,
      blockedUntil:blockedUntil > time ? blockedUntil : 0};
  }

  // The exclusive temporary file serializes writers sharing the same checkout.
  // Fail closed on write errors or an interrupted transaction.
  function update(change) {
    let fd, ownsTemp = false;
    const tmp = file + '.tmp';
    try {
      if (file) {
        fs.mkdirSync(dir, {recursive:true, mode:0o700});
        fd = fs.openSync(tmp, 'wx', 0o600);
        ownsTemp = true;
      }
      const time = now();
      const state = read(time);
      change(state, time);
      if (file) {
        fs.writeFileSync(fd, JSON.stringify(state) + '\n');
        fs.closeSync(fd);
        fd = undefined;
        fs.renameSync(tmp, file);
        ownsTemp = false;
      }
      memory = state;
    } catch (err) {
      if (fd !== undefined)try { fs.closeSync(fd); } catch {}
      if (ownsTemp)try { fs.unlinkSync(tmp); } catch {}
      if (err.code === 'provider-quota' || err.code === 'provider-daily-limit') throw err;
      throw error(storageError);
    }
  }

  function view({used,limit,blockedUntil}, time) {
    const capped = limit !== null && used >= limit;
    const midnight = capped && limit > 0 ? new Date(time).setHours(24,0,0,0) : 0;
    const reason = blockedUntil ? 'provider-quota' : capped ? 'provider-daily-limit' : null;
    const retryAt = limit === 0 ? null : Math.max(midnight, blockedUntil) || null;
    return {used,limit,reason,retryAt};
  }
  function status() {
    try {
      if(file && fs.existsSync(file+'.tmp'))throw error(storageError);
      const time = now();
      return view(read(time), time);
    } catch {
      return {used:null,limit:null,reason:storageError,retryAt:null};
    }
  }
  function reserve() {
    update((state, time) => {
      const {reason,retryAt} = view(state,time);
      if (reason) throw error(reason,retryAt);
      state.used++;
    });
  }
  function block(delay) {
    knownBlock = Math.max(knownBlock, now() + delay);
    update(state => { state.blockedUntil = Math.max(state.blockedUntil, knownBlock); });
    return error('provider-quota',knownBlock);
  }
  function setLimit(limit) {
    if (limit !== null && (!Number.isSafeInteger(limit) || limit < 0)) throw new RangeError('Invalid daily limit');
    update(state => { state.limit = limit; });
  }
  return {reserve,block,status,setLimit};
}

module.exports = {createQuota, defaultDir};
