const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const esbuild = require('esbuild')
const root = path.join(__dirname, '..')
const out = path.join(root, '.sites-generated')
fs.mkdirSync(out, { recursive: true })
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon' }
const assets = {}
function walk(dir) { for (const item of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, item.name); if (item.isDirectory()) walk(full); else { const rel = '/' + path.relative(path.join(root, 'dist'), full).replaceAll(path.sep, '/'); const data = fs.readFileSync(full); assets[rel] = { type: mime[path.extname(full).toLowerCase()] || 'application/octet-stream', data: data.toString('base64') } } } }
walk(path.join(root, 'dist'))
fs.writeFileSync(path.join(out, 'assets.cjs'), 'module.exports = ' + JSON.stringify(assets))
fs.mkdirSync(path.join(root, 'dist', 'server'), { recursive: true })
esbuild.buildSync({ entryPoints: [path.join(root, 'server', 'sites-worker.cjs')], bundle: true, platform: 'neutral', format: 'esm', target: 'es2022', outfile: path.join(root, 'dist', 'server', 'index.js'), define: { 'process.env': '{}' } })
fs.mkdirSync(path.join(root, 'dist', '.openai'), { recursive: true })
fs.copyFileSync(path.join(root, '.openai', 'hosting.json'), path.join(root, 'dist', '.openai', 'hosting.json'))
console.log('Built Cloudflare Worker with ' + Object.keys(assets).length + ' embedded assets')
