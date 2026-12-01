import * as pdfjsLib from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs';
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs';

// Update this endpoint if the API's upload route changes.
const API_BASE = 'https://flipbook-studio-api.studio-andydecreative.workers.dev';
const UPLOAD_ENDPOINT = `${API_BASE}/api/upload`;

const $ = (id) => document.getElementById(id);
const fileInput = $('file-input'), dropzone = $('dropzone'), createButton = $('create-button');
let hostingDuration='1-month';
document.querySelectorAll('input[name="hosting-duration"]').forEach(input=>input.addEventListener('change',()=>{hostingDuration=input.value;document.querySelectorAll('.hosting-option').forEach(option=>option.classList.toggle('selected',option.querySelector('input').checked));}));
let selectedFile = null, pdfDocument = null, currentPage = 1, zoom = 1, autoTimer = null, renderToken = 0;


function formatBytes(bytes){ if(bytes < 1024) return `${bytes} B`; if(bytes < 1024*1024) return `${(bytes/1024).toFixed(1)} KB`; return `${(bytes/1024/1024).toFixed(2)} MB`; }
function toast(message){ const node=$('toast'); node.textContent=message; node.classList.add('show'); setTimeout(()=>node.classList.remove('show'),2800); }
function chooseFile(file){ if(!file) return; if(file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')){toast('Please choose a PDF file.');return;} if(file.size>25*1024*1024){toast('This PDF is larger than the 25 MB limit.');return;} selectedFile=file; $('file-name').textContent=file.name; $('file-size').textContent=formatBytes(file.size); $('selected-file').classList.remove('hidden'); dropzone.classList.add('hidden'); createButton.disabled=false; if(!$('book-title').value.trim()) $('book-title').value=file.name.replace(/\.pdf$/i,''); }
dropzone.addEventListener('click',()=>fileInput.click()); dropzone.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileInput.click();}}); fileInput.addEventListener('change',e=>chooseFile(e.target.files[0]));
['dragenter','dragover'].forEach(ev=>dropzone.addEventListener(ev,e=>{e.preventDefault();dropzone.classList.add('dragover')})); ['dragleave','drop'].forEach(ev=>dropzone.addEventListener(ev,e=>{e.preventDefault();dropzone.classList.remove('dragover')})); dropzone.addEventListener('drop',e=>chooseFile(e.dataTransfer.files[0]));
$('remove-file').addEventListener('click',()=>{selectedFile=null;fileInput.value='';$('selected-file').classList.add('hidden');dropzone.classList.remove('hidden');createButton.disabled=true;$('book-title').value='';});
createButton.addEventListener('click',async()=>{if(!selectedFile)return; createButton.disabled=true; const original=createButton.innerHTML; createButton.innerHTML='<span>Preparing your flipbook…</span><span class="button-arrow">◌</span>'; try{ await openReader(selectedFile); // Local preview is ready first; upload is a separate background attempt.
  const form=new FormData();form.append('file',selectedFile);form.append('title',$('book-title').value.trim()||selectedFile.name.replace(/\.pdf$/i,''));form.append('hostingDuration',hostingDuration);
  try{const response=await fetch(UPLOAD_ENDPOINT,{method:'POST',body:form});const payload=await response.json().catch(()=>({}));if(!response.ok||payload.success===false){console.warn('API upload response',response.status,payload);toast('Flipbook preview ready. Cloud upload needs attention.');}else{uploadedSlug=payload.publication?.slug||payload.slug||payload.publication?.id||null;toast('Flipbook ready — your PDF was uploaded.');}}catch(err){console.warn('API upload failed',err);toast('Preview ready. Could not reach cloud upload; try again later.');}
 }catch(err){console.error(err);toast('Could not open this PDF. It may be damaged or protected.');} finally{createButton.innerHTML=original;createButton.disabled=!selectedFile;}});
async function openReader(file){$('reader-overlay').classList.remove('controls-hidden','double-page');$('view-mode').textContent='▣';pdfDocument=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise; currentPage=1;zoom=1;$('reader-title').textContent=$('book-title').value.trim()||file.name.replace(/\.pdf$/i,'');$('page-slider').max=pdfDocument.numPages;$('page-slider').value=1;updateCounter();$('reader-overlay').classList.remove('hidden');document.body.style.overflow='hidden';await renderPage(1);}

