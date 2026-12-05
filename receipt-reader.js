// Files stay on the device. Only OCR/PDF program and language files are downloaded.
let receiptOcrLibrary=null;
async function receiptLoadOcr(){
 if(globalThis.Tesseract)return globalThis.Tesseract;
 if(!receiptOcrLibrary)receiptOcrLibrary=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';script.crossOrigin='anonymous';
  const timer=setTimeout(()=>{script.remove();reject(new Error('Не удалось загрузить распознавание. Проверь интернет или вставь текст чека.'));},30000);
  script.onload=()=>{clearTimeout(timer);globalThis.Tesseract?resolve(globalThis.Tesseract):reject(new Error('Распознавание недоступно'));};script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('Не удалось загрузить распознавание. Можно вставить текст чека.'));};document.head.append(script);
 }).catch(e=>{receiptOcrLibrary=null;throw e;});
 return receiptOcrLibrary;
}
async function receiptImageCanvas(file,signal){
 const url=URL.createObjectURL(file),img=new Image();
 try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Не удалось открыть изображение. Попробуй PNG или JPG.'));img.src=url;});signal?.throwIfAborted();
  const scale=Math.min(3,2200/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas;
 }finally{URL.revokeObjectURL(url);}
}
export async function receiptReadFile(file,{onProgress=()=>{},signal}={}){
 if(!file||file.size>12*1024*1024)throw new Error('Выбери файл размером до 12 МБ');
 let worker=null;const abort=()=>worker?.terminate();signal?.addEventListener('abort',abort);
 const recognize=async image=>{signal?.throwIfAborted();if(!worker){onProgress('Загружаю распознавание…');const lib=await receiptLoadOcr();signal?.throwIfAborted();worker=await lib.createWorker(['rus','eng'],1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js',langPath:'https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@87416418657359cb625c412a48b6e1d6d41c29bd',gzip:false,logger:m=>{if(m.status==='recognizing text')onProgress('Распознаю текст: '+Math.round(m.progress*100)+'%');}});if(signal?.aborted){await worker.terminate();signal.throwIfAborted();}}
  const result=await worker.recognize(image);return result.data.text;
 };
 try{
  signal?.throwIfAborted();
  if(file.type.startsWith('image/'))return await recognize(await receiptImageCanvas(file,signal));
  if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
   onProgress('Открываю PDF…');const pdfjs=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/legacy/build/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/legacy/build/pdf.worker.mjs';
   const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});const pdf=await task.promise;
   try{if(pdf.numPages>8)throw new Error('В PDF больше 8 страниц. Загрузи чек отдельным файлом.');let text='';
    for(let i=1;i<=pdf.numPages;i++){signal?.throwIfAborted();onProgress('Читаю страницу '+i+' из '+pdf.numPages);const page=await pdf.getPage(i),content=await page.getTextContent();let pageText='',lastY=null;
     for(const item of content.items){if(!('str' in item))continue;const y=item.transform?.[5];if(lastY!=null&&Math.abs(y-lastY)>3)pageText+='\n';pageText+=item.str+' ';if(item.hasEOL)pageText+='\n';lastY=y;}
     if(pageText.trim().length<30){const natural=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(2,2200/Math.max(natural.width,natural.height))}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;pageText=await recognize(canvas);canvas.width=canvas.height=1;}
     text+=pageText+'\n';if(text.length>200000)throw new Error('В файле слишком много текста. Загрузи один чек.');page.cleanup();
    }return text;
   }finally{await pdf.destroy();}
  }
  if(/^text\//.test(file.type)||/\.(?:txt|csv|json|html?)$/i.test(file.name)){const text=await file.text();if(text.length>200000)throw new Error('В файле слишком много текста');return text;}
  throw new Error('Поддерживаются изображения, PDF и текстовые чеки TXT, CSV, JSON, HTML.');
 }finally{signal?.removeEventListener('abort',abort);if(worker)await worker.terminate().catch(()=>{});}
}
