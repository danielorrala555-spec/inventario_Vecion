const $=id=>document.getElementById(id), money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'}), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data;try{data=JSON.parse(localStorage.getItem('inventario-demo-v1'))}catch{};if(!Array.isArray(data)||data.length!==2)data=[{products:[],sales:[]},{products:[],sales:[]}];let current=0,page='Dashboard';const db=()=>data[current];const save=()=>localStorage.setItem('inventario-demo-v1',JSON.stringify(data));const pages=['Dashboard','Productos','Ventas','Movimientos','Clientes','Proveedores','Calendario','Facturación','Reportes','Configuración'];
// Códigos visibles independientes de los identificadores históricos.
function ensureProductCodes(d){
 const used=new Set(); let max=Number(d.productCodeCounter)||0;
 for(const p of d.products){const c=p.code||(/^P\d+$/i.test(p.id)?p.id.toUpperCase():'');if(/^P\d+$/.test(c)&&!used.has(c)){p.code=c;used.add(c);max=Math.max(max,Number(c.slice(1)));}else{delete p.code;}}
 for(const p of d.products){if(!p.code){p.code='P'+String(++max).padStart(3,'0');used.add(p.code);}}
 d.productCodeCounter=max;
}
for(const d of data)ensureProductCodes(d);
const productCode=p=>p.code||p.id;
let employeeProductAllowed=false, employeeAccessBusy=false;
function allowedPages(){return window.inventoryProfile?.rol==='administrador'?pages:['Dashboard',...(window.inventoryProfile?.rol==='empleado'?['Productos','Movimientos']:[]),'Ventas','Clientes','Proveedores','Facturación'];}
function navigationKey(){return 'inventario-nav-v1:'+window.inventoryProfile.userId+':'+window.inventoryProfile.rol+':'+(window.inventoryProfile.negocio_id||'admin');}
function restoreNavigation(){try{const saved=JSON.parse(sessionStorage.getItem(navigationKey()));if(allowedPages().includes(saved?.page))page=saved.page;if(window.inventoryProfile.rol==='administrador'&&[0,1].includes(saved?.business))current=saved.business;}catch{}}
function render(){window.billingAbort?.abort();if(!allowedPages().includes(page))page='Dashboard';try{sessionStorage.setItem(navigationKey(),JSON.stringify({page,business:current}));}catch{}; $('nav').innerHTML=allowedPages().map(p=>`<button class="${p===page?'active':''}" data-page="${p}" aria-label="${p}" title="${p}">${navIcon(p)}<span class="nav-label">${p}</span></button>`).join('');refreshBusiness();$('sale').hidden=page==='Ventas';let d=db();$('content').classList.toggle('dashboard-view',page==='Dashboard');if(page==='Dashboard'){dashboardPage();calendarRefresh()}else if(page==='Calendario'){calendarPage();calendarRefresh()}else if(page==='Productos'){if(window.inventoryProfile.rol==='empleado')employeeProductPage();else productsPage()}else if(page==='Movimientos'){ movementCloudPage(); }else if(page==='Ventas'){salesPage()}else if(page==='Clientes'){clientsPage()}else if(page==='Proveedores'){suppliersPage()}else if(page==='Facturación'){billingPage()}else if(page==='Reportes'){ reportsPage(); }else{settingsPage()}}
function dashboardPage(){
 const admin=window.inventoryProfile?.rol==='administrador', low=cloudProducts[current].filter(isLowStock);
 const metric=(icon,label,value,detail,cls='')=>`<div class="card dash-metric ${cls}"><div class="dash-label">${navIcon(icon)}<span>${label}</span></div>${value}<small>${detail}</small></div>`;
 const alerts=low.slice(0,6).map(p=>{const empty=Number(p.stock)===0;return `<div class="dash-alert"><span>${esc(p.name)}</span><span class="dash-pill ${empty?'dash-danger':'dash-warning'}">${esc(p.stock)} unidades</span><small class="${empty?'dash-danger-text':'dash-warning-text'}">${empty?'Agotado':'Stock bajo'}</small></div>`}).join('');
 $('content').innerHTML=`<h1>Dashboard</h1><p>Resumen de tu negocio</p><div class="cards">${metric('Reportes','Total vendido hoy','<strong id="dashTotal">Cargando…</strong>','Ventas del día')}${admin?metric('Productos','Productos registrados',`<strong>${cloudProducts[current].length}</strong>`,'Catálogo registrado')+metric('Productos','Stock bajo',`<strong>${low.length}</strong>`,low.length?'Requiere atención':'Sin alertas','dash-stock'):''}${metric('Ventas','Ventas realizadas hoy','<strong id="dashCount">Cargando…</strong>','Transacciones del día')}</div><div class="dash-refresh"><p id="dashStatus" role="status"></p><button type="button" id="dashReload">Actualizar ventas</button></div>${admin?`<div class="panels"><div class="panel"><h3 class="dash-heading">${navIcon('Productos')} Alertas de stock <small>${low.length} productos en riesgo</small></h3>${alerts||'<p>Sin alertas.</p>'}${low.length?'<button id="dashLow" class="dash-link">Ver todos los productos con stock bajo</button>':''}</div><div class="panel"><h3 class="dash-heading">${navIcon('Calendario')} Próximos eventos</h3><div id="dashEvents">${calendarUpcoming()}</div></div></div>`:''}`;
 if($('dashLow'))$('dashLow').onclick=()=>{page='Productos';render();const filter=$('lowFilter');if(filter&&filter.getAttribute('aria-pressed')!=='true')filter.click()};
 $('dashReload').onclick=refreshDashboardSales;refreshDashboardSales();
}
let dashRequest=0;
async function refreshDashboardSales(){
 const total=$('dashTotal'), count=$('dashCount'), status=$('dashStatus'), negocio=businessIds[current];
 if(page!=='Dashboard'||!total||!negocio)return;
 const request=++dashRequest, fresh=()=>request===dashRequest&&total.isConnected&&page==='Dashboard'&&businessIds[current]===negocio;
 try{const {data,error}=await supabaseClient.rpc('resumen_ventas_hoy',{p_negocio_id:negocio});if(error)throw error;
 if(!fresh())return;const row=data?.[0];if(!row||row.total_vendido==null||row.ventas_realizadas==null)throw Error('Resumen no disponible');
 total.textContent=money(row.total_vendido);count.textContent=String(row.ventas_realizadas);status.textContent='Actualizado · hora de Ecuador continental';
 }catch(e){if(fresh()){total.textContent=count.textContent='No disponible';status.textContent='No se pudo consultar el resumen. Usa Actualizar ventas para reintentar.';console.error(e);}}
}
setInterval(()=>{if(!document.hidden)refreshDashboardSales()},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDashboardSales()});
window.addEventListener('online',refreshDashboardSales);
const searchText=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const isLowStock=p=>p.stock<=(p.minStock??cloudMinimums[current]);
function productsPage(){
 const products=cloudProducts[current];
 const categories=categoryList();
 $('content').innerHTML=`<h1>Productos</h1><p>Consulta y registro de productos en Supabase. <button id="reloadProducts" type="button">Actualizar</button></p><div class="toolbar product-filters"><input id="search" aria-label="Buscar producto" placeholder="Buscar por nombre o código"><select id="productCategory" aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>${categories.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select><button type="button" id="lowFilter" aria-pressed="false">Stock bajo (${products.filter(isLowStock).length})</button><button type="button" id="clearProductFilters" hidden>Limpiar filtros</button><button class="green" id="add">＋ Agregar producto</button></div><div id="products"></div>`;
 $('reloadProducts').onclick=()=>refreshCategories(current); $('search').oninput=table;$('productCategory').onchange=table;
 $('lowFilter').onclick=()=>{const b=$('lowFilter');b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));table()};
 $('clearProductFilters').onclick=()=>{$('search').value='';$('productCategory').value='';$('lowFilter').setAttribute('aria-pressed','false');table()};
 $('add').disabled=!businessIds[current]||!cloudCategories[current].length; $('add').onclick=()=>product();table();
}
function table(){let q=searchText($('search').value.trim()), category=$('productCategory').value, low=$('lowFilter').getAttribute('aria-pressed')==='true';$('clearProductFilters').hidden=!(q||category||low);const host=$('products'), rows=cloudProducts[current].filter(p=>searchText(p.name+' '+p.id+' '+productCode(p)+' '+(p.barcode??'')).includes(q)&&(!category||p.category===category)&&(!low||isLowStock(p)));host.innerHTML='<div class="tablewrap"><table><thead><tr><th>Imagen</th><th>Código</th><th>Código de barras</th><th>Producto</th><th>Categoría</th><th>Precio de compra (promedio)</th><th>Precio de venta</th><th>Stock</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>'+'</tbody></table></div>';const body=host.querySelector('tbody');inventoryProgressive(host,body,rows,50,p=>`<tr class="${isLowStock(p)?'stock-low-row':''}"><td>${p.photo?`<img class="thumb" loading="lazy" decoding="async" src="${esc(p.photo)}" alt="">`:'<span class="thumb empty">Sin foto</span>'}</td><td>${esc(productCode(p))}</td><td>${esc(p.barcode||"—")}</td><td>${esc(p.name)}</td><td>${esc(p.category)}</td><td>${p.cost==null?"—":money(p.cost)}</td><td>${money(p.price)}</td><td class="${isLowStock(p)?'low':''}">${p.stock}</td><td>${p.stock===0?"Agotado":isLowStock(p)?"Stock bajo":"Disponible"}</td><td><button type="button" data-edit-product="${esc(p.id)}">Editar</button></td></tr>`,10);host.onclick=e=>{const button=e.target.closest('[data-edit-product]');if(button)product(button.dataset.editProduct)};}
// Selector de proveedor: solo se guarda una selección explícita.
function productSupplierMarkup(){return `<div class="product-supplier"><label for="productSupplierQuery">Proveedor (opcional)</label><input id="productSupplierQuery" autocomplete="off" placeholder="Buscar por nombre, código o RUC" maxlength="200"><div id="productSupplierResults" class="product-supplier-results"></div><small id="productSupplierStatus" role="status" aria-live="polite"></small></div>`;}
function setupProductSupplier(form, negocio, originalId, locked){
 const input=form.querySelector('#productSupplierQuery'), results=form.querySelector('#productSupplierResults'), status=form.querySelector('#productSupplierStatus');
 let selected=originalId||null, selectedText='', revision=0, timer, initialLoading=!!originalId;
 const live=()=>input.isConnected && form.closest('dialog')?.open;
 const clear=()=>{results.replaceChildren();};
 if(originalId){input.value='Cargando proveedor asociado…'; input.readOnly=true;
  obtenerProveedorAsociado(negocio,originalId).then(row=>{if(!live())return; selectedText=row?row.nombre+(row.activo?'':' (inactivo)'):'Proveedor asociado no disponible';input.value=selectedText;status.textContent=row?(row.activo?'Proveedor asociado. Puedes conservarlo o cambiarlo.':'Este proveedor está desactivado. Puedes conservar la asociación, quitarla o seleccionar otro proveedor activo.'):'No se pudo localizar el proveedor asociado. Puedes conservar la asociación o limpiar el campo.';}).catch(()=>{if(live()){selectedText='Proveedor asociado (no se pudo consultar)';input.value=selectedText;status.textContent='Puedes conservar la asociación o buscar otra.';}}).finally(()=>{initialLoading=false;if(live())input.readOnly=false;});
 }
 input.addEventListener('input',()=>{if(locked())return;selected=null;selectedText='';clearTimeout(timer);clear();const rev=++revision,q=input.value.trim();status.textContent=q.length<2?(q?'Escribe al menos dos caracteres.':'Sin proveedor asignado.'):'Buscando…';if(q.length<2)return;
 timer=setTimeout(async()=>{try{const rows=await buscarProveedoresProducto(negocio,q);if(!live()||rev!==revision||locked())return;clear();status.textContent=rows.length?'Selecciona un proveedor de la lista.':'No se encontraron proveedores.';for(const row of rows){const option=document.createElement('button');option.type='button';option.textContent=[row.nombre,row.codigo,row.ruc].filter(Boolean).join(' · ');option.onclick=()=>{if(locked()||input.disabled||rev!==revision)return;selected=row.id;selectedText=row.nombre;input.value=selectedText;++revision;clear();status.textContent='Proveedor seleccionado.';input.dispatchEvent(new Event('change',{bubbles:true}));};results.append(option);}}catch(e){if(live()&&rev===revision&&!locked())status.textContent='No se pudo buscar. Vuelve a escribir para reintentar.';}},300);
 });
 input.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});
 return {value(){if(initialLoading)throw new Error('Espera a que cargue el proveedor asociado.');if(input.value.trim()&&!selected)throw new Error('Selecciona un proveedor de la lista o deja el campo vacío.');if(selected&&input.value!==selectedText)throw new Error('Selecciona un proveedor válido.');return selected;}};
}

