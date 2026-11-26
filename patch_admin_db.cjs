const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/const handleClearDatabase = \([\s\S]*?};\n/, '');
code = code.replace(/const handleSeedOrders = \([\s\S]*?};\n/, '');

// Remove the rendering of these buttons in Settings/Admin panel
code = code.replace(/<div className="bg-red-50\/40 border border-red-100 rounded-3xl p-5 md:p-8 space-y-6">[\s\S]*?<\/div>\s*<\/div>/, '');

fs.writeFileSync('src/App.tsx', code);
