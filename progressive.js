// Incremental DOM rendering; the demo snapshot remains local and complete.
function inventoryProgressive(host,target,rows,step,renderRow,columns=0,root=null){
 host._progressiveCleanup?.();
 let shown=0,observer=null;
 const footer=document.createElement('div');footer.className='progressive-footer';
 const status=document.createElement('small');status.setAttribute('role','status');
 const more=document.createElement('button');more.type='button';more.textContent='Cargar más';footer.append(status,more);host.append(footer);
 function append(){if(!host.isConnected||!footer.isConnected)return;const end=Math.min(shown+step,rows.length);target.insertAdjacentHTML('beforeend',rows.slice(shown,end).map(renderRow).join(''));shown=end;status.textContent=`Mostrando ${shown} de ${rows.length}`;more.hidden=shown>=rows.length;if(more.hidden)observer?.disconnect();}
 if(!rows.length)target.innerHTML=columns?`<tr><td colspan="${columns}">No hay coincidencias.</td></tr>`:'<p>Sin coincidencias.</p>';
 more.onclick=append;append();
 if(shown<rows.length&&'IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(!footer.isConnected){observer.disconnect();return;}if(entries.some(e=>e.isIntersecting))append();},{root,rootMargin:'0px 0px 100px 0px'});observer.observe(footer);}
 const cleanup=()=>{observer?.disconnect();watch.disconnect();};const watch=new MutationObserver(()=>{if(!footer.isConnected)cleanup();});watch.observe(document.body,{childList:true,subtree:true});host._progressiveCleanup=cleanup;
}
