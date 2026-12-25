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
   const cards=data.posts.map(item=>{
     const a=document.createElement('a');
     a.className='article-card';a.href=(item.builtin?'/':'/mag/')+encodeURIComponent(item.id);
     const body=document.createElement('div');body.className='card-body';
     const tag=document.createElement('span');tag.className='card-tag';tag.textContent=item.category+' ←';
     const title=document.createElement('h2');title.style.fontSize='22px';title.textContent=item.title;
     const summary=document.createElement('p');summary.textContent=item.summary;
     body.append(tag,title,summary);a.append(body);return a;
   });
   grid.replaceChildren(...cards);
 }).catch(()=>{});
})();