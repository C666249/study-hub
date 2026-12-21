/* Copy only pinned runtime files into the Pages output; no third-party code runs during install. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const dir=__dirname, output=path.resolve(dir,'../../note-ocr-v601');
const files={
  'tesseract.min.js':'tesseract.js/dist/tesseract.min.js',
  'worker.min.js':'tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js':'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'chi_sim.traineddata.gz':'@tesseract.js-data/chi_sim/4.0.0_best_int/chi_sim.traineddata.gz',
  'TESSERACT-JS-LICENSE.md':'tesseract.js/LICENSE.md',
  'TESSERACT-CORE-LICENSE':'tesseract.js-core/LICENSE'
};
for(const file of Object.values(files))if(!fs.existsSync(path.resolve(dir,'node_modules',file)))throw Error('Pinned OCR asset missing: '+file);
fs.mkdirSync(output,{recursive:true});
for(const [to,from] of Object.entries(files))fs.copyFileSync(path.resolve(dir,'node_modules',from),path.join(output,to));
fs.copyFileSync(path.resolve(dir,'CHINESE-TRAINEDDATA-LICENSE'),path.join(output,'CHINESE-TRAINEDDATA-LICENSE'));
fs.copyFileSync(path.resolve(dir,'NOTICE.md'),path.join(output,'NOTICE.md'));
console.log('Local OCR engine, worker, Chinese language and licenses copied to the Pages output.');
