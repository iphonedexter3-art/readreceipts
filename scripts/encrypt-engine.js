const fs=require('fs'),{seal}=require('../src/lib');
if(!process.env.ENGINE_KEY)throw new Error('Set ENGINE_KEY first');
fs.mkdirSync('private',{recursive:true});
fs.writeFileSync('private/engine.enc',seal(fs.readFileSync('engine.src.js','utf8'),process.env.ENGINE_KEY));
console.log('private/engine.enc written. Commit it; never commit engine.src.js.');
