/**
 * JS Library Tests: spawn error hint (#907)
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const childProcess = require('node:child_process');
const { EventEmitter } = require('node:events');

const { browser } = require('../../../clients/javascript/dist');

function failingSpawn(code) {
  return () => {
    const proc = new EventEmitter();
    proc.stdout = new EventEmitter();
    proc.stderr = new EventEmitter();
    proc.exitCode = null;
    proc.kill = () => {};
    setImmediate(() => {
      const err = new Error(`spawn ${code}`);
      err.code = code;
      err.syscall = 'spawn';
      proc.emit('error', err);
    });
    return proc;
  };
}

describe('JS spawn error hint', () => {
  let realSpawn, realPlatform, realBinPath;

  beforeEach(() => {
    realSpawn = childProcess.spawn;
    realPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
    realBinPath = process.env.VIBIUM_BIN_PATH;
    process.env.VIBIUM_BIN_PATH = process.execPath;
  });

  afterEach(() => {
    childProcess.spawn = realSpawn;
    Object.defineProperty(process, 'platform', realPlatform);
    if (realBinPath === undefined) delete process.env.VIBIUM_BIN_PATH;
    else process.env.VIBIUM_BIN_PATH = realBinPath;
  });

  test('win32 spawn UNKNOWN names Smart App Control', async () => {
    childProcess.spawn = failingSpawn('UNKNOWN');
    Object.defineProperty(process, 'platform', { value: 'win32' });

    await assert.rejects(browser.start(), (err) => {
      assert.strictEqual(err.code, 'UNKNOWN');
      assert.match(err.message, /^spawn UNKNOWN\n/);
      assert.match(err.message, /Smart App Control/);
      assert.ok(err.message.includes(process.execPath));
      return true;
    });
  });

  test('win32 ENOENT is unchanged', async () => {
    childProcess.spawn = failingSpawn('ENOENT');
    Object.defineProperty(process, 'platform', { value: 'win32' });

    await assert.rejects(browser.start(), { message: 'spawn ENOENT', code: 'ENOENT' });
  });

  test('non-win32 spawn UNKNOWN is unchanged', async () => {
    childProcess.spawn = failingSpawn('UNKNOWN');
    Object.defineProperty(process, 'platform', { value: 'linux' });

    await assert.rejects(browser.start(), { message: 'spawn UNKNOWN', code: 'UNKNOWN' });
  });
});
