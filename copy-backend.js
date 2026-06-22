const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'frontend');
const DST = path.join(__dirname, 'backend');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

// Copy verbatim dirs
copyDir(SRC+'/db',       DST+'/db');
copyDir(SRC+'/services', DST+'/services');

// Copy lib files
fs.mkdirSync(DST+'/lib', { recursive: true });
fs.copyFileSync(SRC+'/lib/r2.ts',         DST+'/lib/r2.ts');
fs.copyFileSync(SRC+'/lib/validators.ts', DST+'/lib/validators.ts');

// Copy drizzle config + migrations
fs.copyFileSync(SRC+'/drizzle.config.ts', DST+'/drizzle.config.ts');
if (fs.existsSync(SRC+'/drizzle')) copyDir(SRC+'/drizzle', DST+'/drizzle');

// Copy env vars to backend .env
const envContent = fs.readFileSync(SRC+'/.env.local', 'utf8');
const backendEnv = envContent
  .split('\n')
  .filter(line => !line.startsWith('NEXT_PUBLIC_'))
  .join('\n')
  .trim() + '\nPORT=4000\nNODE_ENV=development\n';
fs.writeFileSync(DST+'/.env', backendEnv);

console.log('Copied:');
console.log('  db/ services/ lib/r2.ts lib/validators.ts drizzle.config.ts .env');
