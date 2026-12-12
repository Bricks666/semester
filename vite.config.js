import {defineConfig} from 'vite';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
export default defineConfig({plugins:[{name:'version-offline-shell',closeBundle(){const html=readFileSync('dist/index.html','utf8');const version=createHash('sha256').update(html).digest('hex').slice(0,12);const sw=readFileSync('dist/sw.js','utf8');writeFileSync('dist/sw.js',sw.replace('semester-shell-v1',`semester-shell-${version}`));}}]});
