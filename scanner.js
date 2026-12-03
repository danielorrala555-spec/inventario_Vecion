/* Camera scanner: lazy-loaded decoder, no database or image uploads. */
let scannerLibrary;
function loadScanner(){
 if(window.ZXingBrowser)return Promise.resolve(window.ZXingBrowser);
 if(!scannerLibrary)scannerLibrary=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';s.onload=()=>window.ZXingBrowser?resolve(window.ZXingBrowser):reject(new Error('Decoder unavailable'));s.onerror=()=>reject(new Error('Decoder unavailable'));document.head.append(s)}).catch(e=>{scannerLibrary=null;throw e});
 return scannerLibrary;
}
function scanBarcode(onCode){
 const dialog=document.createElement('dialog');dialog.className='barcode-dialog';dialog.innerHTML=`<h2>Escanear código de barras</h2><p>Coloca el código dentro del recuadro.</p><label>Cámara <select class="scan-camera" disabled></select></label><div class="scan-preview"><video playsinline muted autoplay></video><div class="scan-guide" aria-hidden="true"></div></div><div class="scan-tools"><button type="button" class="scan-torch" hidden>🔦 Encender flash</button><label class="scan-zoom" hidden>Zoom <input type="range" aria-label="Zoom"></label></div><p role="status">Preparando cámara…</p><button type="button" class="scan-cancel">Cancelar</button>`;document.body.append(dialog);
 const video=dialog.querySelector('video'),status=dialog.querySelector('[role=status]'),select=dialog.querySelector('select'),torch=dialog.querySelector('.scan-torch'),zoom=dialog.querySelector('.scan-zoom'),range=zoom.querySelector('input');let stream,controls,closed=false,version=0,lib,flash=false,found=false;
 const key='inventory_scanner_camera';
 function release(){controls?.stop();controls=null;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;flash=false;torch.hidden=true;zoom.hidden=true;}
 function stop(){if(closed)return;closed=true;version++;release();dialog.close();dialog.remove();window.removeEventListener('pagehide',stop)}
 dialog.querySelector('.scan-cancel').onclick=stop;dialog.oncancel=e=>{e.preventDefault();stop()};window.addEventListener('pagehide',stop);dialog.showModal();
 function rank(d){const l=d.label.toLowerCase();if(/ultra|0[.,]5|telephoto|teleobjetivo|macro|front|frontal|selfie/.test(l))return -10;if(/main|principal|\b1x\b/.test(l))return 10;if(/back|rear|trasera|environment/.test(l))return 5;return 0;}
 async function start(id,initial=false){const v=++version;release();select.disabled=true;status.textContent='Preparando cámara…';try{
 const media=navigator.mediaDevices;const constraints={audio:false,video:{width:{ideal:1280},height:{ideal:720},...(id?{deviceId:{exact:id}}:{facingMode:{ideal:'environment'}})}};
 const next=await media.getUserMedia(constraints);if(closed||v!==version){next.getTracks().forEach(t=>t.stop());return}stream=next;const track=next.getVideoTracks()[0];const current=track.getSettings().deviceId;let devices=[];try{devices=(await media.enumerateDevices()).filter(d=>d.kind==='videoinput')}catch{}if(closed||v!==version)return;
 if(initial){let saved;try{saved=localStorage.getItem(key)}catch{}const preferred=devices.find(d=>d.deviceId===saved)||[...devices].sort((a,b)=>rank(b)-rank(a)).find(d=>rank(d)>0);const active=devices.find(d=>d.deviceId===current);if(preferred&&preferred.deviceId!==current&&(saved===preferred.deviceId||rank(preferred)>rank(active||{label:''}))){return start(preferred.deviceId)}}
 select.replaceChildren(...devices.map((d,i)=>new Option(d.label||`Cámara ${i+1}`,d.deviceId)));if(current)select.value=current;select.disabled=devices.length<2;try{if(current)localStorage.setItem(key,current)}catch{}
 const cap=track.getCapabilities?.()||{};async function apply(values){if(closed||v!==version)return false;try{await track.applyConstraints({advanced:[values]});return !closed&&v===version}catch{return false}}
 if(cap.focusMode?.includes('continuous'))await apply({focusMode:'continuous'});if(closed||v!==version)return;
 if(cap.torch===true){torch.hidden=false;torch.textContent='🔦 Encender flash';torch.onclick=async()=>{torch.disabled=true;const wanted=!flash;if(await apply({torch:wanted})){flash=track.getSettings().torch??wanted;torch.textContent=flash?'🔦 Apagar flash':'🔦 Encender flash'}torch.disabled=false}}
 if(cap.zoom&&Number.isFinite(cap.zoom.min)&&cap.zoom.max>cap.zoom.min){zoom.hidden=false;range.min=cap.zoom.min;range.max=cap.zoom.max;range.step=cap.zoom.step||0.1;range.value=track.getSettings().zoom??cap.zoom.min;range.onchange=()=>apply({zoom:Number(range.value)})}
 status.textContent='Buscando código…';const reader=new lib.BrowserMultiFormatReader();const c=await reader.decodeFromStream(next,video,(result,err,ctl)=>{if(closed||v!==version||found||!result)return;const code=result.getText().trim();if(!code)return;found=true;controls=ctl;dialog.classList.add('scan-found');status.textContent='✓ Código reconocido';select.disabled=true;torch.disabled=true;range.disabled=true;setTimeout(()=>{if(closed)return;stop();onCode(code)},300)});if(closed||v!==version)c.stop();else controls=c;
 }catch(e){if(closed||v!==version)return;release();select.disabled=select.options.length<2;status.textContent='No se pudo abrir esta cámara. Selecciona otra o comprueba los permisos.';if(initial&&id)start(null,false)}}
 select.onchange=()=>start(select.value);(async()=>{try{if(!navigator.mediaDevices?.getUserMedia)throw Error('HTTPS');lib=await loadScanner();if(!closed)await start(null,true)}catch{if(!closed)status.textContent='No se pudo iniciar el lector. Comprueba HTTPS, internet y permisos de cámara.'}})();
}
