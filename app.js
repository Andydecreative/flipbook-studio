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
createButton.addEventListener('click',()=>{if(!selectedFile)return;showCheckout();});
const regionPrices={IN:{currency:'₹',prices:{'1-month':0,'6-months':149,'1-year':299}},US:{currency:'$',prices:{'1-month':0,'6-months':3,'1-year':5}},GB:{currency:'£',prices:{'1-month':0,'6-months':2.49,'1-year':3.99}},EU:{currency:'€',prices:{'1-month':0,'6-months':2.99,'1-year':4.99}},CA:{currency:'CA$',prices:{'1-month':0,'6-months':3.99,'1-year':6.99}},AU:{currency:'A$',prices:{'1-month':0,'6-months':4.49,'1-year':7.49}},OTHER:{currency:'$',prices:{'1-month':0,'6-months':3,'1-year':5}}};
let pricingRegion='IN',checkoutOpen=false;
function priceFor(plan){const p=regionPrices[pricingRegion]||regionPrices.OTHER;return p.currency+(p.prices[plan]===0?'0':p.prices[plan].toFixed(2).replace(/\\.00$/,''));}
function refreshPrices(){document.querySelectorAll('.hosting-option').forEach(option=>{const input=option.querySelector('input'),price=option.querySelector('.hosting-price');if(price)price.textContent=priceFor(input.value);});}
function showCheckout(){const plan=hostingDuration,paid=plan!=='1-month';$('checkout-plan').textContent=plan==='1-month'?'1 month hosting':plan==='6-months'?'6 months hosting':'1 year hosting';$('checkout-price').textContent=priceFor(plan);$('checkout-expiry').textContent=plan==='1-month'?'Free hosting for one month.':plan==='6-months'?'Hosting for six months.':'Hosting for one year.';$('checkout-button-label').textContent=paid?'Continue to payment':'Create free flipbook';$('checkout-note').textContent=paid?'Payment integration will be connected in the next backend step.':'Your free flipbook will be published after you continue.';$('checkout-modal').classList.remove('hidden');checkoutOpen=true;setTimeout(()=>$('checkout-email').focus(),60);}
function closeCheckout(){$('checkout-modal').classList.add('hidden');checkoutOpen=false;}
$('pricing-country').addEventListener('change',e=>{pricingRegion=e.target.value;refreshPrices();});
document.querySelectorAll('input[name="hosting-duration"]').forEach(input=>input.addEventListener('change',()=>{hostingDuration=input.value;document.querySelectorAll('.hosting-option').forEach(option=>option.classList.toggle('selected',option.querySelector('input').checked));}));
$('checkout-close').addEventListener('click',closeCheckout);$('checkout-modal').addEventListener('click',e=>{if(e.target===$('checkout-modal'))closeCheckout();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&checkoutOpen)closeCheckout();});
$('checkout-continue').addEventListener('click',async()=>{
  const email=$('checkout-email').value.trim();
  if(!email||!$('checkout-email').checkValidity()){$('checkout-email').reportValidity();return;}
  if(!selectedFile)return;
  const plan=hostingDuration,paid=plan!=='1-month';
  if(paid){toast('Checkout UI ready — payment backend is not connected yet.');return;}
  const button=$('checkout-continue'),original=button.innerHTML;
  button.disabled=true;
  button.innerHTML='<span>Uploading your PDF…</span><span>◌</span>';
  try{
    const form=new FormData();
    form.append('file',selectedFile);
    form.append('title',$('book-title').value.trim()||selectedFile.name.replace(/\.pdf$/i,''));
    form.append('hostingDuration',plan);
    form.append('email',email);
    form.append('pricingRegion',pricingRegion);
    form.append('currency',regionPrices[pricingRegion].currency);
    form.append('amount',regionPrices[pricingRegion].prices[plan]);
    const response=await fetch(UPLOAD_ENDPOINT,{method:'POST',body:form});
    const payload=await response.json().catch(()=>({}));
    if(!response.ok||payload.success===false){
      console.warn('API upload response',response.status,payload);
      $('checkout-note').textContent=payload.error||'Upload failed. Please try again.';
      toast(payload.error||'PDF upload failed.');
      return;
    }
    uploadedSlug=payload.publication?.slug||payload.slug||payload.publication?.id||null;
    closeCheckout();
    toast('PDF uploaded successfully. Opening your flipbook…');
    try{await openReader(selectedFile);}catch(readerError){console.error('Reader preview error',readerError);toast('PDF uploaded, but preview could not open.');}
  }catch(err){
    console.error('Upload request failed',err);
    $('checkout-note').textContent='Could not reach the upload service. Please try again.';
    toast('Upload failed. Please try again.');
  }finally{
    button.disabled=false;
    button.innerHTML=original;
  }
});
refreshPrices();
fetch('https://ipapi.co/json/').then(r=>r.ok?r.json():null).then(data=>{const code=data?.country_code;if(code&&['IN','US','GB','CA','AU'].includes(code)){pricingRegion=code;$('pricing-country').value=code;refreshPrices();}else if(code){pricingRegion='OTHER';$('pricing-country').value='OTHER';refreshPrices();}}).catch(()=>{/* Keep fallback prices if geo lookup is unavailable. */});

