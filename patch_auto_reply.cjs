const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// I will remove the setTimeout for the simulated auto reply
code = code.replace(/\/\/ Simulated Auto-Reply to keep demo alive and interactive![\s\S]*?\}, 1500\);\n/g, '');

fs.writeFileSync('src/App.tsx', code);
