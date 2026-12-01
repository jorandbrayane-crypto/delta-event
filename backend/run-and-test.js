const { spawn } = require('child_process');
const path = require('path');
const testApi = require('./test-api');

const server = spawn('node', ['src/server.js'], {
  cwd: __dirname,
  stdio: 'inherit'
});

setTimeout(async () => {
  try {
    await testApi();
  } catch (err) {
    console.error('Erreur test:', err);
  } finally {
    server.kill();
    process.exit(0);
  }
}, 1500);
