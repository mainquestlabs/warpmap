// Packs web/map.html into src/mapHtml.js so the app can load it into its WebView.
// Runs automatically before `npm start`.
/* global __dirname */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'web', 'map.html'), 'utf8');
const out = `// Generated from web/map.html by scripts/build-map.js. Edit that file, not this one.\nexport default ${JSON.stringify(html)};\n`;
fs.writeFileSync(path.join(root, 'src', 'mapHtml.js'), out);
console.log(`map packed (${(html.length / 1024).toFixed(1)} KB)`);
