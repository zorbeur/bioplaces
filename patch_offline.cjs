const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Remove offlineManualMode state
code = code.replace(/const \[offlineManualMode, setOfflineManualMode\] = useState<boolean>\(\(\) => \{[\s\S]*?\}\);\n/g, '');

// 2. Remove isEffectiveOffline
code = code.replace(/const isEffectiveOffline = isOffline \|\| offlineManualMode;\n/g, '');

// 3. Remove offlineOrdersQueue state
code = code.replace(/const \[offlineOrdersQueue, setOfflineOrdersQueue\] = useState<Order\[\]>\(\[\]\);\n/g, '');

// 4. Remove offlineQueue helpers
code = code.replace(/const saveOfflineQueueToStorage = [\s\S]*?};\n/g, '');

// 5. Remove offline sync useEffect
code = code.replace(/\/\/ Automatic Offline Synchronization Engine \(Feature a\)[\s\S]*?\}, \[isEffectiveOffline, offlineOrdersQueue\]\);\n/g, '');

// 6. Remove offline logic from handleSubmitOrder
code = code.replace(/if \(isEffectiveOffline\) \{[\s\S]*?return;\n    \}\n/g, '');
code = code.replace(/isEffectiveOffline\s*\n\s*\? \`offline-order-\$\{Date\.now\(\)\}-\$\{Math\.random\(\)\.toString\(36\)\.substr\(2, 4\)\}\`\s*\n\s*: /g, '');

fs.writeFileSync('src/App.tsx', code);
