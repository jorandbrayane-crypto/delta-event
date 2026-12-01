const { spawn } = require('child_process');
const path = require('path');

console.log('================================================================');
console.log('  LANCEMENT DE LA PLATEFORME D’EXCURSIONS (PROJET L3)');
console.log('================================================================\n');

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

// 1. Démarrer le Backend
const backend = spawn(npmCmd, ['run', 'dev'], {
  cwd: path.join(__dirname, 'backend'),
  stdio: 'inherit',
  shell: true
});

// 2. Démarrer le Frontend Vite
const frontend = spawn(npmCmd, ['run', 'dev'], {
  cwd: path.join(__dirname, 'frontend'),
  stdio: 'inherit',
  shell: true
});

console.log('Serveurs en cours de démarrage...');
console.log('• Frontend React : http://localhost:3000');
console.log('• Backend API    : http://localhost:5000/api/health\n');

process.on('SIGINT', () => {
  console.log('\nArrêt des serveurs...');
  backend.kill();
  frontend.kill();
  process.exit(0);
});
