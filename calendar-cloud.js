// Calendario en Supabase: tablas eventos y colores_calendario.
const calCache=[{events:[],colorLegend:{},loaded:false},{events:[],colorLegend:{},loaded:false}];
const cal=()=>calCache[current];
let calBusy=false;
const calRow=(negocio,e)=>({negocio_id:negocio,titulo:e.title,descripcion:e.description||null,fecha:e.date,hora:e.time||null,color:calColor(e),completado:!!e.done,estado_pago:e.payment==='paid'?'pagado':e.payment==='unpaid'?'no_pagado':null});
async function calFetch(table,negocio){
 const rows=[];for(let offset=0;;offset+=500){const {data,error}=await supabaseClient.from(table).select('*').eq('negocio_id',negocio).order('id').range(offset,offset+499);if(error)throw error;rows.push(...data);if(data.length<500)return rows;}
}
// Consulta los datos y vuelve a dibujar solo si algo cambió.
async function calendarRefresh(){
 const index=current, negocio=businessIds[index];
 if(!negocio||!['Calendario','Dashboard'].includes(page))return;
 try{
  const [events,colors]=await Promise.all([calFetch('eventos',negocio),calFetch('colores_calendario',negocio)]);
  const next={events:events.map(e=>({id:e.id,title:e.titulo,description:e.descripcion||'',date:e.fecha,time:(e.hora||'').slice(0,5),color:e.color,done:e.completado,payment:e.estado_pago==='pagado'?'paid':e.estado_pago==='no_pagado'?'unpaid':null})),colorLegend:Object.fromEntries(colors.map(c=>[c.color.toLowerCase(),c.titulo])),loaded:true};
  const changed=JSON.stringify(next)!==JSON.stringify(calCache[index]);
  calCache[index]=next;
  if(!changed||current!==index||$('modal').open)return;
  if(page==='Calendario')calendarPage();
  else if($('dashEvents'))$('dashEvents').innerHTML=calendarUpcoming();
 }catch(e){console.error(e);const status=$('calStatusMsg');if(status)status.textContent='No se pudo consultar el calendario. Revisa la conexión.';}
}
// Ejecuta una escritura y confirma que Supabase la aceptó.
async function calWrite(action){
 if(calBusy)return false;calBusy=true;
 try{await action(businessIds[current]);return true;}
 catch(e){console.error(e);alert('No se pudo guardar en el calendario: '+e.message);return false;}
 finally{calBusy=false;await calendarRefresh();}
}
const calCheck=({data,error})=>{if(error)throw error;if(!data?.length)throw Error('No se confirmó el cambio.');};
function calendarChange(next){
 const old=cal().events;
 return calWrite(async negocio=>{
  for(const e of next){const prev=old.find(x=>x.id===e.id);
   if(!prev)calCheck(await supabaseClient.from('eventos').insert({...calRow(negocio,e),usuario_id:window.inventoryProfile.userId}).select('id'));
   else if(JSON.stringify(calRow(negocio,prev))!==JSON.stringify(calRow(negocio,e)))calCheck(await supabaseClient.from('eventos').update(calRow(negocio,e)).eq('negocio_id',negocio).eq('id',e.id).select('id'));
  }
  for(const e of old)if(!next.some(x=>x.id===e.id))calCheck(await supabaseClient.from('eventos').delete().eq('negocio_id',negocio).eq('id',e.id).select('id'));
 });
}
function calLegendSave(next){
 const old=cal().colorLegend;
 return calWrite(async negocio=>{
  for(const [color,titulo] of Object.entries(next))if(old[color]!==titulo)calCheck(await supabaseClient.from('colores_calendario').upsert({negocio_id:negocio,color,titulo},{onConflict:'negocio_id,color'}).select('id'));
  for(const color of Object.keys(old))if(!(color in next))calCheck(await supabaseClient.from('colores_calendario').delete().eq('negocio_id',negocio).eq('color',color).select('id'));
 });
}
// Eventos antiguos guardados solo en este navegador.
function calendarLocalNotice(){
 const d=db(), count=(d.events||[]).length+Object.keys(d.colorLegend||{}).length;
 return count?`<div class="panel"><p>Este dispositivo tiene <strong>${(d.events||[]).length} evento(s)</strong> guardados solo en el navegador (${esc($('businessName').textContent)}).</p><button type="button" class="green" id="calUpload">Subirlos a Supabase</button></div>`:'';
}
async function calendarUpload(){
 const d=db(), button=$('calUpload');button.disabled=true;
 const ok=await calWrite(async negocio=>{
  const existing=await calFetch('eventos',negocio), colors=await calFetch('colores_calendario',negocio);
  for(const [color,titulo] of Object.entries(d.colorLegend||{}))if(!colors.some(c=>c.color.toLowerCase()===color))calCheck(await supabaseClient.from('colores_calendario').insert({negocio_id:negocio,color,titulo}).select('id'));
  // Cada evento subido se retira del navegador; así un reintento no duplica.
  for(const e of [...(d.events||[])]){
   if(!existing.some(x=>x.titulo===e.title&&x.fecha===e.date&&(x.hora||'').slice(0,5)===(e.time||'')))calCheck(await supabaseClient.from('eventos').insert({...calRow(negocio,e),usuario_id:window.inventoryProfile.userId}).select('id'));
   d.events=d.events.filter(x=>x!==e);save();
  }
  delete d.colorLegend;save();
 });
 if(ok)alert('Listo: los eventos ya están en Supabase.');
 if(page==='Calendario')calendarPage();
}
setInterval(()=>{if(!document.hidden)calendarRefresh()},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)calendarRefresh()});
