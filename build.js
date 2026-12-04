#!/usr/bin/env node
/*
 * Arma index.html (un único archivo autónomo) a partir de src/.
 * Uso: node build.js
 */
const fs=require('fs'), path=require('path');
const src=f=>fs.readFileSync(path.join(__dirname,'src',f),'utf8');
const scripts=['i18n.js','core.js','examples.js','pdf.js','xlsx.js','sheets.js','app.js'].map(f=>`/* ===== ${f} ===== */\n`+src(f)).join('\n');
if(/<\/script/i.test(scripts)) throw new Error('Un archivo de src/ contiene </script>');
const html=src('index.html')
  .replace('/*STYLE*/',()=>src('style.css'))
  .replace('/*SVGCSS*/',()=>src('svg.css'))
  .replace('/*SCRIPTS*/',()=>scripts);
fs.writeFileSync(path.join(__dirname,'index.html'),html);
console.log('index.html: '+(html.length/1024).toFixed(0)+' KB');
