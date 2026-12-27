module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    // Zod v4 ships ESM files using `export * as core from ...`; Metro's
    // CommonJS transform requires this plugin to run first (found by the
    // release JS bundle task on 18 Dec 2026).
    '@babel/plugin-transform-export-namespace-from',
    [
      'module-resolver',
      {
        root: ['.'],
        alias: {
          '@': './src',
        },
        extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
      },
    ],
    // react-native-worklets/plugin (Reanimated 4) must be the last plugin.
    'react-native-worklets/plugin',
  ],
};
