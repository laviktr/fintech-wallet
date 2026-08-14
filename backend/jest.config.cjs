/**
 * Jest Configuration (CommonJS - reliable with workspaces)
 */
module.exports = {
  rootDir: __dirname,
  testEnvironment: "node",
  testMatch: [
    "**/tests/**/*.test.js",
  ],
  collectCoverageFrom: [
    "src/**/*.js",
    "!src/server.js",
    "!src/database/seed.js",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],
  testTimeout: 15000,
  setupFiles: ["<rootDir>/tests/setup.js"],
};

