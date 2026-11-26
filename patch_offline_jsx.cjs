const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Also remove `isOffline` completely
code = code.replace(/const \[isOffline, setIsOffline\] = useState<boolean>[\s\S]*?\}, \[\]\);\n/g, '');

// The "offline orders" logic in order generation (if it remained)
code = code.replace(/id: `order-\$\{Date\.now\(\)\}-\$\{Math\.random\(\)\.toString\(36\)\.substr\(2, 4\)\}`,/g, '');
code = code.replace(/id: \`order-/g, ''); // just wait, if I did it right it was removed.

// Let's remove the "Manual Offline simulation toggle"
code = code.replace(/\{\/\* Manual Offline simulation toggle \*\/\}[\s\S]*?<\/button>\s*<\/div>/, '');

// Let's remove the `{isEffectiveOffline && (` block
code = code.replace(/\{isEffectiveOffline && \([\s\S]*?\}\)/, '');

fs.writeFileSync('src/App.tsx', code);
