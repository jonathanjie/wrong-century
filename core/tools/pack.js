// Packs the module into a script, for pages that cannot serve a .wasm file: gzip, then text.
const fs=require('fs'),z=require('zlib'),[,,from,to]=process.argv,b=fs.readFileSync(from),g=z.gzipSync(b,{level:9}); g[9]=255; // the same byte whichever system packs it
fs.writeFileSync(to,'// The battle module, packed from core.wasm by core/build.sh. core.js uses it where core.wasm cannot be fetched.\nvar CORE_WASM="'+g.toString('base64')+'";\n');
console.log('core.wasm '+b.length+' bytes, '+g.length+' gzipped; core.wasm.js '+fs.statSync(to).size);