// Paso 6.3: edición mediante RPC segura.
let editPreviewLoading = false;
async function previewProductEdit(id) {
    const index = current, negocio = businessIds[index];
    const modal = $('modal'), form = $('form');
    const p = cloudProducts[index].find(x => x.id === id);
    if (!p || !negocio || modal.open || editPreviewLoading) return;
    editPreviewLoading = true;
    let automatico;
    try {
        automatico = await obtenerConfiguracionCodigo(negocio);
        if (typeof automatico !== 'boolean') throw new Error('Configuración inválida');
    } catch (error) {
        console.error(error);
        alert('No se pudo consultar la configuración de códigos.');
        return;
    } finally { editPreviewLoading = false; }
    if (current !== index || page !== 'Productos' || modal.open || businessIds[index] !== negocio) return;
    let dirty = false;
    form.innerHTML = `
        <h2>Editar producto</h2>
        <p>${esc($('business').selectedOptions[0].text)} · Versión ${esc(p.version)}</p>
        <div class="product-grid">
            <label>Código interno *<input name="code" maxlength="100" value="${esc(p.code)}" ${automatico?'readonly':'required'}></label>
            <div><label for="editBarcode">Código de barras (opcional)</label><div class="barcode-row"><input id="editBarcode" name="barcode" value="${esc(p.barcode)}"><button type="button" id="editScan">📷 Escanear</button></div></div>
            <label>Nombre *<input name="name" required value="${esc(p.name)}"></label>
            <label>Categoría *<select name="category" required><option value="">Seleccionar</option>${cloudCategories[index].map(c=>`<option value="${esc(c.id)}" ${c.id===p.categoryId?'selected':''}>${esc(c.nombre)}</option>`).join('')}</select></label>
            <label>Precio de venta *<input name="price" type="number" min="0" step="0.01" required value="${esc(p.price)}"></label>
            <label>Stock actual<input name="stock" type="number" readonly value="${esc(p.stock)}"></label>
            <label>Stock mínimo personalizado (opcional)<input name="minStock" type="number" min="0" step="1" max="2147483647" placeholder="General: ${esc(cloudMinimums[index])}" value="${esc(p.minStock)}"></label>
            <label>Precio de compra<input name="cost" type="number" min="0" step="0.01" value="${esc(p.cost)}"></label>
            ${productSupplierMarkup()}
        </div>
        <p>El stock actual solo se modifica mediante movimientos, ventas o devoluciones. Deja el mínimo personalizado vacío para usar el mínimo general; cero es válido.</p>
        ${productPhotoMarkup(true)}
        <label>Descripción (opcional)<textarea name="description">${esc(p.description)}</textarea></label>
        <p id="editError" role="alert"></p>
        <div class="toolbar"><button type="button" id="editPreviewCancel">Cancelar</button><button type="submit" id="editSave" class="green">Guardar cambios</button></div>`;
    let busy = false, pending = null;
    const supplier = setupProductSupplier(form, negocio, p.providerId, ()=>busy||!!pending);
    const photo = setupProductPhoto(form,negocio,p.photoUrl,p.photo,()=>busy||!!pending,()=>dirty=true);
    const message = $('editError'), submit = $('editSave'), cancel = $('editPreviewCancel');
    const scanButton = $('editScan');
    const checks = [
        {input:form.querySelector('[name="code"]'), column:'codigo', label:'código interno'},
        {input:$('editBarcode'), column:'codigo_barras', label:'código de barras'}
    ];
    const valid = () => modal.open && submit.isConnected && current === index && businessIds[index] === negocio;
    async function checkDuplicate(state, show = true) {
        const code = state.input.value.trim();
        const revision = state.revision = (state.revision || 0) + 1;
        if (!code || (state === checks[0] && automatico)) return false;
        const {data,error} = await supabaseClient.rpc('consultar_productos_gestion',{p_negocio_id:negocio})
            .eq('negocio_id',negocio).eq(state.column,code).neq('id',p.id).limit(1);
        if(error) throw error;
        if(!Array.isArray(data)) throw new Error('Respuesta inválida');
        if(!valid() || revision !== state.revision || state.input.value.trim() !== code) return null;
        const duplicate = data[0];
        if(duplicate && show) {
            message.textContent = 'El '+state.label+' pertenece a otro producto.';
            if(!document.querySelector('dialog.registered-product[open]'))
                mostrarProductoDuplicado(duplicate,index,state === checks[1] ? code : '',scanButton);
        }
        return !!duplicate;
    }
    for(const state of checks) {
        state.input.addEventListener('input',()=>{state.revision=(state.revision||0)+1;});
        state.input.addEventListener('blur',async e=>{
            if(!valid()||busy||pending||e.relatedTarget===scanButton||e.relatedTarget===cancel||e.relatedTarget===submit) return;
            try { await checkDuplicate(state); } catch(err) { if(valid()&&!busy&&!pending) message.textContent='No se pudo consultar el código. Intenta nuevamente.'; }
        });
    }
    scanButton.onclick=()=>{if(!busy&&!pending)scanBarcode(async code=>{
        if(!valid()||busy||pending)return;
        checks[1].input.value=code;dirty=true;
        try { await checkDuplicate(checks[1]); } catch(err) { if(valid()) message.textContent='No se pudo consultar el código. Intenta nuevamente.'; }
    })};
    const lockFields = locked => form.querySelectorAll('input,select,textarea,[data-photo-file],[data-photo-camera],[data-photo-reset],[data-photo-remove],#editScan').forEach(x => x.disabled = locked);
    form.oninput = () => { dirty = true; message.textContent = ''; };
    const close = () => {
        if (busy) return;
        if (pending && !confirm('El resultado del guardado es incierto. ¿Cerrar sin confirmar? Actualiza los productos antes de editar otra vez.')) return;
        if (!pending && dirty && !confirm('¿Descartar cambios?')) return;
        modal.close();
        if (pending) void refreshCategories(index);
    };
    cancel.onclick = close;
    modal.oncancel = e => { e.preventDefault(); close(); };
    form.onsubmit = async e => {
        e.preventDefault();
        if (busy || current !== index || businessIds[index] !== negocio) return;
        if (!pending) {
            const f = new FormData(form), str = k => String(f.get(k) ?? '').trim();
            const price = Number(str('price')), cost = str('cost') === '' ? null : Number(str('cost'));
            const minInput = str('minStock');
            const minStock = minInput === '' ? null : Number(minInput);
            if (minStock !== null && (!Number.isSafeInteger(minStock) || minStock < 0 || minStock > 2147483647)) {
                message.textContent = 'El stock mínimo debe ser un número entero entre 0 y 2147483647, o quedar vacío.'; return;
            }
            if (!str('name') || (!automatico && !str('code')) || !str('price') ||
                !Number.isFinite(price) || price < 0 || (cost !== null && (!Number.isFinite(cost) || cost < 0)) ||
                !cloudCategories[index].some(c => c.id === str('category')) ||
                !/^[1-9][0-9]*$/.test(String(p.version)) ||
                (typeof p.version === 'number' && !Number.isSafeInteger(p.version)) ||
                [p.providerId,p.minStock,p.description,p.photoUrl].some(v => v === undefined)) {
                message.textContent = 'Revisa los datos o actualiza los productos antes de editar.'; return;
            }
            busy = true; lockFields(true); submit.disabled = cancel.disabled = true;
            try {
                for (const state of checks) {
                    const result = await checkDuplicate(state);
                    if (result !== false) return;
                }
            } catch(err) { message.textContent='No se pudo verificar los códigos. Intenta nuevamente.'; return; }
            finally { busy=false; lockFields(false); submit.disabled=cancel.disabled=false; }
            if(!valid()) return;
            let providerId,photoPath; try { providerId=supplier.value(); photoPath=photo.value(); } catch(e) { message.textContent=e.message; return; }
            pending = {
                p_operacion_id: crypto.randomUUID(), p_negocio_id: negocio, p_producto_id: p.id,
                p_version_esperada: p.version, p_categoria_id: str('category'),
                p_codigo: automatico ? p.code : str('code'), p_codigo_barras: str('barcode') || null,
                p_nombre: str('name'), p_precio_venta: price, p_precio_compra: cost,
                p_proveedor_id: providerId, p_stock_minimo: minStock,
                p_descripcion: str('description') || null, p_foto_url: photoPath
            };
        }
        busy = true; lockFields(true); submit.disabled = cancel.disabled = true;
        message.textContent = 'Guardando cambios…';
        try { await photo.upload(); await editarProductoGestion(pending); }
        catch (err) {
            console.error(err); busy = false; submit.disabled = cancel.disabled = false;
            const definitive = /^(22|23|42|P0)/.test(String(err?.code || ''));
            if (definitive) { pending = null; lockFields(false); }
            submit.textContent = pending ? 'Reintentar mismos cambios' : 'Guardar cambios';
            message.textContent = definitive ? 'Edición rechazada: ' + (err.message || 'Revisa los datos.') :
                'No se pudo confirmar el guardado. Reintenta con los mismos datos.';
            return;
        }
        pending = null; dirty = false; busy = false; modal.close();
        await refreshCategories(index);
        alert('Cambios guardados en Supabase.');
    };
    modal.showModal();
}

