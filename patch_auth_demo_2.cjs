const fs = require('fs');
let code = fs.readFileSync('src/components/AuthPanel.tsx', 'utf8');

code = code.replace(/const DEMO_ACCOUNTS = \[[\s\S]*?\];\n/, '');
code = code.replace(/const handleDemoLogin = \([\s\S]*?};\n/, '');

// Need to remove the rendering of it
code = code.replace(/<div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mt-6">[\s\S]*?<\/div>\s*<\/div>/, '');

fs.writeFileSync('src/components/AuthPanel.tsx', code);
