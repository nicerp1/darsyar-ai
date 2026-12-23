// Advisor-only workspace. The existing coaching view owns individual records and forms.
export function mount({destination,root,ctx,api,endpoint,esc,fa,openRecord,invite,publicForm}){
    const user=Storage.getCurrentUser();
    const host=document.createElement('div');
    host.id='rv-coach-workspace';
    root.before(host);
    document.body.classList.add('advisor-mode');
    const icon=name=>WebStudio.icon(name);
    const action=(key,title,ico='',cls='',ref='')=>`<button type="button" class="${cls}" data-act="${key}" data-key="${esc(ref)}">${ico?icon(ico):''}${title}</button>`;
    const links=[['main','داشبورد','home'],['students','دانش‌آموزان','people'],['plans','برنامه‌ریزی‌ها','calendar'],['stats','آمار و گزارش‌ها','chart'],['sessions','مشاوره و جلسات','chat'],['tasks','پیگیری‌ها','note'],['settings','تنظیمات','tune'],['support','پشتیبانی','compass']];
    const shortcuts=[['group','برنامهٔ گروهی','calendar'],['invite','دعوت دانش‌آموز','person_add'],['plans','برنامهٔ فردی','book'],['stats','تحلیل پیشرفته','chart'],['export','گزارش دانش‌آموز','download']];
    const $=s=>host.querySelector(s);
    const name=u=>all.find(m=>m.user===u)?.name||u;
    const when=n=>new Date(n).toLocaleString('fa-IR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
    const dayLabel=d=>new Date(d+'T12:00Z').toLocaleDateString('fa-IR',{month:'short',day:'numeric'});
    const empty=t=>'<div class="rvcoach-empty">'+esc(t)+'</div>';
    const avatar=u=>'<span class="rvcoach-face" data-portrait="'+esc(u)+'">'+esc(name(u).charAt(0))+'</span>';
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
    let initial=destination;
    host.innerHTML=`<div class="rvcoach-tools">
        <div class="rvcoach-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" aria-label="جست‌وجو" placeholder="جست‌وجو در دانش‌آموزان، درس‌ها و ابزارها"><div hidden></div></div>
</div>
        <div class="rvcoach-error" role="alert"></div><div class="rvcoach-body" aria-live="polite"></div>
        <dialog class="rvcoach-pop"></dialog>`;
    const body=$('.rvcoach-body'),pop=$('dialog');
    let frame,entryTimer;
    const motion=window.matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
    function spotlight(e){
        if(!motion.matches)return;
        const el=e.target.closest('.rvcoach-actions button,.rvcoach-tiles button,.cw-short button');
        if(!el)return;
        cancelAnimationFrame(frame);
        frame=requestAnimationFrame(()=>{
            const rect=el.getBoundingClientRect();
            el.style.setProperty('--mx',(e.clientX-rect.left)+'px');
            el.style.setProperty('--my',(e.clientY-rect.top)+'px');
        });
    }
    host.addEventListener('pointermove',spotlight);
    root.addEventListener('pointermove',spotlight);
    function enter(){
        clearTimeout(entryTimer);
        body.classList.add('entering');
        entryTimer=setTimeout(()=>body.classList.remove('entering'),750);
    }
    const err=e=>{$('.rvcoach-error').textContent=e?.message||''};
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
        pop.innerHTML='<div class="rvcoach-title"><h3>'+esc(title)+'</h3>'+action('close','بستن','close')+'</div>'+content+'<p role="alert"></p>';
        pop.showModal();
    }
    function title(t,k,label='مشاهدهٔ همه'){
        return '<div class="rvcoach-title"><h3>'+t+'</h3>'+(k?action(k,label+' ←'):'')+'</div>';
    }
    function row(m){
        const date=recent(m);
        const info=[m.grade,m.live?.subject|| (date?(m.activity[0]?.at===date||m.live?.start===date?when(date):dayLabel(new Date(date).toISOString().slice(0,10))):'بدون فعالیت اخیر')].filter(Boolean).join(' · ');
        return action('record',avatar(m.user)+'<span><b>'+esc(m.name)+'</b><small>'+esc(info)+'</small></span><small class="rvcoach-time">امروز · '+duration(m.times.at(-1))+'</small><em class="'+(m.live?'live':m.alerts.length?'warn':'')+'">'+status(m)+'</em>'+icon('chevron_left'),'','rvcoach-row',m.user);
    }
    function timeline(){
        const recent=all.flatMap(m=>m.activity.map(e=>({...e,user:m.user}))).sort((a,b)=>b.at-a.at);
        const labels={link:'اتصال جدید',session:'جلسه',booking:'درخواست جلسه',feedback:'بازخورد',profile:'هدف',exam:'آزمون',checkin:'حال امروز',invoice:'بسته',review:'گزارش',study:'مطالعه',plan:'برنامه'};
        return recent.slice(0,page==='main'?3:60).map(e=>action('record',icon(e.type==='study'?'check':e.type==='plan'?'calendar':'note')+'<span><b>'+esc(name(e.user))+' · '+esc(labels[e.type])+'</b><small>'+esc(e.title)+' · '+when(e.at)+'</small></span>','','rvcoach-row rvcoach-event',e.user)).join('')||empty('فعالیتی ثبت نشده است.');
    }
    function donut(){
        const counts=[all.filter(m=>m.alerts.length).length,all.filter(m=>!m.alerts.length&&m.planned&&pct(m)===100).length];
        counts.push(all.length-sum(counts));
        const values=counts.map(n=>n*100/(all.length||1));
        return '<div class="rvcoach-ring"><div style="background:'+(all.length?'conic-gradient(#ffab45 '+values[0]+'%,#12c99a 0 '+(values[0]+values[1])+'%,#287eff 0)':'var(--soft)')+'"><b>'+fa(all.length)+'<small>دانش‌آموز</small></b></div><section>'+['نیاز به پیگیری','تکمیل برنامه','سایر دانش‌آموزان'].map((t,i)=>'<p>'+t+' <b>'+fa(counts[i])+'</b></p>').join('')+'</section></div>';
    }
    function reminders(full=false){
        const entries=tasks.items.filter(t=>!target||t.user===target).map(t=>({...t,task:true}));
        for(const m of all)if(!target||target===m.user)for(const e of m.appointments)entries.push({due:e.start,user:m.user,title:e.title+' · '+(e.confirmed?'تأیید شده':'در انتظار تأیید')});
        return entries.filter(t=>full||!t.done).sort((a,b)=>Number(!!a.done)-Number(!!b.done)||a.due-b.due).slice(0,full?Infinity:3).map(t=>
            '<div class="rvcoach-rem '+(t.done?'done':'')+'">'+(t.task?action('toggle',t.done?'بازگشایی':'انجام شد','','rvcoach-tick',t.id):action('meeting',icon('calendar')+'جلسه','','rvcoach-tick',t.user))+
            '<span>'+esc(t.title)+'<small>'+esc(name(t.user))+'</small></span><time>'+when(t.due)+'</time>'+(full&&t.task?action('remove','حذف','','',t.id):'')+'</div>').join('')||empty('پیگیری یا جلسه‌ای در صف نیست.');
    }
    const updateReason=m=>!m.planned?'بدون برنامه':m.done===m.planned?'برنامه کامل شده':m.alerts.includes('تسک عقب‌افتاده')?'تسک عقب‌افتاده':'';
    const dateFormat=new Intl.DateTimeFormat('fa-IR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Tehran'});
    function clock(){
        const now=Date.now();
        const next=all.flatMap(m=>m.appointments.filter(e=>e.confirmed&&e.start>now).map(e=>({start:e.start,name:m.name}))).sort((a,b)=>a.start-b.start)[0];
        let timer='جلسه‌ای قطعی نشده',info='مشاهدهٔ درخواست‌ها';
        if(next){
            const sec=Math.ceil((next.start-now)/1000);
            timer=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>Utils.toPersianDigits(String(n).padStart(2,'0'))).join(':');
            info='تا جلسه با '+esc(next.name);
        }
        return '<span><small>امروز</small><b>'+dateFormat.format(now)+'</b></span><span><bdi dir="ltr" class="'+(next?'clock-digits':'')+'">'+timer+'</bdi><small>'+info+'</small></span>';
    }
    const tick=setInterval(()=>{
        const el=$('.rvcoach-agenda');
        if(el&&!document.hidden)el.innerHTML=clock();
    },1000);
    function summary(){
        return '<div class="rvcoach-kpis rvcoach-actions">'+
            action('builder','<i>'+icon('note')+'</i><span><b>ورود به آزمون‌ساز</b><small>نسخهٔ آزمایشی</small></span>','','rvcoach-card')+
            action('updates','<i>'+icon('calendar')+'</i><span><b>به‌روزرسانی برنامه</b><small>'+fa(all.filter(updateReason).length)+' دانش‌آموز نیازمند بررسی</small></span>','','rvcoach-card')+
            action('sessions',clock(),'','rvcoach-card rvcoach-agenda')+'</div>';
    }
    function updates(){
        return '<section class="rvcoach-card">'+title('نیازمند به‌روزرسانی برنامه','main','بازگشت')+
        '<p>شاگردهای بدون برنامه، با برنامهٔ تمام‌شده یا تسک عقب‌افتاده. برای تنظیم برنامه روی نام شاگرد بزن.</p>'+
        (all.filter(updateReason).map(m=>action('plan',avatar(m.user)+'<span><b>'+esc(m.name)+'</b><small>'+updateReason(m)+'</small></span>تنظیم برنامه '+icon('chevron_left'),'','rvcoach-row',m.user)).join('')||empty('فعلاً برنامه‌ای نیاز به بررسی ندارد.'))+'</section>';
    }
    function builder(){
        return '<section class="rvcoach-card rvcoach-builder">'+icon('note')+'<small>نسخهٔ آزمایشی</small><h2>آزمون‌ساز روند</h2><p>اینجا فضای ساخت آزمون برای شاگردهای توست. ساخت و ارسال آزمون هنوز فعال نشده.</p>'+action('main','بازگشت به داشبورد','arrow','rvcoach-primary')+'</section>';
    }
    let span=7;
    const duration=n=>fa(Math.floor(n/60))+' ساعت'+(n%60?' و '+fa(n%60)+' دقیقه':'');
    function compare(){
        const mins=m=>sum(m.minutes.slice(-span));
        const sorted=[...all].sort((a,b)=>mins(b)-mins(a)||recent(b)-recent(a));
        const max=mins(sorted[0]||{minutes:[]})||1;
        return '<div class="rvcoach-title"><h3>مقایسهٔ زمان مطالعه</h3><select aria-label="دورهٔ مقایسه" data-filter="span">'+[[1,'امروز'],[7,'۷ روز اخیر'],[30,'۳۰ روز اخیر']].map(([n,t])=>'<option value="'+n+'"'+selected(n,span)+'>'+t+'</option>').join('')+'</select></div><div class="rvcoach-ranks">'+
            (sorted.map(m=>action('record','<b>'+esc(m.name)+'</b><small>'+duration(mins(m))+'</small><span><i style="width:'+100*mins(m)/max+'%"></i></span>','','rvcoach-rank',m.user)).join('')||empty('هنوز دانش‌آموزی متصل نشده است.'))+'</div>';
    }
    function home(){
        const shade=localStorage.getItem('coach-banner:'+ctx.me)||'#6841bd';
        return '<section class="rvcoach-hero"><img src="images/advisor-growth.png" alt=""><div><small>روند · میز مشاوره</small><h2>هر شاگرد، یک مسیر برای رشد</h2><label>رنگ بنر <input type="color" aria-label="رنگ بنر" value="'+(/^#[0-9a-f]{6}$/i.test(shade)?shade:'#6841bd')+'"></label></div></section>'+summary()+'<div class="rvcoach-pair"><section class="rvcoach-card">'+title('دانش‌آموزان من','students')+'<div class="rvcoach-list">'+
            ([...all].sort((a,b)=>recent(b)-recent(a)).slice(0,12).map(row).join('')||empty('اولین دانش‌آموز را دعوت کن.'))+'</div></section><section class="rvcoach-card rvcoach-compare">'+compare()+'</section></div>'+
            '<div class="rvcoach-mid"><section class="rvcoach-card rvcoach-graph"></section><section class="rvcoach-card">'+title('عملیات سریع')+'<div class="rvcoach-tiles">'+shortcuts.map(([k,t,i])=>action(k,t,i)).join('')+'</div></section></div>'+
            '<div class="rvcoach-low"><section class="rvcoach-card">'+title('آخرین فعالیت‌ها','activity')+timeline()+'</section><section class="rvcoach-card">'+title('وضعیت دانش‌آموزان')+donut()+'</section><section class="rvcoach-card">'+title('وظایف و یادآوری‌ها','tasks')+reminders()+action('new','افزودن یادآوری','plus')+'</section></div>';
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
        const area=$('.rvcoach-graph');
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
            return `<linearGradient id="rvcoach-gradient${k}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient>
                <path d="${path} L${x(data.length-1)} 172 H${x(0)}Z" fill="url(#rvcoach-gradient${k})"/>
                <path d="${path}" stroke="${color}" fill="none" stroke-width="3"/>`+pts.map(([a,b])=>'<circle cx="'+a+'" cy="'+b+'" r="'+(pts.length>15?2:4.5)+'" fill="'+color+'" stroke="white"/>').join('');
        }
        const ticks=data.map((r,i)=>i===data.length-1||i%Math.ceil(data.length/6)===0&&i<data.length-Math.ceil(data.length/10)?'<text x="'+x(i)+'" y="199">'+r[0]+'</text>':'').join('');
        const legend=labels.map((t,i)=>'<span class="rvcoach-series">'+t+'</span>').join('');
        const chartTitle=target?'روند مطالعهٔ '+esc(name(target)):'آمار کلی مشاوره';
        area.innerHTML='<div class="rvcoach-title"><h3>'+chartTitle+'</h3><select aria-label="نوع نمودار" data-filter="mode"><option value="study">مطالعه</option><option value="plan"'+selected(mode,'plan')+'>برنامهٔ فعلی</option></select></div><div class="rvcoach-legend">'+legend+
            (!planned?'<select aria-label="بازهٔ گزارش" data-filter="range">'+[[1,'امروز'],[7,'۷ روز اخیر'],[30,'۳۰ روز اخیر'],[0,'بازه دلخواه']].map(([n,t])=>'<option value="'+n+'"'+selected(n,range)+'>'+t+'</option>').join('')+'</select>':'')+'</div>'+
            (!range&&!planned?'<div class="rvcoach-filter">'+['from','to'].map((k,i)=>'<label>'+(i?'تا':'از')+'<input type="date" data-filter="'+k+'" min="'+(all[0]?.dates[0]||'')+'" max="'+(all[0]?.dates.at(-1)||'')+'" value="'+(i?to:from)+'"></label>').join('')+'</div>':'')+
            (!group.length?empty('پس از اتصال دانش‌آموز، آمار اینجا نمایش داده می‌شود.'):!data.length?empty('یک بازهٔ معتبر در ۶۰ روز اخیر انتخاب کن.'):
            '<svg class="rvcoach-plot" viewBox="0 0 526 210" role="img" aria-label="'+labels.join(' و ')+'"><g class="rvcoach-grid">'+grid+'</g>'+line(1,'#2083ff')+line(2,'#954eff')+ticks+'<path class="rvcoach-cursor" stroke="#6c8cdb" stroke-dasharray="4 4"/></svg><input aria-label="روز نمودار" dir="ltr" type="range" min="0" max="'+(data.length-1)+'" value="'+(data.length-1)+'"><output></output>');
        const slider=area.querySelector('[type=range]');
        if(slider){
            const inspect=i=>{const [d,a,b]=data[i];area.querySelector('output').textContent=d+' · '+fa(a)+' ساعت · '+fa(b)+(planned?' ساعت تکمیل‌شده':' نفر فعال');slider.value=i;area.querySelector('.rvcoach-cursor').setAttribute('d','M'+x(i)+' 12V172')};
            slider.oninput=()=>inspect(+slider.value);
            const plot=area.querySelector('.rvcoach-plot');
            plot.onpointermove=plot.onpointerdown=e=>{
                const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse());
                inspect(Math.max(0,Math.min(data.length-1,Math.round((point.x-36)/454*(data.length-1)))));
            };
            inspect(data.length-1);
        }
        if(!$('.rvcoach-extra'))return;
        const mins=sum(series.map(r=>r[1]*60));
        const activeDays=sum(series.map(r=>r[2]));
        const students=group.map(m=>({m,values:dates.map(d=>m.minutes[m.dates.indexOf(d)]||0)}));
        $('.rvcoach-extra').innerHTML='<section class="rvcoach-card">'+title('گزارش مطالعه'+(dates.length?' · '+dayLabel(dates[0])+' تا '+dayLabel(dates.at(-1)):''))
            +'<p>'+hours(mins)+' ساعت مطالعه · استمرار '+(group.length&&dates.length?fa(100*activeDays/(group.length*dates.length))+'٪':'—')+' از روزهای ممکن</p><p>برنامهٔ فعلی · '+fa(sum(plan.map(r=>r[1])))+' ساعت هدف · '+fa(sum(plan.map(r=>r[2])))+' ساعت تسک تکمیل‌شده</p>'
            +students.map(({m,values})=>action('record',esc(m.name)+' · '+hours(sum(values))+' ساعت · '+fa(values.filter(Boolean).length)+' روز فعال · '+fa(pct(m))+'٪ برنامه','','rvcoach-row',m.user)).join('')+'</section>'+
            '<section class="rvcoach-card">'+title('تفکیک درس‌ها')+'<small>فقط تایمر فردی و گزارش‌های دستی دارای تاریخ</small>'+([...subjects].sort((a,b)=>b[1]-a[1]).map(([s,n])=>'<p>'+esc(s)+' · '+fa(n)+' دقیقه</p>').join('')||empty('گزارش درسی در این بازه ثبت نشده.'))+'</section>';
    }
    const track=m=>m.grade.match(/تجربی|ریاضی|انسانی|هنر|فنی|کاردانش/)?.[0]||'';
    const unique=f=>[...new Set(all.map(f).filter(Boolean))];
    function directory(){
        const filter=(key,label,values)=>'<select aria-label="'+label+'" data-filter="'+key+'"><option value="">'+label+'</option>'+options(values,filters[key])+'</select>';
        return '<section class="rvcoach-card">'+title('دانش‌آموزان · '+fa(all.length),'invite','دعوت جدید')+'<div class="rvcoach-filter"><input type="search" aria-label="جست‌وجوی دانش‌آموز" placeholder="نام یا نام کاربری" value="'+esc(filters.q)+'" id="rvcoach-find">'+filter('grade','همهٔ پایه‌ها',unique(m=>m.grade))+(unique(track).length?filter('track','همهٔ رشته‌ها',unique(track)):'')+filter('state','همهٔ وضعیت‌ها',unique(status))+'<select data-filter="sort" aria-label="ترتیب"><option value="recent">آخرین فعالیت</option><option value="done"'+selected(filters.sort,'done')+'>درصد تکمیل</option><option value="study"'+selected(filters.sort,'study')+'>مطالعهٔ هفته</option></select></div><div class="rvcoach-people"></div></section>';
    }
    function roster(){
        const f=filters;
        const score=m=>f.sort==='done'?pct(m):f.sort==='study'?m.week:recent(m);
        const list=all.filter(m=>find(m,f.q)&&(!f.grade||f.grade===m.grade)&&(!f.track||f.track===track(m))&&(!f.state||f.state===status(m))).sort((a,b)=>score(b)-score(a));
        const start=f.page*12;
        $('.rvcoach-people').innerHTML=(list.slice(start,start+12).map(m=>'<div class="rvcoach-person">'+row(m)+'<small>'+hours(m.week)+' ساعت · '+fa(pct(m))+'٪ برنامه</small>'+action('plan','برنامه','calendar','',m.user)+action('meeting','جلسات','timer','',m.user)+'</div>').join('')||empty('دانش‌آموزی پیدا نشد.'))+
            (start?action('prev','قبلی'):'')+(list.length>start+12?action('next','بعدی'):'');
        pictures();
    }
    const tools=[['study-rooms','اتاق مطالعه'],['pomodoro','پومودورو'],['schedule','برنامه'],['chat','پیام‌رسان'],['ai-assistant','هوش مصنوعی'],['stats','آمار شخصی'],['flashcards','فلش‌کارت'],['gamification','لیگ و دوستان']];
    function draw(){
        const detail=page==='detail';
        document.body.classList.toggle('rvcoach-detail',detail);
        body.hidden=detail;
        App.highlightAdvisor(detail?'students':['builder','updates'].includes(page)?'main':page);
        if(detail){body.innerHTML='';return}
        if(!loaded){body.innerHTML='<div class="rvcoach-loading" role="status">دریافت اطلاعات مشاوره…</div>';return}
        const person='<select aria-label="انتخاب دانش‌آموز" data-filter="target">'+selectPeople(target)+'</select>';
        if(page==='builder')body.innerHTML=builder();
        if(page==='updates')body.innerHTML=updates();
        if(page==='main')body.innerHTML=home();
        if(page==='students'){body.innerHTML=directory();roster()}
        if(page==='stats')body.innerHTML='<div class="rvcoach-filter">'+person+action('print','چاپ یا ذخیرهٔ PDF','download','rvcoach-primary')+'</div><section class="rvcoach-card rvcoach-graph"></section><div class="rvcoach-extra"></div>';
        if(page==='activity')body.innerHTML='<section class="rvcoach-card">'+title('فعالیت‌های اخیر')+timeline()+'</section>';
        if(page==='tasks'||page==='sessions'){
            const meetings=all.flatMap(m=>m.appointments.map(e=>({...e,user:m.user}))).filter(e=>!target||e.user===target).sort((a,b)=>a.start-b.start);
            body.innerHTML='<section class="rvcoach-card">'+title(page==='tasks'?'کارها و یادآوری‌های شخصی':'جلسات پیش رو')+
                '<div class="rvcoach-filter">'+person+action('new','یادآوری جدید','plus','rvcoach-primary')+(page==='sessions'?action('book','تعیین جلسه و تاریخچه','calendar'):'')+'</div>'+
                (page==='tasks'?reminders(true):(meetings.map(e=>action('meeting',avatar(e.user)+'<span><b>'+esc(name(e.user))+' · '+esc(e.title)+'</b><small>'+when(e.start)+'</small></span><em>'+(e.confirmed?'تأیید شده':e.by===ctx.me?'منتظر دانش‌آموز':'بررسی درخواست')+'</em>','','rvcoach-row',e.user)).join('')||empty('جلسه‌ای در صف نیست.')))+
                (page==='sessions'?'<h3>تاریخچه و یادداشت‌ها</h3>'+all.filter(m=>!target||target===m.user).map(m=>action('meeting',esc(m.name)+' · پروندهٔ جلسات','chat','rvcoach-row',m.user)).join(''):'')+'</section>';
        }
        if(page==='settings')body.innerHTML='<section class="rvcoach-card">'+title('تنظیمات مشاوره')+action('profile','پروفایل و حساب کاربری','user')+action('guide','راهنمای مشاوره','book')+action('public','معرفی عمومی مشاور','book')+action('billing','مدیریت مالی','chart')+action('mail','اطلاعیه و دعوت خصوصی','mail')+'</section>';
        if(page==='tools')body.innerHTML='<section class="rvcoach-card">'+title('ابزارهای روند')+tools.map(([key,t])=>action('tool',t,'chevron_left','rvcoach-row',key)).join('')+'</section>';
        if(page==='support')body.innerHTML='<section class="rvcoach-card">'+title('پشتیبانی روند')+'<p>برای راهنمایی با پشتیبانی روند در تلگرام تماس بگیر.</p><a dir="ltr" href="https://t.me/kiankakii" rel="noopener" target="_blank">@kiankakii</a>'+action('guide','راهنمای شروع','book')+'</section>';
        const tint=$('.rvcoach-hero input');if(tint)tint.closest('section').style.setProperty('--tone',tint.value);
        chart();if(page!=='students')pictures();
    }
    function go(next,u=''){
        page=next;target=u;
        ;
        err();draw();enter();root.parentElement.scrollTop=0;
    }
    function choose(kind){
        if(!all.length)return dispatch('invite');
        const label={group:'دانش‌آموز مبنا را انتخاب کن و در بخش انتشار، افراد دیگر را تیک بزن.',plans:'برنامهٔ کدام دانش‌آموز را می‌خواهی؟',export:'برای کدام دانش‌آموز گزارش می‌خواهی؟'}[kind]||'دانش‌آموز را انتخاب کن.';
        modal(label,'<form data-job="choose"><input type="hidden" name="kind" value="'+kind+'"><select required name="user" aria-label="نام دانش‌آموز">'+selectPeople(target,'انتخاب دانش‌آموز')+'</select><button class="rvcoach-primary">ادامه</button></form>');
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
        $('.rvcoach-search div').hidden=true;$('.rvcoach-search input').value='';
        ;
        if(['builder','updates','main','students','stats','sessions','tasks','activity','tools','settings','support'].includes(key))return go(key);
        if(['plans','group','export','book','billing','mail'].includes(key))return choose(key);
        if(key==='record'||key==='plan'||key==='meeting'){
            go('detail',ref);openRecord(ref,key==='record'?'home':key==='plan'?'planner':'session');return;
        }
        if(key==='invite'||key==='public'){
            go('detail');
            invite(key);return;
        }
        if(key==='guide')return modal('شروع کار با روند','<p>۱. نام کاربری دانش‌آموز را وارد کن تا دعوت به صفحهٔ خانه‌اش برسد.</p><p>۲. بعد از پذیرش، فهرست را تازه کن. برای تنظیم برنامه، درس و زمان را به پیش‌نویس اضافه کن و انتشار را بزن.</p><p>۳. در پروندهٔ هر دانش‌آموز، گزارش‌ها، آزمون‌ها و درخواست جلسه را بررسی کن.</p>'+action('invite','دعوت دانش‌آموز','person_add','rvcoach-primary'));
        if(key==='new')return modal('یادآوری شخصی','<form data-job="new"><label>عنوان<input name="title" maxlength="100" required></label><label>زمان به وقت دستگاه<input required type="datetime-local" name="due"></label><label>مرتبط با<select name="user">'+selectPeople(target,'بدون دانش‌آموز')+'</select></label><button class="rvcoach-primary">ذخیرهٔ یادآوری</button></form>');
        if(key==='toggle'||key==='remove'){if(key==='toggle'||confirm('یادآوری حذف شود؟'))task({action:key,id:ref});return}
        if(key==='profile')return App.navigate('profile');
        if(key==='tool')return App.navigate(ref);
        if(key==='print')return window.print();
        if(key==='refresh')return App.navigate('coaching');
        if(key==='logout')return Auth.logout();
        if(key==='bell')return Community.open();

        if(key==='next'||key==='prev'){filters.page+=key==='next'?1:-1;roster()}
    }
    host.onclick=e=>{
        const el=e.target.closest('[data-act]');

        if(el)dispatch(el.dataset.act,el.dataset.key);
        else if(!e.target.closest('.rvcoach-search')){$('.rvcoach-search div').hidden=true;}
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
        if(k==='span'){span=+v;$('.rvcoach-compare').classList.add('changed');$('.rvcoach-compare').innerHTML=compare();return}
        if(k==='target'){target=v;draw();return}
        if(Object.hasOwn(filters,k)){filters[k]=v;filters.page=0;roster();return}
        if(k==='range')range=+v;
        if(k==='mode')mode=v;
        if(k==='from')from=v;
        if(k==='to')to=v;
        chart();
    };
    host.oninput=e=>{
        if(e.target.type==='color'){e.target.closest('section').style.setProperty('--tone',e.target.value);localStorage.setItem('coach-banner:'+ctx.me,e.target.value);return}
        if(e.target.id==='rvcoach-find'){filters.q=e.target.value;filters.page=0;roster()}
        if(!e.target.matches('.rvcoach-search input'))return;
        const q=norm(e.target.value),box=$('.rvcoach-search div');
        box.hidden=!q;
        box.innerHTML=q?(all.filter(m=>find(m,q)).slice(0,6).map(row).join('')+[...links,...shortcuts].filter(([,t])=>norm(t).includes(q)).map(([k,t,i])=>action(k,t,i)).join('')||empty('نتیجه‌ای پیدا نشد.')):'';
        if(q)pictures();
    };
    host.onkeydown=e=>{if(e.key==='Escape'){$('.rvcoach-search div').hidden=true;}};
    draw();
    api(endpoint+'&desk=1').then(data=>{if(host.isConnected&&!saving){tasks=data;draw()}}).catch(err);
    return {
        update(items){
            const first=!loaded;if(first)enter();all=items;loaded=true;
            if(initial&&links.some(([k])=>k===initial)){const k=initial;initial=null;draw();dispatch(k);return}
            if(!host.isConnected||page==='detail'||pop.open||(!first&&body.contains(document.activeElement)))return;
            draw();
        },
        navigate:go,section(k){if(!loaded)return false;dispatch(k);return true},
        close(){clearTimeout(entryTimer);cancelAnimationFrame(frame);root.removeEventListener('pointermove',spotlight);clearInterval(tick);host.remove();document.body.classList.remove('advisor-mode','rvcoach-detail')}
    };
}