async function product(id) {
    if (id) return previewProductEdit(id);

    const index = current;
    const negocio = businessIds[index];
    const form = $('form');
    const modal = $('modal');
    const addButton = $('add');

    if (!negocio || !cloudCategories[index].length || modal.open) return;

    let automatico;

    if (addButton) addButton.disabled = true;

    try {
        automatico = await obtenerConfiguracionCodigo(negocio);

        if (typeof automatico !== 'boolean') {
            throw new Error('Configuración inválida');
        }
    } catch (error) {
        console.error(error);
        alert('No se pudo consultar la configuración de códigos.');
        return;
    } finally {
        if (addButton) addButton.disabled = false;
    }

    if (current !== index || page !== 'Productos' || modal.open) return;

    let busy = false;
    let pending = null;
    let dirty = false;

    form.innerHTML = `
        <h2>Agregar producto</h2>
        <p>Registro en Supabase · ${esc($('business').selectedOptions[0].text)}</p>

        <div class="product-grid">

            <label>Código interno ${automatico ? '' : '*'}
                <input name="code" maxlength="100"
                    ${automatico
                        ? 'readonly placeholder="Se generará al guardar"'
                        : 'required placeholder="Ingresa el código interno"'}>
            </label>

            <div>
                <label for="productBarcode">Código de barras (opcional)</label>
                <div class="barcode-row">
                    <input id="productBarcode" name="barcode" type="text"
                        placeholder="Ej. 7861234567890">
                    <button type="button" id="scanProduct">📷 Escanear</button>
                </div>
            </div>

            <label>Nombre *
                <input name="name" required>
            </label>

            <label>Categoría *
                <select name="category" required>
                    <option value="">Seleccionar</option>
                    ${cloudCategories[index].map(c =>
                        `<option value="${esc(c.id)}">${esc(c.nombre)}</option>`
                    ).join('')}
                </select>
            </label>

            <label>Precio de venta *
                <input name="price" type="number"
                    min="0" step="0.01" required>
            </label>

            <label>Stock inicial *
                <input name="stock" type="number"
                    min="0" max="2147483647"
                    step="1" required value="0">
            </label>

            <label>Precio de compra
                <input name="cost" type="number"
                    min="0" step="0.01">
            </label>

            ${productSupplierMarkup()}
        </div>

        ${productPhotoMarkup()}
        <label>Descripción (opcional)<textarea name="description"></textarea></label>
        <label>Stock mínimo personalizado (opcional)<input name="minStock" type="number" min="0" max="2147483647" step="1"></label>

        <p id="error" role="alert"></p>

        <div class="toolbar">
            <button type="button" id="cancel">Cancelar</button>
            <button class="green" id="saveProduct">
                Guardar producto
            </button>
        </div>
    `;

    const supplier = setupProductSupplier(form, negocio, null, ()=>busy||!!pending);
    const photo = setupProductPhoto(form,negocio,null,null,()=>busy||!!pending,()=>dirty=true);
    form.oninput = () => dirty = true;

    const barcodeInput = form.querySelector('#productBarcode');
    const scanButton = form.querySelector('#scanProduct');

    const internalInput = form.querySelector('input[name="code"]');
    let checkedInternal = null, duplicateInternal = null;
    let checkedCode = null, duplicateCode = null;
    const valid = () => modal.open && barcodeInput.isConnected && current === index;
    const internalState = { input: internalInput, column: 'codigo', label: 'código interno', revision: 0, active: null };
    const barcodeState = { input: barcodeInput, column: 'codigo_barras', label: 'código de barras', revision: 0, active: null };
    const statesManual = [internalState, barcodeState];
    let messageOwner = null;
    function invalidate(state, clearCache = true) {
        state.revision++;
        state.active = null;
        if (clearCache) {
            if (state === internalState) { checkedInternal = null; duplicateInternal = null; }
            else { checkedCode = null; duplicateCode = null; }
        }
        if (messageOwner === state && valid() && !busy && !pending) {
            $('error').textContent = '';
            messageOwner = null;
        }
    }
    async function checkManual(state) {
        const code = state.input.value.trim();
        const checked = state === internalState ? checkedInternal : checkedCode;
        if (!valid() || busy || pending || !code || checked === code || state.active?.code === code) return;
        const request = { code, revision: ++state.revision };
        state.active = request;
        const fresh = () => valid() && !busy && !pending && state.active === request &&
            state.revision === request.revision && state.input.value.trim() === code;
        messageOwner = state;
        $('error').textContent = 'Consultando ' + state.label + '…';
        try {
            const { data, error } = await supabaseClient
                .rpc('consultar_productos_gestion', { p_negocio_id: negocio })
                .eq('negocio_id', negocio).eq(state.column, code).limit(1);
            if (error) throw error;
            if (!Array.isArray(data)) throw new Error('Respuesta inválida');
            if (!fresh()) return;
            const duplicate = data[0] ?? null;
            if (state === internalState) {
                checkedInternal = code; duplicateInternal = duplicate ? code : null;
            } else {
                checkedCode = code; duplicateCode = duplicate ? code : null;
            }
            if (messageOwner === state) { $('error').textContent = ''; messageOwner = null; }
            if (duplicate && !document.querySelector('dialog.registered-product[open]'))
                mostrarProductoDuplicado(duplicate, index, state === barcodeState ? code : '', scanButton);
        } catch (error) {
            console.error(error);
            if (fresh() && messageOwner === state) {
                $('error').textContent = 'No se pudo consultar el ' + state.label + '. Intenta nuevamente.';
                messageOwner = null;
            }
        } finally {
            if (state.active === request) state.active = null;
        }
    }
    for (const state of statesManual) {
        if (state === internalState && automatico) continue;
        state.input.addEventListener('input', () => invalidate(state));
        state.input.addEventListener('blur', e => {
            if (e.relatedTarget === scanButton || e.relatedTarget === $('cancel')) return;
            void checkManual(state);
        });
    }
    async function checkBarcode(raw, scanned = false) {
        const code = String(raw ?? '').trim();
        if (!valid() || busy || pending || !code) return;
        if (!scanned) return checkManual(barcodeState);
        invalidate(internalState, false);
        invalidate(barcodeState, false);
        const controls = [...form.querySelectorAll('input,select,textarea,button')];
        const states = controls.map(x => x.disabled);
        busy = true;
        controls.forEach(x => x.disabled = true);
        $('error').textContent = 'Consultando código de barras…';
        let duplicate = null;
        try {
            const { data, error } = await supabaseClient
                .rpc('consultar_productos_gestion', { p_negocio_id: negocio })
                .eq('negocio_id', negocio)
                .eq('codigo_barras', code)
                .limit(1);
            if (error) throw error;
            if (!Array.isArray(data)) throw new Error('Respuesta inválida');
            if (!valid()) return;
            if (data.length) {
                duplicate = data[0];
                
                $('error').textContent = '';
            } else {
                barcodeInput.value = code;
                if (scanned) barcodeInput.dispatchEvent(new Event('input', { bubbles: true }));
                checkedCode = code;
                duplicateCode = null;
                $('error').textContent = '';
            }
        } catch (error) {
            console.error(error);
            if (valid()) $('error').textContent = 'No se pudo consultar el código. Intenta nuevamente.';
        } finally {
            busy = false;
            controls.forEach((x, i) => x.disabled = states[i]);
        }
        if (duplicate && valid()) mostrarProductoDuplicado(duplicate, index, code, scanButton);
    }
    scanButton.onclick = () => {
        if (busy || pending || !modal.open) return;
        if (typeof scanBarcode !== 'function') {
            $('error').textContent = 'El lector no está disponible.';
            return;
        }
        scanBarcode(code => checkBarcode(code, true));
    };

    const close = () => {
        if (busy) return;

        if (pending && !confirm(
            'El resultado del último intento puede ser incierto. ' +
            'Comprueba el registro en la tabla antes de volver a registrar. ¿Cerrar?'
        )) return;

        if (!pending && dirty &&
            !confirm('¿Descartar cambios?')) return;

        statesManual.forEach(state => invalidate(state, false));
        modal.close();
    };

    $('cancel').onclick = close;

    modal.oncancel = e => {
        e.preventDefault();
        close();
    };

    form.onsubmit = async e => {
        e.preventDefault();

        if (busy) return;

        if (!pending && statesManual.some(state => state.active)) {
            $('error').textContent = 'Espera a que termine la validación de códigos y vuelve a guardar.';
            return;
        }

        if (!pending && !automatico && duplicateInternal && internalInput.value.trim() === duplicateInternal) {
            $('error').textContent = 'Este código interno ya está registrado. Cambia el código para continuar.';
            return;
        }

        if (!pending && duplicateCode && barcodeInput.value.trim() === duplicateCode) {
            $('error').textContent = 'Este código de barras ya está registrado. Cambia el código para continuar.';
            return;
        }

        if (!pending) {
            const f = new FormData(form);
            const str = k => String(f.get(k) ?? '').trim();

            const args = {
                p_operacion_id: crypto.randomUUID(),
                p_negocio_id: negocio,
                p_categoria_id: str('category'),
                p_codigo: automatico ? null : str('code'),
                p_codigo_barras: str('barcode') || null,
                p_nombre: str('name'),
                p_precio_venta: Number(str('price')),
                p_stock_inicial: Number(str('stock')),
                p_descripcion: str('description') || null,
                p_stock_minimo: str('minStock') === '' ? null : Number(str('minStock'))
            };

            try { const providerId=supplier.value(); if(providerId) args.p_proveedor_id=providerId; args.p_foto_url=photo.value(); } catch(e) { $('error').textContent=e.message; return; }

            if (str('cost') !== '') {
                args.p_precio_compra = Number(str('cost'));
            }

            if (
                (!automatico && !args.p_codigo) ||
                !args.p_nombre ||
                !cloudCategories[index].some(
                    c => c.id === args.p_categoria_id
                ) ||
                !Number.isFinite(args.p_precio_venta) ||
                args.p_precio_venta < 0 ||
                (args.p_stock_minimo !== null && (!Number.isInteger(args.p_stock_minimo) || args.p_stock_minimo < 0 || args.p_stock_minimo > 2147483647)) ||
                !Number.isInteger(args.p_stock_inicial) ||
                args.p_stock_inicial < 0 ||
                args.p_stock_inicial > 2147483647 ||
                ('p_precio_compra' in args &&
                    (!Number.isFinite(args.p_precio_compra) ||
                     args.p_precio_compra < 0))
            ) {
                $('error').textContent =
                    'Revisa los campos del producto.';
                return;
            }

            pending = args;
        }

        busy = true;

        form.querySelectorAll('input,select,textarea,button')
            .forEach(x => x.disabled = true);

        $('error').textContent = 'Guardando…';

        try {
            await photo.upload();
            await registrarProductoGestion(pending);
        } catch (err) {
            console.error(err);
            busy = false;

            const definitive = /^(22|23|42|P0)/
                .test(String(err?.code || ''));

            if (definitive) {
                pending = null;

                form.querySelectorAll('input,select,textarea')
                    .forEach(x => x.disabled = false);
                scanButton.disabled = false;
                form.querySelectorAll('[data-photo-file],[data-photo-camera],[data-photo-reset],[data-photo-remove]').forEach(x=>x.disabled=false);
            }

            $('cancel').disabled = false;
            $('saveProduct').disabled = false;

            $('saveProduct').textContent = pending
                ? 'Reintentar mismo registro'
                : 'Guardar producto';

            $('error').textContent = definitive
                ? 'Registro rechazado: ' +
                    (err.message || 'Revisa los datos.')
                : 'No se pudo confirmar el registro. ' +
                    'Reintenta con los mismos datos.';

            return;
        }

        pending = null;
        dirty = false;
        busy = false;

        modal.close();

        await refreshCategories(index);
    };

    modal.showModal();
}
$('nav').onclick=e=>{const target=e.target.closest('button[data-page]');if(!categoryBusy&&target){page=target.dataset.page;if(['Ventas','Facturación'].includes(page))render();else refreshCategories(current)}};$('business').onchange=e=>{refreshCategories(Number(e.target.value))};$('content').onclick=e=>{if(e.target.dataset.edit)product(e.target.dataset.edit)};
function newSale(){
 if(true){alert('Ventas pendientes de conexión.');return;}
 const d=db(), cart=new Map(), form=$('form'), modal=$('modal');
 form.oninput=null;
 form.innerHTML=`<h2>Nueva venta</h2><p>Busca productos por nombre o código de barras.</p>
 <label for="saleSearch">Buscar producto</label><div class="barcode-row"><input id="saleSearch" autocomplete="off" placeholder="Nombre, código o código de barras"><button type="button" id="scanSale">📷 Escanear</button></div>
 <div id="saleResults" class="sale-results"></div>
 <div class="sale-client-picker"><label for="saleClientSearch">Cliente (opcional)</label><div class="sale-client-line"><input id="saleClientSearch" autocomplete="off" placeholder="Buscar por nombre, teléfono o código" aria-controls="saleClientResults" aria-expanded="false"><button type="button" id="clearSaleClient" hidden>Quitar</button></div><input type="hidden" id="saleClient"><div id="saleClientResults" class="sale-client-results" hidden></div></div>
 <h3>Productos de la venta</h3><div id="saleCart"></div>
 <div class="sale-total">Total <strong id="saleTotal">$0.00</strong></div>
 <p id="saleError" role="alert"></p><div class="toolbar"><button type="button" id="cancelSale">Cancelar</button><button class="green" id="finishSale">Finalizar venta</button></div>`;
 const clientInput=$('saleClientSearch'), clientId=$('saleClient'), clientResults=$('saleClientResults'), clearClient=$('clearSaleClient');
 function closeClients(){clientResults.hidden=true;clientInput.setAttribute('aria-expanded','false')}
 function findClients(){const q=searchText(clientInput.value.trim());const matches=(d.clients||[]).filter(c=>[c.name,c.phone,c.id].some(v=>searchText(v).includes(q)));clientResults.innerHTML='<button type="button" class="client-choice" data-no-client>Sin cliente registrado</button>'+ (matches.map(c=>`<button type="button" class="client-choice" data-client-choice="${esc(c.id)}"><strong>${esc(c.name)}</strong><small>${esc(c.id)}${c.phone?' · '+esc(c.phone):''}</small></button>`).join('')||'<p>No se encontraron clientes.</p>');clientResults.hidden=false;clientInput.setAttribute('aria-expanded','true')}
 function selectClient(c){clientId.value=c?.id??'';clientInput.value=c?.name??'';clearClient.hidden=!c;closeClients()}
 clientInput.onfocus=findClients;clientInput.oninput=()=>{clientId.value='';clearClient.hidden=!clientInput.value;findClients()};
 clientInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const choices=clientResults.querySelectorAll('[data-client-choice]');if(!clientResults.hidden&&choices.length===1)choices[0].click()}else if(e.key==='Escape'&&!clientResults.hidden){e.preventDefault();e.stopPropagation();closeClients()}else if(e.key==='ArrowDown'&&!clientResults.hidden){e.preventDefault();clientResults.querySelector('button')?.focus()}};
 clientResults.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-no-client'))selectClient(null);else{const c=(d.clients||[]).find(c=>c.id===b.dataset.clientChoice);if(c)selectClient(c)}};
 clearClient.onclick=()=>selectClient(null);
 clientInput.closest('.sale-client-picker').onfocusout=e=>{if(!e.currentTarget.contains(e.relatedTarget))closeClients()};
 const error=msg=>$('saleError').textContent=msg;
 const total=()=>[...cart.values()].reduce((a,x)=>a+Math.round(x.price*100)*x.qty,0)/100;
 function results(){
 const q=$('saleSearch').value.trim().toLowerCase();
 const matches=d.products.filter(p=>[p.name,p.id,productCode(p),p.barcode].some(v=>String(v??'').toLowerCase().includes(q))).slice(0,20);
 $('saleResults').innerHTML=matches.map(p=>`<div class="sale-result"><span>${esc(p.name)} <small>${esc(productCode(p))} · ${money(p.price)} · ${p.stock} disponibles</small></span><button type="button" data-add="${esc(p.id)}" ${p.stock<=(cart.get(p.id)?.qty??0)?'disabled':''}>Agregar</button></div>`).join('')||'<p>No se encontraron productos.</p>';
 }
 function draw(){
 $('saleCart').innerHTML=cart.size?`<div class="tablewrap"><table><thead><tr><th>Producto</th><th>Precio</th><th>Cantidad</th><th>Subtotal</th><th></th></tr></thead><tbody>${[...cart.values()].map(x=>`<tr><td>${esc(x.name)}</td><td>${money(x.price)}</td><td><input class="sale-qty" aria-label="Cantidad de ${esc(x.name)}" type="number" min="1" max="${x.stock}" step="1" data-qty="${esc(x.id)}" value="${x.qty}"></td><td>${money(Math.round(x.price*100)*x.qty/100)}</td><td><button type="button" data-remove="${esc(x.id)}" aria-label="Quitar ${esc(x.name)}">×</button></td></tr>`).join('')}</tbody></table></div>`:'<p>Aún no hay productos en la venta.</p>';
 $('saleTotal').textContent=money(total());$('finishSale').disabled=!cart.size;results();
 }
 function add(id){const p=d.products.find(x=>x.id===id);if(!p)return;const qty=(cart.get(id)?.qty??0)+1;if(qty>p.stock){error('Stock insuficiente.');return}cart.set(id,{...p,qty});error('');draw();}
 $('scanSale').onclick=()=>scanBarcode(code=>{const matches=d.products.filter(p=>String(p.barcode??'').trim()===code);if(matches.length!==1){error(matches.length?'Código duplicado. Selecciona el producto manualmente.':'Código no registrado: '+code);return}const p=matches[0];if(!cart.has(p.id)){if(p.stock<1){error('Producto agotado.');return}add(p.id)}else error('El producto ya está en la venta. Ajusta su cantidad.');const input=[...$('saleCart').querySelectorAll('[data-qty]')].find(el=>el.dataset.qty===p.id);input?.focus();});
 $('saleSearch').oninput=results;
 $('saleSearch').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const q=e.target.value.trim().toLowerCase();const p=q&&d.products.find(p=>[p.id,productCode(p),p.barcode].some(v=>String(v??'').toLowerCase()===q));if(p){add(p.id);e.target.value='';results()}}};
 $('saleResults').onclick=e=>{const id=e.target.dataset.add;if(id)add(id)};
 $('saleCart').onclick=e=>{const id=e.target.dataset.remove;if(id){cart.delete(id);error('');draw()}};
 $('saleCart').onchange=e=>{const x=cart.get(e.target.dataset.qty);if(!x)return;const qty=Number(e.target.value);if(!Number.isInteger(qty)||qty<1||qty>x.stock){error('Ingresa una cantidad válida dentro del stock disponible.');e.target.value=x.qty;return}x.qty=qty;error('');draw()};
 const cancel=()=>{if(!cart.size||confirm('¿Cancelar esta venta sin guardar?'))modal.close()};
 $('cancelSale').onclick=cancel;modal.oncancel=e=>{e.preventDefault();cancel()};
 form.onsubmit=e=>{e.preventDefault();if(!cart.size||!form.reportValidity())return;if(clientInput.value.trim()&&!clientId.value){error('Selecciona un cliente de la lista o deja el campo vacío.');clientInput.focus();return}
 const items=[...cart.values()];if(items.some(x=>{const p=d.products.find(p=>p.id===x.id);return !p||p.stock<x.qty})){error('Stock insuficiente. Revisa las cantidades.');return}
 if(!confirm('¿Confirmar venta por '+money(total())+'?'))return;
 const previous=d.products, sales=d.sales, client=(d.clients||[]).find(c=>c.id===$('saleClient').value);
 d.products=previous.map(p=>({...p,stock:p.stock-(cart.get(p.id)?.qty??0)}));
 d.sales=[...sales,{id:crypto.randomUUID(),date:new Date().toISOString(),total:total(),clientId:client?.id??null,clientName:client?.name??null,items:items.map(x=>({productId:x.id,name:x.name,barcode:x.barcode??'',quantity:x.qty,price:x.price,cost:x.cost??null}))}];
 try{save()}catch{d.products=previous;d.sales=sales;error('No se pudo guardar la venta.');return}
 modal.close();render();alert('Venta registrada correctamente.');
 };
 draw();modal.showModal();$('saleSearch').focus();
}


