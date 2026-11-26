const fs = require('fs');

let authCode = fs.readFileSync('src/components/AuthPanel.tsx', 'utf8');

// There's a stray `{/* LEFT SIDE:` but wait, let's just make it a clean button for google login and remove the rest of the old modal.
authCode = authCode.replace(/<button\s*type="button"\s*onClick=\{handleGoogleAuth\}[\s\S]*?<\/button>/, `
  <button
    type="button"
    onClick={handleGoogleAuth}
    className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 border border-slate-250 hover:border-slate-350 text-slate-700 text-xs font-black py-3 rounded-xl transition-all cursor-pointer hover:shadow-2xs active:scale-98"
  >
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
      <path fill="#EA4335" d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.336 0 3.336 2.69 1.436 6.609l3.83 3.156z" />
      <path fill="#34A853" d="M16.04 15.34c-1.07.727-2.455 1.16-4.04 1.16a7.077 7.077 0 0 1-6.734-4.855l-3.83 3.155C3.336 21.31 7.336 24 12 24c3.1 0 5.927-1.1 8.04-3l-4-3.66z" />
      <path fill="#4285F4" d="M24 12c0-.773-.09-1.564-.25-2.31H12v4.62h6.736A5.85 5.85 0 0 1 16.04 18l4 3.66C22.464 19.345 24 15.936 24 12z" />
      <path fill="#FBBC05" d="M5.266 14.235A7.012 7.012 0 0 1 4.909 12c0-.79.127-1.545.357-2.235L1.436 6.609c-.918 1.636-1.436 3.51-1.436 5.39 0 1.882.518 3.755 1.436 5.391l3.83-3.155z" />
    </svg>
    <span>Continuer avec Google</span>
  </button>
`);

// The problem is that there is a giant chunk of jsx before it that belonged to the modal.
// Let's find the start of the return statement and replace up to the LEFT SIDE comment.
authCode = authCode.replace(/return \([\s\S]*?\{\/\* LEFT SIDE:/, `return (
    <>
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden max-w-4xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 animate-slide-up">
        {/* LEFT SIDE:`);

fs.writeFileSync('src/components/AuthPanel.tsx', authCode);
