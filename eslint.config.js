const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
module.exports = defineConfig([expo, { ignores: ['dist/*', '.preview/*', 'supabase/functions/*/index.ts', 'src/ui/icon-paths.ts'] }, { rules: {
  'react/no-unescaped-entities': 'off',
  // Sheets reset themselves when they open, and screens show today's date. Both are meant.
  'react-hooks/set-state-in-effect': 'off', 'react-hooks/purity': 'off',
} }]);
