const path = require('node:path');
const esbuild = require('esbuild');

esbuild.build({
  loader: { '.webp': 'file' },
  banner: { js: require("./gedcom-notice") },
  entryPoints: [path.resolve(__dirname, '../frontend/main.jsx')],
  bundle: true,
  outfile: path.resolve(__dirname, '../assets/app.js'),
  minify: true,
  sourcemap: 'external',
  define: { 'process.env.NODE_ENV': '"production"' },
  target: ['es2022'],
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
