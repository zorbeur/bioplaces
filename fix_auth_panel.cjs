const fs = require('fs');
let code = fs.readFileSync('src/components/AuthPanel.tsx', 'utf8');

code = code.replace(/\/\/ Built-in Demo accounts for quick evaluation[\s\S]*?\}, 800\);\n  };\n/, '');

fs.writeFileSync('src/components/AuthPanel.tsx', code);