function updateCounter(){if(!pdfDocument)return;$('page-counter').textContent=`${currentPage} / ${pdfDocument.numPages}`;$('page-slider').value=currentPage;}
async function renderCanvasPage(pageNumber,canvas){if(!pdfDocument||pageNumber<1||pageNumber>pdfDocument.numPages){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);return;}const page=await pdfDocument.getPage(pageNumber);const base=page.getViewport({scale:1});const maxW=Math.max(300,Math.min($('page-surface').clientWidth-20,900));const maxH=Math.max(300,Math.min($('page-surface').clientHeight-20,1000));const fit=Math.min(maxW/base.width,maxH/base.height);const viewport=page.getViewport({scale:fit*zoom});const ctx=canvas.getContext('2d');canvas.width=Math.floor(viewport.width*devicePixelRatio);canvas.height=Math.floor(viewport.height*devicePixelRatio);canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);await page.render({canvasContext:ctx,viewport}).promise;}
async function renderPage(pageNumber){
  if(!pdfDocument)return;
  const double=$('reader-overlay').classList.contains('double-page');
  pageNumber=Math.min(pdfDocument.numPages,Math.max(1,pageNumber));
  if(double&&pageNumber%2===0)pageNumber=Math.max(1,pageNumber-1);
  currentPage=pageNumber;updateCounter();
  const token=++renderToken;
  if(double){
    await renderCanvasPage(pageNumber,$('under-canvas'));
    if(token!==renderToken)return;
    await renderCanvasPage(pageNumber+1,$('pdf-canvas'));
  }else{
    await renderCanvasPage(pageNumber,$('pdf-canvas'));
    if(token!==renderToken)return;
    await renderCanvasPage(pageNumber+1,$('under-canvas'));
  }
}
let turnBusy=false;
async function turn(direction){
  if(!pdfDocument||turnBusy)return;
  const double=$('reader-overlay').classList.contains('double-page');
  const step=double?2:1,target=currentPage+(direction*step);
  if(target<1||target>pdfDocument.numPages)return;
  turnBusy=true;
  const surface=$('page-surface');
  try{
    if(double){await renderPage(target);}
    else{
      const under=$('under-canvas');
      await renderCanvasPage(target,under);
      surface.classList.remove('turning-forward','turning-back');
      surface.style.transformOrigin=direction>0?'left center':'right center';
      void surface.offsetWidth;
      surface.classList.add(direction>0?'turning-forward':'turning-back');
      await new Promise(resolve=>setTimeout(resolve,740));
      currentPage=target;updateCounter();
      await renderCanvasPage(target,$('pdf-canvas'));
      surface.classList.remove('turning-forward','turning-back');
      await renderCanvasPage(target+1,under);
    }
  }finally{surface.classList.remove('turning-forward','turning-back');turnBusy=false;}
}
$('page-slider').addEventListener('input',e=>renderPage(Number(e.target.value)));$('zoom-in').addEventListener('click',()=>{zoom=Math.min(2.4,zoom+.15);$('zoom-label').textContent=`${Math.round(zoom*100)}%`;renderPage(currentPage)});$('zoom-out').addEventListener('click',()=>{zoom=Math.max(.55,zoom-.15);$('zoom-label').textContent=`${Math.round(zoom*100)}%`;renderPage(currentPage)});
$('auto-play').addEventListener('click',()=>{if(autoTimer){clearInterval(autoTimer);autoTimer=null;$('auto-play').textContent='▶';toast('Auto-flip paused.');}else{autoTimer=setInterval(()=>{if(currentPage>=pdfDocument.numPages){clearInterval(autoTimer);autoTimer=null;$('auto-play').textContent='▶';return;}turn(1)},2200);$('auto-play').textContent='Ⅱ';toast('Auto-flip started.');}});
$('back-to-create').addEventListener('click',()=>{$('reader-overlay').classList.add('hidden');document.body.style.overflow='';if(autoTimer){clearInterval(autoTimer);autoTimer=null;$('auto-play').textContent='▶';}});
$('fullscreen-btn').addEventListener('click',()=>{const reader=$('reader-overlay');if(!document.fullscreenElement)reader.requestFullscreen?.();else document.exitFullscreen?.();});
let uploadedSlug=null;
$('embed-btn').addEventListener('click',()=>{if(!uploadedSlug){toast('Upload is still being confirmed.');return;}const embedUrl=`${window.location.origin}/?embed=${encodeURIComponent(uploadedSlug)}`;const code=`<iframe src="${embedUrl}" width="100%" height="640" style="border:0;border-radius:12px;overflow:hidden" allowfullscreen loading="lazy" title="Flipbook"></iframe>`;$('embed-code').value=code;$('embed-modal').classList.remove('hidden');});
$('embed-close').addEventListener('click',()=>$('.embed-modal').classList.add('hidden'));
$('embed-modal').addEventListener('click',e=>{if(e.target===$('embed-modal'))$('embed-modal').classList.add('hidden');});
$('copy-embed').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('embed-code').value);toast('Embed code copied.');}catch{$('embed-code').select();document.execCommand('copy');toast('Embed code copied.');}});
window.addEventListener('keydown',e=>{if($('reader-overlay').classList.contains('hidden'))return;if(e.key==='ArrowRight')turn(1);if(e.key==='ArrowLeft')turn(-1);if(e.key==='Escape'&&!document.fullscreenElement){$('reader-overlay').classList.add('hidden');document.body.style.overflow='';}});
/* Physical page interaction: drag anywhere on the page to turn it. */
let dragStartX=null,dragStartY=null,dragging=false,dragPointerId=null;
const pageSurface=$('page-surface');
function resetPageDrag(){
  dragStartX=null;dragStartY=null;dragging=false;dragPointerId=null;
  pageSurface.classList.remove('dragging');
  pageSurface.style.removeProperty('--drag-angle');
}
pageSurface.addEventListener('pointerdown',e=>{
  if(turnBusy)return;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  dragStartX=e.clientX;dragStartY=e.clientY;dragging=false;dragPointerId=e.pointerId;
  pageSurface.setPointerCapture?.(e.pointerId);
});
pageSurface.addEventListener('pointermove',e=>{
  if(dragStartX===null||e.pointerId!==dragPointerId||turnBusy)return;
  const dx=e.clientX-dragStartX,dy=e.clientY-dragStartY;
  if($('reader-overlay').classList.contains('double-page')){dragging=Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.15;return;}
  if(!dragging&&Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.15){
    dragging=true;pageSurface.classList.add('dragging');
  }
  if(dragging){
    const maxAngle=180,progress=Math.max(-1,Math.min(1,dx/pageSurface.clientWidth));
    pageSurface.style.setProperty('--drag-angle',`${-progress*maxAngle}deg`);
  }
});
pageSurface.addEventListener('pointerup',e=>{
  if(dragStartX===null||e.pointerId!==dragPointerId)return;
  const dx=e.clientX-dragStartX,dy=e.clientY-dragStartY;
  const wasDrag=dragging,wasDouble=$('reader-overlay').classList.contains('double-page');
  resetPageDrag();
  if((wasDrag||wasDouble)&&Math.abs(dx)>Math.max(65,pageSurface.clientWidth*.18)&&Math.abs(dx)>Math.abs(dy)){
    turn(dx<0?1:-1);
  }
});
pageSurface.addEventListener('pointercancel',resetPageDrag);
pageSurface.addEventListener('lostpointercapture',()=>{if(dragStartX!==null)resetPageDrag();});
window.addEventListener('resize',()=>{if(pdfDocument&&!$('reader-overlay').classList.contains('hidden'))renderPage(currentPage)});

