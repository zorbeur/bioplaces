const fs = require('fs');
let code = fs.readFileSync('src/components/AuthPanel.tsx', 'utf8');

// I will just remove the whole DEMO_ACCOUNTS block and its rendering.
// It's probably a const array.
code = code.replace(/const DEMO_ACCOUNTS = \[[\s\S]*?\];\n/, '');

// Remove the rendering of demo accounts which is likely `{/* Demo Accounts Selector */}` or something
code = code.replace(/\{\/\* Demo accounts for easy testing \*\/\}[\s\S]*?<\/div>\n\s*<\/div>/, '');
code = code.replace(/\{\/\* Demo Accounts \*\/\}[\s\S]*?<\/div>/, '');

fs.writeFileSync('src/components/AuthPanel.tsx', code);