function movementRows(d){
 return [...(d.movements||[]),...d.sales.flatMap(s=>(s.items||[]).map(x=>({date:s.date,id:x.productId,name:x.name,barcode:x.barcode,type:'Salida',qty:x.quantity,reason:'Venta',unitCost:x.price??null,notes:'Venta '+s.id})) )].sort((a,b)=>new Date(b.date)-new Date(a.date));
}
function movementPage(){
 $('content').innerHTML=`<h1>Movimientos</h1><p>Historial de entradas y salidas de mercancía.</p><div class="toolbar"><button class="entry" id="entry">＋ Registrar entrada</button><button class="exit" id="exit">− Registrar salida</button></div><div class="toolbar movement-filters"><input id="moveSearch" placeholder="Buscar producto o código"><select id="moveType"><option value="">Todos los tipos</option><option>Entrada</option><option>Salida</option></select><label>Desde<input type="date" id="moveFrom"></label><label>Hasta<input type="date" id="moveTo"></label></div><div id="moveTable"></div>`;
 const draw=()=>{
 const q=$('moveSearch').value.trim().toLowerCase(),type=$('moveType').value,from=$('moveFrom').value,to=$('moveTo').value;
 const rows=movementRows(db()).filter(x=>{const date=new Date(x.date),day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');return [x.name,x.id,db().products.find(p=>p.id===x.id)?.code,x.barcode].some(v=>String(v??'').toLowerCase().includes(q))&&(!type||x.type===type)&&(!from||day>=from)&&(!to||day<=to)});
 $('moveTable').innerHTML=`<div class="tablewrap"><table><thead><tr><th>Fecha y hora</th><th>Código</th><th>Producto</th><th>Tipo</th><th>Cantidad</th><th>Motivo</th><th>Precio unitario</th><th>Proveedor</th><th>Observaciones</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(new Date(x.date).toLocaleString('es-EC'))}</td><td>${esc(db().products.find(p=>p.id===x.id)?.code||x.barcode||x.id)}</td><td>${esc(x.name)}</td><td><span class="move-tag ${x.type==='Entrada'?'in':'out'}">${x.type}</span></td><td>${x.type==='Entrada'?'+':'−'}${x.qty}</td><td>${esc(x.reason)}</td><td>${x.unitCost==null?"—":money(x.unitCost)}</td><td>${esc(x.supplier||'—')}</td><td>${esc(x.notes||'—')}</td></tr>`).join('')||'<tr><td colspan="9">No hay movimientos para mostrar.</td></tr>'}</tbody></table></div>`;
 };
 for(const id of ['moveSearch','moveType','moveFrom','moveTo'])$(id).oninput=draw;
 $('entry').onclick=()=>movement(true);$('exit').onclick=()=>movement(false);draw();
}
function movement(incoming){
 const d=db(), cart=new Map(), form=$('form'),modal=$('modal'),type=incoming?'Entrada':'Salida';
 const reasons=incoming?['Compra de mercancía','Ajuste de inventario','Otro']:['Producto dañado','Producto caducado','Pérdida','Ajuste de inventario','Devolución a proveedor','Otro'];
 form.oninput=null;
 form.innerHTML=`<h2>Registrar ${type.toLowerCase()}</h2><p>Datos generales de la operación</p><div class="product-grid"><label>Motivo *<select id="reason" required><option value="">Seleccionar motivo</option>${reasons.map(r=>`<option>${r}</option>`).join('')}</select></label><label id="supplierField" ${incoming?'':'hidden'}>Proveedor (opcional)<input id="moveSupplier" autocomplete="off" placeholder="Buscar proveedor por nombre o código"><input type="hidden" id="moveSupplierId"><div id="supplierResults" class="sale-results"></div></label><label class="wide">Observaciones (opcional)<textarea id="moveNotes"></textarea></label></div><h3>Productos</h3><label>Buscar por nombre o código<input id="moveProduct" autocomplete="off"></label><div id="moveResults" class="sale-results"></div><div id="moveCart"></div><p id="moveError" role="alert"></p><div class="toolbar"><button type="button" id="moveCancel">Cancelar</button><button class="${incoming?'entry':'exit'}" id="moveConfirm">Confirmar ${type.toLowerCase()}</button></div>`;
 const error=s=>$('moveError').textContent=s;
 const supplierSearch=$('moveSupplier'), supplierId=$('moveSupplierId'), supplierResults=$('supplierResults');
 function findSuppliers(){const q=supplierSearch.value.trim().toLowerCase();supplierResults.innerHTML=(d.suppliers||[]).filter(x=>[x.name,x.id,x.tax].some(v=>String(v??'').toLowerCase().includes(q))).slice(0,20).map(x=>`<div class="sale-result"><span>${esc(x.name)} <small>${esc(x.id)}</small></span><button type="button" data-supplier="${esc(x.id)}">Seleccionar</button></div>`).join('')||'<p>No hay coincidencias. Puedes dejar el proveedor vacío.</p>'}
 supplierSearch.oninput=()=>{supplierId.value='';findSuppliers()};supplierSearch.onfocus=findSuppliers;supplierSearch.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
 supplierResults.onclick=e=>{const x=(d.suppliers||[]).find(x=>x.id===e.target.dataset.supplier);if(x){supplierId.value=x.id;supplierSearch.value=x.name;supplierResults.innerHTML=''}};

 $('reason').onchange=()=>{$('supplierField').hidden=!incoming&&$('reason').value!=='Devolución a proveedor'};
 function results(){const q=$('moveProduct').value.trim().toLowerCase();$('moveResults').innerHTML=d.products.filter(p=>[p.name,p.id,productCode(p),p.barcode].some(v=>String(v??'').toLowerCase().includes(q))).slice(0,20).map(p=>`<div class="sale-result"><span>${esc(p.name)} <small>${esc(productCode(p))} · Stock: ${p.stock}</small></span><button type="button" data-add="${esc(p.id)}" ${!incoming&&p.stock<=(cart.get(p.id)?.qty||0)?'disabled':''}>Agregar</button></div>`).join('')||'<p>No se encontraron productos.</p>'}
 function draw(){$('moveCart').innerHTML=cart.size?`<div class="tablewrap"><table><thead><tr><th>Producto</th><th>Stock actual</th><th>Cantidad</th><th>Stock resultante</th>${incoming?'<th>Costo unitario</th><th>Subtotal</th>':''}<th></th></tr></thead><tbody>${[...cart.values()].map(x=>`<tr><td>${esc(x.name)}</td><td>${x.stock}</td><td><input class="sale-qty" type="number" min="1" step="1" ${incoming?'':`max="${x.stock}"`} data-qty="${esc(x.id)}" value="${x.qty}"></td><td>${x.stock+(incoming?x.qty:-x.qty)}</td>${incoming?`<td><input class="sale-qty" type="number" min="0" step="0.01" data-cost="${esc(x.id)}" value="${x.entryCost??''}" placeholder="Opcional"></td><td>${x.entryCost==null?"—":money(x.entryCost*x.qty)}</td>`:""}<td><button type="button" data-remove="${esc(x.id)}">×</button></td></tr>`).join('')}</tbody></table></div>`:'<p>Agrega al menos un producto.</p>';$('moveConfirm').disabled=!cart.size;results()}
 function add(id){const p=d.products.find(x=>x.id===id);if(!p)return;const qty=(cart.get(id)?.qty||0)+1;if(!incoming&&qty>p.stock){error('Stock insuficiente.');return}cart.set(id,{...p,qty,entryCost:cart.get(id)?.entryCost??null});error('');draw()}
 $('moveProduct').oninput=results;$('moveProduct').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const q=e.target.value.trim().toLowerCase(),p=q&&d.products.find(p=>[p.id,productCode(p),p.barcode].some(v=>String(v??'').toLowerCase()===q));if(p)add(p.id)}};
 $('moveResults').onclick=e=>{if(e.target.dataset.add)add(e.target.dataset.add)};
 $('moveCart').onclick=e=>{if(e.target.dataset.remove){cart.delete(e.target.dataset.remove);draw()}};
 $('moveCart').onchange=e=>{if(e.target.dataset.cost){const x=cart.get(e.target.dataset.cost),v=e.target.value===''?null:Number(e.target.value);if(v!==null&&(!Number.isFinite(v)||v<0)){error('Costo inválido.');e.target.value=x.entryCost??'';return}x.entryCost=v;draw();return}const x=cart.get(e.target.dataset.qty);if(!x)return;const qty=Number(e.target.value);if(!Number.isSafeInteger(qty)||qty<1||(!incoming&&qty>x.stock)){error('Cantidad inválida o stock insuficiente.');e.target.value=x.qty;return}x.qty=qty;error('');draw()};
 const cancel=()=>{if(!(cart.size||$('reason').value||$('moveSupplier').value||$('moveNotes').value)||confirm('¿Descartar este movimiento?'))modal.close()};
 $('moveCancel').onclick=cancel;modal.oncancel=e=>{e.preventDefault();cancel()};
 form.onsubmit=e=>{e.preventDefault();if(!cart.size||!form.reportValidity())return;const items=[...cart.values()];if(items.some(x=>{const p=d.products.find(p=>p.id===x.id);return !p||!Number.isSafeInteger(x.qty)||x.qty<1||(!incoming&&p.stock<x.qty)||!Number.isSafeInteger(p.stock+(incoming?x.qty:-x.qty))})){error('Revisa las cantidades y existencias.');return}
 if(!$('supplierField').hidden&&supplierSearch.value.trim()&&!supplierId.value){error('Selecciona un proveedor de la lista o deja el campo vacío.');return}
 if(!confirm('¿Confirmar '+type.toLowerCase()+' de '+items.length+' productos?'))return;
 const old=d.products,prev=d.movements,operation=crypto.randomUUID(),date=new Date().toISOString(),reason=$('reason').value,supplier=$('supplierField').hidden?'':$('moveSupplier').value.trim(),notes=$('moveNotes').value.trim();
 d.products=old.map(p=>{const x=cart.get(p.id);if(!x)return p;let cost=p.cost??null;if(incoming){if(x.entryCost!=null){cost=p.stock===0?x.entryCost:cost==null?null:(p.stock*cost+x.qty*x.entryCost)/(p.stock+x.qty)}else if(reason==='Compra de mercancía'){cost=null}}return {...p,cost,stock:p.stock+(incoming?1:-1)*x.qty}});
 d.movements=[...(prev||[]),...items.map(x=>({operation,date,id:x.id,name:x.name,barcode:x.barcode,type,qty:x.qty,reason,supplier,supplierId:$('supplierField').hidden?'':supplierId.value,notes,unitCost:incoming?x.entryCost??null:null}))];
 try{save()}catch{d.products=old;d.movements=prev;error('No se pudo guardar el movimiento.');return}modal.close();render();
 };draw();modal.showModal();
}
$('sale').onclick=()=>{if(categoryBusy)return;if(page==='Ventas'){ $('posSearch')?.focus();return;}page='Ventas';render();}; $('sale').disabled=false; $('sale').title='Nueva venta';

async function clientsPage(){
 const index=current, negocio=businessIds[index], role=window.inventoryProfile?.rol || 'administrador';
 const admin=role==='administrador', canAdd=['administrador','empleado','vendedor'].includes(role);
 $('content').innerHTML=`<h1>Clientes</h1><p>Datos en Supabase · ${esc($('business').selectedOptions[0].text)}</p><div class="toolbar"><input id="clientSearch" placeholder="Buscar por nombre, código o Identificación"><select id="clientFilter"><option value="">Todos los estados</option><option value="true">Activos</option><option value="false">Inactivos</option></select><button id="clientReload">Actualizar</button>${canAdd?'<button class="green" id="clientAdd" disabled>＋ Agregar cliente</button>':''}</div><p id="clientStatus" role="status" aria-live="polite">Cargando…</p><div id="clientTable"></div>`;
 const table=$('clientTable'), status=$('clientStatus'), add=$('clientAdd');
 let rows=[], ready=false;
 const fresh=()=>table.isConnected&&current===index&&page==='Clientes'&&businessIds[index]===negocio;
 function draw(){if(!fresh()||!ready)return;const q=searchText($('clientSearch').value),filter=$('clientFilter').value;
 table.innerHTML=`<div class="tablewrap"><table><thead><tr>${['Código','Nombre','Identificación','Teléfono','Correo','Dirección','Estado','Acciones'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.filter(c=>(!filter||String(c.activo)===filter)&&[c.codigo,c.nombre,c.identificacion,c.telefono,c.correo].some(v=>searchText(v).includes(q))).map(c=>`<tr class="${c.activo?'client-active':'client-inactive'}">${[c.codigo,c.nombre,c.identificacion,c.telefono,c.correo,c.direccion].map(v=>`<td>${esc(v||'—')}</td>`).join('')}<td><span class="client-status">${c.activo?'Activo':'Inactivo'}</span></td><td><button data-client-details="${esc(c.id)}">Ver detalles</button> ${admin?`<button data-client-edit="${esc(c.id)}">Editar</button> <button data-client-state="${esc(c.id)}">${c.activo?'Desactivar':'Reactivar'}</button>`:''}</td></tr>`).join('')||'<tr><td colspan="8">No hay clientes que coincidan.</td></tr>'}</tbody></table></div>`;}
 $('clientSearch').oninput=draw;$('clientFilter').onchange=draw;$('clientReload').onclick=()=>clientsPage();
 if(add)add.onclick=()=>{if(fresh()&&ready)clientForm(negocio,null);};
 table.onclick=e=>{if(!ready||!fresh())return;const c=rows.find(x=>x.id===(e.target.dataset.clientDetails||e.target.dataset.clientEdit||e.target.dataset.clientState));if(!c)return;if(e.target.dataset.clientDetails){clientDetails(c);return;}if(!admin)return;if(e.target.dataset.clientEdit)clientForm(negocio,c);else clientForm(negocio,c,true);};
 try{rows=await obtenerClientes(negocio);if(!fresh())return;ready=true;status.textContent=`${rows.length} cliente(es) en Supabase.`;if(add)add.disabled=false;draw();}catch(e){if(fresh())status.textContent='No se pudo cargar: '+(e.message||'Error de conexión');}
}
function clientForm(negocio,c,stateOnly=false,onSaved=null,onUncertain=null){
 const form=$('form'),modal=$('modal'),role=window.inventoryProfile?.rol||'administrador';
 if(modal.open||!negocio||businessIds[current]!==negocio||(c?role!=='administrador':!['administrador','empleado','vendedor'].includes(role)))return;
 const fields=[['codigo','Código *'],['nombre','Nombre o razón social *'],['identificacion','Cédula o RUC'],['telefono','Teléfono'],['correo','Correo'],['direccion','Dirección'],['observaciones','Observaciones']];
 const action=stateOnly?(c.activo?'Desactivar':'Reactivar'):c?'Editar':'Agregar';
 form.innerHTML=`<h2>${action} cliente</h2>${stateOnly?`<p>¿Confirmas ${action.toLowerCase()} a ${esc(c.nombre)}?</p>`:`<div class="product-grid">${fields.map(([k,label])=>`<label>${label}${k==='observaciones'?`<textarea name="${k}">${esc(c?.[k])}</textarea>`:`<input name="${k}" ${['codigo','nombre'].includes(k)?'required':''} ${k==='correo'?'type="email"':k==='telefono'?'type="tel"':''} value="${esc(c?.[k])}">`}</label>`).join('')}</div>`}<p id="clientError" role="alert"></p><div class="toolbar"><button type="button" id="clientCancel">Cancelar</button><button class="green" id="clientSubmit">${stateOnly?'Confirmar':'Guardar cliente'}</button></div>`;
 let pending=null,busy=false,dirty=false;
 const msg=$('clientError'),submit=$('clientSubmit'),cancel=$('clientCancel');
 const lock=flag=>form.querySelectorAll('input,textarea').forEach(x=>x.disabled=flag);
 form.oninput=()=>{dirty=true;msg.textContent='';};
 const close=()=>{if(busy)return;if(pending&&!confirm('Resultado incierto. ¿Cerrar y consultar el estado en Supabase?'))return;if(!pending&&dirty&&!confirm('¿Descartar cambios?'))return;modal.close();if(pending){if(onUncertain)onUncertain();else clientsPage();}};
 cancel.onclick=close;modal.oncancel=e=>{e.preventDefault();close();};
 form.onsubmit=async e=>{e.preventDefault();if(busy||businessIds[current]!==negocio)return;
 if(!pending){const args={p_operacion_id:crypto.randomUUID(),p_negocio_id:negocio};if(c){if(!/^[1-9][0-9]*$/.test(String(c.version))||(typeof c.version==='number'&&!Number.isSafeInteger(c.version))){msg.textContent='Versión inválida. Actualiza la lista.';return;}args.p_cliente_id=c.id;args.p_version_esperada=c.version;}
 if(stateOnly)args.p_activo=!c.activo;else{const f=new FormData(form);for(const [k] of fields)args['p_'+k]=String(f.get(k)||'').trim()||null;if(!args.p_codigo||!args.p_nombre){msg.textContent='Código y nombre obligatorios.';return;}}
 pending=args;}
 busy=true;lock(true);submit.disabled=cancel.disabled=true;msg.textContent='Guardando en Supabase…';
 try{const result=await ejecutarClienteRPC(stateOnly?'cambiar_estado_cliente':c?'editar_cliente':'registrar_cliente',pending);modal.close();if(onSaved){await onSaved(result);}else await clientsPage();}
 catch(err){const definitive=/^(22|23|42|P0)/.test(String(err?.code||''));msg.textContent=(err.message||'Error de conexión')+(definitive?' · Revisa los datos o actualiza la lista.':' · Resultado incierto. Reintenta con la misma operación.');if(definitive){pending=null;lock(false);}submit.textContent=definitive?(stateOnly?'Confirmar':'Guardar cliente'):'Reintentar';}
 finally{busy=false;submit.disabled=cancel.disabled=false;}
 };modal.showModal();
}

function clientDetails(c){
 const form=$('form'),modal=$('modal');if(modal.open)return;
 const fields=[['codigo','Código'],['identificacion','Cédula o RUC'],['telefono','Teléfono'],['correo','Correo'],['direccion','Dirección'],['observaciones','Observaciones']];
 form.innerHTML=`<h2>${esc(c.nombre)}</h2><p>${c.activo?'Activo':'Inactivo'}</p><div class="product-grid">${fields.map(([k,label])=>`<div>${label}: ${esc(c[k]||'—')}</div>`).join('')}</div><h3>Historial de compras</h3><p>Pendiente de conexión del módulo de ventas.</p><div class="toolbar"><button type="button" id="clientDetailsClose">Cerrar</button></div>`;
 form.oninput=null;form.onsubmit=e=>e.preventDefault();$('clientDetailsClose').onclick=()=>modal.close();modal.oncancel=e=>{e.preventDefault();modal.close();};modal.showModal();
}

// Proveedores: sin lectura ni escritura de localStorage.
async function suppliersPage(){
 const index=current, negocio=businessIds[index], role=window.inventoryProfile?.rol || 'administrador';
 const admin=role==='administrador', canAdd=admin||role==='empleado';
 $('content').innerHTML=`<h1>Proveedores</h1><p>Datos en Supabase · ${esc($('business').selectedOptions[0].text)}</p><div class="toolbar"><input id="supplierSearch" placeholder="Buscar por nombre, código o RUC"><select id="supplierFilter"><option value="">Todos los estados</option><option value="true">Activos</option><option value="false">Inactivos</option></select><button id="supplierReload">Actualizar</button>${canAdd?'<button class="green" id="supplierAdd" disabled>＋ Agregar proveedor</button>':''}</div><p id="supplierStatus" role="status" aria-live="polite">Cargando…</p><div id="supplierTable"></div>`;
 const table=$('supplierTable'), status=$('supplierStatus'), add=$('supplierAdd');
 let rows=[], ready=false;
 const fresh=()=>table.isConnected&&current===index&&page==='Proveedores'&&businessIds[index]===negocio;
 function draw(){if(!fresh()||!ready)return;const q=searchText($('supplierSearch').value),filter=$('supplierFilter').value;
 table.innerHTML=`<div class="tablewrap"><table><thead><tr>${['Código','Nombre','RUC','Contacto','Teléfono','Correo','Dirección','Estado','Acciones'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.filter(c=>(!filter||String(c.activo)===filter)&&[c.codigo,c.nombre,c.ruc,c.contacto,c.telefono,c.correo].some(v=>searchText(v).includes(q))).map(c=>`<tr>${[c.codigo,c.nombre,c.ruc,c.contacto,c.telefono,c.correo,c.direccion].map(v=>`<td>${esc(v||'—')}</td>`).join('')}<td>${c.activo?'Activo':'Inactivo'}</td><td>${admin?`<button data-supplier-edit="${esc(c.id)}">Editar</button> <button data-supplier-state="${esc(c.id)}">${c.activo?'Desactivar':'Reactivar'}</button>`:'—'}</td></tr>`).join('')||'<tr><td colspan="9">No hay proveedores que coincidan.</td></tr>'}</tbody></table></div>`;}
 $('supplierSearch').oninput=draw;$('supplierFilter').onchange=draw;$('supplierReload').onclick=()=>suppliersPage();
 if(add)add.onclick=()=>supplierForm(negocio,null);
 table.onclick=e=>{if(!admin||!ready)return;const c=rows.find(x=>x.id===(e.target.dataset.supplierEdit||e.target.dataset.supplierState));if(!c)return;if(e.target.dataset.supplierEdit)supplierForm(negocio,c);else supplierForm(negocio,c,true);};
 try{rows=await obtenerProveedores(negocio);if(!fresh())return;ready=true;status.textContent=`${rows.length} proveedor(es) en Supabase.`;if(add)add.disabled=false;draw();}catch(e){if(fresh())status.textContent='No se pudo cargar: '+(e.message||'Error de conexión');}
}
function supplierForm(negocio,c,stateOnly=false){
 const form=$('form'),modal=$('modal'),role=window.inventoryProfile?.rol||'administrador';
 if(modal.open||!negocio||businessIds[current]!==negocio||(c?role!=='administrador':!['administrador','empleado'].includes(role)))return;
 const fields=[['codigo','Código *'],['nombre','Nombre o razón social *'],['ruc','RUC o identificación'],['contacto','Persona de contacto'],['telefono','Teléfono'],['correo','Correo'],['direccion','Dirección'],['observaciones','Observaciones']];
 const action=stateOnly?(c.activo?'Desactivar':'Reactivar'):c?'Editar':'Agregar';
 form.innerHTML=`<h2>${action} proveedor</h2>${stateOnly?`<p>¿Confirmas ${action.toLowerCase()} a ${esc(c.nombre)}?</p>`:`<div class="product-grid">${fields.map(([k,label])=>`<label>${label}${k==='observaciones'?`<textarea name="${k}">${esc(c?.[k])}</textarea>`:`<input name="${k}" ${['codigo','nombre'].includes(k)?'required':''} ${k==='correo'?'type="email"':k==='telefono'?'type="tel"':''} value="${esc(c?.[k])}">`}</label>`).join('')}</div>`}<p id="supplierError" role="alert"></p><div class="toolbar"><button type="button" id="supplierCancel">Cancelar</button><button class="green" id="supplierSubmit">${stateOnly?'Confirmar':'Guardar proveedor'}</button></div>`;
 let pending=null,busy=false,dirty=false;
 const msg=$('supplierError'),submit=$('supplierSubmit'),cancel=$('supplierCancel');
 const lock=flag=>form.querySelectorAll('input,textarea').forEach(x=>x.disabled=flag);
 form.oninput=()=>{dirty=true;msg.textContent='';};
 const close=()=>{if(busy)return;if(pending&&!confirm('Resultado incierto. ¿Cerrar y consultar el estado en Supabase?'))return;if(!pending&&dirty&&!confirm('¿Descartar cambios?'))return;modal.close();if(pending)suppliersPage();};
 cancel.onclick=close;modal.oncancel=e=>{e.preventDefault();close();};
 form.onsubmit=async e=>{e.preventDefault();if(busy||businessIds[current]!==negocio)return;
 if(!pending){const args={p_operacion_id:crypto.randomUUID(),p_negocio_id:negocio};if(c){if(!/^[1-9][0-9]*$/.test(String(c.version))||(typeof c.version==='number'&&!Number.isSafeInteger(c.version))){msg.textContent='Versión inválida. Actualiza la lista.';return;}args.p_proveedor_id=c.id;args.p_version_esperada=c.version;}
 if(stateOnly)args.p_activo=!c.activo;else{const f=new FormData(form);for(const [k] of fields)args['p_'+k]=String(f.get(k)||'').trim()||null;if(!args.p_codigo||!args.p_nombre){msg.textContent='Código y nombre obligatorios.';return;}}
 pending=args;}
 busy=true;lock(true);submit.disabled=cancel.disabled=true;msg.textContent='Guardando en Supabase…';
 try{await ejecutarProveedorRPC(stateOnly?'cambiar_estado_proveedor':c?'editar_proveedor':'registrar_proveedor',pending);modal.close();await suppliersPage();}
 catch(err){const definitive=/^(22|23|42|P0)/.test(String(err?.code||''));msg.textContent=(err.message||'Error de conexión')+(definitive?' · Revisa los datos o actualiza la lista.':' · Resultado incierto. Reintenta con la misma operación.');if(definitive){pending=null;lock(false);}submit.textContent=definitive?(stateOnly?'Confirmar':'Guardar proveedor'):'Reintentar';}
 finally{busy=false;submit.disabled=cancel.disabled=false;}
 };modal.showModal();
}

// Calendario: agenda independiente para cada negocio.
const calColors=['#2563eb','#16864c','#dc2626','#ea580c','#ca8a04','#9333ea','#db2777','#0891b2','#92400e','#64748b'];
const calNames=['Azul','Verde','Rojo','Naranja','Amarillo','Morado','Rosa','Turquesa','Marrón','Gris'];
const calDate=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const calParse=s=>new Date(s+'T12:00:00');
const calSort=(a,b)=>(a.date+' '+(a.time||'00:00')).localeCompare(b.date+' '+(b.time||'00:00'));
const calStatus=e=>e.done?'Completado':e.date<calDate()?'Pendiente vencido':'Pendiente';
const calColor=e=>calColors.includes(e.color)?e.color:calColors[0];
const calTint=e=>{const c=calColor(e);return `rgba(${parseInt(c.slice(1,3),16)},${parseInt(c.slice(3,5),16)},${parseInt(c.slice(5,7),16)},0.15)`};
const calLabel=c=>cal().colorLegend[c]||'';
const calText=c=>{const rgb=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#000':'#fff'};
const calPayment=e=>e.payment==='paid'?'<small class="cal-paid">✓ Pagado</small>':e.payment==='unpaid'?'<small class="cal-unpaid">No pagado</small>':'';
function calLegend(){return `<div class="panel cal-legend"><div class="cal-header"><h3>Leyenda de colores</h3><button id="calLegendAdd" ${calColors.every(c=>calLabel(c))?'disabled':''}>＋ Agregar color</button></div><div class="cal-legend-list">${calColors.filter(c=>calLabel(c)).map(c=>`<div class="cal-legend-item"><span class="cal-swatch" style="background:${c}"></span><strong>${esc(calLabel(c))}</strong><button data-legend-edit="${c}">Editar</button><button data-legend-delete="${c}">Eliminar</button></div>`).join('')||'<p>Sin colores identificados. Agrega un significado para cada color.</p>'}</div></div>`}
function calLegendForm(color){const form=$('form'),modal=$('modal'),available=calColors.filter(c=>c===color||!calLabel(c));if(!available.length)return;form.innerHTML=`<h2>${color?'Editar':'Agregar'} color</h2><label>Color<select name="legendColor" required ${color?'disabled':''}>${available.map(c=>`<option value="${c}" ${c===color?'selected':''}>${calNames[calColors.indexOf(c)]}</option>`).join('')}</select></label><label>Título<input name="legendTitle" required maxlength="80" value="${esc(color?calLabel(color):'')}"></label><p id="legendError" role="alert"></p><div class="toolbar"><button type="button" id="legendCancel">Cancelar</button><button class="green">Guardar</button></div>`;form.oninput=null;const cancel=()=>modal.close();$('legendCancel').onclick=cancel;modal.oncancel=e=>{e.preventDefault();cancel()};form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form),c=color||f.get('legendColor'),title=String(f.get('legendTitle')||'').trim();if(!title||!available.includes(c)){$('legendError').textContent='Selecciona un color e ingresa un título.';return}if(await calLegendSave({...cal().colorLegend,[c]:title})){modal.close();calendarPage()}};modal.showModal()}
let calMonth=new Date();calMonth.setDate(1);let calSelected=calDate();
function calendarUpcoming(){const today=calDate(),end=new Date();end.setDate(end.getDate()+6);const events=cal().events.filter(e=>!e.done&&e.date>=today&&e.date<=calDate(end)).sort(calSort);const upcoming=events.filter(e=>e.date!==today);const rows=items=>items.map(e=>`<div class="cal-agenda" style="--event-color:${calColor(e)};background:${calTint(e)}"><strong>${esc(e.title)}</strong><small>${esc(e.date)} ${esc(e.time||'')}</small>${calPayment(e)}</div>`).join('')||'<p>Sin eventos pendientes.</p>';return `<h4>Hoy</h4>${rows(events.filter(e=>e.date===today))}<h4>Próximos días</h4>${rows(upcoming.slice(0,3))}${upcoming.length>3?`<p>${upcoming.length-3} evento${upcoming.length-3===1?'':'s'} adicional${upcoming.length-3===1?'':'es'} en los próximos días.</p>`:''}<button onclick="page='Calendario';render()">Ver calendario</button>`;}
function calendarPage(){const events=cal().events,y=calMonth.getFullYear(),m=calMonth.getMonth(),offset=(new Date(y,m,1).getDay()+6)%7,days=new Date(y,m+1,0).getDate();const cells=Array.from({length:offset},()=>'<div class="cal-blank"></div>');for(let i=1;i<=days;i++){const date=calDate(new Date(y,m,i)),items=events.filter(e=>e.date===date).sort(calSort);cells.push(`<button class="cal-day ${date===calDate()?'cal-today':''} ${date===calSelected?'cal-selected':''}" data-cal-day="${date}"><strong>${i}</strong>${items.slice(0,3).map(e=>`<span class="cal-chip ${e.done?'cal-done':''}" style="background:${calColor(e)};color:${calText(calColor(e))}">${esc(e.title)}</span>`).join('')}${items.length>3?`<small>+${items.length-3} más</small>`:''}</button>`)}const selected=events.filter(e=>e.date===calSelected).sort(calSort);$('content').innerHTML=`<h1>Calendario</h1><p>Agenda de actividades del negocio.</p><p id="calStatusMsg" role="status">${cal().loaded?'':'Cargando calendario…'}</p>${calendarLocalNotice()}${calLegend()}<div class="panel"><div class="cal-header"><button id="calPrev" aria-label="Mes anterior">‹</button><h3>${calMonth.toLocaleDateString('es-EC',{month:'long',year:'numeric'})}</h3><button id="calNext" aria-label="Mes siguiente">›</button><button id="calToday">Hoy</button><button class="green" id="calAdd">＋ Agregar evento</button></div><div class="cal-grid">${['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(x=>`<div class="cal-week">${x}</div>`).join('')}${cells.join('')}</div></div><div class="panel cal-details"><h3>${calParse(calSelected).toLocaleDateString('es-EC',{dateStyle:'full'})}</h3>${selected.map(e=>`<div class="cal-agenda" style="--event-color:${calColor(e)};background:${calTint(e)}"><strong>${esc(e.title)}</strong><small>${esc(e.time||'Sin hora')} · ${calStatus(e)}</small>${calPayment(e)}<p>${esc(e.description)}</p><div class="toolbar"><button data-cal-edit="${esc(e.id)}">Editar</button><button data-cal-toggle="${esc(e.id)}">${e.done?'Marcar pendiente':'Completar'}</button><button data-cal-delete="${esc(e.id)}">Eliminar</button></div></div>`).join('')||'<p>No hay eventos para este día.</p>'}</div>`;
if($('calUpload'))$('calUpload').onclick=calendarUpload;$('calLegendAdd').onclick=()=>calLegendForm();document.querySelectorAll('[data-legend-edit]').forEach(b=>b.onclick=()=>calLegendForm(b.dataset.legendEdit));document.querySelectorAll('[data-legend-delete]').forEach(b=>b.onclick=()=>{if(confirm('¿Eliminar este significado? Los eventos conservarán su color.')){const next={...cal().colorLegend};delete next[b.dataset.legendDelete];calLegendSave(next)}});const move=n=>{calMonth=new Date(y,m+n,1);calSelected=calDate(calMonth);calendarPage()};$('calPrev').onclick=()=>move(-1);$('calNext').onclick=()=>move(1);$('calToday').onclick=()=>{calMonth=new Date();calMonth.setDate(1);calSelected=calDate();calendarPage()};$('calAdd').onclick=()=>calendarForm();document.querySelectorAll('[data-cal-day]').forEach(b=>b.onclick=()=>{calSelected=b.dataset.calDay;calendarPage()});document.querySelectorAll('[data-cal-edit]').forEach(b=>b.onclick=()=>calendarForm(b.dataset.calEdit));document.querySelectorAll('[data-cal-toggle]').forEach(b=>b.onclick=()=>calendarChange(events.map(e=>e.id===b.dataset.calToggle?{...e,done:!e.done}:e)));document.querySelectorAll('[data-cal-delete]').forEach(b=>b.onclick=()=>{if(confirm('¿Eliminar este evento?'))calendarChange(events.filter(e=>e.id!==b.dataset.calDelete))});}
function calendarForm(id){const d=cal(),event=d.events.find(e=>e.id===id),form=$('form'),modal=$('modal');let dirty=false;form.innerHTML=`<h2>${event?'Editar':'Agregar'} evento</h2><label>Título *<input name="title" required maxlength="120" value="${esc(event?.title)}"></label><div class="product-grid"><label>Fecha *<input name="date" type="date" required value="${esc(event?.date||calSelected)}"></label><label>Hora (opcional)<input name="time" type="time" value="${esc(event?.time)}"></label></div><label>Descripción<textarea name="description" maxlength="2000">${esc(event?.description)}</textarea></label><fieldset class="cal-palette"><legend>Color</legend>${calColors.map((c,i)=>`<label title="${calNames[i]}"><input type="radio" name="color" value="${c}" ${c===calColor(event||{})?'checked':''}><span style="background:${c}" aria-hidden="true"></span><small>${esc(calLabel(c)||calNames[i])}</small></label>`).join('')}</fieldset><label class="cal-payment-toggle"><input type="checkbox" id="calPaymentEnabled" role="switch" ${['paid','unpaid'].includes(event?.payment)?'checked':''}> Incluir estado de pago</label><label id="calPaymentField" ${['paid','unpaid'].includes(event?.payment)?'':'hidden'}>Estado de pago<select name="payment"><option value="unpaid" ${event?.payment!=='paid'?'selected':''}>No pagado</option><option value="paid" ${event?.payment==='paid'?'selected':''}>Pagado</option></select></label><p id="calError" role="alert"></p><div class="toolbar"><button type="button" id="calCancel">Cancelar</button><button class="green">Guardar evento</button></div>`;$('calPaymentEnabled').onchange=()=>{$('calPaymentField').hidden=!$('calPaymentEnabled').checked};form.oninput=()=>dirty=true;const cancel=()=>{if(!dirty||confirm('¿Descartar cambios?'))modal.close()};$('calCancel').onclick=cancel;modal.oncancel=e=>{e.preventDefault();cancel()};form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form),title=String(f.get('title')).trim(),date=String(f.get('date'));if(!title){$('calError').textContent='Ingresa un título.';return}const item={...event,payment:$('calPaymentEnabled').checked?(f.get('payment')==='paid'?'paid':'unpaid'):null,id:event?.id||crypto.randomUUID(),title,date,time:String(f.get('time')||''),description:String(f.get('description')||'').trim(),color:String(f.get('color')),done:event?.done||false};const old=d.events||[],next=event?old.map(x=>x.id===id?item:x):[...old,item];const prevMonth=calMonth,prevSelected=calSelected;calSelected=date;calMonth=calParse(date);calMonth.setDate(1);if(await calendarChange(next)){modal.close();calendarPage()}else{calMonth=prevMonth;calSelected=prevSelected}};modal.showModal();}

const cloudMinimums=[null,null];
const cloudCategories=[[],[]], cloudProducts=[[],[]], businessIds=[null,null];
let categoryBusy=false;
function categoryList(){return cloudCategories[current].map(c=>c.nombre).sort((a,b)=>a.localeCompare(b,'es'))}
async function loadCategories(index){
 const business=await obtenerNegocioPorTipo(index===0?TIPO_PRINCIPAL:TIPO_SECUNDARIO);
 if (!Number.isInteger(business.stock_minimo_general) || business.stock_minimo_general < 0) throw new Error('Stock mínimo general inválido');
 cloudMinimums[index]=business.stock_minimo_general;
 businessIds[index]=business.id;
 cloudCategories[index]=await obtenerCategorias(business.id);
 const rows=await obtenerProductosGestion(business.id);
 const names=new Map(cloudCategories[index].map(c=>[c.id,c.nombre]));
 cloudProducts[index]=rows.map(p=>({id:p.id,code:p.codigo,barcode:p.codigo_barras,name:p.nombre,category:names.get(p.categoria_id)||'Sin categoría',cost:p.precio_compra==null?null:Number(p.precio_compra),price:Number(p.precio_venta),stock:Number(p.stock),minStock:p.stock_minimo,version:p.version,categoryId:p.categoria_id,providerId:p.proveedor_id,description:p.descripcion,photoUrl:p.foto_url,photo:null}));
 for(let i=0;i<cloudProducts[index].length;i+=20){await Promise.all(cloudProducts[index].slice(i,i+20).map(async p=>{p.photo=await urlFotoProducto(business.id,p.photoUrl)}));}
}
async function refreshCategories(index){
 if(window.inventoryProfile?.rol!=='administrador'){current=index;if(!allowedPages().includes(page))page='Dashboard';render();return;}
 if(categoryBusy)return;
 categoryBusy=true;window.billingAbort?.abort();$('business').disabled=true;$('nav').style.pointerEvents='none';
 $('content').textContent='Cargando categorías y productos desde Supabase…';
 try{await loadCategories(index);current=index;render()}
 catch(e){$('business').value=String(current);console.error(e);$('content').textContent='No se pudieron cargar categorías o productos. Recarga la página para reintentar.';}
 finally{categoryBusy=false;$('business').disabled=false;$('nav').style.pointerEvents='';}
}
function refreshBusiness(){const sel=$('business');if(window.inventoryProfile?.rol!=='administrador'){$('businessName').textContent='Negocio asignado';$('businessLogo').hidden=true;return;}Array.from(sel.options).forEach((o,i)=>o.textContent=data[i].settings?.name||['Negocio principal','Segundo negocio'][i]);$('businessName').textContent=sel.selectedOptions[0].text;const logo=$('businessLogo');if(logo){logo.hidden=!db().settings?.logo;if(!logo.hidden)logo.src=db().settings.logo;else logo.removeAttribute('src')}}
function settingsPage(){const d=db(),cfg=d.settings||{},cats=categoryList();let logo=cfg.logo||'';$('content').innerHTML=`<h1>Configuración</h1><p>Personaliza este inventario. Las categorías, los productos y el stock mínimo general utilizan Supabase; los datos comerciales se guardan en este navegador.</p><div class="settings-grid"><section class="panel"><h3>Datos del negocio</h3><form id="businessSettings"><label>Nombre comercial<input name="name" maxlength="100" value="${esc(cfg.name||$('business').selectedOptions[0].text)}" required></label><label>RUC<input name="ruc" maxlength="30" value="${esc(cfg.ruc)}"></label><label>Dirección<input name="address" maxlength="200" value="${esc(cfg.address)}"></label><label>Teléfono<input name="phone" type="tel" maxlength="40" value="${esc(cfg.phone)}"></label><label>Logotipo<input id="logoFile" type="file" accept="image/png,image/jpeg,image/webp"></label><img id="logoPreview" class="settings-logo" alt="Logotipo" ${logo?'':'hidden'}><button type="button" id="removeLogo">Quitar logo</button><button class="green" id="saveBusiness">Guardar datos</button></form></section><section class="panel"><h3>Alertas de stock</h3><form id="stockSettings"><label>Stock mínimo general<input name="minStock" type="number" min="0" step="1" required value="${cloudMinimums[current]}"></label><p>Se aplica cuando el producto no tiene un mínimo propio. El mínimo individual tiene prioridad.</p><button class="green">Guardar alerta</button></form></section><section class="panel"><h3>Categorías</h3><form id="categorySettings"><label>Nueva categoría<input name="category" required maxlength="80"></label><button class="green">Agregar categoría</button></form><div class="settings-categories">${cats.map(c=>`<div><span>${esc(c)} (${cloudProducts[current].filter(p=>p.category===c).length})</span><button data-cat-rename="${esc(c)}">Editar</button><button data-cat-remove="${esc(c)}">Eliminar</button></div>`).join('')||'<p>Sin categorías.</p>'}</div></section><section class="panel"><h3>Usuarios y permisos</h3><p>Permisos del empleado para el negocio seleccionado.</p><div id="employeePermissions"><label class="permission-row"><span>Registrar productos</span><input type="checkbox" role="switch" data-permission="registrar_productos" disabled></label><label class="permission-row"><span>Registrar devoluciones</span><input type="checkbox" role="switch" data-permission="registrar_devoluciones" disabled></label><p id="permissionStatus" role="status" aria-live="polite">Consultando permisos…</p><button type="button" id="permissionReload">Actualizar permisos</button></div></section><section class="panel"><h3>Copias de seguridad</h3><p>Los respaldos de la base de datos se habilitarán con Supabase.</p><p>Por ahora puedes descargar una copia local de este negocio en JSON. Contiene datos privados; guárdala de forma segura.</p><button id="localBackup">Descargar copia local</button><p>Última descarga solicitada: ${cfg.lastBackup?esc(new Date(cfg.lastBackup).toLocaleString('es-EC')):'Sin registro'}</p></section></div><p id="settingsMessage" role="status" aria-live="polite"></p>`;
setupEmployeePermissions();
const msg=t=>$('settingsMessage').textContent=t;
function commit(next,products=d.products){const old=d.settings,oldProducts=d.products;d.settings={...cfg,...next};d.products=products;try{save()}catch{d.settings=old;d.products=oldProducts;msg('No se pudo guardar. Revisa el almacenamiento local.');return false}render();$('settingsMessage').textContent='Cambios guardados.';return true}
const preview=()=>{$('logoPreview').hidden=!logo;if(logo)$('logoPreview').src=logo;else $('logoPreview').removeAttribute('src')};preview();$('removeLogo').onclick=()=>{logo='';$('logoFile').value='';preview()};$('logoFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;const btn=$('saveBusiness');btn.disabled=true;try{const b=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,400/Math.max(b.width,b.height));c.width=Math.max(1,Math.round(b.width*scale));c.height=Math.max(1,Math.round(b.height*scale));c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();if(db()!==d||$('saveBusiness')!==btn)return;logo=c.toDataURL('image/webp',.8);preview()}catch{if($('saveBusiness')===btn)msg('No se pudo leer el logotipo.')}finally{btn.disabled=false}};
$('businessSettings').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget),v=k=>String(f.get(k)||'').trim();if(!v('name'))return msg('Ingresa un nombre comercial.');commit({name:v('name'),ruc:v('ruc'),address:v('address'),phone:v('phone'),logo})};$('stockSettings').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget, index=current, negocio=businessIds[index];
 const raw=String(new FormData(form).get('minStock')??'').trim(), n=Number(raw);
 if(!raw||!Number.isInteger(n)||n<0||n>2147483647){msg('Ingresa un entero entre 0 y 2147483647.');return;}
 if(categoryBusy||!negocio)return;
 categoryBusy=true;
 const btn=form.querySelector('button'), input=form.elements.minStock;
 btn.disabled=true;input.disabled=true;$('business').disabled=true;$('nav').style.pointerEvents='none';
 msg('Guardando stock mínimo en Supabase…');
 try{
  cloudMinimums[index]=await actualizarStockMinimoGeneral(negocio,n);
  msg('Stock mínimo general guardado.');
 }catch(error){
  console.error(error);
  msg('No se pudo confirmar el guardado. Vuelve a abrir Configuración para consultar el valor.');
 }finally{
  categoryBusy=false;btn.disabled=false;input.disabled=false;$('business').disabled=false;$('nav').style.pointerEvents='';
 }
};
const index=current;
const codigoPanel = document.createElement('section');
codigoPanel.className = 'panel';

codigoPanel.innerHTML = `
    <h3>Códigos de productos</h3>
    <label>
        <input type="checkbox" id="codigoAutomatico"
            role="switch" disabled>
        Generar códigos automáticamente
    </label>
    <p id="estadoCodigo" role="status">
        Consultando configuración…
    </p>
`;

$('categorySettings').closest('section').before(codigoPanel);

const codigoSwitch = codigoPanel.querySelector('#codigoAutomatico');
const estadoCodigo = codigoPanel.querySelector('#estadoCodigo');

codigoSwitch.onchange = async () => {
    const wanted = codigoSwitch.checked;
    codigoSwitch.checked = codigoSwitch.dataset.confirmado === 'true';
    codigoSwitch.disabled = true;
    estadoCodigo.textContent = 'Guardando configuración…';
    try {
        const confirmed = await configurarCodigoAutomatico(businessIds[index], wanted);
        if (confirmed !== wanted) throw new Error('Cambio no confirmado');
        if (!codigoPanel.isConnected || current !== index) return;
        codigoSwitch.checked = confirmed;
        codigoSwitch.dataset.confirmado = String(confirmed);
        estadoCodigo.textContent = confirmed ? 'Modo automático activado.' : 'Modo manual activado.';
        codigoSwitch.disabled = false;
    } catch (error) {
        console.error(error);
        if (!codigoPanel.isConnected || current !== index) return;
        estadoCodigo.textContent = 'No se pudo confirmar el cambio. Vuelve a abrir Configuración.';
    }
};

obtenerConfiguracionCodigo(businessIds[index])
    .then(automatico => {
        if (!codigoPanel.isConnected || current !== index) return;

        if (typeof automatico !== 'boolean') {
            throw new Error('Configuración inválida');
        }

        codigoSwitch.checked = automatico;
        codigoSwitch.dataset.confirmado = String(automatico);
        codigoSwitch.disabled = false;

        estadoCodigo.textContent = automatico
            ? 'Modo automático activado.'
            : 'Modo manual activado.';
    })
    .catch(error => {
        console.error(error);
        estadoCodigo.textContent =
            'No se pudo consultar la configuración.';
    });
async function categoryAction(action){
 if(categoryBusy)return;
 categoryBusy=true;$('business').disabled=true;$('nav').style.pointerEvents='none';
 const controls=[...$('content').querySelectorAll('button,input')];controls.forEach(x=>x.disabled=true);
 try{await action();await loadCategories(index);render();msg('Categorías actualizadas en Supabase.')}
 catch(e){console.error(e);msg('No se pudo confirmar el cambio en Supabase. Recarga antes de reintentar: '+(e.message||'Error de conexión'));}
 finally{categoryBusy=false;$('business').disabled=false;$('nav').style.pointerEvents='';controls.forEach(x=>x.disabled=false)}
}
$('categorySettings').onsubmit=e=>{e.preventDefault();const c=String(new FormData(e.currentTarget).get('category')).trim();if(!c||c.length>80||cats.some(x=>searchText(x)===searchText(c)))return msg('Categoría vacía o ya registrada.');categoryAction(()=>crearCategoria(businessIds[index],c))};
document.querySelectorAll('[data-cat-rename]').forEach(b=>b.onclick=()=>{const old=b.dataset.catRename,n=prompt('Nuevo nombre de categoría',old)?.trim();if(!n||n===old)return;if(n.length>80||cats.some(x=>x!==old&&searchText(x)===searchText(n)))return msg('Nombre inválido o duplicado.');const row=cloudCategories[index].find(x=>x.nombre===old);if(!row)return; if(d.products.some(p=>p.category===old))return msg('Reasigna los productos locales antes de renombrar esta categoría.');categoryAction(()=>editarCategoria(businessIds[index],row.id,n))});
document.querySelectorAll('[data-cat-remove]').forEach(b=>b.onclick=()=>{const c=b.dataset.catRemove;if(cloudProducts[index].some(p=>p.category===c)||d.products.some(p=>p.category===c))return msg('Reasigna los productos antes de eliminar esta categoría.');const row=cloudCategories[index].find(x=>x.nombre===c);if(row&&confirm('¿Eliminar la categoría '+c+'?'))categoryAction(()=>eliminarCategoria(businessIds[index],row.id))});$('localBackup').onclick=()=>{const stamp=new Date().toISOString(),blob=new Blob([JSON.stringify({version:'2.4.1',exportedAt:stamp,business:d},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='inventario-respaldo-'+stamp.slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);commit({lastBackup:stamp})};}

restoreNavigation();
if(window.inventoryProfile?.rol==='administrador') { $('business').value=String(current); refreshCategories(current); }
else { businessIds[0]=window.inventoryProfile.negocio_id; $('business').innerHTML='<option value="0">Negocio asignado</option>'; $('business').disabled=true;  current=0; if(window.inventoryProfile.rol==='empleado')refreshEmployeeProductAccess(true);else render(); }

function mostrarProductoDuplicado(p, index, code, scanButton) {
 const d=document.createElement('dialog');
 d.className='registered-product';
 d.setAttribute('aria-labelledby','registered-title');
 const stock=p.stock==null?null:Number(p.stock), min=p.stock_minimo??cloudMinimums[index];
 const low=stock!==null&&stock<=min;
 const status=stock===null?'Sin datos':stock===0?'Agotado':low?'Stock bajo':'Disponible';
 const val=v=>esc(v==null||v===''?'—':v);
 const price=v=>v==null?'—':money(v);
 const cat=cloudCategories[index].find(c=>c.id===p.categoria_id)?.nombre;
 const photo=/^https:\/\//i.test(p.foto_url||'')?p.foto_url:null;
 const field=(icon,label,value)=>`<div class="rp-field"><span aria-hidden="true">${icon}</span><div><small>${label}</small><strong>${value}</strong></div></div>`;
 d.innerHTML=`<header><span class="rp-alert">!</span><div><h2 id="registered-title">Este producto ya está registrado</h2><p>Consulta de producto · Solo lectura</p></div><button type="button" class="rp-x" aria-label="Cerrar">×</button></header>
 <div class="rp-body"><div class="rp-photo">${photo?`<img src="${esc(photo)}" alt="${val(p.nombre)}">`:'Sin foto'}</div>
 <div class="rp-name"><h3>${val(p.nombre)}</h3><span class="rp-status ${low?'rp-low':''}">${status}</span></div>
 <div class="rp-codes">${field('▥','Código',val(p.codigo))}${field('▥','Código de barras',val(p.codigo_barras??code))}</div>
 <div class="rp-metrics"><div class="rp-stock ${low?'rp-low':''}"><small>◇ Stock actual</small><strong>${val(stock)}</strong></div><div class="rp-price"><small>◇ Precio de venta</small><strong>${price(p.precio_venta)}</strong></div></div>
 <div class="rp-details">${field('◇','Categoría',val(cat))}${field('▣','Proveedor',val(p.proveedor_nombre))}${field('◎','Precio de compra',price(p.precio_compra))}${field('▱','Stock mínimo',val(min))}${field('▤','Descripción',val(p.descripcion))}</div></div>
 <footer><button type="button" class="rp-cancel">Cancelar</button><button type="button" class="rp-scan">▣ Escanear otro producto</button></footer>`;
 if(!document.getElementById('registered-product-css')){
 const s=document.createElement('style');s.id='registered-product-css';s.textContent=`
 dialog.registered-product{box-sizing:border-box;width:min(820px,calc(100% - 32px));max-height:90dvh;margin:auto;padding:0;border:0;border-radius:18px;background:#fff;color:#172033;overflow:auto;box-shadow:0 24px 70px #0005}
 .registered-product::backdrop{background:#11182799}
 .registered-product header{display:flex;align-items:center;gap:14px;padding:22px 26px;background:#f1f5ff}
 .registered-product h2{font-size:clamp(18px,3vw,26px);color:#c81e1e;margin:0}.registered-product p{margin:4px 0 0;color:#475569}
 .rp-alert{border:3px solid #c81e1e;color:#c81e1e;border-radius:50%;width:36px;height:36px;display:grid;place-items:center;font-size:24px;font-weight:bold;flex-shrink:0}
 .registered-product .rp-x{margin-left:auto;background:transparent;border:0;font-size:25px;color:#172033;padding:4px}
 .rp-body{display:grid;grid-template-columns:27% minmax(0,1fr) 20%;gap:14px 22px;padding:24px 28px}
 .rp-photo{grid-column:1;grid-row:1/4;min-height:240px;background:#f1f5f9;border-radius:10px;display:grid;place-items:center;color:#64748b;overflow:hidden}.rp-photo img{width:100%;height:100%;max-height:300px;object-fit:cover}
 .rp-name{grid-column:2/4;display:flex;align-items:center;justify-content:space-between;gap:8px}.rp-name h3{margin:0;font-size:24px;overflow-wrap:anywhere}
 .rp-status{background:#dcfce7;color:#166534;border-radius:30px;padding:6px 12px;font-size:12px;font-weight:700}
 .rp-codes,.rp-details{grid-column:2;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}
 .rp-details{grid-row:3}.rp-details .rp-field:last-child{grid-column:1/-1}
 .rp-field{display:flex;align-items:center;gap:9px;padding:9px 0;border-bottom:1px solid #e2e8f0;min-width:0}.rp-field>span{font-size:22px;color:#64748b}.rp-field div{min-width:0}.rp-field small,.rp-field strong{display:block;overflow-wrap:anywhere}.rp-field small{font-size:12px;color:#475569}.rp-field strong{font-size:14px}
 .rp-metrics{grid-column:3;grid-row:2/4;display:flex;flex-direction:column;gap:12px}.rp-metrics>div{border-radius:10px;padding:14px 8px;text-align:center}.rp-metrics small{display:block;font-weight:700}.rp-metrics strong{display:block;font-size:32px;line-height:1.4}.rp-stock{background:#dcfce7;color:#166534}.rp-price{background:#dbeafe;color:#0755c7}.registered-product .rp-low{background:#fee2e2;color:#b91c1c}
 .registered-product footer{display:flex;justify-content:center;gap:14px;padding:16px 24px 22px;border-top:1px solid #e2e8f0}.registered-product footer button{border:0;border-radius:10px;padding:13px 24px;font-weight:700;cursor:pointer}.rp-cancel{background:#e2e8f0;color:#172033}.rp-scan{background:#0755cf;color:white}
 @media(max-width:650px){dialog.registered-product{width:100%;max-width:100%;max-height:92dvh;margin:auto 0 0;border-radius:22px 22px 0 0}.registered-product header{padding:22px 16px 12px;gap:10px}.registered-product header:before{content:'';position:absolute;top:7px;left:45%;width:10%;height:4px;border-radius:5px;background:#94a3b8}.rp-body{grid-template-columns:92px minmax(0,1fr);gap:8px 14px;padding:12px 16px}.rp-photo{grid-column:1;grid-row:1/3;min-height:100px;max-height:120px}.rp-name{grid-column:2;grid-row:1}.rp-name h3{font-size:18px}.rp-codes{grid-column:2;grid-row:2;grid-template-columns:1fr}.rp-codes .rp-field{padding:3px 0;border:0}.rp-metrics{grid-column:1/-1;grid-row:3;flex-direction:row}.rp-metrics>div{flex:1}.rp-details{grid-column:1/-1;grid-row:4;grid-template-columns:1fr}.rp-details .rp-field div{display:grid;grid-template-columns:1fr 1fr;width:100%;gap:8px}.registered-product footer{flex-direction:column;padding:12px 16px max(18px,env(safe-area-inset-bottom));gap:8px}}
 `;document.head.append(s);}
 document.body.append(d);
 if(!photo&&p.foto_url)urlFotoProducto(businessIds[index],p.foto_url).then(url=>{if(url&&d.isConnected){const img=document.createElement('img');img.src=url;img.alt=p.nombre||'';d.querySelector('.rp-photo').replaceChildren(img)}});
 let again=false;
 d.querySelector('.rp-cancel').onclick=d.querySelector('.rp-x').onclick=()=>d.close();
 d.querySelector('.rp-scan').onclick=()=>{again=true;d.close()};
 d.addEventListener('close',()=>{d.remove();if(again&&scanButton.isConnected&&!scanButton.disabled)scanButton.click();else if(scanButton.isConnected)scanButton.focus()},{once:true});
 d.showModal();
}

function setupEmployeePermissions(){
 const panel=$('employeePermissions'), negocio=businessIds[current], index=current;
 const controls=[...panel.querySelectorAll('[data-permission]')], status=$('permissionStatus'), reload=$('permissionReload');
 let confirmed=null,busy=false;
 const live=()=>panel.isConnected&&page==='Configuración'&&current===index&&businessIds[index]===negocio&&window.inventoryProfile?.rol==='administrador';
 const paint=()=>{for(const c of controls){c.checked=confirmed?.['empleado_'+c.dataset.permission]===true;c.disabled=busy||!confirmed;}reload.disabled=busy;};
 const accept=value=>{if(!value||controls.some(c=>typeof value['empleado_'+c.dataset.permission]!=='boolean'))throw Error('Respuesta inválida');confirmed=value;};
 async function load(){if(busy||!live())return;busy=true;confirmed=null;paint();status.textContent='Consultando permisos…';try{const {data,error}=await supabaseClient.rpc('consultar_permisos_empleado',{p_negocio_id:negocio});if(error)throw error;if(!live())return;accept(data);status.textContent='Permisos actualizados.';}catch(e){if(live())status.textContent='No se pudieron consultar los permisos. Reintenta.';console.error(e);}finally{busy=false;if(live())paint();}}
 for(const c of controls)c.onchange=async()=>{if(busy||!confirmed||!live())return;const wanted=c.checked;busy=true;paint();status.textContent='Guardando permiso…';try{const {data,error}=await supabaseClient.rpc('configurar_permiso_empleado',{p_negocio_id:negocio,p_permiso:c.dataset.permission,p_activar:wanted});if(error)throw error;if(!live())return;accept(data);if(confirmed['empleado_'+c.dataset.permission]!==wanted)throw Error('Cambio no confirmado');status.textContent='Permiso guardado en Supabase.';}catch(e){confirmed=null;if(live())status.textContent='No se pudo confirmar el cambio. Actualiza los permisos antes de reintentar.';console.error(e);}finally{busy=false;if(live())paint();}};
 reload.onclick=load;load();
}

// Registro exclusivo del empleado; no consulta el catálogo administrativo.
async function refreshEmployeeProductAccess(initial=false){
 if(window.inventoryProfile?.rol!=='empleado'||employeeAccessBusy)return;
 employeeAccessBusy=true;
 try{
  const {data,error}=await supabaseClient.rpc('puede_registrar_productos',{p_negocio_id:businessIds[0]});
  const allowed=!error&&data===true;
  const changed=allowed!==employeeProductAllowed; employeeProductAllowed=allowed;
  if(initial){restoreNavigation();render();}
  else if(changed&&page==='Productos'){updateEmployeeRegisterControl();}
 }catch(e){employeeProductAllowed=false;if(initial)render();else if(page==='Productos')updateEmployeeRegisterControl();}
 finally{employeeAccessBusy=false;}
}
setInterval(()=>{if(!document.hidden)refreshEmployeeProductAccess()},15000);
async function openEmployeeProductForm(){
 const root=$('content'), negocio=businessIds[0];
 if(!employeeProductAllowed)return;
 const host=$('employeeRegisterHost');if(!host)return;
 host.innerHTML='<button type="button" id="employeeCancelRegister">Cancelar</button><p id="employeeProductStatus">Consultando permisos y categorías…</p><div id="employeeProductForm"></div>';
 const cancel=$('employeeCancelRegister'); cancel.onclick=()=>{host.replaceChildren();updateEmployeeRegisterControl();};
 const target=$('employeeProductForm'), status=$('employeeProductStatus');
 try{
  const {data:ctx,error}=await supabaseClient.rpc('contexto_registro_producto',{p_negocio_id:negocio});
  if(error)throw error;
  if(!target.isConnected||!employeeProductAllowed)return;
  if(typeof ctx?.automatico!=='boolean'||!Array.isArray(ctx.categorias))throw Error('Configuración inválida');
  status.textContent='Registro de productos en Supabase';
  target.innerHTML=`<form id="employeeNewProduct" class="panel"><h3>Agregar producto</h3><div class="product-grid"><label>Código interno<input name="code" ${ctx.automatico?'readonly placeholder="Automático"':'required'} maxlength="100"></label><label>Código de barras<input name="barcode"></label><label>Nombre<input name="name" required></label><label>Categoría<select name="category" required><option value="">Seleccionar</option>${ctx.categorias.map(c=>`<option value="${esc(c.id)}">${esc(c.nombre)}</option>`).join('')}</select></label><label>Precio de venta<input name="price" type="number" min="0" step="0.01" required></label><label>Stock inicial<input name="stock" type="number" min="0" max="2147483647" step="1" value="0" required></label></div>${productPhotoMarkup()}<label>Descripción<textarea name="description"></textarea></label><button class="green" type="submit">Guardar producto</button><p role="status" id="employeeSaveStatus"></p></form>`;
  const form=$('employeeNewProduct'), msg=$('employeeSaveStatus'), button=form.querySelector('button[type=submit]');let pending=null,busy=false;
  const photo=setupProductPhoto(form,negocio,null,null,()=>busy||!!pending||!employeeProductAllowed,()=>{});
  const controls=()=>form.querySelectorAll('input,select,textarea,button');
  form.onsubmit=async e=>{e.preventDefault();if(busy||!employeeProductAllowed||!form.isConnected)return;
   if(!pending){const f=new FormData(form),v=k=>String(f.get(k)||'').trim();if(!v('name')||(!ctx.automatico&&!v('code')))return;let photoPath;try{photoPath=photo.value()}catch(err){msg.textContent=err.message;return;}pending={p_foto_url:photoPath,p_operacion_id:crypto.randomUUID(),p_negocio_id:negocio,p_categoria_id:v('category'),p_codigo:ctx.automatico?null:v('code'),p_codigo_barras:v('barcode')||null,p_nombre:v('name'),p_precio_venta:Number(v('price')),p_stock_inicial:Number(v('stock')),p_descripcion:v('description')||null};}
   busy=true;cancel.disabled=true;controls().forEach(x=>x.disabled=true);msg.textContent='Guardando…';
   try{await photo.upload();await registrarProductoGestion(pending);pending=null;photo.clear();form.reset();msg.textContent='Producto registrado en Supabase.';await refreshEmployeeCatalog();}
   catch(err){msg.textContent='Registro no confirmado: '+(err.message||'Error de conexión');if(/^(22|23|42|P0)/.test(String(err.code||''))&&!photo.hasUploaded())pending=null; if(pending)msg.textContent+=' Reintenta con los mismos datos; no cambies la imagen.';}
   finally{busy=false;button.disabled=false;button.textContent=pending?'Reintentar mismo registro':'Guardar producto';cancel.disabled=!!pending;if(!pending)controls().forEach(x=>x.disabled=false);}
  };
 }catch(e){if(target.isConnected)status.textContent='No se pudo habilitar el registro: '+(e.message||'Error de conexión');}
}

// Catálogo de solo lectura, independiente del permiso de registro.
let employeeCatalogRefresh=null;
function updateEmployeeRegisterControl(){
 const button=$('employeeAddProduct'),host=$('employeeRegisterHost');
 if(!button||!host)return;
 button.hidden=!employeeProductAllowed;
 if(!employeeProductAllowed)host.replaceChildren();
}
async function refreshEmployeeCatalog(){if(employeeCatalogRefresh)await employeeCatalogRefresh();}
function employeeProductPage(){
 const root=$('content'), negocio=businessIds[0];
 root.innerHTML=`<h1>Productos</h1><button class="green" id="employeeAddProduct" hidden>Agregar producto</button><div id="employeeRegisterHost"></div><section class="panel"><div class="product-grid"><label>Buscar<input id="employeeCatalogSearch" placeholder="Nombre o código"></label><label>Categoría<select id="employeeCatalogCategory"><option value="">Todas</option></select></label><label>Existencias<select id="employeeCatalogStock"><option value="">Todas</option><option value="available">Disponibles</option><option value="empty">Agotados</option></select></label></div><p id="employeeCatalogStatus" role="status"></p><div class="pos-grid" id="employeeCatalogGrid"></div><button id="employeeCatalogMore" hidden>Ver más</button></section>`;
 const grid=$('employeeCatalogGrid'),search=$('employeeCatalogSearch'),category=$('employeeCatalogCategory'),stock=$('employeeCatalogStock'),status=$('employeeCatalogStatus'),more=$('employeeCatalogMore');
 let rows=[],limit=40,busy=false,signature=null;
 const live=()=>grid.isConnected&&page==='Productos'&&businessIds[0]===negocio;
 const norm=v=>String(v??'').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 function draw(){
  if(!live())return;
  const q=norm(search.value.trim()), matches=rows.filter(p=>(!category.value||p.categoria===category.value)&&(!stock.value||(stock.value==='available'?p.stock>0:p.stock<=0))&&[p.nombre,p.codigo,p.codigo_barras].some(v=>norm(v).includes(q)));
  status.textContent=`${matches.length} producto(s)`;
  grid.innerHTML=matches.slice(0,limit).map(p=>`<article class="pos-card"><div class="pos-photo" data-photo="${esc(p.id)}">Sin foto</div><strong>${esc(p.nombre)}</strong><small>${esc(p.codigo)} · ${esc(p.codigo_barras||'')}</small><small>${esc(p.categoria||'Sin categoría')}</small><b>${money(p.precio_venta)}</b><small>Existencias: ${esc(p.stock)}</small></article>`).join('')||'<p>No hay productos que coincidan.</p>';
  more.hidden=matches.length<=limit;
  for(const el of grid.querySelectorAll('[data-photo]')){const item=rows.find(p=>String(p.id)===el.dataset.photo);if(item?.foto_url)urlFotoProducto(negocio,item.foto_url).then(url=>{if(url&&el.isConnected){const img=document.createElement('img');img.src=url;img.alt=item.nombre;img.loading='lazy';img.onerror=()=>{el.textContent='Sin foto'};el.replaceChildren(img);}}).catch(()=>{});}
 }
 async function load(){
  if(!live()||busy)return;busy=true;
  try{
   const next=[];
   for(let offset=0;;offset+=200){
    const {data,error}=await supabaseClient.rpc('catalogo_empleado_lectura',{p_negocio_id:negocio,p_offset:offset});
    if(error)throw error;if(!live())return;if(!Array.isArray(data))throw Error('Respuesta inválida');next.push(...data);if(data.length<200)break;
   }
   const key=JSON.stringify(next);if(key===signature)return;signature=key;rows=next;
   const selected=category.value,cats=[...new Set(rows.map(p=>p.categoria).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
   category.innerHTML='<option value="">Todas</option>'+cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');category.value=cats.includes(selected)?selected:'';draw();
  }catch(e){if(live()){rows=[];signature=null;grid.replaceChildren();more.hidden=true;status.textContent='No se pudo consultar el catálogo: '+(e.message||'Error de conexión');}}finally{busy=false;}
 }
 search.oninput=category.onchange=stock.onchange=()=>{limit=40;draw();};more.onclick=()=>{limit+=40;draw();};
 $('employeeAddProduct').onclick=()=>{if(employeeProductAllowed&&!$('employeeRegisterHost').hasChildNodes())openEmployeeProductForm();};
 updateEmployeeRegisterControl();employeeCatalogRefresh=load;status.textContent='Consultando catálogo…';load();
}
setInterval(()=>{if(!document.hidden&&window.inventoryProfile?.rol==='empleado'&&page==='Productos')refreshEmployeeCatalog()},15000);
