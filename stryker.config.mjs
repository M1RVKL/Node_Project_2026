/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  packageManager: "npm",
  testRunner: "vitest",
  vitest: {
    configFile: "vitest.config.ts",
  },
  coverageAnalysis: "perTest",
  checkers: ["typescript"],
  tsconfigFile: "tsconfig.json",
  mutate: [
    "src/registration/service.ts",
    "src/registration/schemas.ts",
    // Даніїл та Антон додадуть сюди свої критичні модулі:
    // "src/bracket/bracket.service.ts",
    // "src/rules-engine/**/*.ts",
  ],
  reporters: ["progress", "clear-text", "html"],
  htmlReporter: {
    fileName: "reports/mutation/mutation.html",
  },
  thresholds: {
    high: 85,
    low: 70,
    break: null,
  },
};

export default config;