/* Idle-hide controls */
let readerIdleTimer=null;
function revealReaderControls(){
  const overlay=$('reader-overlay');
  overlay.classList.remove('controls-hidden');
  clearTimeout(readerIdleTimer);
  readerIdleTimer=setTimeout(()=>{if(!overlay.classList.contains('hidden'))overlay.classList.add('controls-hidden');},2600);
}
['mousemove','pointermove','touchstart','keydown'].forEach(evt=>$('reader-overlay').addEventListener(evt,revealReaderControls,{passive:true}));
$('reader-overlay').addEventListener('mouseenter',revealReaderControls);
$('view-mode').addEventListener('click',()=>{
  const overlay=$('reader-overlay');
  const isDouble=overlay.classList.toggle('double-page');
  $('view-mode').innerHTML=isDouble?'<svg class="page-mode-icon double-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="7" height="16" rx="1.3"></rect><rect x="13.5" y="4" width="7" height="16" rx="1.3"></rect><path d="M10.5 5v14M13.5 5v14"></path></svg>':'<svg class="page-mode-icon single-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="3.5" width="11" height="17" rx="1.8"></rect><path d="M9 7h6M9 10h6M9 13h4"></path></svg>';
  $('view-mode').title=isDouble?'Switch to single-page view':'Switch to double-page view';
  $('view-mode').setAttribute('aria-label',$('view-mode').title);
  if(isDouble){currentPage=Math.max(1,currentPage%2===0?currentPage-1:currentPage);updateCounter();}
  renderPage(currentPage);
  revealReaderControls();
});
