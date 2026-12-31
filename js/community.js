const Community=(()=>{
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const apkUrl='https://github.com/nicerp1/darsyar-ai/releases/latest/download/darsyar.apk';
    let owner='',timer=null,items=[],loading=false,epoch=0,primed=false;
    const bell='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5Zm5 3h4"/></svg>';
    async function request(url='/api/community',body){const r=await fetch(url,{credentials:'same-origin',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const p=await r.json();if(!r.ok)throw Error(p.error||'ارتباط برقرار نشد.');return p;}
    function dialog(id,title){let d=document.getElementById(id);if(!d){d=document.createElement('dialog');d.id=id;d.className='community-dialog';document.body.append(d);}d.innerHTML=`<header><h2>${title}</h2><button type="button" aria-label="بستن">×</button></header><div class="community-body"></div>`;d.setAttribute('aria-label',title);d.querySelector('header button').onclick=()=>d.close();if(!d.open)d.showModal();return d.querySelector('.community-body');}
    function init(){
        const name=Storage.getCurrentUser()?.username||'';
        if(name!==owner){owner=name;epoch++;items=[];loading=false;primed=false;clearInterval(timer);timer=null;document.querySelectorAll('.community-dialog[open]').forEach(d=>d.close());}
        if(!name)return;
        const header=document.querySelector('.header-left');
        if(header&&!document.getElementById('community-bell')){const b=document.createElement('button');b.id='community-bell';b.className='icon-btn community-bell';b.type='button';b.innerHTML=bell+'<span hidden></span>';b.onclick=open;header.prepend(b);}
        if(!timer){refresh();timer=setInterval(()=>{if(!document.hidden&&Storage.getCurrentUser()?.username===owner)refresh();},30000);}
        badge();
    }
    function badge(){const b=document.getElementById('community-bell');if(!b)return;const n=items.filter(x=>!x.read).length;b.setAttribute('aria-label',n?`${n} اعلان خوانده‌نشده`:'اعلان‌ها');b.querySelector('span').hidden=!n;b.querySelector('span').textContent=Utils.toPersianDigits(n);}
    function applyNotices(payload) {
        const s = Storage.getSettings();
        payload.items = (payload.items || []).filter(item =>
            (item.type !== 'messenger' || s.notifyMessages !== false) &&
            (item.type !== 'league' || s.notifyLeague !== false));
        if (document.hidden || (!s.studyReminder && !s.weeklySummary)) return;
        const now = new Date();
        const date = now.toLocaleDateString('sv-SE',{timeZone:'Asia/Tehran'});
        const clock = now.toLocaleTimeString('en-GB',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit'});
        const once = (key,text) => {
            const id = 'rv-reminder:'+owner+':'+key;
            try {
                if (localStorage.getItem(id) === date) return;
                localStorage.setItem(id,date);
            } catch {return;}
            Utils.showToast(text,'info');
        };
        if(s.studyReminder && clock===s.studyReminder) once('daily','وقت مطالعه‌ست. از برنامهٔ امروز یک درس انتخاب کن.');
        if(s.weeklySummary && new Date(date+'T00:00Z').getUTCDay()===5){
            const from = new Date(Date.parse(date)-6*86400000).toISOString().slice(0,10);
            const hours = (window.Stats?.getData?.().history || []).filter(row=>row.date>=from && row.date<=date).reduce((sum,row)=>sum+Number(row.hours||0),0);
            once('week','این هفته تا الان '+hours.toLocaleString('fa-IR',{maximumFractionDigits:1})+' ساعت مطالعه کردی.');
        }
    }
    async function refresh(showError=false){if(loading||!owner)return;const version=epoch;loading=true;try{const p=await request();if(version!==epoch)return;applyNotices(p);const known=new Set(items.map(n=>n.id)),activeIds=(p.items||[]).filter(n=>n.type==='messenger'&&window.Messenger?.isOpenWith?.(n.target)).map(n=>n.id),activeSet=new Set(activeIds);if(primed&&(p.items||[]).some(n=>!n.read&&!activeSet.has(n.id)&&!known.has(n.id)))Utils.showToast('اعلان جدید داری؛ زنگ بالای صفحه را باز کن.','info');items=(p.items||[]).map(n=>activeSet.has(n.id)?{...n,read:true}:n);if(activeIds.length)void request('/api/community',{action:'read',ids:activeIds}).catch(()=>{});primed=true;badge();if(document.getElementById('community-notices')?.open&&!document.querySelector('#news-text')?.value)render();}catch(e){if(showError&&version===epoch){const box=document.querySelector('#community-notices .community-list');if(box)box.textContent=e.message;}}finally{if(version===epoch)loading=false;}}
    async function open(){dialog('community-notices','اعلان‌های شما');render();await refresh(true);}
    function render(){const box=document.querySelector('#community-notices .community-body');if(!box)return;box.innerHTML=`<div class="community-toolbar"><span>پیام‌ها، برنامه و اخبار روند</span><button type="button" id="notice-read-all">همه را خواندم</button></div><div class="community-list">${items.map((n,i)=>`<button type="button" style="--notice-color:${['chat','messenger'].includes(n.type)?'#ed477f':n.type==='schedule'?'#2b82ef':'#00aa95'}" class="community-notice ${n.read?'':'unread'}" data-notice="${i}"><span class="community-symbol">${WebStudio.icon(['chat','messenger'].includes(n.type)?'chat':n.type==='schedule'?'calendar':'spark')}</span><span><strong>${esc(n.title)}</strong><small>${esc(new Date(n.createdAt).toLocaleString('fa-IR'))}</small>${n.type==='news'&&n.target===apkUrl?'<small class="community-download">دریافت نسخه اندروید ↗</small>':''}</span>${n.read?'':'<i aria-label="خوانده‌نشده"></i>'}</button>`).join('')||'<p class="community-empty">هنوز خبر تازه‌ای نیست. پیام‌ها و به‌روزرسانی‌های روند اینجا نمایش داده می‌شن.</p>'}</div>${owner==='kiankaki'?'<form id="community-news"><label for="news-text">انتشار خبر یا به‌روزرسانی برای همه</label><textarea id="news-text" maxlength="300" required rows="3"></textarea><label class="community-news-download"><input type="checkbox" name="download"> پیوند دانلود نسخه اندروید</label><button type="submit">انتشار اطلاعیه</button><p role="status"></p></form>':''}`;
        box.querySelector('#notice-read-all').onclick=async()=>{try{await request('/api/community',{action:'read',ids:items.map(n=>n.id)});items.forEach(n=>n.read=true);badge();render();}catch(e){Utils.showToast(e.message,'error');}};
        box.querySelectorAll('[data-notice]').forEach(b=>b.onclick=()=>visit(items[Number(b.dataset.notice)]));
        const form=box.querySelector('form');if(form)form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;try{await request('/api/community',{action:'news',title:form.querySelector('textarea').value,target:form.querySelector('[name=download]').checked?apkUrl:''});form.reset();await refresh(true);}catch(e){form.querySelector('[role=status]').textContent=e.message;}finally{b.disabled=false;}};
    }
    async function visit(n){
        if(n.type==='news'&&n.target===apkUrl)window.open(apkUrl,'_blank','noopener,noreferrer');
        try{
            await request('/api/community',{action:'read',ids:[n.id]});
            n.read=true;badge();
            if(n.type==='news'){render();return;}
            document.getElementById('community-notices').close();
            if(n.type==='coaching')App.navigate('coaching');
            if(n.type==='messenger')Messenger.open(n.target);
            if(n.type==='chat')Messenger.open(Storage.isManager()?n.target:undefined);
            if(n.type==='schedule'){await Storage.init();App.navigate('schedule');}
        }catch(e){Utils.showToast(e.message,'error');}
    }
    async function profile(username){const box=dialog('community-profile','پروفایل عمومی');box.textContent='در حال دریافت…';const version=epoch;try{const {profile:p}=await request(`/api/community?profile=${encodeURIComponent(username)}`);if(version!==epoch||!box.isConnected)return;box.innerHTML=`<div class="community-profile"><div class="community-portrait">${ProfileStudio.avatarHTML(p.avatar)}</div><h3>${esc(p.name||p.username)}</h3><p dir="ltr">@${esc(p.username)}</p><span>${p.accountType==='advisor'?'مشاور تحصیلی':p.accountType==='admin'?'مدیر روند':'دانش‌آموز'}</span><p>${esc(p.bio||'')}</p><small>فقط نام، تصویر، نقش و معرفی عمومی نمایش داده می‌شود.</small></div>`;}catch(e){box.textContent=e.message;}}
    function bind(node,person){if(!node||!person?.username)return;node.innerHTML=ProfileStudio.avatarHTML(person.avatar);node.classList.add('community-avatar-link');node.tabIndex=0;node.setAttribute('role','button');node.setAttribute('aria-label',`پروفایل ${person.name||person.username}`);node.onclick=e=>{e.stopPropagation();profile(person.username);};node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();profile(person.username);}};}
    function chatPeer(person){const status=document.getElementById('advisor-chat-status');if(!status)return;let node=document.getElementById('community-chat-peer');if(!node){node=document.createElement('button');node.id='community-chat-peer';node.type='button';status.before(node);}node.hidden=!person?.username;if(person?.username){node.innerHTML=`<span class="community-mini">${ProfileStudio.avatarHTML(person.avatar)}</span><span>${esc(person.name||person.username)}</span>`;node.onclick=()=>profile(person.username);}}
    return {init,open,profile,bind,chatPeer};
})();
window.Community=Community;
