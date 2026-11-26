const fs = require('fs');
let code = fs.readFileSync('src/components/AuthPanel.tsx', 'utf8');

if (!code.includes('useEffect')) {
  code = code.replace(/import React, \{ useState \} from 'react';/, "import React, { useState, useEffect } from 'react';");
}

fs.writeFileSync('src/components/AuthPanel.tsx', code);
