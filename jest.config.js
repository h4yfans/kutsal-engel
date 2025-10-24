module.exports = {
    testEnvironment: 'jsdom',
    coverageDirectory: 'coverage',
    collectCoverageFrom: [
        'src/**/*.js',
        '!src/icons/**'
    ],
    testMatch: [
        '**/tests/**/*.test.js'
    ],
    moduleFileExtensions: ['js'],
    setupFilesAfterEnv: ['<rootDir>/tests/setup.js']
};

