// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*'],
  },
  {
    // Mock API runs on Node, not in the app bundle.
    files: ['server/**/*.mjs'],
    languageOptions: { globals: { Buffer: 'readonly', process: 'readonly', console: 'readonly', setTimeout: 'readonly' } },
  },
  {
    // These two React-Compiler-era rules flag patterns we use on purpose:
    // sheets reset their local form state when opened, and usePaginated keeps
    // the "latest callback" in a ref. Both are covered by the unit/browser checks.
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
    },
  },
]);
