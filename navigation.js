function navIcon(name) {
 const paths={Facturación:'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h8',Dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',Calendario:'M3 5h18v16H3z M7 2v6 M17 2v6 M3 11h18',Productos:'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 5 9-5 M12 12v9',Movimientos:'M3 7h18l-4-4 M21 17H3l4 4',Clientes:'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 14a4 4 0 0 1 5 4v3',Proveedores:'M2 5h13v13H2z M15 9h4l3 4v5h-7 M5 18a2 2 0 1 0 4 0 M16 18a2 2 0 1 0 4 0',Reportes:'M4 3h16v18H4z M8 16v-4 M12 16V8 M16 16v-6',Configuración:'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6',Ventas:'M2 3h3l3 13h12l2-9H6 M9 21h1 M19 21h1',Historial:'M3 12a9 9 0 1 0 3-7 M3 3v6h6 M12 7v6l4 2',Devoluciones:'M9 4L3 10l6 6 M3 10h12a6 6 0 0 1 0 12'};
 return `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||'M4 4h16v16H4z M8 12h8'}"/></svg>`;
}
(()=>{
 const aside=document.querySelector('#inventory > aside'), toggle=document.getElementById('menuToggle'), content=document.getElementById('content'), dock=document.getElementById('horizontalDock'), range=document.getElementById('horizontalRange'), top=document.getElementById('backTop');
 let active=null, frame=0;
 const mobile=matchMedia('(max-width:700px)'), nav=document.getElementById('nav');
 let lastPage=null;
 function revealActive(){
  const selected=nav.querySelector('button.active');
  if(!mobile.matches){lastPage=null;return;}
  if(!selected||!aside.clientWidth)return;
  const page=selected.dataset.page;
  if(page===lastPage)return;
  lastPage=page;
  const a=aside.getBoundingClientRect(), b=selected.getBoundingClientRect();
  if(b.left<a.left+8||b.right>a.right-8){
   aside.scrollTo({left:aside.scrollLeft+b.left-a.left-(a.width-b.width)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
 }
 new MutationObserver(()=>requestAnimationFrame(revealActive)).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 mobile.addEventListener('change',()=>{lastPage=null;requestAnimationFrame(revealActive);});
 new ResizeObserver(revealActive).observe(aside);

 toggle.addEventListener('click',()=>{const open=aside.classList.toggle('menu-open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Contraer menú':'Expandir menú');schedule();});
 document.addEventListener('pointerdown',e=>{if(!aside.contains(e.target)){aside.classList.remove('menu-open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Expandir menú');}});
 function update(){frame=0;const candidates=[...content.querySelectorAll('.tablewrap')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<innerHeight-20&&el.scrollWidth>el.clientWidth+1;});active=candidates.sort((a,b)=>Math.abs(a.getBoundingClientRect().top)-Math.abs(b.getBoundingClientRect().top))[0]||null;dock.hidden=!active;if(active){const r=active.getBoundingClientRect();dock.style.left=`${Math.max(0,r.left)}px`;dock.style.width=`${Math.min(r.width,innerWidth-r.left)}px`;document.getElementById('horizontalSpacer').style.width=`${active.scrollWidth}px`;if(Math.abs(range.scrollLeft-active.scrollLeft)>1)range.scrollLeft=active.scrollLeft;}top.hidden=window.scrollY<300;}
 function schedule(){if(!frame)frame=requestAnimationFrame(update);}
 range.addEventListener('scroll',()=>{if(active&&Math.abs(active.scrollLeft-range.scrollLeft)>1)active.scrollLeft=range.scrollLeft;});
 top.addEventListener('click',()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
 document.addEventListener('scroll',schedule,true);window.addEventListener('resize',schedule);aside.addEventListener('transitionend',schedule);new MutationObserver(schedule).observe(content,{childList:true,subtree:true});new ResizeObserver(schedule).observe(content);schedule();
})();
