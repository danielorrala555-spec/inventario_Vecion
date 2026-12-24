/* 2.6.4: confirmación visual y aviso de venta. */
const posInFlight=new Set();
const posDrafts=new Map();
const posCustomers=new Map();
async function salesPage(){
 const negocio=businessIds[current], root=$('content');
 root.innerHTML=`<div class="pos-view"><h1>Nueva venta</h1><p>Catálogo de ventas · ${esc($('businessName').textContent)}</p><div class="pos-layout"><section class="pos-catalog"><div class="pos-tools"><input id="posSearch" placeholder="Buscar nombre o código" aria-label="Buscar producto"><button id="posScan" class="pos-scan-icons" type="button" title="Escanear código de barras con cámara" aria-label="Escanear código de barras con cámara"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 5v14M6 5v14M10 5v14M12 5v14M16 5v14M19 5v14M21 5v14"/></svg><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg></button><button id="posReload" type="button">Actualizar</button></div><p id="posStatus" role="status">Cargando productos…</p><div id="posGrid" class="pos-grid"></div><button id="posMore" hidden>Ver más</button></section><section class="pos-cart"><h2>Carrito de venta</h2><section class="pos-client"><label for="posBillMode">Tipo de comprobante de prueba</label><select id="posBillMode"><option value="" selected disabled>— Elige una opción —</option><option value="final">Consumidor final</option><option value="data">Con datos del cliente</option></select><p id="posBillWarn" class="pos-bill-warn" role="alert" hidden></p><label for="posClientSearch">Buscar cliente registrado</label><div class="pos-client-tools"><input id="posClientSearch" placeholder="Nombre o identificación" disabled><button type="button" id="posClientAdd" disabled>+ Agregar cliente</button></div><div id="posClientSelected"></div><div id="posClientResults"></div><p id="posClientStatus" role="status"></p></section><p id="posMessage" role="status"></p><div id="posItems"></div><p id="posUnits" aria-live="polite"></p><div class="pos-total">Total <strong id="posTotal">$0.00</strong></div><button type="button" id="posPreview" style="background:#2563eb;color:white;border:1px solid #2563eb;display:flex;align-items:center;justify-content:center;gap:8px" disabled><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6M9 13h6M9 17h4"/></svg>Vista previa / imprimir prueba</button><button class="green" id="posFinish" disabled>Finalizar venta</button><button id="posClear">Vaciar carrito</button><small>Las ventas confirmadas modifican las existencias en Supabase.</small></section></div><div class="pos-mini" id="posMini" hidden><div role="status" aria-live="polite"><small id="posMiniNote"></small><strong id="posMiniSummary"></strong></div><button type="button" id="posMiniGo">Ver carrito</button></div></div>`;
 shTabs('pos');
 const grid=$('posGrid'), status=$('posStatus'), search=$('posSearch'), more=$('posMore'), items=$('posItems'), message=$('posMessage');
 const fresh=()=>grid.isConnected&&page==='Ventas'&&businessIds[current]===negocio;
 const cart=posDrafts.get(negocio)||new Map();posDrafts.set(negocio,cart);
 let rows=[], limit=24, ready=false;
 const finish=$('posFinish'), mode=$('posBillMode'), preview=$('posPreview'); let storageKey=null,pending=null,storageOK=false;
 function locked(){return !!pending||posInFlight.has(negocio);}
 function syncFinish(){if(!fresh())return;const c=customers.find(x=>String(x.id)===posCustomers.get(negocio));const valid=mode.value==='final'||(mode.value==='data'&&!!(c?.nombre&&c?.identificacion));finish.disabled=!storageOK||!customerReady||!ready||!cart.size||locked();preview.disabled=!customerReady||!ready||!cart.size||locked();if(valid){$('posBillWarn').hidden=true;mode.classList.remove('pos-missing');}mode.disabled=locked();}

 const cs=$('posClientSearch'), ca=$('posClientAdd'), cr=$('posClientResults'), cm=$('posClientStatus'), selected=$('posClientSelected');
 let customers=[], customerReady=false, customerLoad=0;
 const canAdd=['administrador','empleado','vendedor'].includes(window.inventoryProfile?.rol);
 ca.hidden=!canAdd;
 // Impide vender o imprimir sin haber elegido el tipo de comprobante.
 function billingChosen(){
 const c=customers.find(x=>String(x.id)===posCustomers.get(negocio));
 const text=mode.value===''?'Antes de continuar, elige: Consumidor final o Con datos del cliente.':mode.value==='data'&&!(c?.nombre&&c?.identificacion)?(c?'Este cliente no tiene cédula o RUC. Complétalo en Clientes o elige otro.':'Busca y selecciona el cliente, o agrégalo.'):'';
 if(!text)return true;
 const warn=$('posBillWarn');warn.textContent='⚠️ '+text;warn.hidden=false;mode.classList.add('pos-missing');
 $('posBillMode').closest('.pos-client').scrollIntoView({behavior:'smooth',block:'center'});mode.focus({preventScroll:true});
 return false;
 }
 function drawCustomer(){
 if(!fresh())return;
 const c=customers.find(x=>String(x.id)===posCustomers.get(negocio));
 selected.innerHTML=c?`<strong>${esc(c.nombre)}</strong> <button type="button" id="posClientRemove">Quitar cliente</button>`:(mode.value==='data'?'<strong>Selecciona un cliente con identificación</strong>':mode.value==='final'?'<strong>Consumidor final</strong>':'');
 mode.value=c?'data':mode.value;syncFinish();
 const remove=$('posClientRemove');if(remove)remove.onclick=()=>{if(locked())return;posCustomers.delete(negocio);mode.value='';cs.value='';drawCustomer();};
 const q=searchText(cs.value.trim());
 cr.innerHTML=customerReady&&q?customers.filter(x=>[x.nombre,x.identificacion,x.codigo].some(v=>searchText(v).includes(q))).slice(0,20).map(x=>`<button type="button" data-customer="${esc(x.id)}">${esc(x.nombre)} · ${esc(x.identificacion||x.codigo||'')}</button>`).join('')||'<small>Sin coincidencias.</small>':'';
 }
 async function loadCustomers(id=null){
 const seq=++customerLoad;customerReady=false;syncFinish();cs.disabled=ca.disabled=true;cm.textContent='Cargando clientes…';
 try{const list=await obtenerClientes(negocio);if(!fresh()||seq!==customerLoad)return;
 customers=list.filter(x=>x.activo===true);customerReady=true;
 if(id&&customers.some(x=>String(x.id)===String(id)))posCustomers.set(negocio,String(id));
 if(!customers.some(x=>String(x.id)===posCustomers.get(negocio)))posCustomers.delete(negocio);
 cs.disabled=false;ca.disabled=!canAdd;cs.value='';cm.textContent=id&&!customers.some(x=>String(x.id)===String(id))?'Cliente guardado, pero no disponible para seleccionar.':'';drawCustomer();
 }catch(e){if(fresh()&&seq===customerLoad){cm.textContent='No se pudo cargar clientes. Usa Actualizar para reintentar.';cr.innerHTML='';selected.textContent='Selección pendiente de verificar';}}
 }
 mode.onchange=()=>{if(locked())return;if(mode.value==='final'){posCustomers.delete(negocio);cs.value='';}drawCustomer();};
 preview.onclick=()=>{if(preview.disabled||!billingChosen())return;const c=customers.find(x=>String(x.id)===posCustomers.get(negocio));showPosTrialReceipt($('businessName').textContent,mode.value==='data'?c:null,[...cart.values()]);};
 cs.oninput=drawCustomer;
 cr.onclick=e=>{const b=e.target.closest('[data-customer]');if(!b||!customerReady||locked())return;posCustomers.set(negocio,b.dataset.customer);cs.value='';drawCustomer();};
 ca.onclick=()=>{if(fresh()&&customerReady&&canAdd&&!locked())clientForm(negocio,null,false,id=>loadCustomers(id),()=>loadCustomers());};
 drawCustomer();loadCustomers();
 // Barra fija para celular: resumen del carrito siempre a la vista.
 const mini=$('posMini'), miniNote=$('posMiniNote'), cartBox=root.querySelector('.pos-cart');
 let noteTimer;
 function flash(text){miniNote.textContent=text;clearTimeout(noteTimer);noteTimer=setTimeout(()=>{miniNote.textContent='';},2500);}
 $('posMiniGo').onclick=()=>cartBox.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>mini.classList.toggle('at-cart',entry.isIntersecting)).observe(cartBox);

 function drawCart(){
 if(!fresh())return;
 items.innerHTML=[...cart.values()].map(x=>`<div class="pos-line"><span>${esc(x.nombre)}<small>${money(x.precio_venta)} / ud.</small></span><div class="pos-qty"><button type="button" data-step="-1" data-id="${esc(x.id)}" aria-label="Disminuir ${esc(x.nombre)}" ${!ready||x.qty<=1?'disabled':''}>−</button><input type="number" min="1" max="${x.stock}" step="1" value="${x.qty}" data-qty="${esc(x.id)}" aria-label="Cantidad de ${esc(x.nombre)}" ${!ready?'disabled':''}><button type="button" data-step="1" data-id="${esc(x.id)}" aria-label="Aumentar ${esc(x.nombre)}" ${!ready||x.qty>=x.stock?'disabled':''}>+</button></div><b>${money(Math.round(Number(x.precio_venta)*100)*x.qty/100)}</b><button type="button" class="pos-remove" data-remove="${esc(x.id)}" aria-label="Eliminar ${esc(x.nombre)} del carrito" title="Eliminar producto del carrito"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg></button></div>`).join('')||'<p>Sin productos seleccionados.</p>';
 $('posTotal').textContent=money([...cart.values()].reduce((n,x)=>n+Math.round(Number(x.precio_venta)*100)*x.qty,0)/100);
 $('posUnits').textContent=`${cart.size} producto(s) · ${[...cart.values()].reduce((n,x)=>n+x.qty,0)} unidad(es)`;
 $('posClear').disabled=!cart.size||locked();syncFinish();
 mini.hidden=!cart.size;$('posMiniSummary').textContent=`${[...cart.values()].reduce((n,x)=>n+x.qty,0)} unidad(es) · ${$('posTotal').textContent}`;
 }
 function setQty(id,raw){
 if(!fresh()||!ready||locked())return;
 const x=cart.get(id),p=rows.find(r=>String(r.id)===String(id));
 if(!x||!p)return;
 const qty=Number(raw);
 if(!String(raw).trim()||!Number.isSafeInteger(qty)||qty<1||qty>p.stock){message.textContent=`Cantidad inválida. Ingresa entre 1 y ${p.stock} unidades.`;drawCart();return;}
 cart.set(id,{...p,qty});message.textContent='';drawCart();draw();
 }
 function draw(){if(!fresh()||!ready)return;const q=searchText(search.value.trim());const matches=rows.filter(p=>[p.nombre,p.codigo,p.codigo_barras].some(v=>searchText(v).includes(q)));status.textContent=`${matches.length} producto(s) · mostrando ${Math.min(limit,matches.length)}`;grid.innerHTML=matches.slice(0,limit).map(p=>`<article class="pos-card"><div class="pos-photo" data-photo="${esc(p.id)}">Sin foto</div><strong>${esc(p.nombre)}</strong><small>${esc(p.codigo||p.codigo_barras||'')}</small><b>${money(p.precio_venta)}</b><small>${p.stock>0?'Disponible: '+Math.max(0,p.stock-(cart.get(p.id)?.qty||0))+' / '+p.stock:'Agotado'}</small><button class="green" data-add="${esc(p.id)}" ${p.stock<=(cart.get(p.id)?.qty||0)?'disabled':''}>Agregar</button></article>`).join('')||'<p>No hay productos que coincidan.</p>';more.hidden=matches.length<=limit;for(const el of grid.querySelectorAll('[data-photo]')){const p=rows.find(x=>x.id===el.dataset.photo);if(p.foto_url){if(!p.photoPromise)p.photoPromise=urlFotoProducto(negocio,p.foto_url);p.photoPromise.then(url=>{if(url&&el.isConnected){const img=document.createElement('img');img.src=url;img.alt=p.nombre;img.loading='lazy';img.onerror=()=>{el.textContent='Sin foto'};el.replaceChildren(img)}});}}}
 function add(p){if(!fresh()||!ready||locked())return;const qty=(cart.get(p.id)?.qty||0)+1;if(qty>p.stock){message.textContent='Stock insuficiente.';flash('Stock insuficiente');return;}cart.set(p.id,{...p,qty});message.textContent='';drawCart();draw();flash('✓ Agregado: '+p.nombre);}
 function exact(code,barcodeOnly=false){const q=searchText(code.trim());if(!q)return;const found=rows.filter(p=>(barcodeOnly?[p.codigo_barras]:[p.codigo,p.codigo_barras]).some(v=>searchText(v)===q));if(found.length===1)add(found[0]);else message.textContent=found.length?'Código duplicado; selecciona manualmente.':'Código no encontrado.';}
 search.oninput=()=>{limit=24;draw()};search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();exact(search.value)}};more.onclick=()=>{limit+=24;draw()};grid.onclick=e=>{const p=rows.find(x=>x.id===e.target.closest('[data-add]')?.dataset.add);if(p)add(p)};items.onclick=e=>{if(locked())return;const remove=e.target.closest('[data-remove]');if(remove){cart.delete(remove.dataset.remove);message.textContent='';drawCart();draw();return;}const step=e.target.closest('[data-step]');if(step){const x=cart.get(step.dataset.id);if(x)setQty(step.dataset.id,x.qty+Number(step.dataset.step));}};items.onchange=e=>{if(e.target.matches('[data-qty]'))setQty(e.target.dataset.qty,e.target.value)};items.onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('[data-qty]')){e.preventDefault();e.target.blur();}};$('posClear').onclick=()=>{if(!locked()&&cart.size&&confirm('¿Vaciar carrito?')){cart.clear();posCustomers.delete(negocio);mode.value='final';cs.value='';drawCustomer();message.textContent='';drawCart();draw()}};$('posReload').onclick=()=>salesPage();$('posScan').disabled=true;$('posScan').onclick=()=>scanBarcode(code=>{if(fresh())exact(code,true)});drawCart();

 async function submitPending(firstAttempt=false){
 if(!pending||posInFlight.has(negocio))return;
 const args=pending;posInFlight.add(negocio);syncFinish();
 const form=$('form'),modal=$('modal');const msg=$('posConfirmMsg'),send=$('posConfirmSend'),close=$('posConfirmClose');
 send.disabled=close.disabled=true;send.textContent='Procesando venta…';msg.textContent='Registrando venta…';
 try{
 const {data,error}=await supabaseClient.rpc('registrar_venta',args);if(error)throw error;
 if(String(data)!==args.p_operacion_id)throw Error('Respuesta no confirmada');
 localStorage.removeItem(storageKey);pending=null;cart.clear();posCustomers.delete(negocio);mode.value='';modal.close();posInFlight.delete(negocio);
 if(grid.isConnected&&businessIds[current]===negocio){
  try{await salesPage();}catch(refreshError){console.error('Venta registrada; error al actualizar catálogo',refreshError);}
 }
 if(typeof refreshDashboardSales==='function')refreshDashboardSales();
 showPosSuccess();
 }catch(e){
 // No descartar una operación incierta ni cambiar su identificador.
 if(firstAttempt&&/^(P0001|42501|22[0-9A-Z]{3}|23[0-9A-Z]{3})$/.test(String(e.code||''))){try{localStorage.removeItem(storageKey);pending=null;msg.textContent=e.message+' · Venta rechazada. Cierra y corrige los datos.';send.disabled=true;return;}catch(_){} }
 msg.textContent=(e.message||'Error de conexión')+' · Reintenta la misma operación. No crees otra venta hasta resolverla.';
 send.textContent='Reintentar misma venta';
 }finally{posInFlight.delete(negocio);send.disabled=!pending;close.disabled=false;syncFinish();}
 }
 function confirmSale(recovery=false){
 if(!fresh()||posInFlight.has(negocio)||(!recovery&&finish.disabled))return;
 const form=$('form'),modal=$('modal');if(modal.open)return;
 const c=customers.find(x=>String(x.id)===posCustomers.get(negocio));
 const args=pending||{p_operacion_id:crypto.randomUUID(),p_negocio_id:negocio,p_cliente_id:c?.id||null,p_cliente_nombre:c?null:'Consumidor final',p_items:[...cart.values()].map(x=>({producto_id:x.id,cantidad:x.qty}))};
 form.innerHTML=`<section class="pos-confirm-summary"><h2>${recovery?'Venta pendiente de confirmación':'Confirmar venta'}</h2><p class="pos-confirm-client">Cliente: <strong>${esc(recovery?(args.p_cliente_nombre||args.p_cliente_id||'Consumidor final'):(c?.nombre||'Consumidor final'))}</strong></p>${recovery?'<p>Se reenviará exactamente la operación guardada.</p>':`<div class="pos-confirm-table"><table><thead><tr><th>Producto</th><th>Cant.</th><th>Precio unit.</th><th>Subtotal</th></tr></thead><tbody>${[...cart.values()].map(x=>`<tr><td>${esc(x.nombre)}</td><td>${x.qty}</td><td>${money(x.precio_venta)}</td><td>${money(Math.round(Number(x.precio_venta)*100)*x.qty/100)}</td></tr>`).join('')}</tbody></table></div><div class="pos-confirm-total"><span>${[...cart.values()].reduce((n,x)=>n+x.qty,0)} unidades</span><span>Total estimado <strong>${esc($('posTotal').textContent)}</strong></span></div><small>Supabase aplica el precio vigente al registrar.</small>`}<p id="posConfirmMsg" role="alert"></p><div class="toolbar pos-confirm-actions"><button type="button" id="posConfirmClose">${recovery?'Cerrar':'Volver al carrito'}</button><button class="green" id="posConfirmSend">${recovery?'Reintentar':'Confirmar venta'}</button></div></section>`;
 const close=()=>{if(!posInFlight.has(negocio)){modal.close();if(pending&&fresh())showRecovery();}};
 $('posConfirmClose').onclick=close;modal.oncancel=e=>{e.preventDefault();close();};form.oninput=null;
 form.onsubmit=e=>{e.preventDefault();if(posInFlight.has(negocio))return;const firstAttempt=!pending;if(!pending){try{localStorage.setItem(storageKey,JSON.stringify(args));pending=args;}catch(err){$('posConfirmMsg').textContent='No se pudo guardar la operación de forma segura.';return;}}submitPending(firstAttempt);};modal.showModal();
 }
 function showRecovery(){if(!fresh()||!pending)return;message.textContent='Hay una venta pendiente de confirmar. ';const b=document.createElement('button');b.textContent='Resolver venta pendiente';b.onclick=()=>confirmSale(true);message.append(b);syncFinish();}
 finish.onclick=()=>{if(billingChosen())confirmSale();};
 try{const {data,error}=await supabaseClient.auth.getUser();if(error||!data.user)throw Error('Sesión no disponible');if(!fresh())return;storageKey='pos-pending-v1:'+data.user.id+':'+negocio;const saved=localStorage.getItem(storageKey);if(saved)pending=JSON.parse(saved);storageOK=true;if(pending)showRecovery();}catch(e){if(fresh())message.textContent='No se puede habilitar la venta: '+e.message;}

 try{if(!negocio)throw Error('Negocio no disponible');for(let offset=0;;offset+=200){const {data,error}=await supabaseClient.from('productos').select('id,negocio_id,nombre,codigo,codigo_barras,precio_venta,stock,foto_url').eq('negocio_id',negocio).order('id').range(offset,offset+199);if(error)throw error;if(!fresh())return;rows.push(...data.map(p=>({...p,id:String(p.id)})));if(data.length<200)break;}rows.sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));for(const [id,x] of cart){const p=rows.find(r=>r.id===id);if(!p||p.stock<1)cart.delete(id);else cart.set(id,{...p,qty:Math.min(x.qty,p.stock)});}ready=true;$('posScan').disabled=false;drawCart();draw();if(matchMedia('(pointer:fine)').matches)search.focus();}catch(e){if(fresh())status.textContent='No se pudo cargar el catálogo: '+(e.message||'Error de conexión');}
}

