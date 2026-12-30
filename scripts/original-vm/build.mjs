// Run npm ci --ignore-scripts then node build.mjs inside this maintenance directory.
// Bundle the single-file browser variant for both Node simulation and offline HTML.
import {build} from 'esbuild';
import fs from 'node:fs';
const variant='@jitl/quickjs-singlefile-mjs-release-sync';
const license=fs.readFileSync('node_modules/'+variant+'/LICENSE','utf8').trim();
const built=await build({
  stdin:{contents:'import v from "'+variant+'"; import {newQuickJSWASMModuleFromVariant as create} from "quickjs-emscripten-core";export function open(){return create(v)}',resolveDir:process.cwd()},
  write:false,bundle:true,format:'iife',globalName:'Runtime',target:'es2020',charset:'ascii',minify:true,
  platform:'browser',define:{'globalThis.process':'undefined','import.meta.url':'"file:///quickjs.js"'},
  external:['module'],legalComments:'none'
});
const file='../../engine/vendor/quickjs.js';
fs.writeFileSync(file,'/* Embedded QuickJS 0.32.0 bindings · scripts/original-vm/build.mjs\n'+license+'\n*/\n'+built.outputFiles[0].text+'export const VM = await Runtime.open();\n');
