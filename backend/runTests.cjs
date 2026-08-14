#!/usr/bin/env node
/**
 * ESM-aware Jest test runner.
 *
 * This project uses native ES modules ("type": "module" in package.json).
 * Jest needs Node's `--experimental-vm-modules` flag to execute ESM test
 * files and setup files (which also use top-level await). This tiny wrapper
 * spawns Jest with the required flag so `npm test` works cross-platform
 * (Windows cmd / PowerShell / Unix shells) without needing a babel config.
 *
 * Usage: node runTests.cjs [any jest flags, e.g. --coverage --watch]
 */
"use strict";

const { spawnSync } = require("child_process");
const path = require("path");
const fs = require("fs");

// The Jest binary may live in a local node_modules (standalone) or be hoisted
// to the workspace root (npm/yarn workspaces). Try a few candidate locations.
const candidates = [
  path.join(__dirname, "node_modules", "jest", "bin", "jest.js"),
  path.join(__dirname, "..", "node_modules", "jest", "bin", "jest.js"),
];

let jestBin = candidates.find((p) => fs.existsSync(p)) || null;

if (!jestBin) {
  // Fall back to resolving through the module system.
  try {
    const jestPkg = require.resolve("jest/package.json");
    const resolved = path.join(path.dirname(jestPkg), "bin", "jest.js");
    if (fs.existsSync(resolved)) {
      jestBin = resolved;
    }
  } catch {
    /* ignore */
  }
}

if (!jestBin) {
  console.error("Could not locate the Jest binary (node_modules/jest/bin/jest.js).");
  console.error("Run `npm install` (or `npm run setup`) first.");
  process.exit(1);
}

// Forward all command-line args (e.g. --coverage, --watch, --testPathPattern).
const args = process.argv.slice(2);

const result = spawnSync(
  process.execPath,
  // --no-warnings keeps the expected "VM Modules is experimental" notice from
  // cluttering the test output (it is a non-fatal informational warning).
  ["--experimental-vm-modules", "--no-warnings", jestBin, ...args],
  { stdio: "inherit" }
);

process.exitCode = result.status ?? 0;