function showPosSuccess(){
 document.getElementById('posSuccessToast')?.remove();
 const notice=document.createElement('div');notice.id='posSuccessToast';notice.className='pos-success-toast';notice.setAttribute('role','status');notice.innerHTML='<div class="pos-success-panel"><span class="pos-success-icon" aria-hidden="true">✓</span><strong>¡Venta exitosa!</strong><span>Venta registrada correctamente</span></div>';document.body.append(notice);setTimeout(()=>notice.remove(),2500);
}

// Vista previa independiente: nunca registra una venta ni cambia el stock.
function showPosTrialReceipt(business,client,lines,registered=null){
 const popup=window.open('','_blank','width=760,height=850');
 if(!popup){alert('Permite ventanas emergentes para visualizar el comprobante.');return;}
 const total=registered?Number(registered.total):lines.reduce((n,x)=>n+Math.round(Number(x.precio_venta)*100)*x.qty,0)/100;
 const fields=registered&&!registered.cliente_id?[['Cliente',registered.cliente_nombre||'Consumidor final']]:client?[['Nombre',registered?.cliente_nombre||client.nombre],['Identificación',client.identificacion],['Dirección',client.direccion],['Correo',client.correo],['Teléfono',client.telefono]]:[['Cliente','Consumidor final']];
 popup.document.write(`<!doctype html><html lang="es"><meta charset="utf-8"><title>Comprobante de prueba</title><style>
 *{box-sizing:border-box}body{margin:0;background:#eee;color:#111;font:14px Arial,sans-serif}.controls{max-width:720px;margin:16px auto;padding:8px;text-align:center}.controls button{padding:9px;margin:4px;cursor:pointer}.receipt{width:100%;max-width:180mm;margin:12px auto;background:white;padding:8mm;overflow-wrap:anywhere}.ticket .receipt{max-width:72mm;padding:3mm;font-size:11px}h1,h2,p{margin:5px 0}h1{font-size:19px}h2{font-size:13px}.center{text-align:center}.rule{border-top:1px dashed #333;margin:8px 0}.line{display:flex;justify-content:space-between;gap:8px;margin:3px 0}.line span:last-child{text-align:right;white-space:nowrap}.product{margin:6px 0}.total{font-size:19px;font-weight:bold}.warning{font-weight:bold;text-align:center}.muted{font-size:10px}.fields div{margin:3px 0}@media print{body{background:white}.controls{display:none}.receipt{margin:0 auto;padding:0;box-shadow:none}.product{break-inside:avoid}}
 </style><body class="ticket"><div class="controls"><button id="paper">Cambiar a A4</button><button id="print">Imprimir / guardar PDF</button><button id="close">Cerrar</button></div><main class="receipt"><header class="center"><h1>${esc(business)}</h1><div>Razón social: </div><div>RUC: </div><div>Dirección: </div><div>Teléfono: </div><div>Correo: </div></header><div class="rule"></div><h2 class="center">${registered?'COMPROBANTE DE VENTA':'COMPROBANTE DE PRUEBA'}</h2><p>Fecha: ${esc(new Date(registered?.fecha||Date.now()).toLocaleString('es-EC',{timeZone:'America/Guayaquil'}))}</p><p>Comprobante: ${esc(registered?.id||'vista previa')}</p><div class="rule"></div><h2>DATOS DEL CLIENTE</h2><div class="fields">${fields.map(([k,v])=>`<div><b>${k}:</b> ${esc(v||'—')}</div>`).join('')}</div><div class="rule"></div><div class="line"><b>CANT. / PRODUCTO</b><b>IMPORTE</b></div>${lines.map(x=>`<div class="product"><div>${esc(x.nombre)}</div><div class="line"><span>${x.qty} × ${money(x.precio_venta)}</span><span>${money(Math.round(Number(x.precio_venta)*100)*x.qty/100)}</span></div></div>`).join('')}<div class="rule"></div><div class="line"><span>${registered?'Subtotal':'Subtotal estimado'}</span><span>${money(total)}</span></div><div class="line"><span>Descuento</span><span>No aplicado</span></div><div class="line"><span>Impuestos</span><span>No calculados</span></div><div class="rule"></div><div class="line total"><span>TOTAL USD</span><span>${money(total)}</span></div><div class="rule"></div><h2>FORMA DE PAGO</h2><p>${registered?'No registrado':'Pendiente de confirmar'}</p><div class="line"><span>Unidades</span><span>${lines.reduce((n,x)=>n+x.qty,0)}</span></div><div class="rule"></div><p class="center"><b>¡Gracias por su compra!</b></p><p class="center">Esperamos su próxima visita.</p><div class="rule"></div><p class="warning">SIN VALIDEZ TRIBUTARIA</p><p class="muted center">${registered?'Venta registrada. No acredita pago ni tiene validez tributaria.':'No acredita pago ni venta registrada. Configuración tributaria pendiente.'}</p></main></body></html>`);
 popup.document.close();const paper=popup.document.getElementById('paper');paper.onclick=()=>{const ticket=popup.document.body.classList.toggle('ticket');paper.textContent=ticket?'Cambiar a A4':'Cambiar a ticket 80 mm';};popup.document.getElementById('print').onclick=()=>popup.print();popup.document.getElementById('close').onclick=()=>popup.close();
}
