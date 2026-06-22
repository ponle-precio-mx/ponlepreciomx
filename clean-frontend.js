const fs = require('fs');
const path = require('path');

const FRONTEND = path.join(__dirname, 'frontend');

function rmrf(p) {
  if (!fs.existsSync(p)) { console.log('  (skip, not found):', p); return; }
  fs.rmSync(p, { recursive: true, force: true });
  console.log('  deleted:', p);
}

console.log('Removing backend code from frontend/...');
rmrf(path.join(FRONTEND, 'app/api'));
rmrf(path.join(FRONTEND, 'db'));
rmrf(path.join(FRONTEND, 'services'));
rmrf(path.join(FRONTEND, 'drizzle'));
rmrf(path.join(FRONTEND, 'drizzle.config.ts'));
rmrf(path.join(FRONTEND, 'lib/auth.ts'));
rmrf(path.join(FRONTEND, 'lib/r2.ts'));
rmrf(path.join(FRONTEND, 'lib/validators.ts'));

// Update package.json — remove server deps and db scripts
const pkgPath = path.join(FRONTEND, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

const serverDeps = [
  '@aws-sdk/client-s3', '@aws-sdk/s3-request-presigner',
  '@neondatabase/serverless', 'bcryptjs', 'drizzle-orm', 'jose', 'zod'
];
const serverDevDeps = ['@types/bcryptjs', 'drizzle-kit', 'dotenv-cli', 'tsx', 'dotenv'];

for (const dep of serverDeps)    delete pkg.dependencies[dep];
for (const dep of serverDevDeps) delete pkg.devDependencies[dep];

// Remove db scripts
const dbScripts = ['db:generate', 'db:migrate', 'db:studio', 'db:seed'];
for (const s of dbScripts) delete pkg.scripts[s];

fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
console.log('Updated package.json');

// Update .env.local — remove server vars, add BACKEND_URL
const envPath = path.join(FRONTEND, '.env.local');
const envLines = fs.readFileSync(envPath, 'utf8').split('\n');
const serverVarPrefixes = ['DATABASE_URL=', 'JWT_SECRET=', 'JWT_EXPIRES_IN=', 'R2_', 'NODE_ENV='];
const keptLines = envLines.filter(line =>
  !serverVarPrefixes.some(p => line.startsWith(p))
);
const newEnv = keptLines.join('\n').trim() + '\nBACKEND_URL=http://localhost:4000\nNODE_ENV=development\n';
fs.writeFileSync(envPath, newEnv);
console.log('Updated .env.local');

console.log('\nFrontend cleanup done!');
