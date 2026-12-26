/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/__tests__/rls/**/*.test.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  transform: {
    '^.+\\.tsx?$': [
      'babel-jest',
      {
        presets: [['babel-preset-expo', { jsxImportSource: 'react' }]],
      },
    ],
  },
  testTimeout: 30000,
};
