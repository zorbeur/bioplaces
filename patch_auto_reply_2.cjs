const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/\/\/ Simulated Auto-Reply to keep demo alive and interactive![\s\S]*?\}, 1500\);\n    \}/g, '');

fs.writeFileSync('src/App.tsx', code);