async function openReader(file){$('reader-overlay').classList.remove('controls-hidden');$('reader-overlay').classList.add('double-page','cover-page');pdfDocument=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;currentPage=1;zoom=1;$('reader-title').textContent=$('book-title').value.trim()||file.name.replace(/\.pdf$/i,'');$('page-slider').max=pdfDocument.numPages;$('page-slider').value=1;updateCounter();$('reader-overlay').classList.remove('hidden');document.body.style.overflow='hidden';await renderPage(1);}

function updateCounter(){if(!pdfDocument)return;$('page-counter').textContent=`${currentPage} / ${pdfDocument.numPages}`;$('page-slider').value=currentPage;}
async function renderCanvasPage(pageNumber,canvas){if(!pdfDocument||pageNumber<1||pageNumber>pdfDocument.numPages){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);return;}const page=await pdfDocument.getPage(pageNumber);const base=page.getViewport({scale:1});const maxW=Math.max(300,Math.min(($('reader-overlay').classList.contains('cover-page')?bookFrame.clientWidth:$('page-surface').clientWidth)-20,900));const maxH=Math.max(300,Math.min($('page-surface').clientHeight-20,1000));const fit=Math.min(maxW/base.width,maxH/base.height);const viewport=page.getViewport({scale:fit*zoom});const ctx=canvas.getContext('2d');canvas.width=Math.floor(viewport.width*devicePixelRatio);canvas.height=Math.floor(viewport.height*devicePixelRatio);canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);await page.render({canvasContext:ctx,viewport}).promise;}
async function renderPage(pageNumber){
  if(!pdfDocument)return;
  pageNumber=Math.min(pdfDocument.numPages,Math.max(1,pageNumber));
  const isCover=pageNumber===1;
  if(!isCover&&pageNumber%2!==0)pageNumber=Math.max(2,pageNumber-1);
  currentPage=pageNumber;updateCounter();const token=++renderToken;
  const overlay=$('reader-overlay');overlay.classList.toggle('cover-page',isCover);
  if(isCover){await renderCanvasPage(1,$('cover-canvas'));if(token!==renderToken)return;await renderCanvasPage(2,$('under-canvas'));if(token!==renderToken)return;await renderCanvasPage(3,$('pdf-canvas'));}
  else{await renderCanvasPage(pageNumber,$('under-canvas'));if(token!==renderToken)return;await renderCanvasPage(pageNumber+1,$('pdf-canvas'));}
}
let turnBusy=false;
function animatePaperCurl(sheet,sourceCanvas,direction,isCover,bookWidth,bookHeight){
  return new Promise(resolve=>{
    const ctx=sheet.getContext('2d'),dpr=window.devicePixelRatio||1;
    const pageW=isCover?bookWidth:bookWidth/2,pageH=bookHeight;
    const duration=1040,startTime=performance.now();
    const strips=96;
    sheet.width=Math.round(pageW*dpr);sheet.height=Math.round(pageH*dpr);
    sheet.style.width=pageW+'px';sheet.style.height=pageH+'px';
    sheet.style.left=isCover?'0':(direction>0?pageW+'px':'0');
    sheet.style.right='auto';sheet.style.top='0';
    sheet.style.transform='none';sheet.style.opacity='1';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const draw=(now)=>{
      const raw=Math.min(1,(now-startTime)/duration);
      const eased=1-Math.pow(1-raw,3.2);
      const angle=eased*Math.PI;
      ctx.clearRect(0,0,pageW,pageH);
      const fold= Math.sin(angle);
      // A series of narrow paper strips bends around a moving fold.
      for(let i=0;i<strips;i++){
        const sx=i*sourceCanvas.width/strips,sw=sourceCanvas.width/strips+1;
        const t=(i+.5)/strips;
        const wave=Math.sin(t*Math.PI);
        const shrink=Math.max(.035,Math.abs(Math.cos(angle)));
        const stripW=pageW/strips*shrink;
        const anchor=direction>0?pageW:0;
        const x=direction>0?anchor-t*pageW*shrink:anchor+t*pageW*shrink-stripW;
        const bow=Math.sin(t*Math.PI*2)*fold*pageH*.035;
        const y=bow;
        ctx.save();
        ctx.globalAlpha=1;
        ctx.drawImage(sourceCanvas,sx,0,sw,sourceCanvas.height,x,y,stripW,pageH);
        // Moving fold shadow/highlight is painted into the animation canvas itself.
        const edgeX=direction>0?x:x+stripW;
        const gradient=ctx.createLinearGradient(edgeX-22,0,edgeX+22,0);
        gradient.addColorStop(0,'rgba(0,0,0,0)');
        gradient.addColorStop(.42, 'rgba(0,0,0,'+(fold*.10)+')');
        gradient.addColorStop(.5,'rgba(255,255,255,'+(fold*.26)+')');
        gradient.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=gradient;ctx.fillRect(x-22,y,stripW+44,pageH);
        ctx.restore();
      }
      // Ambient page shadow breathes as the sheet lifts and crosses the fold.
      sheet.style.filter='drop-shadow('+ (direction>0?'-':'') + Math.round(fold*14)+'px '+Math.round(fold*8)+'px '+Math.round(fold*24)+'px rgba(0,0,0,'+(fold*.34)+'))';
      if(raw<1)requestAnimationFrame(draw);else resolve();
    };
    requestAnimationFrame(draw);
  });
}
async function turn(direction){
  if(!pdfDocument||turnBusy)return;
  const isCover=$('reader-overlay').classList.contains('cover-page');
  const lastSpreadStart=pdfDocument.numPages%2===1?pdfDocument.numPages-1:pdfDocument.numPages;
  const target=isCover?(direction>0?2:1):Math.max(2,Math.min(lastSpreadStart,currentPage+(direction*2)));
  if(target===currentPage)return;
  turnBusy=true;
  const stack=$('page-stack'),sheet=$('turn-canvas');
  try{
    const source=isCover?$('cover-canvas'):(direction>0?$('pdf-canvas'):$('under-canvas'));
    const width=stack.clientWidth,height=stack.clientHeight;
    // Prepare the destination spread behind the moving sheet first.
    if(target===1){await renderCanvasPage(1,$('cover-canvas'));await renderCanvasPage(2,$('under-canvas'));await renderCanvasPage(3,$('pdf-canvas'));}
    else{await renderCanvasPage(target,$('under-canvas'));await renderCanvasPage(target+1,$('pdf-canvas'));}
    $('reader-overlay').classList.toggle('cover-page',target===1);
    await animatePaperCurl(sheet,source,direction,isCover,width,height);
    sheet.style.opacity='0';sheet.style.filter='none';
    sheet.style.left='0';sheet.style.right='0';sheet.style.width='100%';sheet.style.height='100%';
    currentPage=target;updateCounter();
  }finally{
    sheet.style.opacity='0';sheet.style.filter='none';sheet.style.transform='';sheet.style.left='0';sheet.style.right='0';sheet.style.width='100%';sheet.style.height='100%';
    turnBusy=false;
  }
}
$('auto-play').addEventListener('click',()=>{if(autoTimer){clearInterval(autoTimer);autoTimer=null;$('auto-play').textContent='▶';toast('Auto-flip paused.');}else{autoTimer=setInterval(()=>{if(currentPage>=pdfDocument.numPages){clearInterval(autoTimer);autoTimer=null;$('auto-play').textContent='▶';return;}turn(1)},2200);$('auto-play').textContent='Ⅱ';toast('Auto-flip started.');}});
$('back-to-create').addEventListener('click',()=>{$('reader-overlay').classList.add('hidden');document.body.style.overflow='';if(autoTimer){clearInterval(autoTimer);autoTimer=null;$('auto-play').textContent='▶';}});
$('fullscreen-btn').addEventListener('click',()=>{const reader=$('reader-overlay');if(!document.fullscreenElement)reader.requestFullscreen?.();else document.exitFullscreen?.();});
let uploadedSlug=null;
$('embed-btn').addEventListener('click',()=>{if(!uploadedSlug){toast('Upload is still being confirmed.');return;}const embedUrl=`${window.location.origin}/?embed=${encodeURIComponent(uploadedSlug)}`;const code=`<iframe src="${embedUrl}" width="100%" height="640" style="border:0;border-radius:12px;overflow:hidden" allowfullscreen loading="lazy" title="Flipbook"></iframe>`;$('embed-code').value=code;$('embed-modal').classList.remove('hidden');});
$('embed-close').addEventListener('click',()=>$('.embed-modal').classList.add('hidden'));
$('embed-modal').addEventListener('click',e=>{if(e.target===$('embed-modal'))$('embed-modal').classList.add('hidden');});
$('copy-embed').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('embed-code').value);toast('Embed code copied.');}catch{$('embed-code').select();document.execCommand('copy');toast('Embed code copied.');}});
window.addEventListener('keydown',e=>{if($('reader-overlay').classList.contains('hidden'))return;if(e.key==='ArrowRight')turn(1);if(e.key==='ArrowLeft')turn(-1);if(e.key==='Escape'&&!document.fullscreenElement){$('reader-overlay').classList.add('hidden');document.body.style.overflow='';}});
/* Global pointer tracking: start on the book, finish anywhere, so repeated turns don't lose capture. */
let dragStartX=null,dragStartY=null,dragPointerId=null,dragging=false;
const bookFrame=document.querySelector('.book-frame');
const pageSurface=$('page-surface');
function resetPageDrag(){
  dragStartX=null;dragStartY=null;dragging=false;dragPointerId=null;
  pageSurface.classList.remove('dragging');
  pageSurface.style.removeProperty('--drag-angle');
}
bookFrame.addEventListener('pointerdown',e=>{
  if(turnBusy||(e.pointerType==='mouse'&&e.button!==0))return;
  dragStartX=e.clientX;dragStartY=e.clientY;dragPointerId=e.pointerId;dragging=false;
});
window.addEventListener('pointermove',e=>{
  if(dragStartX===null||e.pointerId!==dragPointerId||turnBusy)return;
  const dx=e.clientX-dragStartX,dy=e.clientY-dragStartY;
  if(Math.abs(dx)<5||Math.abs(dx)<Math.abs(dy)*.55)return;
  dragging=true;
  if(!$('reader-overlay').classList.contains('cover-page')){
    pageSurface.classList.add('dragging');
    /* A small finger movement should produce a visible, responsive page curl. */
    const progress=Math.max(-1,Math.min(1,dx/Math.max(1,bookFrame.clientWidth*.42)));
    pageSurface.style.setProperty('--drag-angle',`${progress*150}deg`);
  }
},{passive:true});
function finishPageDrag(e){
  if(dragStartX===null||e.pointerId!==dragPointerId)return;
  const dx=e.clientX-dragStartX,dy=e.clientY-dragStartY,wasDragging=dragging;
  resetPageDrag();
  /* Lower release threshold so a gentle swipe is enough to turn. */
  const threshold=Math.max(14,bookFrame.clientWidth*.025);
  if(wasDragging&&Math.abs(dx)>=threshold&&Math.abs(dx)>Math.abs(dy)*.55)turn(dx<0?1:-1);
}
window.addEventListener('pointerup',finishPageDrag);
window.addEventListener('pointercancel',e=>{if(e.pointerId===dragPointerId)resetPageDrag();});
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
