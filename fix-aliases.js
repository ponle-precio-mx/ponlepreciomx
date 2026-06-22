// Fix @/ path aliases in copied backend files
const fs = require('fs');
const path = require('path');

const BACKEND = path.join(__dirname, 'backend');

function fixImports(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Determine depth from backend root
  const rel = path.relative(BACKEND, filePath).replace(/\\/g, '/');
  const depth = rel.split('/').length - 1;
  const prefix = depth === 0 ? './' : '../'.repeat(depth);
  
  // Replace @/db -> relative path, @/lib -> relative, @/services -> relative
  content = content
    .replace(/from "@\/db"/g,         `from "${prefix}db/index.js"`)
    .replace(/from "@\/db\/schema"/g,   `from "${prefix}db/schema.js"`)
    .replace(/from "@\/lib\/validators"/g, `from "${prefix}lib/validators.js"`)
    .replace(/from "@\/lib\/auth"/g,    `from "${prefix}lib/auth.js"`)
    .replace(/from "@\/lib\/r2"/g,      `from "${prefix}lib/r2.js"`)
    .replace(/from "@\/services\/item\.service"/g,     `from "${prefix}services/item.service.js"`)
    .replace(/from "@\/services\/user\.service"/g,     `from "${prefix}services/user.service.js"`)
    .replace(/from "@\/services\/favorite\.service"/g, `from "${prefix}services/favorite.service.js"`)
    .replace(/from "@\/services\/upload\.service"/g,   `from "${prefix}services/upload.service.js"`);
  
  fs.writeFileSync(filePath, content);
}

function walkAndFix(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'node_modules') {
      walkAndFix(full);
    } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.js'))) {
      fixImports(full);
    }
  }
}

// Fix db/, services/, lib/ (the copied files have @/ aliases)
walkAndFix(path.join(BACKEND, 'db'));
walkAndFix(path.join(BACKEND, 'services'));
walkAndFix(path.join(BACKEND, 'lib'));

console.log('Done fixing import aliases');
