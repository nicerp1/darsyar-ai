window.Showcase=(()=>{
    const endpoint='/api/admin-students?showcase=1';
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const url=(item,part='asset',admin=false)=>endpoint+'&id='+encodeURIComponent(item.id)+'&part='+part+'&v='+encodeURIComponent(item.revision)+(admin?'&manage=1':'');
    const fa=n=>n.toLocaleString('fa-IR');
    const rail=document.createElement('section');
    rail.className='rv-feed';
    rail.setAttribute('aria-label','تازه‌های روند');
    const banner=document.createElement('div');
    banner.className='rv-banner';
    banner.setAttribute('aria-live','polite');
    let rootNode,slide=0, stories=[], banners=[], loaded=0, busy=false, view, dialog, index, owner;
    function gestures(node,next){
        let start;
        node.addEventListener('touchstart',e=>start=e.touches[0],{passive:true});
        node.addEventListener('touchend',e=>{
            if(!start) return;
            const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;
            if(Math.abs(x)>55 && Math.abs(x)>Math.abs(y)*1.6) next(x>0?1:-1);
            start=null;
        });
    }
    const coupon=i=>i.code?'<button type="button" class="rv-code" title="کپی کد تخفیف">کپی کد <bdi>'+esc(i.code)+'</bdi></button>':'';
    function bindCode(node,item){
        const button=node.querySelector('.rv-code');
        if(!button) return;
        button.onclick=async()=>{
            try { await navigator.clipboard.writeText(item.code); }
            catch {
                const input=document.createElement('textarea');
                input.value=item.code; node.append(input); input.select();
                const ok=document.execCommand('copy'); input.remove();
                if(!ok){button.textContent=item.code;button.style.userSelect='text';return;}
            }
            button.textContent='کپی شد ✓';
            setTimeout(()=>{button.textContent='کپی کد '+item.code;},1600);
        };
    }
    function arrows(n,total){
        return total<2?'':'<div class="rv-arrows"><button type="button" aria-label="قبلی">›</button><span>'+fa(n+1)+' از '+fa(total)+'</span><button type="button" aria-label="بعدی">‹</button></div>';
    }
    function bindArrows(node,go){
        node.querySelectorAll('.rv-arrows button').forEach((btn,i)=>btn.onclick=()=>go(i?1:-1));
    }
    function picture(item){
        return '<img decoding="async" loading="lazy" src="'+url(item)+'" alt="">';
    }
    function showSlide(step=0){
        if(!banners.length)return;
        slide=(slide+step+banners.length)%banners.length;
        const item=banners[slide],box=banner;
        box.classList.toggle('rv-artwork',!!item.artwork);
        box.innerHTML=item.artwork ? picture(item)+coupon(item)+arrows(slide,banners.length) : picture(item)+'<div class="rv-copy"><strong>'+esc(item.title)+'</strong><p>'+esc(item.caption)+'</p>'+coupon(item)+'</div>'+arrows(slide,banners.length);
        bindArrows(box,showSlide); bindCode(box,item);
        if(item.artwork) box.querySelector('img').alt=item.title;
        box.querySelector('img').onerror=e=>{e.target.hidden=true;if(item.artwork)box.prepend(document.createTextNode(item.title));};
    }
    function showStory(n){
        if(n<0||n>=stories.length) return dialog?.close();
        index=n;
        if(!dialog){
            dialog=document.createElement('dialog');
            dialog.className='rv-viewer';
            dialog.dir='rtl';
            dialog.setAttribute('aria-label','استوری روند');
            document.body.append(dialog);
            dialog.onclose=()=>dialog.replaceChildren();
            dialog.onkeydown=e=>{
                if(e.key==='ArrowLeft'||e.key==='ArrowRight') showStory(index+(e.key==='ArrowLeft'?1:-1));
            };
            dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
            gestures(dialog,d=>showStory(index+d));
        }
        const item=stories[n];
        dialog.innerHTML='<div class="rv-frame"><header><button aria-label="بستن" type="button">×</button><strong>'+esc(item.title)+'</strong></header><div class="rv-media"><span role="status">در حال دریافت…</span></div><footer><p>'+esc(item.caption)+'</p>'+coupon(item)+arrows(n,stories.length)+'</footer></div>';
        const media=document.createElement(item.video?'video':'img');
        const status=dialog.querySelector('[role=status]');
        if(item.video){media.controls=true;media.autoplay=true;media.playsInline=true;}
        else media.alt=item.title;
        media.addEventListener(item.video?'loadedmetadata':'load',()=>status.remove());
        media.onerror=()=>{media.remove();status.textContent='فایل باز نشد. دوباره امتحان کن.';};
        dialog.querySelector('.rv-media').append(media);
        dialog.querySelector('header button').onclick=()=>dialog.close();
        bindArrows(dialog,d=>showStory((index+d+stories.length)%stories.length));
        bindCode(dialog,item);
        if(!dialog.open)dialog.showModal();
        media.src=url(item);
    }
    function render(items){
        stories=items.filter(i=>i.kind==='story');
        banners=items.filter(i=>i.kind==='banner');
        rail.innerHTML=(stories.length?'<div class="rv-stories">'+stories.map(i=>'<button type="button"><img loading="lazy" src="'+url(i,'cover')+'" alt=""><span>'+esc(i.title)+'</span></button>').join('')+'</div>' :'');
        rail.querySelectorAll('.rv-stories button').forEach((b,i)=>b.onclick=()=>showStory(i));
        if(banners.length){showSlide();rootNode.querySelector('.ds-hero').prepend(banner);}
        else banner.remove();
    }
    async function refresh(){
        if(dialog?.open || !view?.classList.contains('active')||document.hidden||busy||Date.now()-loaded<60000) return;
        busy=true;
        const started=Date.now();
        try {
            const response=await fetch(endpoint,{cache:'no-store'});
            if(!response.ok)return;
            const data=await response.json();
            if(Array.isArray(data.items)&&!dialog?.open){render(data.items);loaded=started;}
        } catch { /* Optional feed: leave dashboard usable offline. */ }
        finally { busy=false; }
    }
    function mount(root){
        rootNode=root;
        root.prepend(rail);
        if(banners.length)root.querySelector('.ds-hero').prepend(banner);
        const user=window.Storage?.getCurrentUser?.()?.username;
        if(user!==owner){owner=user;loaded=0;render([]);}
        if(!view){
            view=root.parentElement;
            new MutationObserver(()=>{if(!view.classList.contains('active')) dialog?.close();else refresh();}).observe(view,{attributes:true,attributeFilter:['class']});
            document.addEventListener('visibilitychange',refresh);
        }
        refresh();
    }
    gestures(banner,showSlide);
    return {mount,esc,url,endpoint,invalidate(){loaded=0;refresh();}};
})();
