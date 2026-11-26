const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Replace the corrupted section
code = code.replace(/<\/header>\s*;\s*\}\s*\}\);\s*saveCartToStorage\(newCart\);[\s\S]*?\) : \(\s*<div className="space-y-6">/g, 
`</header>
      
      {activeTab === 'orders' && !activeOrder && (
        <div className="space-y-6">`);

fs.writeFileSync('src/App.tsx', code);
