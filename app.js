import { openEngineReader, closeEngineReader, readerNext, readerPrev, readerZoomIn, readerZoomOut, readerToggleMode, readerToggleAuto, readerToggleFullscreen } from './engine/reader-integration.js';

// Register embed interaction before the rest of the app initialises. This keeps the
// header action responsive even if an unrelated reader control fails later.
document.addEventListener('click', (event) => {
  const button = event.target.closest('#embed-btn');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  const publicationId = window.__flipbookPublicationId || null;
  const modal = document.getElementById('embed-modal');
  const codeField = document.getElementById('embed-code');
  const note = document.getElementById('embed-note');
  if (!modal || !codeField) return;
  if (!publicationId) {
    if (note) note.textContent = 'This flipbook has not been published yet. Please upload it first.';
    modal.classList.remove('hidden');
    return;
  }
  const embedUrl = new URL('/embed.html', window.location.origin);
  embedUrl.searchParams.set('id', publicationId);
  codeField.value = '<iframe src="' + embedUrl.href + '" width="100%" height="640" style="border:0;border-radius:12px;overflow:hidden" allowfullscreen loading="lazy" title="Flipbook"></iframe>';
  if (note) note.textContent = 'Copy this code and paste it into your website.';
  modal.classList.remove('hidden');
}, true);


// Update this endpoint if the API's upload route changes.
const API_BASE = 'https://flipbook-studio-api.studio-andydecreative.workers.dev';
const UPLOAD_ENDPOINT = `${API_BASE}/api/upload`;

const $ = (id) => document.getElementById(id);
const fileInput = $('file-input'), dropzone = $('dropzone'), createButton = $('create-button');
let hostingDuration='1-month';
document.querySelectorAll('input[name="hosting-duration"]').forEach(input=>input.addEventListener('change',()=>{hostingDuration=input.value;document.querySelectorAll('.hosting-option').forEach(option=>option.classList.toggle('selected',option.querySelector('input').checked));}));
let selectedFile = null, currentPage = 1, zoom = 1, autoTimer = null;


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
    uploadedSlug=payload.publication?.slug||payload.slug||null; window.__flipbookPublicationSlug=uploadedSlug; window.__flipbookPublicationId=payload.publication?.id||null;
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

async function openReader(file){ $('reader-overlay').classList.remove('controls-hidden'); $('reader-title').textContent=$('book-title').value.trim()||file.name.replace(/\.pdf$/i,''); $('reader-overlay').classList.remove('hidden'); document.body.style.overflow='hidden'; await openEngineReader(file); addReaderShareControl(() => window.__flipbookPublicationId); revealReaderControls(); }

function addReaderShareControl(getPublicationId){
 const toolbar=document.querySelector('#engine-reader .bk-toolbar');
 if(!toolbar||toolbar.querySelector('.studio-share-control'))return;
 const button=document.createElement('button');
 button.type='button';
 button.className='bk-btn studio-share-control';
 button.setAttribute('aria-label','Share flipbook');
 button.title='Share flipbook';
 button.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"/></svg><span class="studio-share-label">Share</span>';
 button.addEventListener('click',async()=>{
   const id=getPublicationId();
   if(!id){toast('Upload your flipbook before sharing.');return;}
   const shareUrl=new URL('/embed.html',window.location.origin);
   shareUrl.searchParams.set('id',id);
   try{
     if(navigator.share) await navigator.share({title:$('reader-title').textContent||'Flipbook',url:shareUrl.href});
     else {await navigator.clipboard.writeText(shareUrl.href);toast('Flipbook link copied.');}
   }catch(error){if(error?.name!=='AbortError'){try{await navigator.clipboard.writeText(shareUrl.href);toast('Flipbook link copied.');}catch{toast('Could not share this link.');}}}
 });
 toolbar.appendChild(button);
}
let readerControlsTimer=null;
function revealReaderControls(){
 const overlay=$('reader-overlay');
 if(!overlay||overlay.classList.contains('hidden'))return;
 overlay.classList.remove('controls-hidden');
 clearTimeout(readerControlsTimer);
 readerControlsTimer=setTimeout(()=>overlay.classList.add('controls-hidden'),2600);
}
function initReaderControlVisibility(){
 const overlay=$('reader-overlay');
 if(!overlay||overlay.dataset.idleControlsReady)return;
 overlay.dataset.idleControlsReady='true';
 ['pointermove','pointerdown','touchstart','keydown'].forEach(type=>overlay.addEventListener(type,revealReaderControls,{passive:type!=='keydown'}));
 overlay.addEventListener('focusin',()=>overlay.classList.remove('controls-hidden'));
 overlay.addEventListener('focusout',revealReaderControls);
 overlay.addEventListener('pointerleave',()=>{clearTimeout(readerControlsTimer);readerControlsTimer=setTimeout(()=>overlay.classList.add('controls-hidden'),1800);});
}
initReaderControlVisibility();
let uploadedSlug=null;
// Embed click is handled by the early delegated listener at the top of this module.
$('embed-close').addEventListener('click',()=>$('.embed-modal').classList.add('hidden'));
$('embed-modal').addEventListener('click',e=>{if(e.target===$('embed-modal'))$('embed-modal').classList.add('hidden');});
$('copy-embed').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('embed-code').value);toast('Embed code copied.');}catch{$('embed-code').select();document.execCommand('copy');toast('Embed code copied.');}});
window.addEventListener('keydown',e=>{if($('reader-overlay').classList.contains('hidden'))return;if(e.key==='ArrowRight'){readerNext();}else if(e.key==='ArrowLeft'){readerPrev();}else if(e.key==='Escape'&&!document.fullscreenElement){closeEngineReader();$('reader-overlay').classList.add('hidden');document.body.style.overflow='';}});

// Reader navigation and toolbar actions are now provided by the engine's single native toolbar.
$('back-to-create').addEventListener('click',()=>{closeEngineReader();$('reader-overlay').classList.add('hidden');document.body.style.overflow='';});
