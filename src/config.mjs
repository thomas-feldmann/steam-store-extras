import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULTS = {
  // Steam listens on another local address on Windows
  devtools: process.platform === 'win32' ? 'http://127.0.0.1:8080' : 'http://[::1]:8080',
  language: 'auto',
  prices: { enabled: true, keyFile: '~/.config/steam-store-extras/itad.key', country: 'DE', excludeShops: [] },
  linux: { enabled: true },
  jobs: { enabled: false, source: '', minStars: 3, aliases: {} },
};

export const expand = (file) => file.replace(/^~(?=[\\/]|$)/, () => os.homedir());

export function load(file = path.join(process.env.XDG_CONFIG_HOME || '~/.config', 'steam-store-extras/config.json')) {
  let own = {};
  const name = expand(file);
  if (fs.existsSync(name)) {
    try {
      own = JSON.parse(fs.readFileSync(name, 'utf8'));
    } catch (e) {
      throw new Error(`${name} is not valid JSON: ${e.message}`);
    }
  }
  const unknown = Object.keys(own).filter((key) => !(key in DEFAULTS));
  if (unknown.length) throw new Error(`${name}: unknown setting ${unknown.join(', ')}`);
  return Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) =>
    [key, typeof value === 'object' ? { ...value, ...own[key] } : own[key] ?? value]));
}
