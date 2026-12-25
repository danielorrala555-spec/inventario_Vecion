// Reportes: carga ventas, movimientos, productos, clientes y proveedores desde Supabase.
async function reportRows(table,columns,negocio){
 const rows=[],size=500;
 for(let offset=0;;offset+=size){
  const {data,error}=await supabaseClient.from(table).select(columns).eq('negocio_id',negocio).order('id').range(offset,offset+size-1);
  if(error)throw error;rows.push(...data);if(data.length<size)return rows;
 }
}
async function reportsPage(){
 const negocio=businessIds[current], root=$('content');
 root.innerHTML='<h1>Reportes</h1><p role="status">Cargando datos desde Supabase…</p>';
 const marker=root.firstElementChild, fresh=()=>marker.isConnected&&page==='Reportes'&&businessIds[current]===negocio;
 try{
  if(!negocio)throw Error('Negocio no disponible');
  const [productos,categorias,ventas,detalle,movimientos,clientes,proveedores]=await Promise.all([
   obtenerProductosGestion(negocio), obtenerCategorias(negocio),
   reportRows('ventas','id,fecha,total,cliente_id,cliente_nombre',negocio),
   reportRows('detalle_ventas','id,venta_id,producto_id,producto_nombre,codigo_barras,cantidad,precio_unitario',negocio),
   reportRows('movimientos','id,fecha,producto_id,producto_nombre,codigo_barras,tipo,cantidad,motivo,costo_unitario,proveedor_id,proveedor_nombre',negocio),
   obtenerClientes(negocio), obtenerProveedores(negocio)
  ]);
  if(!fresh())return;
  const num=x=>x==null?null:Number(x), names=new Map(categorias.map(c=>[c.id,c.nombre])), items=new Map();
  for(const x of detalle){if(!items.has(x.venta_id))items.set(x.venta_id,[]);items.get(x.venta_id).push({productId:x.producto_id,name:x.producto_nombre,barcode:x.codigo_barras,quantity:x.cantidad,price:Number(x.precio_unitario)});}
  const newest=(a,b)=>new Date(b.date)-new Date(a.date), cap=x=>x?x[0].toUpperCase()+x.slice(1):'';
  drawReports({
   products:productos.map(p=>({id:p.id,code:p.codigo,barcode:p.codigo_barras,name:p.nombre,category:names.get(p.categoria_id)||'Sin categoría',price:Number(p.precio_venta),stock:Number(p.stock),minStock:p.stock_minimo})),
   sales:ventas.map(v=>({id:v.id,date:v.fecha,total:Number(v.total),clientId:v.cliente_id,clientName:v.cliente_nombre,items:items.get(v.id)||[]})).sort(newest),
   movements:movimientos.map(m=>({date:m.fecha,id:m.producto_id,name:m.producto_nombre,barcode:m.codigo_barras,type:cap(m.tipo),qty:m.cantidad,reason:cap(m.motivo),unitCost:num(m.costo_unitario),supplierId:m.proveedor_id,supplier:m.proveedor_nombre})).sort(newest),
   clients:clientes.map(c=>({id:c.id,createdAt:c.creado_en})),
   suppliers:proveedores.map(p=>({id:p.id,phone:p.telefono,contact:p.contacto}))
  });
 }catch(e){console.error(e);if(fresh())root.innerHTML='<h1>Reportes</h1><p role="alert">No se pudieron cargar los datos. Vuelve a abrir Reportes.</p>';}
}
function drawReports(d){
 const products=new Map(d.products.map(p=>[p.id,p])), sum=(a,f)=>a.reduce((n,x)=>n+(Number(f(x))||0),0), day=x=>x?calDate(new Date(x)):'', date=x=>x?new Date(x).toLocaleString('es-EC'):'—', opts=a=>a.map(x=>`<option>${esc(x)}</option>`).join('');
 let result, offset=0; const size=30;
 $('content').innerHTML=`<h1>Reportes</h1><p>Consulta y exporta la información de tu negocio.</p><div class="panel report-controls"><div class="toolbar"><label>Reporte<select id="rType">${opts(['Ventas','Inventario','Movimientos','Clientes','Proveedores'])}</select></label><label id="rPeriodLabel">Período<select id="rPeriod">${opts(['Hoy','Ayer','Esta semana','Este mes','Personalizado','Todo'])}</select></label><label id="rFromLabel">Desde<input type="date" id="rFrom"></label><label id="rToLabel">Hasta<input type="date" id="rTo"></label><label id="rCatLabel">Categoría<select id="rCat"><option value="">Todas</option>${opts([...new Set(d.products.map(p=>p.category).filter(Boolean))])}</select></label><label id="rStockLabel">Estado<select id="rStock"><option value="">Todos</option>${opts(['Disponible','Stock bajo','Agotado'])}</select></label><label id="rMoveLabel">Tipo<select id="rMove"><option value="">Todos</option>${opts(['Entrada','Salida'])}</select></label><label id="rSearchLabel">Producto<input id="rSearch" placeholder="Nombre o código"></label></div><button class="green" id="rRun">Generar reporte</button></div><div id="rOutput"></div>`;
 function dates(){const t=new Date(),a=new Date(t),b=new Date(t),p=$('rPeriod').value;if(p==='Personalizado')return;if(p==='Todo'){$('rFrom').value='';$('rTo').value='';return}if(p==='Ayer'){a.setDate(a.getDate()-1);b.setDate(b.getDate()-1)}if(p==='Esta semana')a.setDate(a.getDate()-(a.getDay()+6)%7);if(p==='Este mes')a.setDate(1);$('rFrom').value=calDate(a);$('rTo').value=calDate(b)}
 function visibility(){const t=$('rType').value;for(const k of ['Period','From','To'])$('r'+k+'Label').hidden=t==='Inventario';$('rCatLabel').hidden=!['Inventario','Movimientos'].includes(t);$('rStockLabel').hidden=t!=='Inventario';$('rMoveLabel').hidden=t!=='Movimientos';$('rSearchLabel').hidden=t!=='Movimientos';}
 function group(a,key,val){const m=new Map();for(const x of a){const k=key(x);m.set(k,(m.get(k)||0)+(Number(val(x))||0))}return [...m]}
 function generate(){offset=0;const t=$('rType').value,from=$('rFrom').value,to=$('rTo').value,cat=$('rCat').value,within=x=>{const k=day(x);return k&&(!from||k>=from)&&(!to||k<=to)};if(t!=='Inventario'&&from&&to&&from>to){$('rOutput').textContent='Revisa el rango de fechas.';return}const sales=t==='Ventas'||t==='Clientes'?d.sales.filter(s=>within(s.date)):[], cards=[], charts=[];let headers=[],rows=[],note='',salesData=null;const card=(k,v)=>cards.push([k,v]);const chart=(k,v,format=String)=>charts.push({k,v,format});
 if(t==='Ventas'){salesData=reportSalesModel(sales,day);const m=salesData;card('Total vendido',money(m.total));card('Ventas',m.count);card('Unidades vendidas',m.units);card('Promedio por venta',money(m.ticket));chart('Ventas por día',m.days.map(x=>[x.day,x.total]),money);chart('Cinco productos más vendidos',m.top.map(x=>[x.name+' · '+money(x.total),x.units]));headers=['Fecha y hora','Productos','Unidades','Cliente','Total USD'];rows=sales.map(s=>[date(s.date),(s.items||[]).map(x=>x.name+' × '+x.quantity).join('; '),sum(s.items||[],x=>x.quantity),s.clientName||'Sin cliente',Number(s.total)||0]);note=m.note;}

 if(t==='Inventario'){const status=p=>p.stock===0?'Agotado':isLowStock(p)?'Stock bajo':'Disponible',a=d.products.filter(p=>(!cat||p.category===cat)&&(!$('rStock').value||status(p)===$('rStock').value));card('Productos diferentes',a.length);card('Unidades disponibles',sum(a,p=>p.stock));card('Stock bajo',a.filter(p=>status(p)==='Stock bajo').length);card('Agotados',a.filter(p=>status(p)==='Agotado').length);card('Valor a precio de venta',money(sum(a,p=>p.stock*p.price)));chart('Productos por categoría',group(a,p=>p.category||'Sin categoría',()=>1));headers=['Código','Producto','Categoría','Stock','Precio USD','Estado'];rows=a.map(p=>[productCode(p),p.name,p.category,p.stock,p.price,status(p)]);note='Existencias actuales; no representa inventario histórico.';}
 if(t==='Movimientos'){const q=$('rSearch').value.toLowerCase(),a=d.movements.filter(x=>within(x.date)&&(!cat||products.get(x.id)?.category===cat)&&(!$('rMove').value||x.type===$('rMove').value)&&[x.name,x.id,products.get(x.id)?.code,x.barcode].some(v=>String(v??'').toLowerCase().includes(q)));card('Unidades de entrada',sum(a.filter(x=>x.type==='Entrada'),x=>x.qty));card('Unidades de salida',sum(a.filter(x=>x.type==='Salida'),x=>x.qty));chart('Entradas y salidas',group(a,x=>x.type,x=>x.qty));chart('Salidas por motivo',group(a.filter(x=>x.type==='Salida'),x=>x.reason,x=>x.qty));chart('Entradas por motivo',group(a.filter(x=>x.type==='Entrada'),x=>x.reason,x=>x.qty));headers=['Fecha y hora','Código','Producto','Tipo','Cantidad','Motivo'];rows=a.map(x=>[date(x.date),products.get(x.id)?.code||x.id,x.name,x.type,x.qty,x.reason]);}
 if(t==='Clientes'){const a=sales.filter(s=>s.clientId),m=new Map();for(const s of a){const o=m.get(s.clientId)||{name:s.clientName,n:0,total:0,last:''};o.n++;o.total+=Number(s.total)||0;if(s.date>o.last)o.last=s.date;m.set(s.clientId,o)}const clients=d.clients||[];card('Clientes activos',m.size);card('Clientes nuevos',clients.filter(c=>within(c.createdAt)).length);card('Compras asociadas',a.length);card('Ventas asociadas',money(sum(a,s=>s.total)));headers=['Cliente','Compras','Total USD','Última compra del período'];rows=[...m.values()].sort((a,b)=>b.total-a.total).map(x=>[x.name||'Cliente sin nombre',x.n,x.total,date(x.last)]);note='Solo ventas con cliente asociado. Clientes nuevos: registros con fecha de creación disponible.';}
 if(t==='Proveedores'){const a=(d.movements||[]).filter(x=>x.type==='Entrada'&&x.supplierId&&within(x.date)&&!String(x.reason).toLowerCase().includes('devoluci')),m=new Map();for(const x of a){const o=m.get(x.supplierId)||{name:x.supplier,qty:0,total:0,missing:0,last:'',items:new Set()};o.qty+=Number(x.qty)||0;if(x.unitCost==null)o.missing++;else o.total+=x.qty*x.unitCost;o.items.add(x.name);if(x.date>o.last)o.last=x.date;m.set(x.supplierId,o)}const suppliers=new Map((d.suppliers||[]).map(x=>[x.id,x]));card('Proveedores activos',m.size);card('Unidades abastecidas',sum(a,x=>x.qty));card('Costo registrado',money(sum([...m.values()],x=>x.total)));card('Partidas sin costo',sum([...m.values()],x=>x.missing));chart('Unidades por proveedor',[...m.values()].map(x=>[x.name,x.qty]));headers=['Proveedor','Contacto','Productos','Unidades','Costo registrado USD','Partidas sin costo','Último abastecimiento'];rows=[...m].map(([id,x])=>[x.name,suppliers.get(id)?.phone||suppliers.get(id)?.contact||'—',[...x.items].join('; '),x.qty,x.total,x.missing,date(x.last)]);note='Solo entradas asociadas a proveedor, sin devoluciones. El costo excluye partidas sin costo registrado.';}
 result={t,period:t==='Inventario'?'Actual':`${from||'Inicio'} — ${to||'Hoy'}`,cards,charts,headers,rows,note,salesData};draw();}
 function draw(){const {t,period,cards,charts,headers,rows,note}=result;$('rOutput').innerHTML=`<div class="panel"><h2>${esc(t)}</h2><p>${esc(period)} · ${esc(note)}</p><div class="cards">${cards.map(([k,v])=>`<div class="card">${esc(k)}<strong>${esc(v)}</strong></div>`).join('')}</div>${charts.map(({k,v,format})=>`<h3>${esc(k)}</h3><div class="report-chart">${v.length?v.map(([n,x])=>`<div class="report-bar"><span>${esc(n)}</span><div><i style="width:${Math.max(0,x)/Math.max(1,...v.map(z=>z[1]))*100}%"></i></div><strong>${esc(format(x))}</strong></div>`).join(''):'Sin datos'}</div>`).join('')}<div class="toolbar"><button id="rExcel">Descargar Excel</button><button id="rPdf">Descargar PDF</button></div><div class="tablewrap"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.slice(offset,offset+size).map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${headers.length}">Sin registros</td></tr>`}</tbody></table></div><div class="toolbar"><button id="rPrev" ${offset===0?'disabled':''}>Anterior</button><span>${rows.length?offset+1:0}–${Math.min(offset+size,rows.length)} de ${rows.length}</span><button id="rNext" ${offset+size>=rows.length?'disabled':''}>Siguiente</button></div></div>`;$('rPrev').onclick=()=>{offset-=size;draw()};$('rNext').onclick=()=>{offset+=size;draw()};$('rExcel').onclick=()=>reportExcel(result);$('rPdf').onclick=()=>reportPDF(result);}
 $('rType').onchange=()=>{visibility();$('rOutput').innerHTML=''};$('rPeriod').onchange=dates;$('rRun').onclick=generate;dates();visibility();generate();
}
// Exportación XLSX autónoma, sin dependencias externas.
function reportExcel(r){
 if(r.t==='Ventas'&&r.salesData)return reportSalesExcel(r);
 const E=x=>String(x??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const files={}, sheets=[];const col=i=>String.fromCharCode(65+i);
 const cash=x=>typeof x==='string'&&/^\s*\$/.test(x)?Number(x.replace(/[^0-9.-]/g,'')):x;
 function sheet(name,headers,data,formats,subtitle){
  const n=headers.length, last=col(n-1), rows=[], widths=headers.map((h,i)=>Math.min(52,Math.max(15,h.length+3,...data.slice(0,1000).map(row=>String(row[i]??'').length+2))));
  if(['Ventas por día','Cinco productos más vendidos'].includes(name)){widths[0]=Math.max(widths[0],40);widths[1]=Math.max(widths[1],30,Math.ceil(subtitle.length*1.15)-widths[0]);}
  function cell(v,i,j,style){const ref=col(j)+i;return typeof v==='number'&&Number.isFinite(v)?`<c r="${ref}" s="${style}"><v>${v}</v></c>`:`<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${E(v)}</t></is></c>`;}
  rows.push(`<row r="1" ht="30" customHeight="1">${cell('Reporte de '+r.t,1,0,1)}</row>`,`<row r="2" ht="24" customHeight="1">${cell(subtitle,2,0,2)}</row>`,`<row r="4" ht="25" customHeight="1">${headers.map((h,j)=>cell(h,4,j,3)).join('')}</row>`);
  data.forEach((row,i)=>{const k=i+5, height=Math.min(180,Math.max(22,...row.map((v,j)=>Math.ceil(String(v??'').length/Math.max(8,widths[j]-3))*16+6)));rows.push(`<row r="${k}" ht="${height}" customHeight="1">${row.map((v,j)=>cell(v,k,j,(formats(j,v)?6:4)+(i%2))).join('')}</row>`)});
  const id=sheets.push(name);files[`xl/worksheets/sheet${id}.xml`]=decl+`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><autoFilter ref="A4:${last}${Math.max(4,data.length+4)}"/><mergeCells count="2"><mergeCell ref="A1:${last}1"/><mergeCell ref="A2:${last}2"/></mergeCells></worksheet>`;
 }
 const subtitle=($('businessName')?.textContent||'')+' · '+r.period+' · '+new Date().toLocaleString('es-EC');
 function dashboard(){
  const rows=new Map(), merges=[]; const put=(i,j,v,st)=>{if(!rows.has(i))rows.set(i,[]);rows.get(i).push([j,v,st])};
  const span=(i,a,b,v,st)=>{for(let j=a;j<=b;j++)put(i,j,j===a?v:'',st);if(b>a)merges.push(`${col(a)}${i}:${col(b)}${i}`)};
  span(1,0,7,'Reporte de '+r.t,1);span(2,0,7,subtitle,2);
  r.cards.forEach(([k,v],i)=>{const a=(i%4)*2,y=4+Math.floor(i/4)*3;span(y,a,a+1,k,3);span(y+1,a,a+1,cash(v),typeof v==='string'&&/^\s*\$/.test(v)?9:8)});
  let y=4+Math.ceil(r.cards.length/4)*3;
  if(r.note){span(y++,0,7,r.note,2);y++}
  for(const c of r.charts){span(y++,0,7,c.k,3);let values=c.v;
   if(c.k==='Ventas por día'&&values.length>31){const m=new Map();for(const [k,v] of values){const month=k.slice(0,7);m.set(month,(m.get(month)||0)+v)}values=[...m];span(y++,0,7,'Vista agrupada por mes; detalle diario en su hoja.',2)}
   if(values.length>31){values=values.slice(0,31);span(y++,0,7,'Primeros 31 registros; información completa en su hoja.',2)}
   const max=Math.max(1,...values.map(z=>Math.abs(z[1])));if(!values.length)span(y++,0,7,'Sin datos',2);
   for(const [k,v] of values){span(y,0,2,k,4);const n=Math.round(Math.abs(v)/max*20);span(y,3,6,'█'.repeat(n),10);put(y,7,v,/^\s*\$/.test(c.format(v))?6:4);y++}y++;
  }
  const cell=(v,i,j,st)=>typeof v==='number'&&Number.isFinite(v)?`<c r="${col(j)}${i}" s="${st}"><v>${v}</v></c>`:`<c r="${col(j)}${i}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${E(v)}</t></is></c>`;
  sheets.push('Resumen');files['xl/worksheets/sheet1.xml']=decl+`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="24"/><cols><col min="1" max="8" width="18" customWidth="1"/></cols><sheetData>${[...rows].map(([i,c])=>`<row r="${i}" ht="${i===1?38:i===2?30:c.some(z=>z[2]===8||z[2]===9)?42:32}" customHeight="1">${c.map(([j,v,st])=>cell(v,i,j,st)).join('')}</row>`).join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(ref=>`<mergeCell ref="${ref}"/>`).join('')}</mergeCells></worksheet>`;
 }
 dashboard();
 sheet('Detalle',r.headers,r.rows,(j,v)=>/USD/.test(r.headers[j])&&typeof v==='number',subtitle);
 r.charts.forEach((c,i)=>sheet((''+c.k).slice(0,31),['Concepto','Valor'],c.v,(j,v)=>j===1&&typeof v==='number'&&/^\s*\$/.test(c.format(v)),subtitle));
 files['xl/styles.xml']=decl+`<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts><fonts count="5"><font><sz val="11"/><name val="Calibri"/><color rgb="FF172334"/></font><font><b/><sz val="19"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="24"/><name val="Calibri"/><color rgb="FF17365D"/></font><font><sz val="12"/><name val="Calibri"/><color rgb="FF16836B"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEAF2F8"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2D527C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD9E2EC"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="11">${[[0,0,0,0],[0,1,2,0],[0,0,3,0],[0,2,4,0],[0,0,0,1],[0,0,3,1],[164,0,0,1],[164,0,3,1],[0,3,3,0],[164,3,3,0],[0,4,0,0]].map(([num,font,fill,border])=>`<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 files['xl/workbook.xml']=decl+`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${sheets.map((n,i)=>`<sheet name="${E(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`;
 const pkg='http://schemas.openxmlformats.org/package/2006/relationships';files['_rels/.rels']=decl+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
 files['xl/_rels/workbook.xml.rels']=decl+`<Relationships xmlns="${pkg}">${sheets.map((n,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`;
 files['[Content_Types].xml']=decl+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((n,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
 const url=URL.createObjectURL(new Blob([reportZip(files)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=url;a.download='Reporte-'+r.t+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function reportZip(files){const enc=new TextEncoder(),parts=[],central=[];let offset=0,cs=0;const crc=b=>{let c=-1;for(const x of b){c^=x;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xEDB88320:0)}return (c^-1)>>>0};const header=(n)=>{const a=new Uint8Array(n),v=new DataView(a.buffer);return [a,(p,x)=>v.setUint16(p,x,true),(p,x)=>v.setUint32(p,x,true)]};for(const [name,value] of Object.entries(files)){const n=enc.encode(name),b=enc.encode(value),c=crc(b),[h,w,d]=header(30);d(0,0x04034b50);w(4,20);d(14,c);d(18,b.length);d(22,b.length);w(26,n.length);parts.push(h,n,b);const [q,u,z]=header(46);z(0,0x02014b50);u(4,20);u(6,20);z(16,c);z(20,b.length);z(24,b.length);u(28,n.length);z(42,offset);central.push(q,n);cs+=q.length+n.length;offset+=h.length+n.length+b.length}const [end,w,d]=header(22);d(0,0x06054b50);w(8,central.length/2);w(10,central.length/2);d(12,cs);d(16,offset);return new Blob([...parts,...central,end]);}
function reportPDF(r){if(r.t==='Ventas'&&r.salesData)return reportSalesPDF(r);const w=window.open('','_blank');if(!w){alert('Permite ventanas emergentes para imprimir el PDF.');return}w.document.write(`<!doctype html><html lang="es"><meta charset="utf-8"><title>Reporte ${esc(r.t)}</title><style>body{font:12px Arial;color:#172334}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px;text-align:left;overflow-wrap:anywhere}thead{display:table-header-group}tr{break-inside:avoid}@page{size:A4 landscape;margin:12mm}</style><h1>${esc(r.t)}</h1><p>${esc(r.period)} · ${esc($('businessName').textContent)}</p>${r.cards.map(([k,v])=>`<p>${esc(k)}: <b>${esc(v)}</b></p>`).join('')}${r.charts.map(c=>`<h3>${esc(c.k)}</h3>${c.v.map(([k,v])=>`<p>${esc(k)}: ${esc(c.format(v))}</p>`).join('')}`).join('')}<p>${esc(r.note)}</p><table><thead><tr>${r.headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${r.rows.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></html>`);w.document.close();w.focus();w.print()}

// Modelo común de exportación: importes originales de las ventas, sin deducir devoluciones.
function reportSalesModel(sales,day){
 const cents=v=>{const n=Number(v)||0;return Math.sign(n)*Math.round((Math.abs(n)+Number.EPSILON)*100)}, usd=v=>v/100;
 const days=new Map(), products=new Map();let total=0,units=0,missing=0,highest=null,lowest=null;
 for(const s of sales){
  const amount=cents(s.total), k=day(s.date), d=days.get(k)||{day:k,count:0,units:0,cents:0};
  total+=amount;d.count++;d.cents+=amount;
  if(highest===null||amount>highest)highest=amount;
  if(lowest===null||amount<lowest)lowest=amount;
  if(!s.items?.length)missing++;
  for(const item of s.items||[]){
   const qty=Number(item.quantity)||0, key=item.productId||item.name, p=products.get(key)||{name:item.name||'Sin nombre',units:0,cents:0};
   units+=qty;d.units+=qty;p.units+=qty;p.cents+=cents(qty*(Number(item.price)||0));products.set(key,p);
  }
  days.set(k,d);
 }
 const ordered=[...days.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(d=>({...d,total:usd(d.cents),share:total?d.cents/total:0,ticket:usd(d.cents)/d.count}));
 const all=[...products.values()].sort((a,b)=>b.units-a.units||b.cents-a.cents||a.name.localeCompare(b.name)).map(p=>({...p,total:usd(p.cents),avgPrice:p.units?usd(p.cents)/p.units:0,share:units?p.units/units:0}));
 const top=all.slice(0,5), bestDay=ordered.reduce((a,b)=>!a||b.cents>a.cents?b:a,null), bestProduct=all.reduce((a,b)=>!a||b.cents>a.cents?b:a,null);
 // Vista compacta sin eliminar ventas: agrupar por mes o intervalos consecutivos si hay muchos meses.
 let overview=ordered.map(d=>({label:d.day,total:d.total,cents:d.cents}));
 let grouping='Días con ventas';
 if(overview.length>12){
  const months=new Map();for(const d of ordered){const k=d.day.slice(0,7);months.set(k,(months.get(k)||0)+d.cents);}
  overview=[...months].map(([label,cents])=>({label,cents,total:usd(cents)}));grouping='Meses con ventas';
  if(overview.length>12){const step=Math.ceil(overview.length/12), groups=[];for(let i=0;i<overview.length;i+=step){const part=overview.slice(i,i+step),c=part.reduce((a,b)=>a+b.cents,0);groups.push({label:part[0].label+' a '+part.at(-1).label,cents:c,total:usd(c)});}overview=groups;grouping='Intervalos de meses con ventas';}
 }
 return {count:sales.length,total:usd(total),units,ticket:sales.length?usd(total)/sales.length:0,days:ordered,overview,grouping,top,products:all.length,highest:highest===null?null:usd(highest),lowest:lowest===null?null:usd(lowest),bestDay,bestProduct,avgDay:ordered.length?usd(total)/ordered.length:0,unitsPerSale:sales.length?units/sales.length:0,topShare:units?top.reduce((a,p)=>a+p.units,0)/units:0,missing,note:'Importes originales registrados; no descuentan devoluciones. Productos: según detalle de venta. No se calculan costos ni ganancias.'+(missing?' '+missing+' venta(s) sin detalle: unidades y ranking pueden estar incompletos.':'')};
}
function reportSalesMetrics(m){
 return [
 ['Días con ventas',m.days.length,0],['Productos distintos vendidos',m.products,0],
 ['Ticket más alto',m.highest??'—',1],['Ticket más bajo',m.lowest??'—',1],
 ['Mejor día por importe',m.bestDay?m.bestDay.day+' · '+reportSalesMoney(m.bestDay.total):'—',0],
 ['Promedio por día con ventas',m.avgDay,1],
 ['Producto con mayor importe de detalle',m.bestProduct?m.bestProduct.name+' · '+reportSalesMoney(m.bestProduct.total):'—',0],
 ['Unidades por venta',m.unitsPerSale,2],['Participación del Top 5 en unidades',m.topShare,3]
 ];
}
function reportSalesMoney(n){return new Intl.NumberFormat('es-EC',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}).format(n);}
function reportSalesPercent(n){return new Intl.NumberFormat('es-EC',{style:'percent',maximumFractionDigits:1}).format(n);}
function reportSalesExcel(r){
 const m=r.salesData, E=x=>String(x??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const D='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships',cns='http://schemas.openxmlformats.org/drawingml/2006/chart',ans='http://schemas.openxmlformats.org/drawingml/2006/main',dns='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
 const files={},names=['Resumen','Detalle','Ventas por día','Cinco productos más vendidos'],col=i=>String.fromCharCode(65+i), subtitle=($('businessName')?.textContent||'')+' · Período: '+r.period+' · Generado: '+new Date().toLocaleString('es-EC');
 // Styles: regular, heading, subtitle, section, striped rows, money, decimals, percentage, KPI.
 const S={normal:0,title:1,sub:2,section:3,head:4,body:5,alt:6,usd:7,usdAlt:8,num:9,numAlt:10,pct:11,pctAlt:12,kpi:13,kpiUsd:14,total:15,totalUsd:16,totalPct:17,metric:18};
 const cell=(i,j,v,st)=>typeof v==='number'&&Number.isFinite(v)?`<c r="${col(j)}${i}" s="${st}"><v>${v}</v></c>`:`<c r="${col(j)}${i}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${E(v)}</t></is></c>`;
 function build(id,widths,setup,opts={}){
  const rows=new Map(),merges=[],height=new Map(),put=(i,j,v,st=S.body)=>{if(!rows.has(i))rows.set(i,new Map());rows.get(i).set(j,cell(i,j,v,st));},span=(i,a,b,v,st)=>{for(let j=a;j<=b;j++)put(i,j,j===a?v:'',st);if(b>a)merges.push(`${col(a)}${i}:${col(b)}${i}`);},h=(i,v)=>height.set(i,v);
  setup({put,span,h});
  const rowxml=[...rows].sort((a,b)=>a[0]-b[0]).map(([i,c])=>`<row r="${i}" ht="${height.get(i)||22}" customHeight="1">${[...c].sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('')}</row>`).join('');
  files[`xl/worksheets/sheet${id}.xml`]=D+`<worksheet xmlns="${ns}" xmlns:r="${rel}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"${id===1?' zoomScale="80"':''}>${opts.filter?'<pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/>':''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="22"/><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rowxml}</sheetData>${opts.filter?`<autoFilter ref="${opts.filter}"/>`:''}${merges.length?`<mergeCells count="${merges.length}">${merges.map(ref=>`<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`:''}<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape"/>${opts.drawing?'<drawing r:id="rId1"/>':''}</worksheet>`;
 }
 const rowStyle=(format,i)=>({usd:S.usd,num:S.num,pct:S.pct,text:S.body}[format]??S.body)+(i%2);
 build(1,Array(16).fill(10.5),({put,span,h})=>{
  span(1,0,15,'REPORTE DE VENTAS',S.title);h(1,35);span(2,0,15,subtitle,S.sub);h(2,30);
  [['Total vendido',m.total,1],['Transacciones',m.count,0],['Unidades vendidas',m.units,0],['Ticket promedio',m.ticket,1]].forEach(([k,v,c],i)=>{span(4,i*4,i*4+3,k,S.head);span(5,i*4,i*4+3,v,c?S.kpiUsd:S.kpi);});h(5,42);
  span(7,0,7,'VENTAS POR PERÍODO · '+m.grouping,S.section);span(7,8,15,'CINCO PRODUCTOS MÁS VENDIDOS',S.section);
  span(8,0,3,'Fecha / intervalo',S.head);span(8,4,5,'Total USD',S.head);span(8,6,7,'% del total',S.head);
  span(8,8,11,'Producto',S.head);span(8,12,13,'Unidades',S.head);span(8,14,15,'Importe USD',S.head);
  m.overview.forEach((d,i)=>{span(i+9,0,3,d.label,rowStyle('text',i));span(i+9,4,5,d.total,rowStyle('usd',i));span(i+9,6,7,m.total?d.total/m.total:0,rowStyle('pct',i));});
  m.top.forEach((p,i)=>{span(i+9,8,11,p.name,rowStyle('text',i));span(i+9,12,13,p.units,rowStyle('text',i));span(i+9,14,15,p.total,rowStyle('usd',i));h(i+9,Math.max(24,Math.min(70,Math.ceil(p.name.length/37)*15+8)));});
  if(!m.overview.length)span(9,0,7,'Sin ventas en el período',S.sub);
  if(!m.top.length)span(9,8,15,'Sin detalle de productos',S.sub);
  span(21,0,3,'TOTAL REGISTRADO',S.total);span(21,4,5,m.total,S.totalUsd);span(21,6,7,m.total?1:0,S.totalPct);
  span(21,8,11,'TOTAL TOP 5',S.total);span(21,12,13,m.top.reduce((a,p)=>a+p.units,0),S.total);span(21,14,15,m.top.reduce((a,p)=>a+p.total,0),S.totalUsd);
  span(40,0,15,'MÉTRICAS Y ANÁLISIS DE VENTAS',S.section);
  reportSalesMetrics(m).forEach(([k,v,f],i)=>{span(41+i,0,7,k,S.metric);span(41+i,8,15,v, rowStyle(['text','usd','num','pct'][f],i));h(41+i,30);});
  span(51,0,15,m.note,S.sub);h(51,42);
  if(!m.overview.length)span(25,0,15,'No hay datos para graficar.',S.sub);
 },{drawing:!!m.overview.length});
 function table(id,headers,rows,widths,formats,foot,summary){
  build(id,widths,({put,span,h})=>{
   const max=headers.length-1;span(1,0,max,names[id-1].toUpperCase(),S.title);h(1,35);span(2,0,max,subtitle,S.sub);h(2,32);span(3,0,max,summary,S.sub);h(3,30);
   headers.forEach((v,j)=>put(4,j,v,S.head));h(4,32);
   rows.forEach((row,i)=>{const k=i+5;row.forEach((v,j)=>put(k,j,v,rowStyle(formats[j],i)));h(k,Math.min(350,Math.max(23,...row.map((v,j)=>Math.ceil(String(v??'').length/Math.max(8,widths[j]-3))*15+8))));});
   if(!rows.length)span(5,0,max,'Sin registros',S.sub);
   if(foot){const i=5+Math.max(rows.length,1);foot.forEach((v,j)=>put(i,j,v,formats[j]==='usd'?S.totalUsd:formats[j]==='pct'?S.totalPct:S.total));h(i,30);}
  },{filter:`A4:${col(headers.length-1)}${Math.max(4,rows.length+4)}`});
 }
 table(2,r.headers,r.rows,[24,62,12,32,19],['text','text','text','text','usd'],['TOTAL','',m.units,'',m.total],m.count+' transacciones · importes originales');
 table(3,['Fecha','Transacciones','Unidades','Total USD','% del total','Ticket promedio USD'],m.days.map(d=>[d.day,d.count,d.units,d.total,d.share,d.ticket]),[19,18,16,21,17,24],['text','text','text','usd','pct','usd'],['TOTAL',m.count,m.units,m.total,m.total?1:0,m.ticket],m.days.length+' días con ventas · todos los días registrados');
 table(4,['Ranking','Producto','Unidades','Importe USD','Precio medio USD','% de unidades'],m.top.map((p,i)=>[i+1,p.name,p.units,p.total,p.avgPrice,p.share]),[12,43,14,20,22,21],['text','text','text','usd','usd','pct'],['TOTAL TOP 5','',m.top.reduce((a,p)=>a+p.units,0),m.top.reduce((a,p)=>a+p.total,0),'',m.topShare],'Orden por unidades · precio medio ponderado del detalle');
 const chartDefs=[];
 if(m.overview.length)chartDefs.push({title:'Importe de ventas (USD)',items:m.overview.map(d=>[d.label,d.total]),labels:'A',values:'E',direction:'col',start:0,end:8,fmt:'"$"#,##0.00'});
 if(m.top.length)chartDefs.push({title:'Unidades por producto',items:m.top.map(p=>[p.name,p.units]),labels:'I',values:'M',direction:'bar',start:8,end:16,fmt:'0'});
 if(chartDefs.length){
  const title=t=>`<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="es-EC" sz="1250"/><a:t>${E(t)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
  chartDefs.forEach((ch,i)=>{
   const n=ch.items.length, axis=100+i*2,cat=axis+1,catPos=ch.direction==='bar'?'l':'b',valPos=ch.direction==='bar'?'b':'l';
   files[`xl/charts/chart${i+1}.xml`]=D+`<c:chartSpace xmlns:c="${cns}" xmlns:a="${ans}" xmlns:r="${rel}"><c:lang val="es-EC"/><c:chart>${title(ch.title)}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/><c:barChart><c:barDir val="${ch.direction}"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${E(ch.title)}</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="159D91"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr><c:cat><c:strRef><c:f>Resumen!$${ch.labels}$9:$${ch.labels}$${8+n}</c:f><c:strCache><c:ptCount val="${n}"/>${ch.items.map(([t],j)=>`<c:pt idx="${j}"><c:v>${E(t)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat><c:val><c:numRef><c:f>Resumen!$${ch.values}$9:$${ch.values}$${8+n}</c:f><c:numCache><c:formatCode>${E(ch.fmt)}</c:formatCode><c:ptCount val="${n}"/>${ch.items.map(([,v],j)=>`<c:pt idx="${j}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:val></c:ser><c:gapWidth val="70"/><c:axId val="${cat}"/><c:axId val="${axis}"/></c:barChart><c:catAx><c:axId val="${cat}"/><c:scaling><c:orientation val="${ch.direction==='bar'?'maxMin':'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${catPos}"/><c:tickLblPos val="nextTo"/><c:crossAx val="${axis}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx><c:valAx><c:axId val="${axis}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${valPos}"/><c:majorGridlines/><c:numFmt formatCode="${E(ch.fmt)}" sourceLinked="0"/><c:tickLblPos val="nextTo"/><c:crossAx val="${cat}"/><c:crosses val="${ch.direction==='bar'?'max':'autoZero'}"/><c:crossBetween val="between"/></c:valAx></c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
  });
  const anchor=(c,i)=>`<xdr:twoCellAnchor><xdr:from><xdr:col>${c.start}</xdr:col><xdr:colOff>30000</xdr:colOff><xdr:row>22</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${c.end}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>38</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i+2}" name="Gráfico ${i+1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${cns}"><c:chart xmlns:c="${cns}" xmlns:r="${rel}" r:id="rId${i+1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
  files['xl/drawings/drawing1.xml']=D+`<xdr:wsDr xmlns:xdr="${dns}" xmlns:a="${ans}">${chartDefs.map(anchor).join('')}</xdr:wsDr>`;
  files['xl/drawings/_rels/drawing1.xml.rels']=D+`<Relationships xmlns="${pkg}">${chartDefs.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/chart" Target="../charts/chart${i+1}.xml"/>`).join('')}</Relationships>`;
  files['xl/worksheets/_rels/sheet1.xml.rels']=D+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`;
 }
 const font=(color,size,bold=false)=>`<font>${bold?'<b/>':''}<sz val="${size}"/><name val="Calibri"/><color rgb="FF${color}"/></font>`;
 const fill=c=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
 const styles=[[0,0,0,0],[0,1,2,0],[0,0,3,0],[0,2,2,0],[0,2,4,0],[0,0,0,1],[0,0,3,1],[164,0,0,1],[164,0,3,1],[2,0,0,1],[2,0,3,1],[165,0,0,1],[165,0,3,1],[0,3,3,0],[164,3,3,0],[0,4,5,1],[164,4,5,1],[165,4,5,1],[0,4,3,1]];
 files['xl/styles.xml']=D+`<styleSheet xmlns="${ns}"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="5">${font('172334',11)}${font('FFFFFF',21,true)}${font('FFFFFF',11,true)}${font('193653',25,true)}${font('193653',11,true)}</fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('193653')}${fill('EAF0F5')}${fill('246278')}${fill('D8EBE9')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD9E2EC"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${styles.length}">${styles.map(([num,font,fill,border],i)=>`<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"${[4,13,14].includes(i)?' horizontal="center"':''} wrapText="1"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 files['xl/workbook.xml']=D+`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${names.map((n,i)=>`<sheet name="${E(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`;
 files['_rels/.rels']=D+`<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
 files['xl/_rels/workbook.xml.rels']=D+`<Relationships xmlns="${pkg}">${names.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId5" Type="${rel}/styles" Target="styles.xml"/></Relationships>`;
 const base='application/vnd.openxmlformats-officedocument.';
 files['[Content_Types].xml']=D+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${base}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${base}spreadsheetml.styles+xml"/>${names.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${base}spreadsheetml.worksheet+xml"/>`).join('')}${chartDefs.length?`<Override PartName="/xl/drawings/drawing1.xml" ContentType="${base}drawing+xml"/>`+chartDefs.map((_,i)=>`<Override PartName="/xl/charts/chart${i+1}.xml" ContentType="${base}drawingml.chart+xml"/>`).join(''):''}</Types>`;
 const blob=reportZip(files),url=URL.createObjectURL(new Blob([blob],{type:base+'spreadsheetml.sheet'})),a=document.createElement('a');a.href=url;a.download='Reporte-Ventas.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function reportSalesPDF(r){
 const w=window.open('','_blank');if(!w){alert('Permite ventanas emergentes para imprimir el PDF.');return}
 const m=r.salesData,e=esc,money=reportSalesMoney,pct=reportSalesPercent,dec=n=>new Intl.NumberFormat('es-EC',{maximumFractionDigits:2}).format(n);
 const table=(head,rows,foot=[])=>`<table><thead><tr>${head.map(x=>`<th>${e(x)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(row=>`<tr>${row.map(x=>`<td>${e(x)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${head.length}">Sin registros</td></tr>`}</tbody>${foot.length?`<tfoot><tr>${foot.map(x=>`<td>${e(x)}</td>`).join('')}</tr></tfoot>`:''}</table>`;
 const bars=(values,formatter)=>{const max=Math.max(1,...values.map(x=>Math.abs(x[1])));return values.length?values.map(([k,v,extra])=>`<div class="barrow"><span>${e(k)}</span><div class="track"><i style="width:${Math.abs(v)/max*100}%"></i></div><b>${e(formatter(v))}</b>${extra==null?'':`<small>${e(extra)}</small>`}</div>`).join(''):'<p>Sin registros</p>'};
 const metrics=reportSalesMetrics(m).map(([k,v,f])=>`<div class="metric"><span>${e(k)}</span><b>${e(typeof v==='number'?(f===1?money(v):f===2?dec(v):f===3?pct(v):v):v)}</b></div>`).join('');
 const business=$('businessName')?.textContent||'', subtitle=e(business)+' · Período: '+e(r.period)+' · Generado: '+e(new Date().toLocaleString('es-EC'));
 w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Reporte de ventas</title><style>
 @page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#172334;margin:0;background:white}h1{font-size:22px;margin:0;background:#193653;color:white;padding:12px 16px}h2{font-size:15px;margin:0;background:#193653;color:white;padding:7px 10px}h3{font-size:12px;margin:0 0 7px}.sub{background:#eaf0f5;padding:7px 12px;margin:0 0 12px;font-size:11px}.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin:0 0 12px}.card{background:#eaf0f5;border-top:3px solid #159d91;padding:9px 12px}.card b{display:block;font-size:23px;color:#193653;margin-top:4px}.columns{display:grid;grid-template-columns:1fr 1fr;gap:13px;margin-bottom:12px}.chart{border:1px solid #d5e0e8;min-width:0;padding:8px}.barrow{display:grid;grid-template-columns:minmax(86px,1.25fr) minmax(45px,1fr) 77px 76px;align-items:center;gap:6px;min-height:18px;padding:2px 0;border-bottom:1px solid #eef2f5}.barrow span{overflow-wrap:anywhere}.barrow b,.barrow small{text-align:right;min-width:0;overflow-wrap:anywhere}.track{height:10px;background:#eaf0f5}.track i{display:block;height:100%;background:#159d91}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#dae3eb;border:1px solid #dae3eb}.metric{padding:6px 8px;background:#f5f8fa;overflow-wrap:anywhere}.metric b{display:block;margin-top:3px;color:#193653}.note{font-size:10px;color:#45566a;margin:9px 0 0}.section{break-before:page}.section h2{margin-bottom:9px}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:11px}th,td{padding:6px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere;border-bottom:1px solid #d5dfe6}th{background:#246278;color:white}tbody tr:nth-child(even){background:#eaf0f5}tfoot{display:table-row-group;background:#d8ebe9;font-weight:bold}thead{display:table-header-group}tr{break-inside:avoid}h2,h3{break-after:avoid}.summary{break-inside:avoid}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}
 </style></head><body><main><section class="summary"><h1>REPORTE DE VENTAS</h1><p class="sub">${subtitle}</p><div class="cards">${[['Total vendido',money(m.total)],['Transacciones',m.count],['Unidades vendidas',m.units],['Ticket promedio',money(m.ticket)]].map(([k,v])=>`<div class="card">${e(k)}<b>${e(v)}</b></div>`).join('')}</div>
 <div class="columns"><div><h2>Ventas por período</h2><div class="chart"><h3>${e(m.grouping)} · importe y participación</h3>${bars(m.overview.map(d=>[d.label,d.total,pct(m.total?d.total/m.total:0)]),money)}</div></div><div><h2>Cinco productos más vendidos</h2><div class="chart"><h3>Unidades · importe del detalle (USD)</h3>${bars(m.top.map(p=>[p.name,p.units,money(p.total)]),dec)}</div></div></div>
 <h2>Métricas y análisis de ventas</h2><div class="metrics">${metrics}</div><p class="note">${e(m.note)}</p></section>
 <section class="section"><h2>Detalle · ${m.count} transacciones</h2>${table(r.headers,r.rows.map(row=>row.map((v,i)=>i===4?money(v):v)),['TOTAL','',m.units,'',money(m.total)])}</section>
 <section class="section"><h2>Ventas por día · ${m.days.length} días con ventas</h2>${table(['Fecha','Transacciones','Unidades','Total USD','% del total','Ticket promedio USD'],m.days.map(d=>[d.day,d.count,d.units,money(d.total),pct(d.share),money(d.ticket)]),['TOTAL',m.count,m.units,money(m.total),pct(m.total?1:0),money(m.ticket)])}</section>
 <section class="section"><h2>Cinco productos más vendidos</h2>${table(['Ranking','Producto','Unidades','Importe USD','Precio medio USD','% de unidades'],m.top.map((p,i)=>[i+1,p.name,p.units,money(p.total),money(p.avgPrice),pct(p.share)]),['TOTAL TOP 5','',m.top.reduce((a,p)=>a+p.units,0),money(m.top.reduce((a,p)=>a+p.total,0)),'',pct(m.topShare)])}<p class="note">Ranking por unidades. Precio medio ponderado a partir de los precios registrados en cada partida. ${e(m.note)}</p></section></main></body></html>`);
 w.document.close();w.focus();w.print();
}
