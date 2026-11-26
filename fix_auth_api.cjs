const fs = require('fs');
let code = fs.readFileSync('src/api/routes/auth.ts', 'utf8');

code = code.replace(/user: \`\$\{JSON\.stringify\(userWithoutPassword\)\}\` \}/, "user: '${JSON.stringify(userWithoutPassword)}' }");

fs.writeFileSync('src/api/routes/auth.ts', code);
