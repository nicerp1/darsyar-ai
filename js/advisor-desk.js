// Advisor-only workspace. The existing coaching view owns individual records and forms.
export function mount({root,ctx,api,endpoint,esc,fa,openRecord,invite,publicForm}){
    const user=Storage.getCurrentUser();
    const host=document.createElement('div');
    host.id='adv';
    root.before(host);
    document.body.classList.add('advisor-mode');
    const themeKey='advisor-theme:'+ctx.me;
    document.body.classList.toggle('advisor-night',localStorage.getItem(themeKey)==='dark');
    const icon=name=>WebStudio.icon(name);
    const bell='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM10 20q2 3 4 0"/></svg>';
    const action=(key,title,ico='',cls='',ref='')=>`<button type="button" class="${cls}" data-act="${key}" data-key="${esc(ref)}">${ico?icon(ico):''}${title}</button>`;
    const links=[['main','داشبورد','home'],['students','دانش‌آموزان','people'],['plans','برنامه‌ریزی‌ها','calendar'],['stats','آمار و گزارش‌ها','chart'],['sessions','مشاوره و جلسات','chat'],['tasks','پیگیری‌ها','note'],['settings','تنظیمات','tune'],['support','پشتیبانی','compass']];
    const shortcuts=[['group','برنامهٔ گروهی','calendar'],['invite','دعوت دانش‌آموز','person_add'],['plans','برنامهٔ فردی','book'],['stats','تحلیل پیشرفته','chart'],['export','گزارش دانش‌آموز','download']];
    const $=s=>host.querySelector(s);
    const name=u=>all.find(m=>m.user===u)?.name||u;
    const when=n=>new Date(n).toLocaleString('fa-IR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
    const dayLabel=d=>new Date(d+'T12:00Z').toLocaleDateString('fa-IR',{month:'short',day:'numeric'});
    const empty=t=>'<div class="ad-empty">'+esc(t)+'</div>';
    const avatar=u=>'<span class="ad-face" data-portrait="'+esc(u)+'">'+esc(name(u).charAt(0))+'</span>';
    const sum=values=>values.reduce((n,x)=>n+x,0);
    const hours=n=>fa(Math.round(n/6)/10);
    const pct=m=>m.planned?Math.round(m.done*100/m.planned):0;
    const status=m=>m.live?.status==='focus'?'در حال مطالعه':m.live?.status==='break'?'استراحت':m.alerts.length?'نیاز به پیگیری':m.week?'فعال':'بدون ثبت';
    const recent=m=>Math.max(m.activity[0]?.at||0,m.live?.start||0,Date.parse(m.dates[m.minutes.findLastIndex(v=>v>0)])||0);
    const norm=s=>String(s).toLowerCase().replaceAll('ي','ی').replaceAll('ك','ک').replace(/[\s‌@]/g,'');
    const find=(m,q)=>norm([m.name,m.user,m.grade,...m.subjects.map(s=>s.subject)].join(' ')).includes(norm(q));
    const selected=(a,b)=>a===b?' selected':'';
    const options=(values,current)=>values.map(v=>'<option'+selected(v,current)+'>'+esc(v)+'</option>').join('');
    const selectPeople=(current,label='همهٔ دانش‌آموزان')=>'<option value="">'+label+'</option>'+all.map(m=>'<option value="'+esc(m.user)+'"'+selected(m.user,current)+'>'+esc(m.name)+' · '+esc(m.user)+'</option>').join('');
    const portraits=new Map();
    const filters={q:'',grade:'',track:'',state:'',sort:'recent',page:0};
    let all=[],loaded=false,page='main',target='',range=7,mode='study',from='',to='',tasks={revision:'',items:[]},saving=false;
    const routes=links.map(([k,t,i])=>action(k,t,i)).join('');
    host.innerHTML=`<aside class="ad-side"><div class="ad-brand"><img src="/assets/brand/ravand-logo.png" alt="">روند</div>
        <div class="ad-links">${routes}${action('tools','ابزارهای روند','cards')}</div>
        <div class="ad-account">${icon('trophy')}<b>حساب مشاور</b><small>اشتراک ${({free:'رایگان',gold:'طلایی',silver:'نقره‌ای'})[user.plan]||'رایگان'}</small>${action('settings','مدیریت حساب')}</div>
        ${action('logout','خروج از حساب','arrow','ad-exit')}</aside>
        <div class="ad-top">${action('menu','<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M3 5h18M3 12h18M3 19h18"/></svg>','','ad-mobile')}
        <button data-act="profile" class="ad-me"><span class="ad-face">${ProfileStudio.avatarHTML(user.avatar)}</span><span><b>سلام، ${esc(user.name||user.username)}</b><small>به پنل مشاوران روند خوش آمدی</small></span></button>
        <div class="ad-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" aria-label="جست‌وجو" placeholder="جست‌وجو در دانش‌آموزان، درس‌ها و ابزارها"><div hidden></div></div>
        <div class="ad-controls">${action('refresh',icon('reset'))}${action('theme',icon('moon'))}${action('bell',bell+'<sup hidden></sup>')}</div></div>
        <div class="ad-error" role="alert"></div><div class="ad-body" aria-live="polite"></div>
        <dialog class="ad-pop"></dialog>`;
    const body=$('.ad-body'),pop=$('dialog');
    for(const [key,label] of Object.entries({theme:'تغییر تم',bell:'اعلان‌ها',refresh:'تازه‌سازی',menu:'فهرست'}))$('[data-act='+key+']').setAttribute('aria-label',label);
    function badge(){
        const source=document.querySelector('#community-bell span'),counter=$('sup');
        counter.hidden=!source||source.hidden;
        counter.textContent=source?.textContent||'';
    }
    const observer=new MutationObserver(badge);
    const source=document.querySelector('#community-bell');
    if(source)observer.observe(source,{subtree:true,attributes:true,childList:true});
    badge();
    const err=e=>{$('.ad-error').textContent=e?.message||''};
    async function pictures(){
        const nodes=[...host.querySelectorAll('[data-portrait]')];
        const ids=[...new Set(nodes.map(el=>el.dataset.portrait))].filter(id=>!portraits.has(id));
        try{
            while(ids.length&&host.isConnected){
                const result=await api(endpoint+'&desk=1&portraits='+ids.splice(0,16).map(encodeURIComponent).join(','));
                for(const p of result.items)portraits.set(p.username,p.avatar);
            }
            nodes.forEach(el=>{if(portraits.has(el.dataset.portrait))el.innerHTML=ProfileStudio.avatarHTML(portraits.get(el.dataset.portrait))});
        }catch{/* initials remain visible when an avatar is unavailable */}
    }
    function modal(title,content){
        pop.innerHTML='<div class="ad-title"><h3>'+esc(title)+'</h3>'+action('close','بستن','close')+'</div>'+content+'<p role="alert"></p>';
        pop.showModal();
    }
    function title(t,k,label='مشاهدهٔ همه'){
        return '<div class="ad-title"><h3>'+t+'</h3>'+(k?action(k,label+' ←'):'')+'</div>';
    }
    function row(m){
        const date=recent(m);
        const info=[m.grade,m.live?.subject|| (date?(m.activity[0]?.at===date||m.live?.start===date?when(date):dayLabel(new Date(date).toISOString().slice(0,10))):'بدون فعالیت اخیر')].filter(Boolean).join(' · ');
        return action('record',avatar(m.user)+'<span><b>'+esc(m.name)+'</b><small>'+esc(info)+'</small></span><em class="'+(m.live?'live':m.alerts.length?'warn':'')+'">'+status(m)+'</em>'+icon('chevron_left'),'','ad-row',m.user);
    }
    function timeline(){
        const recent=all.flatMap(m=>m.activity.map(e=>({...e,user:m.user}))).sort((a,b)=>b.at-a.at);
        const labels={link:'اتصال جدید',session:'جلسه',booking:'درخواست جلسه',feedback:'بازخورد',profile:'هدف',exam:'آزمون',checkin:'حال امروز',invoice:'بسته',review:'گزارش',study:'مطالعه',plan:'برنامه'};
        return recent.slice(0,page==='main'?3:60).map(e=>action('record',icon(e.type==='study'?'check':e.type==='plan'?'calendar':'note')+'<span><b>'+esc(name(e.user))+' · '+esc(labels[e.type])+'</b><small>'+esc(e.title)+' · '+when(e.at)+'</small></span>','','ad-row ad-event',e.user)).join('')||empty('فعالیتی ثبت نشده است.');
    }
    function donut(){
        const counts=[all.filter(m=>m.alerts.length).length,all.filter(m=>!m.alerts.length&&m.planned&&pct(m)===100).length];
        counts.push(all.length-sum(counts));
        const values=counts.map(n=>n*100/(all.length||1));
        return '<div class="ad-ring"><div style="background:'+(all.length?'conic-gradient(#ffab45 '+values[0]+'%,#12c99a 0 '+(values[0]+values[1])+'%,#287eff 0)':'var(--soft)')+'"><b>'+fa(all.length)+'<small>دانش‌آموز</small></b></div><section>'+['نیاز به پیگیری','تکمیل برنامه','سایر دانش‌آموزان'].map((t,i)=>'<p>'+t+' <b>'+fa(counts[i])+'</b></p>').join('')+'</section></div>';
    }
    function reminders(full=false){
        const entries=tasks.items.filter(t=>!target||t.user===target).map(t=>({...t,task:true}));
        for(const m of all)if(!target||target===m.user)for(const e of m.appointments)entries.push({due:e.start,user:m.user,title:e.title+' · '+(e.confirmed?'تأیید شده':'در انتظار تأیید')});
        return entries.filter(t=>full||!t.done).sort((a,b)=>Number(!!a.done)-Number(!!b.done)||a.due-b.due).slice(0,full?Infinity:3).map(t=>
            '<div class="ad-rem '+(t.done?'done':'')+'">'+(t.task?action('toggle',t.done?'بازگشایی':'انجام شد','','ad-tick',t.id):action('meeting',icon('calendar')+'جلسه','','ad-tick',t.user))+
            '<span>'+esc(t.title)+'<small>'+esc(name(t.user))+'</small></span><time>'+when(t.due)+'</time>'+(full&&t.task?action('remove','حذف','','',t.id):'')+'</div>').join('')||empty('پیگیری یا جلسه‌ای در صف نیست.');
    }
    function summary(){
        const total=sum(all.map(m=>m.week)),prev=sum(all.map(m=>m.previous)),planned=sum(all.map(m=>m.planned));
        const active=all.filter(m=>m.week).length;
        const stats=[['timer',hours(total),'ساعت مطالعه در ۷ روز',prev?fa((total-prev)*100/prev)+'٪ نسبت به قبل':''],['people',fa(all.length),'دانش‌آموز تحت مشاوره',fa(active)+' فعال در ۷ روز'],['calendar',fa(all.filter(m=>m.planned).length),'برنامهٔ دارای تسک',fa(planned)+' تسک'],['chart',planned?fa(sum(all.map(m=>m.done))*100/planned)+'٪':'—','تکمیل برنامه',all.length?'میانگین '+hours(total/all.length)+' ساعت':'']];
        return '<div class="ad-kpis">'+stats.map(([i,v,t,h])=>'<section class="ad-card"><i>'+icon(i)+'</i><strong>'+v+'</strong><span>'+t+'</span><small>'+h+'</small></section>').join('')+
        '<section class="ad-banner"><b>با روند، آیندهٔ دانش‌آموزان را بسازید</b>'+action('guide','راهنمای شروع','play')+'</section></div>';
    }
    function home(){
        return summary()+'<div class="ad-mid"><section class="ad-card">'+title('عملیات سریع')+'<div class="ad-tiles">'+shortcuts.map(([k,t,i])=>action(k,t,i)).join('')+'</div></section>'+
            '<section class="ad-card ad-graph"></section><section class="ad-card">'+title('دانش‌آموزان اخیر','students')+
            ([...all].sort((a,b)=>recent(b)-recent(a)).slice(0,4).map(row).join('')||empty('اولین دانش‌آموز را دعوت کن.')+action('invite','دعوت دانش‌آموز','plus','ad-primary'))+'</section></div>'+
            '<div class="ad-low"><section class="ad-card">'+title('آخرین فعالیت‌ها','activity')+timeline()+'</section><section class="ad-card">'+title('وضعیت دانش‌آموزان')+donut()+'</section><section class="ad-card">'+title('وظایف و یادآوری‌ها','tasks')+reminders()+action('new','افزودن یادآوری','plus')+'</section></div>';
    }
    function aggregate(){
        const group=all.filter(m=>!target||m.user===target);
        const dates=(group[0]?.dates||[]).filter(d=>range||((!from||d>=from)&&(!to||d<=to))).slice(-range);
        const series=dates.map(d=>{
            const values=group.map(m=>m.minutes[m.dates.indexOf(d)]||0);
            return [dayLabel(d),sum(values)/60,values.filter(Boolean).length];
        });
        const plan=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'].map((day,i)=>[day,...['goal','finished'].map(key=>sum(group.map(m=>m.plan[i]?.[key]||0))/60)]);
        const subjects=new Map();
        for(const m of group)for(const e of m.subjects)if(dates.includes(e.day))subjects.set(e.subject,(subjects.get(e.subject)||0)+e.minutes);
        return {group,dates,series,plan,subjects};
    }
    function chart(){
        const area=$('.ad-graph');
        if(!area)return;
        const {group,dates,series,plan,subjects}=aggregate();
        const planned=mode==='plan',data=planned?plan:series;
        const labels=planned?['ساعت برنامه','ساعت تسک‌های تکمیل‌شده']:['ساعت مطالعه','دانش‌آموز فعال'];
        const peak=Math.max(1,...data.flatMap(r=>r.slice(1)));
        const ceil=Math.ceil(peak/4)*4;
        const x=i=>data.length===1?260:36+454*i/(data.length-1);
        const y=v=>172-v/ceil*148;
        const grid=Array.from({length:5},(_,i)=>'<path d="M36 '+y(i*ceil/4)+'H490"/><text x="17" y="'+(y(i*ceil/4)+5)+'">'+fa(i*ceil/4)+'</text>').join('');
        function line(k,color){
            const pts=data.map((r,i)=>[x(i),y(r[k])]);
            const path=pts.map(([a,b],i)=>{if(!i)return 'M'+a+' '+b;const [px,py]=pts[i-1],mid=(px+a)/2;return 'C'+mid+' '+py+' '+mid+' '+b+' '+a+' '+b}).join('');
            return `<linearGradient id="ad-gradient${k}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient>
                <path d="${path} L${x(data.length-1)} 172 H${x(0)}Z" fill="url(#ad-gradient${k})"/>
                <path d="${path}" stroke="${color}" fill="none" stroke-width="3"/>`+pts.map(([a,b])=>'<circle cx="'+a+'" cy="'+b+'" r="'+(pts.length>15?2:4.5)+'" fill="'+color+'" stroke="white"/>').join('');
        }
        const ticks=data.map((r,i)=>i===data.length-1||i%Math.ceil(data.length/6)===0&&i<data.length-Math.ceil(data.length/10)?'<text x="'+x(i)+'" y="199">'+r[0]+'</text>':'').join('');
        const legend=labels.map((t,i)=>'<span class="ad-series">'+t+'</span>').join('');
        const chartTitle=target?'روند مطالعهٔ '+esc(name(target)):'آمار کلی مشاوره';
        area.innerHTML='<div class="ad-title"><h3>'+chartTitle+'</h3><select aria-label="نوع نمودار" data-filter="mode"><option value="study">مطالعه</option><option value="plan"'+selected(mode,'plan')+'>برنامهٔ فعلی</option></select></div><div class="ad-legend">'+legend+
            (!planned?'<select aria-label="بازهٔ گزارش" data-filter="range">'+[[1,'امروز'],[7,'۷ روز اخیر'],[30,'۳۰ روز اخیر'],[0,'بازه دلخواه']].map(([n,t])=>'<option value="'+n+'"'+selected(n,range)+'>'+t+'</option>').join('')+'</select>':'')+'</div>'+
            (!range&&!planned?'<div class="ad-filter">'+['from','to'].map((k,i)=>'<label>'+(i?'تا':'از')+'<input type="date" data-filter="'+k+'" min="'+(all[0]?.dates[0]||'')+'" max="'+(all[0]?.dates.at(-1)||'')+'" value="'+(i?to:from)+'"></label>').join('')+'</div>':'')+
            (!group.length?empty('پس از اتصال دانش‌آموز، آمار اینجا نمایش داده می‌شود.'):!data.length?empty('یک بازهٔ معتبر در ۶۰ روز اخیر انتخاب کن.'):
            '<svg class="ad-plot" viewBox="0 0 526 210" role="img" aria-label="'+labels.join(' و ')+'"><g class="ad-grid">'+grid+'</g>'+line(1,'#2083ff')+line(2,'#954eff')+ticks+'<path class="ad-cursor" stroke="#6c8cdb" stroke-dasharray="4 4"/></svg><input aria-label="روز نمودار" dir="ltr" type="range" min="0" max="'+(data.length-1)+'" value="'+(data.length-1)+'"><output></output>');
        const slider=area.querySelector('[type=range]');
        if(slider){
            const inspect=i=>{const [d,a,b]=data[i];area.querySelector('output').textContent=d+' · '+fa(a)+' ساعت · '+fa(b)+(planned?' ساعت تکمیل‌شده':' نفر فعال');slider.value=i;area.querySelector('.ad-cursor').setAttribute('d','M'+x(i)+' 12V172')};
            slider.oninput=()=>inspect(+slider.value);
            const plot=area.querySelector('.ad-plot');
            plot.onpointermove=plot.onpointerdown=e=>{
                const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse());
                inspect(Math.max(0,Math.min(data.length-1,Math.round((point.x-36)/454*(data.length-1)))));
            };
            inspect(data.length-1);
        }
        if(!$('.ad-extra'))return;
        const mins=sum(series.map(r=>r[1]*60));
        const activeDays=sum(series.map(r=>r[2]));
        const students=group.map(m=>({m,values:dates.map(d=>m.minutes[m.dates.indexOf(d)]||0)}));
        $('.ad-extra').innerHTML='<section class="ad-card">'+title('گزارش مطالعه'+(dates.length?' · '+dayLabel(dates[0])+' تا '+dayLabel(dates.at(-1)):''))
            +'<p>'+hours(mins)+' ساعت مطالعه · استمرار '+(group.length&&dates.length?fa(100*activeDays/(group.length*dates.length))+'٪':'—')+' از روزهای ممکن</p><p>برنامهٔ فعلی · '+fa(sum(plan.map(r=>r[1])))+' ساعت هدف · '+fa(sum(plan.map(r=>r[2])))+' ساعت تسک تکمیل‌شده</p>'
            +students.map(({m,values})=>action('record',esc(m.name)+' · '+hours(sum(values))+' ساعت · '+fa(values.filter(Boolean).length)+' روز فعال · '+fa(pct(m))+'٪ برنامه','','ad-row',m.user)).join('')+'</section>'+
            '<section class="ad-card">'+title('تفکیک درس‌ها')+'<small>فقط تایمر فردی و گزارش‌های دستی دارای تاریخ</small>'+([...subjects].sort((a,b)=>b[1]-a[1]).map(([s,n])=>'<p>'+esc(s)+' · '+fa(n)+' دقیقه</p>').join('')||empty('گزارش درسی در این بازه ثبت نشده.'))+'</section>';
    }
    const track=m=>m.grade.match(/تجربی|ریاضی|انسانی|هنر|فنی|کاردانش/)?.[0]||'';
    const unique=f=>[...new Set(all.map(f).filter(Boolean))];
    function directory(){
        const filter=(key,label,values)=>'<select aria-label="'+label+'" data-filter="'+key+'"><option value="">'+label+'</option>'+options(values,filters[key])+'</select>';
        return '<section class="ad-card">'+title('دانش‌آموزان · '+fa(all.length),'invite','دعوت جدید')+'<div class="ad-filter"><input type="search" aria-label="جست‌وجوی دانش‌آموز" placeholder="نام یا نام کاربری" value="'+esc(filters.q)+'" id="ad-find">'+filter('grade','همهٔ پایه‌ها',unique(m=>m.grade))+(unique(track).length?filter('track','همهٔ رشته‌ها',unique(track)):'')+filter('state','همهٔ وضعیت‌ها',unique(status))+'<select data-filter="sort" aria-label="ترتیب"><option value="recent">آخرین فعالیت</option><option value="done"'+selected(filters.sort,'done')+'>درصد تکمیل</option><option value="study"'+selected(filters.sort,'study')+'>مطالعهٔ هفته</option></select></div><div class="ad-people"></div></section>';
    }
    function roster(){
        const f=filters;
        const score=m=>f.sort==='done'?pct(m):f.sort==='study'?m.week:recent(m);
        const list=all.filter(m=>find(m,f.q)&&(!f.grade||f.grade===m.grade)&&(!f.track||f.track===track(m))&&(!f.state||f.state===status(m))).sort((a,b)=>score(b)-score(a));
        const start=f.page*12;
        $('.ad-people').innerHTML=(list.slice(start,start+12).map(m=>'<div class="ad-person">'+row(m)+'<small>'+hours(m.week)+' ساعت · '+fa(pct(m))+'٪ برنامه</small>'+action('plan','برنامه','calendar','',m.user)+action('meeting','جلسات','timer','',m.user)+'</div>').join('')||empty('دانش‌آموزی پیدا نشد.'))+
            (start?action('prev','قبلی'):'')+(list.length>start+12?action('next','بعدی'):'');
        pictures();
    }
    const tools=[['study-rooms','اتاق مطالعه'],['pomodoro','پومودورو'],['schedule','برنامه'],['chat','پیام‌رسان'],['ai-assistant','هوش مصنوعی'],['stats','آمار شخصی'],['flashcards','فلش‌کارت'],['gamification','لیگ و دوستان']];
    function draw(){
        const detail=page==='detail';
        document.body.classList.toggle('ad-detail',detail);
        body.hidden=detail;
        host.querySelectorAll('.ad-links button').forEach(el=>el.classList.toggle('on',el.dataset.act===(detail?'students':page)));
        if(detail){body.innerHTML='';return}
        if(!loaded){body.innerHTML='<div class="ad-loading" role="status">دریافت اطلاعات مشاوره…</div>';return}
        const person='<select aria-label="انتخاب دانش‌آموز" data-filter="target">'+selectPeople(target)+'</select>';
        if(page==='main')body.innerHTML=home();
        if(page==='students'){body.innerHTML=directory();roster()}
        if(page==='stats')body.innerHTML='<div class="ad-filter">'+person+action('print','چاپ یا ذخیرهٔ PDF','download','ad-primary')+'</div><section class="ad-card ad-graph"></section><div class="ad-extra"></div>';
        if(page==='activity')body.innerHTML='<section class="ad-card">'+title('فعالیت‌های اخیر')+timeline()+'</section>';
        if(page==='tasks'||page==='sessions'){
            const meetings=all.flatMap(m=>m.appointments.map(e=>({...e,user:m.user}))).filter(e=>!target||e.user===target).sort((a,b)=>a.start-b.start);
            body.innerHTML='<section class="ad-card">'+title(page==='tasks'?'کارها و یادآوری‌های شخصی':'جلسات پیش رو')+
                '<div class="ad-filter">'+person+action('new','یادآوری جدید','plus','ad-primary')+(page==='sessions'?action('book','تعیین جلسه و تاریخچه','calendar'):'')+'</div>'+
                (page==='tasks'?reminders(true):(meetings.map(e=>action('meeting',avatar(e.user)+'<span><b>'+esc(name(e.user))+' · '+esc(e.title)+'</b><small>'+when(e.start)+'</small></span><em>'+(e.confirmed?'تأیید شده':e.by===ctx.me?'منتظر دانش‌آموز':'بررسی درخواست')+'</em>','','ad-row',e.user)).join('')||empty('جلسه‌ای در صف نیست.')))+
                (page==='sessions'?'<h3>تاریخچه و یادداشت‌ها</h3>'+all.filter(m=>!target||target===m.user).map(m=>action('meeting',esc(m.name)+' · پروندهٔ جلسات','chat','ad-row',m.user)).join(''):'')+'</section>';
        }
        if(page==='settings')body.innerHTML='<section class="ad-card">'+title('تنظیمات مشاوره')+action('profile','پروفایل و حساب کاربری','user')+action('theme','تغییر رنگ پنل','moon')+action('public','معرفی عمومی مشاور','book')+action('billing','مدیریت مالی','chart')+action('mail','اطلاعیه و دعوت خصوصی','mail')+'</section>';
        if(page==='tools')body.innerHTML='<section class="ad-card">'+title('ابزارهای روند')+tools.map(([key,t])=>action('tool',t,'chevron_left','ad-row',key)).join('')+'</section>';
        if(page==='support')body.innerHTML='<section class="ad-card">'+title('پشتیبانی روند')+'<p>برای راهنمایی با پشتیبانی روند در تلگرام تماس بگیر.</p><a dir="ltr" href="https://t.me/kiankakii" rel="noopener" target="_blank">@kiankakii</a>'+action('guide','راهنمای شروع','book')+'</section>';
        chart();if(page!=='students')pictures();
    }
    function go(next,u=''){
        page=next;target=u;
        host.classList.remove('menu');
        err();draw();root.parentElement.scrollTop=0;
    }
    function choose(kind){
        if(!all.length)return dispatch('invite');
        const label={group:'دانش‌آموز مبنا را انتخاب کن و در بخش انتشار، افراد دیگر را تیک بزن.',plans:'برنامهٔ کدام دانش‌آموز را می‌خواهی؟',export:'برای کدام دانش‌آموز گزارش می‌خواهی؟'}[kind]||'دانش‌آموز را انتخاب کن.';
        modal(label,'<form data-job="choose"><input type="hidden" name="kind" value="'+kind+'"><select required name="user" aria-label="نام دانش‌آموز">'+selectPeople(target,'انتخاب دانش‌آموز')+'</select><button class="ad-primary">ادامه</button></form>');
    }
    async function task(body){
        if(saving)return;
        saving=true;host.setAttribute('aria-busy','true');
        try{
            tasks=await api(endpoint,{...body,desk:'1',revision:tasks.revision});
            if(!host.isConnected)return;
            pop.close();draw();err();
        }catch(e){if(pop.open)pop.querySelector('[role=alert]').textContent=e.message;else err(e)}
        finally{saving=false;host.removeAttribute('aria-busy')}
    }
    function dispatch(key,ref){
        if(pop.open)pop.close();
        $('.ad-search div').hidden=true;$('.ad-search input').value='';
        host.classList.remove('menu');
        if(['main','students','stats','sessions','tasks','activity','tools','settings','support'].includes(key))return go(key);
        if(['plans','group','export','book','billing','mail'].includes(key))return choose(key);
        if(key==='record'||key==='plan'||key==='meeting'){
            go('detail',ref);openRecord(ref,key==='record'?'home':key==='plan'?'planner':'session');return;
        }
        if(key==='invite'||key==='public'){
            go('detail');
            invite(key);return;
        }
        if(key==='guide')return modal('شروع کار با روند','<p>۱. نام کاربری دانش‌آموز را وارد کن تا دعوت به صفحهٔ خانه‌اش برسد.</p><p>۲. بعد از پذیرش، فهرست را تازه کن. برای تنظیم برنامه، درس و زمان را به پیش‌نویس اضافه کن و انتشار را بزن.</p><p>۳. در پروندهٔ هر دانش‌آموز، گزارش‌ها، آزمون‌ها و درخواست جلسه را بررسی کن.</p>'+action('invite','دعوت دانش‌آموز','person_add','ad-primary'));
        if(key==='new')return modal('یادآوری شخصی','<form data-job="new"><label>عنوان<input name="title" maxlength="100" required></label><label>زمان به وقت دستگاه<input required type="datetime-local" name="due"></label><label>مرتبط با<select name="user">'+selectPeople(target,'بدون دانش‌آموز')+'</select></label><button class="ad-primary">ذخیرهٔ یادآوری</button></form>');
        if(key==='toggle'||key==='remove'){if(key==='toggle'||confirm('یادآوری حذف شود؟'))task({action:key,id:ref});return}
        if(key==='profile')return App.navigate('profile');
        if(key==='tool')return App.navigate(ref);
        if(key==='print')return window.print();
        if(key==='refresh')return App.navigate('coaching');
        if(key==='logout')return Auth.logout();
        if(key==='bell')return Community.open();
        if(key==='theme'){const dark=document.body.classList.toggle('advisor-night');localStorage.setItem(themeKey,dark?'dark':'light')}
        if(key==='next'||key==='prev'){filters.page+=key==='next'?1:-1;roster()}
    }
    host.onclick=e=>{
        const el=e.target.closest('[data-act]');
        if(el?.dataset.act==='menu'){host.classList.toggle('menu');return}
        if(el)dispatch(el.dataset.act,el.dataset.key);
        else if(!e.target.closest('.ad-search')){$('.ad-search div').hidden=true;host.classList.remove('menu')}
    };
    pop.onsubmit=e=>{
        e.preventDefault();
        const data=Object.fromEntries(new FormData(e.target));
        if(e.target.dataset.job==='new')return task({...data,action:'add',due:new Date(data.due).getTime()});
        pop.close();
        if(data.kind==='export')return go('stats',data.user);
        go('detail',data.user);
        openRecord(data.user,({book:'session',billing:'invoice',mail:'mail'})[data.kind]||'planner');
    };
    host.onchange=e=>{
        const k=e.target.dataset.filter,v=e.target.value;
        if(!k)return;
        if(k==='target'){target=v;draw();return}
        if(Object.hasOwn(filters,k)){filters[k]=v;filters.page=0;roster();return}
        if(k==='range')range=+v;
        if(k==='mode')mode=v;
        if(k==='from')from=v;
        if(k==='to')to=v;
        chart();
    };
    host.oninput=e=>{
        if(e.target.id==='ad-find'){filters.q=e.target.value;filters.page=0;roster()}
        if(!e.target.matches('.ad-search input'))return;
        const q=norm(e.target.value),box=$('.ad-search div');
        box.hidden=!q;
        box.innerHTML=q?(all.filter(m=>find(m,q)).slice(0,6).map(row).join('')+[...links,...shortcuts].filter(([,t])=>norm(t).includes(q)).map(([k,t,i])=>action(k,t,i)).join('')||empty('نتیجه‌ای پیدا نشد.')):'';
        if(q)pictures();
    };
    host.onkeydown=e=>{if(e.key==='Escape'){$('.ad-search div').hidden=true;host.classList.remove('menu')}};
    draw();
    api(endpoint+'&desk=1').then(data=>{if(host.isConnected&&!saving){tasks=data;draw()}}).catch(err);
    return {
        update(items){
            all=items;loaded=true;
            if(!host.isConnected||page==='detail'||pop.open||body.contains(document.activeElement))return;
            draw();
        },
        navigate:go,
        close(){observer.disconnect();host.remove();document.body.classList.remove('advisor-mode','ad-detail','advisor-night')}
    };
}
