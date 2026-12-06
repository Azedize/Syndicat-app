const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

/**
 * In this monorepo, Expo watches every workspace package, including the API
 * (with ~37 000 uploaded test files) and `scripts` (~110 000 test logs and
 * generated files, rewritten during each test run). The app imports neither
 * (checked on 6 December 2026), so they are left out of Metro's file map.
 * The mobile app, lib/ and node_modules are watched as before.
 */
const root = path.resolve(__dirname, "../..");
const EXCLUDED = ["artifacts/api-server", "scripts"];

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Windows: the drive letter arrives as « c: » or « C: » depending on the caller. Expo merges
// every blockList pattern into one and refuses flags, so the letter gets a character class.
const pathPattern = (absolute) =>
  escapeRegExp(absolute)
    .replace(/\\\\/g, "[\\\\/]")
    .replace(/^([a-zA-Z]):/, (_, letter) => `[${letter.toLowerCase()}${letter.toUpperCase()}]:`);

const notImportedByTheApp = EXCLUDED.map((dir) => new RegExp(`^${pathPattern(path.join(root, dir))}[\\\\/].*`));

const existing = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  ...notImportedByTheApp,
];
config.watchFolders = (config.watchFolders ?? []).filter(
  (folder) => !EXCLUDED.some((dir) => path.resolve(folder).toLowerCase() === path.join(root, dir).toLowerCase()),
);

module.exports = config;
