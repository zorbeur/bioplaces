const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/<\/div>\n\s*\}\)\n\s*<\/div>\n\s*\}\)\n\n\s*\{\/\* PRIMARY MARKETPLACE PAGE \*\/\}/g, 
`              </div>
          </div>
        )}
        
        {/* PRIMARY MARKETPLACE PAGE */}`);

fs.writeFileSync('src/App.tsx', code);
