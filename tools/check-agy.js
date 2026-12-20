'use strict';
const path = require('node:path');
const {spawnSync} = require('node:child_process');

function checkAgy(run = spawnSync, env = process.env) {
  if (!env.LOCALAPPDATA) throw new Error('This integration requires the Windows Antigravity CLI.');
  const exe = path.join(env.LOCALAPPDATA, 'agy', 'bin', 'agy.exe');
  const check = (...args) => run(exe, args, {encoding:'utf8', windowsHide:true, timeout:15000});
  const version = check('--version');
  if (version.status !== 0) throw new Error('Install the Antigravity CLI first. Expected ' + exe);
  const help = check('--help');
  const flags = ['--sandbox', '--disable-slash-commands', '--print-timeout', '--output-format'];
  if (help.status !== 0 || flags.some(flag => !(help.stdout + help.stderr).includes(flag))) {
    throw new Error('Required CLI options unavailable. Update agy and check again.');
  }
  if (check('login', '--status').status !== 0) {
    throw new Error('Could not confirm sign-in. Run agy login in this Windows account, then check again.');
  }
  return 'Antigravity CLI ' + version.stdout.trim() + ' signed in. Image access and quota not tested.';
}
if (require.main === module) {
  try { console.log(checkAgy()); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = {checkAgy};
