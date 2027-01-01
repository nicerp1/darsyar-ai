(()=>{
 const page=document.currentScript.dataset.page;
 const endpoint='/api/admin-students?manageSite=';
 fetch(endpoint+'hit',{method:'POST',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({page}),keepalive:true}).catch(()=>{});
 if(!['site:articles','site:index'].includes(page))return;
 fetch(endpoint+'public').then(r=>r.ok?r.json():null).then(data=>{
   if(!data)return;
   if(page==='site:index'){
     if(data.headline)document.querySelector('h1').textContent=data.headline;
     if(data.note)document.querySelector('.hero-note').textContent=data.note;
     return;
   }
   const grid=document.querySelector('main .card-grid');
   if(!grid)return;
   // The static grid already carries thumbnails for the newest articles,
   // which the feed API does not return. Keep those cards, and reuse each
   // listed card's thumbnail when rebuilding it — otherwise the feed
   // silently drops every thumbnail card seconds after load.
   const existing=Array.prototype.slice.call(grid.querySelectorAll('.article-card'));
   const byHref={};
   existing.forEach(function(c){byHref[c.getAttribute('href')]=c;});
   const seen={};
   const cards=data.posts.map(item=>{
     const href=(item.builtin?'/':'/mag/')+encodeURIComponent(item.id);
     seen[href]=true;
     const a=document.createElement('a');
     a.className='article-card';a.href=href;
     const old=byHref[href];
     if(old){const media=old.querySelector('.card-media');if(media)a.append(media.cloneNode(true));}
     const body=document.createElement('div');body.className='card-body';
     const tag=document.createElement('span');tag.className='card-tag';tag.textContent=item.category+' ←';
     const title=document.createElement('h2');title.style.fontSize='22px';title.textContent=item.title;
     const summary=document.createElement('p');summary.textContent=item.summary;
     body.append(tag,title,summary);a.append(body);return a;
   });
   const kept=existing.filter(function(c){return !seen[c.getAttribute('href')];});
   grid.replaceChildren(...kept,...cards);
 }).catch(()=>{});
})();