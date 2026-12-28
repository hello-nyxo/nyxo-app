module.exports = {
  preset: 'jest-expo',
  // Immer's React Native export is ESM. Use its matching CJS build in Jest 30.
  moduleNameMapper: { '^immer$': require.resolve('immer') },
  testPathIgnorePatterns: ['/node_modules/']
}
