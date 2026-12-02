import FlipbookStudioEngine from './flipbook-studio-engine.js';
const $ = id => document.getElementById(id);
let engine=null, objectUrl=null, page=0, total=0, zoom=1, single=false, autoTimer=null;
const setText=(id,text)=>{const el=$(id);if(el)el.textContent=text;};
function syncUI(){setText('page-counter',total?((page+1)+' / '+total):'— / —');setText('zoom-label',Math.round(zoom*100)+'%');const prev=$('reader-prev'),next=$('reader-next');if(prev)prev.disabled=!engine||page<=0;if(next)next.disabled=!engine||page>=total-1;const mode=$('reader-mode');if(mode)mode.textContent=single?'Single':'Spread';}
function stopAuto(){if(autoTimer){clearInterval(autoTimer);autoTimer=null;}setText('auto-play','▶');}
export function closeEngineReader(){stopAuto();if(engine){try{engine.destroy();}catch(err){console.warn('Reader cleanup',err)}engine=null;}if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}const target=$('engine-reader');if(target)target.innerHTML='';page=0;total=0;zoom=1;single=false;syncUI();}
export async function openEngineReader(file){closeEngineReader();objectUrl=URL.createObjectURL(file);engine=new FlipbookStudioEngine('#engine-reader',{allowDownload:false,showThumbs:false,showArrows:true,showShare:false,whiteLabel:true,primaryColor:'#007aff',theme:'light',locale:'en',soundEnabled:false,pdfWorkerSrc:'https://unpkg.com/pdfjs-dist@5.4.530/build/pdf.worker.min.mjs',pdfRenderCacheSize:24,pdfRenderConcurrency:3,pdfPageMode:'auto',flippingTime:850,maxShadowOpacity:.35});engine.on('pageChange',event=>{page=event?.currentPage??engine.getCurrentPage();total=event?.totalPages??engine.getTotalPages();syncUI();});engine.on('progress',event=>{if(event?.percent!=null)setText('reader-message','Preparing · '+Math.round(event.percent)+'%');});engine.on('ready',()=>setText('reader-message',''));engine.on('error',err=>{console.error('Reader engine error',err);setText('reader-message','Reader could not load this PDF');});try{await engine.init(objectUrl);page=engine.getCurrentPage();total=engine.getTotalPages();syncUI();}catch(error){closeEngineReader();throw error;}}
export function readerNext(){if(engine&&page<total-1)engine.goToPage(page+1);}
export function readerPrev(){if(engine&&page>0)engine.goToPage(page-1);}
export function readerZoomIn(){if(engine){zoom=Math.min(5,zoom+.25);engine.setZoom(zoom);syncUI();}}
export function readerZoomOut(){if(engine){zoom=Math.max(.5,zoom-.25);engine.setZoom(zoom);syncUI();}}
export function readerToggleMode(){if(engine){single=!single;engine.setSingleMode(single);syncUI();}}
export function readerToggleFullscreen(){if(engine)engine.toggleFullscreen();}
export function readerToggleAuto(){if(!engine)return;if(autoTimer){stopAuto();return;}setText('auto-play','Ⅱ');autoTimer=setInterval(()=>{if(page>=total-1){stopAuto();return;}readerNext();},2300);}
window.addEventListener('beforeunload',closeEngineReader);
