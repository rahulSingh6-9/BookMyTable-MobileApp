module.exports = {
  preset: '@react-native/jest-preset',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/', '/docs/'],
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?react-native|@react-native|@react-native-community|@react-navigation|react-native-screens|react-native-gesture-handler|react-native-safe-area-context|react-native-keychain|react-native-reanimated|react-native-worklets|@gorhom|react-native-svg|react-native-qrcode-svg|lucide-react-native|react-native-razorpay|@tanstack|zustand|socket.io-client|engine.io-client|axios|date-fns)',
  ],
  coveragePathIgnorePatterns: ['/node_modules/', '/src/utils/test-utils/'],
};
