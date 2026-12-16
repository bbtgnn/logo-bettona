// Runs in every browser test file before the file is imported. Persisted stores load
// their state from localStorage at import time, and test files that run in the same
// browser context share that storage: without this, whatever one file left behind
// (e.g. two rings with the same id) becomes the next file's starting state.
localStorage.clear();
