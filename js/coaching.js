window.Coaching=(()=>{
    const root=document.querySelector('#view-coaching');
    const endpoint='/api/admin-students?coaching=1';
    const esc=v=>String(v??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';');
    const fa=n=>Number(n).toLocaleString('fa-IR',{maximumFractionDigits:1});
    const date=n=>new Date(n).toLocaleString('fa-IR',{dateStyle:'medium',timeStyle:'short'});
    const labels={review:'بررسی گزارش',session:'جلسه',booking:'درخواست جلسه',feedback:'بازخورد',profile:'هدف تحصیلی',checkin:'حال امروز',invoice:'بسته مشاوره',exam:'آزمون'};
    const tabs={home:'پرونده',mail:'پیام و دعوت',planner:'تقویم هفتگی',reports:'گزارش‌ها',session:'جلسات',exam:'آزمون‌ها',feedback:'پیگیری',invoice:'مالی'};
    const groups={session:['session','booking'],feedback:['feedback','checkin','profile'],exam:['exam'],invoice:['invoice']};
    const btn=(action,title,ref='')=>`<button type="button" data-do="${action}" data-ref="${esc(ref)}">${esc(title)}</button>`;
    const field=(name,title,type='text',extra='')=>`<label>${title}<input required name="${name}" type="${type}" ${extra}></label>`;
    let ctx,student,log,tab='home',seq=0,busy=false;
    const isCoach=()=>ctx.role==='advisor';
    const same=()=>Storage.getCurrentUser()?.username===ctx?.me && root.classList.contains('active');
    async function api(url,body){
        const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
        const data=await r.json();
        if(!r.ok)throw Error(data.error||'درخواست انجام نشد.');
        return data;
    }
    let desk;
    function clear(keep=false){
        if(!keep){desk?.close();desk=null}
        seq++;clearInterval(poll);metrics=[];busy=false;ctx=log=student=null;root.replaceChildren();
    }
    function error(e){
        if(desk)desk.navigate('detail');
        const msg=root.querySelector('[role=alert]');
        if(msg)msg.textContent=e.message;
        else root.innerHTML='<div role="alert">'+esc(e.message)+'</div>'+btn('reload','تلاش دوباره');
    }
    async function init(target,destination){
        clear(Boolean(target));
        const id=seq,account=Storage.getCurrentUser()?.username;
        if(destination&&Object.hasOwn(tabs,destination))tab=destination;
        else if(!target)tab=Object.hasOwn(tabs,destination)?destination:'home';
        root.innerHTML='<div role="status">در حال دریافت پرونده…</div>';
        try{
            const data=await api(endpoint);
            if(id!==seq||data.me!==account||account!==Storage.getCurrentUser()?.username)return;
            ctx=data;
            if(isCoach()&&!desk){
                if(!document.getElementById('advisor-css')){
                    const css=document.createElement('link');
                    css.id='advisor-css';css.rel='stylesheet';css.href='/css/advisor-desk.css';document.head.append(css);
                }
                const mod=await import('./advisor-desk.js');
                if(id!==seq||!same())return;
                desk=mod.mount({root,ctx,api,endpoint,esc,fa,openRecord:init,invite:key=>{
                    if(key==='public'&&tab!=='home'){tab='home';render()}
                    const panel=root.querySelector(key==='invite'?'.cw-manage':'form[data-action=publicCard]');
                    const details=panel?.closest('details');
                    if(details){details.open=true;details.scrollIntoView({block:'start'});panel.querySelector('input')?.focus()}
                }});
            }
            if(ctx.role==='student') Storage.getCurrentUser().advisor=ctx.advisor;
            student=isCoach()?(ctx.students.includes(target)?target:ctx.students[0]):ctx.advisor?ctx.me:null;
            const result=student?await api(endpoint+'&student='+encodeURIComponent(student)):null;
            if(id!==seq||!same())return;
            log=result;render();
            if(student||isCoach()){
                await refreshMetrics();
                if(id===seq&&same()&&isCoach())poll=setInterval(()=>{if(!document.hidden&&!busy)refreshMetrics()},60000);
            }
        }catch(e){if(id===seq)error(e)}
    }
    let metrics=[],poll;
    const total=(key)=>metrics.reduce((sum,m)=>sum+(m[key]||0),0);
    function dashboard(){
        const current=metrics.find(m=>m.user===student);
        if(!current)return '';
        const value=(label,n)=>'<section><small>'+label+'</small><strong>'+fa(n)+'</strong></section>';
        const cards=isCoach()&&!desk?'<div class="cw-kpis">'+value('دانش‌آموزان',metrics.length)+value('در حال مطالعه',metrics.filter(m=>m.live?.status==='focus').length)+value('میانگین دقیقهٔ امروز',Math.round(metrics.reduce((n,m)=>n+m.times.at(-1),0)/metrics.length))+value('گزارش بررسی‌نشده',total('pending'))+value('جلسات امروز',total('sessions'))+'</div>':'';
        const chart=current.times.slice(7).map((v,i)=>{
            const day=new Date(current.days[i+7]+'T12:00:00Z').toLocaleDateString('fa-IR',{weekday:'short',timeZone:'Asia/Tehran'});
            return '<div><small>'+fa(v)+'</small><i style="height:'+Math.max(2,Math.round(v*78/Math.max(1,...current.times.slice(7))))+'px"></i>'+day+'</div>';
        }).join('');
        const stats='<article><small>مطالعهٔ هفت روز اخیر · دقیقه</small><h3>'+fa(current.week)+' دقیقه · هفتهٔ قبل '+fa(current.previous)+'</h3>'+(current.week?'<div class="cw-chart">'+chart+'</div>':'<p>با اولین گزارش، نمودار مطالعهٔ این هفته اینجا نمایش داده می‌شود.</p>')+'<p>اجرای برنامه · '+fa(current.done)+' از '+fa(current.planned)+' تسک'+(current.planned?' · '+fa(Math.round(current.done*100/current.planned))+'٪':'')+'</p></article>';
        const consent='<article><h3>نمایش زنده برای مشاور</h3><p>نام درس، وضعیت تمرکز یا استراحت و زمان شروع تایمر برای مشاور فعلی قابل مشاهده می‌شود. در هر زمان می‌توانی این دسترسی را قطع کنی.</p>'+btn('live',current.sharing?'قطع نمایش زنده':'فعال کردن نمایش زنده')+'</article>';
        const people=[...metrics].sort((a,b)=>b.alerts.length-a.alerts.length||b.pending-a.pending).map(m=>{
            const live=m.live;
            const elapsed=live?Math.max(0,Math.floor((Date.now()-live.start)/60000)):0;
            const status=live?(live.status==='focus'?'در حال مطالعه':'استراحت')+' · '+esc(live.subject)+' · '+fa(elapsed)+' دقیقه':m.sharing?'تایمر فعالی گزارش نشده':'نمایش زنده خاموش';
            return '<button data-do="student" data-ref="'+esc(m.user)+'" class="cw-person"><b>'+esc(m.user)+'</b><span>'+status+'</span><small>'+fa(m.times.at(-1))+' دقیقه امروز · '+fa(m.pending)+' گزارش جدید</small><em>'+esc(m.alerts.join(' · '))+'</em></button>';
        }).join('');
        return cards+'<div class="cw-grid">'+stats+(isCoach()?'<article><h3>پیگیری دانش‌آموزان</h3><input type="search" aria-label="جست‌وجوی دانش‌آموز" placeholder="جست‌وجوی نام کاربری" class="cw-search"><div class="cw-roster">'+people+'</div></article>':consent)+'</div>';
    }
    const analysisModes={
        trend:'روند مطالعه و افت احتمالی',
        plan:'برنامهٔ پیشنهادی هفت روز آینده',
        load:'بررسی حجم برنامه و ساعت پیشنهادی',
        exam:'تحلیل نتیجهٔ آزمون‌ها',
        family:'خلاصهٔ هفتگی برای والدین'
    };
    function aiBox(){
        return '<article><h3>دستیار مشاور</h3><p>با انتخاب یک تحلیل، آمار عددی مطالعه، حجم برنامه و نتایج آزمون بدون نام به سرویس هوش مصنوعی ارسال می‌شوند. پاسخ فقط پیش‌نویس است.</p><div class="cw-bar">'+
            Object.entries(analysisModes).map(([id,label])=>btn('analysis',label,id)).join('')+
            '</div><p class="cw-answer" role="status"></p></article>';
    }
    async function analyze(mode){
        const m=metrics.find(x=>x.user===student),out=root.querySelector('.cw-answer');
        if(!out||!Object.hasOwn(analysisModes,mode))return;
        if(!m){out.textContent='آمار هنوز آماده نیست. پس از دریافت آمار دوباره تلاش کن.';return}
        const subjects=new Map();
        const exams=log.events.filter(e=>e.type==='exam').slice(0,12).map(e=>{
            if(!subjects.has(e.title))subjects.set(e.title,subjects.size+1);
            return {lesson:subjects.get(e.title),total:e.total,correct:e.correct,wrong:e.wrong};
        });
        const nums={minutesOldestFirst:m.times,scheduledMinutes:m.scheduled,plannedTasks:m.planned,completedTasks:m.done,examsNewestFirst:exams};
        if(!m.week&&!m.previous&&!m.planned&&!exams.length){out.textContent='برای تحلیل، ابتدا برنامه، گزارش مطالعه یا نتیجهٔ آزمون ثبت کن.';return}
        const prompt='برای مشاور تحصیلی، به فارسی یک پیش‌نویس کاربردی بنویس. موضوع '+analysisModes[mode]+
            '. فقط از این اعداد استفاده کن. دقیقه‌های مطالعه مربوط به ۱۴ روز تا امروز از قدیم به جدید هستند. صفر ممکن است نبود ثبت باشد. برنامه مربوط به یک هفته است. آزمون‌ها از جدید به قدیم هستند و شماره درس شناسه است. از حدس علت یا تشخیص روانی خودداری کن. اگر داده کم است محدودیت را بگو. هیچ تغییری خودکار اعمال نمی‌شود. '+JSON.stringify(nums);
        out.textContent='در حال تحلیل…';
        const buttons=out.parentElement.querySelectorAll('button');
        buttons.forEach(b=>b.disabled=true);
        try{
            const r=await api('/api/ai',{mode:'assistant',messages:[{role:'user',content:prompt}],max_tokens:1100});
            const answer=r.choices?.[0]?.message?.content;
            if(!answer)throw Error('پاسخ دریافت نشد.');
            const legend=Array.from(subjects,([name,id])=>'درس '+fa(id)+' · '+name).join('، ');
            out.textContent=(legend?legend+'\n\n':'')+answer;
        }catch(e){out.textContent=e.message}
        finally{buttons.forEach(b=>b.disabled=false)}
    }

    function reports(){
        const reviews=log.events.filter(e=>e.type==='review');
        const manual=(log.reports||[]).map(r=>{
            const check=reviews.find(e=>e.ref===r.id);
            return '<article><small>گزارش دستی · '+esc(r.date)+'</small><h3>'+esc(r.subject)+' · '+fa(r.minutes)+' دقیقه</h3><p>'+esc(r.notes)+'</p>'+
                (check?'<b>'+esc(check.title)+'</b><p>'+esc(check.text)+'</p>':'در انتظار بررسی')+
                (isCoach()?'<div>'+btn('approve','تأیید',r.id)+btn('revise','درخواست اصلاح',r.id)+'</div>':'')+'</article>';
        }).join('');
        const focus=(log.records||[]).map(r=>'<article><small>تایمر فردی · '+esc(date(r.endedAt))+'</small><h3>'+esc(r.subject)+' · '+fa(Math.round(r.seconds/60))+' دقیقه</h3></article>').join('');
        const rows=(log.tasks||[]).map(t=>{
            const sum=(arr,key)=>arr.filter(r=>r.taskId===t.id).reduce((a,r)=>a+(Number(r[key])||0),0);
            const exams=log.events.filter(e=>e.type==='exam');
            return '<article><b>'+esc(t.subject)+'</b><p>برنامه '+fa(t.durationMinutes)+' · دستی '+fa(sum(log.reports,'minutes'))+' · تایمر '+fa(Math.round(sum(log.records,'seconds')/60))+' دقیقه</p><small>'+fa(sum(exams,'correct'))+' درست از '+fa(sum(exams,'total'))+' سؤال</small></article>';
        }).join('');
        return (rows?'<details><summary>مقایسهٔ برنامه با ۸۰ گزارش اخیر هر بخش</summary>'+rows+'</details>':'')+'<div class="cw-grid"><div><h3>گزارش دستی</h3>'+(manual||'گزارشی ثبت نشده')+'</div><div><h3>جلسات تایمر فردی</h3>'+(focus||'جلسه‌ای ثبت نشده')+'</div></div>';
    }
    async function refreshMetrics(){
        const id=seq;
        try{
            const data=await api(endpoint+'&overview=1');
            if(id!==seq||!same())return;
            metrics=data.items;desk?.update(metrics);
            const slot=root.querySelector('.cw-metrics');
            const heading=root.querySelector('header h2');
            const person=metrics.find(m=>m.user===student);
            if(isCoach()&&heading&&person)heading.textContent='پروندهٔ '+(person.name||student)+(person.grade?' · '+person.grade:'');
            if(slot&&!slot.querySelector('.cw-search')?.value&&!slot.contains(document.activeElement))slot.innerHTML=dashboard();
            const sum=root.querySelector('.cw-income');
            if(sum)sum.textContent=fa(total('simulated'));
        }catch(e){if(id===seq)error(e)}
    }
    let lastPulse='';
    async function sendPulse(){
        const user=Storage.getCurrentUser();
        if(!user||!window.Pomodoro?.coachingState)return;
        const advisor=localStorage.getItem('coach-live:'+user.username);
        if(!advisor)return;
        const state=Pomodoro.coachingState();
        const key=user.username+advisor+state.status;
        if(state.status==='idle'&&lastPulse===key)return;
        try{
            await api(endpoint,{action:'pulse',advisor,student:user.username,...state});
            lastPulse=key;
        }catch{}
    }
    setInterval(sendPulse,30000);

    function card(e){
        let detail='';
        if(e.type==='invoice'){
            detail=`<strong>${fa(e.amount)} تومان · ${fa(e.days)} روز</strong>`;
            if(e.simulatedAt){
                const end=e.simulatedAt+e.days*86400000;
                detail+='<p>پرداخت آزمایشی ثبت شد · پایان دوره '+date(end)+'</p>';
                if(end-Date.now()<3*86400000)detail+='<b>زمان تمدید دوره رسیده</b>';
            }else detail+=isCoach()?'<p>در انتظار پرداخت آزمایشی</p>':btn('pay','پرداخت آزمایشی',e.id);
        }
        if(e.type==='exam'){
            const raw=x=>(x.correct-x.wrong/3)*100/x.total;
            const before=log.events.slice(log.events.indexOf(e)+1).find(x=>x.type==='exam'&&x.title===e.title);
            detail=`<p>${fa(e.correct)} درست · ${fa(e.wrong)} غلط · ${fa(e.total-e.correct-e.wrong)} نزده</p>
                <strong>${fa(raw(e))}٪ با نمره منفی</strong>
                ${before?'<p>تغییر نسبت به آزمون قبلی این درس '+fa(raw(e)-raw(before))+' واحد درصد</p>':''}`;
        }
        if(e.type==='exam'){
            if(e.score!=null)detail+='<p>تراز '+fa(e.score)+'</p>';
            if(e.target!=null)detail+='<p>تراز هدف '+fa(e.target)+'</p>';
            if(isCoach())detail+=btn('remedy','برنامهٔ جبرانی',e.title);
        }
        if(e.start){
            detail='<strong>'+date(e.start)+'</strong>';
            if(e.confirmed)detail+='<p>تأیید شده</p>';
            else if(e.start<Date.now())detail+='<p>زمان درخواست گذشته</p>';
            else detail+=e.by===ctx.me?'<p>در انتظار تأیید '+(isCoach()?'دانش‌آموز':'مشاور')+'</p>':btn('confirm','تأیید جلسه',e.id);
        }
        return `<article><small>${labels[e.type]} · ${date(e.at)} · ${esc(e.by)}</small><h3>${esc(e.title)}</h3><p>${esc(e.text)}</p>${detail}</article>`;
    }
    function editor(){
        const action=({session:isCoach()?'session':'booking',exam:'exam',invoice:isCoach()?'invoice':null,feedback:isCoach()?'feedback':'checkin',home:'profile'})[tab];
        if(!action)return '';
        let fields=field('title',({profile:'دانشگاه و رشتهٔ هدف',exam:'درس',invoice:'نام بسته',checkin:'روحیه و انرژی امروز'})[action]||'موضوع','text','maxlength="100"');
        if(tab==='session')fields+=field('start','زمان به وقت دستگاه','datetime-local');
        if(tab==='exam')fields+=field('total','کل سؤال‌ها','number','min="1"')+field('correct','درست','number','min="0"')+field('wrong','غلط','number','min="0"');
        if(tab==='exam')fields+='<label>تراز (اختیاری)<input type="number" min="0" max="100000" name="score"></label><label>تراز هدف (اختیاری)<input type="number" min="0" max="100000" name="target"></label><label>تسک مرتبط<select name="taskId"><option value="">بدون اتصال</option>'+(log.tasks||[]).map((t,i)=>'<option value="'+esc(t.id)+'">'+fa(i+1)+' · '+esc(t.subject)+' · '+fa(t.durationMinutes)+' دقیقه</option>').join('')+'</select></label>';
        if(tab==='invoice')fields+=field('amount','مبلغ به تومان','number','min="1"')+field('days','مدت به روز','number','min="1" max="365"');
        return `<form data-action="${action}"><h3>${action==='booking'?'درخواست جلسه با مشاور':'ثبت '+labels[action]}</h3>${action==='booking'?'<p>موضوع و زمان پیشنهادی را بنویس. بعد از ارسال، وضعیت تأیید مشاور را همین‌جا می‌بینی.</p>':''}${fields}
            <label>${tab==='home'?'نقاط قوت و موارد نیازمند تمرین':'توضیحات مشترک'}<textarea maxlength="800" name="text" rows="3"></textarea></label>
            <button type="submit">${action==='booking'?'ارسال درخواست جلسه':'ثبت '+labels[action]}</button></form>`;
    }
    function familyPanel(){
        const incoming=(ctx.received||[]).map(r=>'<details><summary>گزارش خانواده · '+esc(r.student)+'</summary>'+r.reports.map(e=>{
            const score=e.type==='exam'?'<b>'+fa(e.correct)+' درست از '+fa(e.total)+' سؤال · '+fa(e.wrong)+' غلط</b>':'';
            return '<article><small>'+date(e.at)+'</small><h3>'+esc(e.title)+'</h3>'+score+'<p>'+esc(e.text)+'</p></article>';
        }).join('')+'</details>').join('');
        const revoke=ctx.family?'<aside>گزارش‌های منتخب برای '+esc(ctx.family)+' قابل مشاهده است. '+btn('revokeFamily','لغو دسترسی')+'</aside>':'';
        const reports=log?.events.filter(e=>['exam','feedback'].includes(e.type))||[];
        if(isCoach()||!reports.length)return incoming+revoke;
        return incoming+revoke+'<details><summary>اشتراک گزارش با والدین</summary><form data-action="shareFamily"><p>فقط موارد انتخابی برای حساب واردشده نمایش داده می‌شوند. ارسال جدید جایگزین گزارش‌های قبلی می‌شود. نام کاربری را دقیق بررسی کن.</p>'+
            field('parent','نام کاربری حساب والد','text','maxlength="32"')+
            reports.slice(0,20).map(e=>'<label class="cw-share"><input type="checkbox" name="ids" value="'+esc(e.id)+'">'+esc(e.title)+' · '+date(e.at)+'<br>'+esc(e.text)+'</label>').join('')+
            '<button type="submit">اشتراک موارد انتخابی</button></form></details>';
    }
    async function mailbox(slot){
        const page=seq;
        slot.innerHTML=(isCoach()?`<form data-action="announce">
            <h3>پیام و دعوت گروهی</h3>
            <div class="cp-students">${ctx.students.map(u=>'<label><input type="checkbox" name="targets" value="'+esc(u)+'" '+(student===u?'checked':'')+'>'+esc(u)+'</label>').join('')}</div>
            <label>متن پیام<textarea required name="text" maxlength="300" rows="3"></textarea></label>
            <label>زمان ارسال به وقت دستگاه · خالی برای ارسال فوری<input type="datetime-local" name="at"></label>
            <label>ساخت اتاق خصوصی همراه دعوت · اختیاری<input name="roomName" maxlength="60" minlength="2" placeholder="نام اتاق"></label>
            <small>اتاق در زمان ثبت ساخته می‌شود. دعوت در زمان انتخابی نمایش داده می‌شود. حداکثر ۳۱ مهمان.</small>
            <button type="submit">ارسال به افراد انتخاب‌شده</button></form>`:'')+'<section><h3>صندوق مشاوره</h3><div role="status">در حال دریافت…</div></section>';
        const list=slot.querySelector('[role=status]');
        async function refresh(){
            const {messages}=await api(endpoint+'&mail=1');
            if(page!==seq||!slot.isConnected)return;
            list.innerHTML=messages.map(m=>`<article><small>${m.recipients?'برای '+esc(m.recipients.join('، '))+' · ':''}${date(m.createdAt)}</small>
                <p>${esc(m.title)}</p>${m.room?btn('room','ورود به اتاق',m.room.id+'.'+m.room.invite):''}</article>`).join('')||'پیامی ثبت نشده.';
        }
        const form=slot.querySelector('form');
        let room;
        if(form)form.onsubmit=async e=>{
            e.preventDefault();e.stopPropagation();
            const fields=new FormData(form),targets=fields.getAll('targets'),text=fields.get('text').trim();
            const at=fields.get('at')?new Date(fields.get('at')).getTime():null;
            const name=fields.get('roomName').trim();
            if(!targets.length||targets.length>(name?31:40)||!text||at&&at<=Date.now())return error(Error('متن، گیرندگان و زمان ارسال را بررسی کن.'));
            if(!confirm('ارسال به '+targets.join('، ')+'؟'))return;
            form.inert=true;
            try{
                if(name&&!room){
                    const created=await api('/api/community?rooms=1',{expectedUser:ctx.me,action:'create',name,visibility:'private',capacity:32,focus:25,rest:5});
                    room=created.room.id;
                }
                if(page!==seq||!same())return;
                await api(endpoint,{action:'announce',targets,text,at,room:name?room:null});
                form.reset();room=null;Utils.showToast('پیام ثبت شد.','success');
                await refresh();
            }catch(e){if(page===seq)error(e)}
            finally{form.inert=false}
        };
        try{await refresh()}catch(e){list.textContent=e.message}
    }

    function publicForm(){
        if(!isCoach())return '';
        const p=ctx.publicCard||{};
        return '<details><summary>صفحهٔ معرفی عمومی · '+(p.published?'فعال':'غیرفعال')+'</summary>'+
            (p.published?'<a target="_blank" rel="noopener" href="'+endpoint+'&amp;profile='+encodeURIComponent(ctx.me)+'">مشاهدهٔ صفحه و کپی لینک از مرورگر ↗</a>':'')+
            '<form data-action="publicCard"><label>نام نمایشی<input name="name" maxlength="70" value="'+esc(p.name)+'"></label>'+
            '<label>معرفی، تخصص و خدمات<textarea name="bio" maxlength="800" rows="4">'+esc(p.bio)+'</textarea></label>'+
            '<label class="cw-share"><input type="checkbox" name="published" '+(p.published?'checked':'')+'>نمایش عمومی نام، نام کاربری و متن معرفی</label><button type="submit">ذخیرهٔ معرفی</button></form></details>';
    }
    function studentHome(container){
        const user=Storage.getCurrentUser();
        if(!user||['admin','advisor'].includes(user.accountType))return;
        const el=document.createElement('section');
        el.className='cw-entry';container.prepend(el);
        const show=(advisor,invites=[])=>{
            const name=advisor?.name||advisor?.username;
            el.innerHTML='<div><strong>'+(name?'مشاور من · '+esc(name):invites.length?'دعوت مشاوره · '+esc(invites[0].name||invites[0].advisor):'مشاور من')+'</strong><small>'+
                (name?'برنامه و جلساتت را اینجا پیگیری کن.':invites.length?'برای اتصال، دعوت مشاور را بررسی کن.':'برای اتصال، نام کاربری‌ات را به مشاور بده و دعوتش را اینجا بپذیر.')+'</small></div>'+
                '<div class="cw-entry-actions">'+(name?btn('planner','دریافت برنامه')+btn('session','درخواست جلسه')+btn('home','مشاور من'):btn('home',invites.length?'بررسی و پذیرش دعوت':'مشاهدهٔ دعوت‌ها'))+'</div>';
        };
        el.onclick=e=>{
            const button=e.target.closest('button');
            if(button)App.navigate('coaching',{coachTab:button.dataset.do});
        };
        show(user.advisor);
        api(endpoint+'&entry=1').then(data=>{
            if(el.isConnected&&user.username===Storage.getCurrentUser()?.username&&data.me===user.username)show(data.advisor,data.invites);
        }).catch(()=>{});
    }
    function management(){
        if(!isCoach())return '';
        return '<details class="cw-manage" '+(!student?'open':'')+'><summary>دعوت دانش‌آموز جدید</summary><form data-action="invite"><label>نام کاربری دانش‌آموز<input required name="username" dir="ltr" maxlength="32" placeholder="student_name"></label><button type="submit">ارسال دعوت</button><small>دانش‌آموز در صفحهٔ خانه، از بخش «مشاور من» دعوت را می‌پذیرد.</small></form></details>';
    }
    async function manage(action,params,method){
        if(!same()||!isCoach()||busy)return;
        const id=seq;
        busy=true;root.setAttribute('aria-busy','true');
        try{
            const r=await fetch('/api/admin-students',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params})});
            const data=await r.json();
            if(id!==seq||!same())return;
            if(!r.ok)throw Error(data.error||'درخواست انجام نشد.');
            if(action==='unlinkStudent'){Utils.showToast('اتصال قطع شد.','success');return init()}
            if(action==='saveNote')log.privateNote=params.note;
            if(action==='linkStudent'){
                root.querySelector('.cw-manage form').reset();
                root.querySelector('.cw-manage small').textContent=data.pending?'دعوت برای '+params.username+' ارسال شد. بعد از پذیرش، فهرست را تازه کن.':'این دانش‌آموز قبلاً متصل شده است.';
            }
            Utils.showToast(action==='saveNote'?'یادداشت خصوصی ذخیره شد.':data.pending?'دعوت ارسال شد.':'دانش‌آموز متصل است.','success');
        }catch(e){if(id===seq)error(e)}
        finally{if(id===seq){busy=false;root.removeAttribute('aria-busy')}}
    }
    function shortcuts(){
        const actions=isCoach()?[['planner','برنامه‌ریزی','تقویم و انتشار برنامه','calendar'],['reports','بررسی گزارش‌ها','تأیید یا درخواست اصلاح','chart'],['session','جلسات','درخواست‌ها و تعیین زمان','people']]:
            [['planner','دریافت برنامه','دیدن آخرین برنامهٔ هفتگی','calendar'],['session','درخواست جلسه','پیشنهاد تاریخ و ساعت','people'],['chat','پیام به مشاور','گفت‌وگوی خصوصی','chat']];
        return '<div class="cw-short">'+actions.map(([key,title,desc,icon])=>'<button type="button" data-do="'+(key==='chat'?'chat':'tab')+'" data-ref="'+(key==='chat'?'':key)+'"><i aria-hidden="true">'+(window.WebStudio?.icon(icon)||'←')+'</i><span><b>'+title+'</b><small>'+desc+'</small></span></button>').join('')+'</div>';
    }
    function privateTools(){
        if(!isCoach()||!student)return '';
        return '<details><summary>یادداشت خصوصی و مدیریت اتصال · '+esc(student)+'</summary><form data-action="note"><label>فقط برای شما<textarea maxlength="2000" rows="4" name="note">'+esc(log.privateNote)+'</textarea></label><button type="submit">ذخیرهٔ یادداشت</button></form>'+btn('unlink','قطع اتصال با '+student)+'</details>';
    }
    function render(){
        const invites=ctx.invites.map(i=>`<article><h3>درخواست مشاوره از ${esc(i.name)} · ${esc(i.advisor)}</h3>
            <p>با پذیرش، مشاور به پرونده، برنامه و گزارش‌های درسی‌ات دسترسی پیدا می‌کند و می‌تواند برنامه‌ات را تغییر دهد.</p>
            ${btn('accept','پذیرش دعوت',i.advisor)} ${btn('reject','رد درخواست',i.advisor)}</article>`).join('');
        const header=(isCoach()?'<div class="cw-back">'+btn('returnDesk','→ داشبورد')+btn('directory','دانش‌آموزان')+(student?btn('individual','تحلیل و چاپ گزارش')+btn('reminder','پیگیری‌ها'):'')+'</div>':'')+`<header><div><small>روند / مشاوره</small><h2>${isCoach()?(student?'پروندهٔ '+esc(student):'دعوت دانش‌آموز'):'مشاور من'}</h2></div>
        <div>${isCoach()?btn('invite','＋ دعوت دانش‌آموز'):''} ${btn('reload','تازه‌سازی')}</div></header>`;
        if(!student){
            root.innerHTML=header+'<div role="alert"></div>'+invites+management()+familyPanel()+publicForm()+(invites?'':'<article>'+(isCoach()?'پس از پذیرش اولین دعوت، پروندهٔ دانش‌آموز اینجا نمایش داده می‌شود.':'هنوز دعوتی نداری. نام کاربری خودت را به مشاور بده تا برایت دعوت بفرستد. سپس «تازه‌سازی» را بزن و دعوت را بپذیر.')+'</article>');
            return;
        }
        const events=log.events,peer=isCoach()?student:ctx.advisor.username;
        const pendingSessions=events.filter(e=>e.start>Date.now()&&!e.confirmed&&e.by!==ctx.me);
        const upcoming=events.filter(e=>e.start>Date.now()&&e.confirmed).sort((a,b)=>a.start-b.start)[0];
        const shown=tab==='home'?events.slice(0,8):events.filter(e=>groups[tab]?.includes(e.type));
        const paid=events.filter(e=>e.simulatedAt).reduce((sum,e)=>sum+e.amount,0);
        root.innerHTML=header+invites+management()+`<div class="cw-bar">
            ${isCoach()?'<label>دانش‌آموز <select>'+ctx.students.map(u=>'<option '+(u===student?'selected':'')+'>'+esc(u)+'</option>').join('')+'</select></label>':'<b>'+esc(ctx.advisor.name||peer)+'</b>'}
            ${btn('chat','گفت‌وگو')} ${btn('schedule',isCoach()?'ویرایش برنامهٔ فعلی':'برنامهٔ درسی')}</div>
            ${tab==='home'?shortcuts():''}<nav aria-label="بخش‌های مشاوره">${[...Object.keys(tabs),...(isCoach()?['analysis']:[])].map(t=>'<button aria-pressed="'+(t===tab)+'" data-do="tab" data-ref="'+t+'">'+(tabs[t]||'دستیار هوشمند')+'</button>').join('')}</nav>
            <div role="alert"></div>
            ${tab==='invoice'?'<aside>همهٔ پرداخت‌ها آزمایشی‌اند و پولی جابه‌جا نمی‌شود. مجموع پرداخت آزمایشی این پرونده '+fa(paid)+' تومان</aside>':''}
            ${tab==='home'&&pendingSessions.length?'<aside>'+fa(pendingSessions.length)+' درخواست جلسه منتظر تأیید شماست. '+btn('tab','بررسی درخواست‌ها','session')+'</aside>':''}
            ${tab==='home'&&upcoming?'<aside>جلسهٔ بعدی · '+esc(upcoming.title)+' · '+date(upcoming.start)+'</aside>':''}
            ${tab==='home'?'<div class="cw-metrics">'+dashboard()+'</div>':''}
            ${tab==='invoice'&&isCoach()?'<aside>کل پرداخت‌های آزمایشی این ماه میلادی · <b class="cw-income">'+fa(total('simulated'))+'</b> تومان</aside>':''}
            ${tab==='mail'?'<div class="cw-mail cw-grid"></div>':''}
            ${tab==='planner'?'<div class="cw-plan"></div>':''}
            ${tab==='reports'?reports():tab==='analysis'&&isCoach()?aiBox():''}
            <div class="cw-grid" ${['mail','planner','reports','analysis'].includes(tab)?'style="display:none"':''}><div><h3>${tab==='home'?'آخرین فعالیت‌ها':tabs[tab]}</h3>${shown.map(card).join('')||'<article>هنوز موردی ثبت نشده.</article>'}</div>${editor()}</div>${tab==='home'?privateTools()+familyPanel()+publicForm():''}`;
        if(tab==='session')root.querySelector('form[data-action=booking]')?.scrollIntoView({block:'nearest'});
        if(tab==='mail')void mailbox(root.querySelector('.cw-mail'));
        if(tab==='planner')void CoachPlanner(root.querySelector('.cw-plan'),{student,ctx,api,endpoint,esc,fa});
    }
    async function submit(body){
        if(busy||!same())return;
        const id=seq;
        busy=true;root.setAttribute('aria-busy','true');
        try{
            const result=await api(endpoint,{...body,student,revision:log?.revision});
            if(id!==seq||!same())return;
            if(body.action==='publicCard'){ctx.publicCard=result;render();Utils.showToast('معرفی ذخیره شد.','success');return}
            if(['reply','shareFamily','revokeFamily'].includes(body.action))return init();
            if(body.action==='shareLive'){
                const key='coach-live:'+ctx.me;
                if(body.enabled)localStorage.setItem(key,ctx.advisor.username);
                else localStorage.removeItem(key);
                lastPulse='';void sendPulse();
                return init(student);
            }
            log={...log,...result};render();Utils.showToast(body.action==='booking'?'درخواست برای مشاور ارسال شد.':'تغییرات ثبت شد.','success');void refreshMetrics();
        }catch(e){if(id===seq)error(e)}
        finally{if(id===seq)busy=false;root.removeAttribute('aria-busy')}
    }
    root.onchange=e=>{if(e.target.matches('.cw-bar select')&&!busy)init(e.target.value)};
    root.onclick=e=>{
        const el=e.target.closest('[data-do]');
        if(!el||busy)return;
        const {do:action,ref}=el.dataset;
        if(action==='returnDesk')return init();
        if(action==='directory')return desk?.navigate('students');
        if(action==='individual')return desk?.navigate('stats',student);
        if(action==='reminder')return desk?.navigate('tasks',student);
        if(action==='reload')return init(student);
        if(!same())return;
        if(action==='room'&&/^[a-f0-9-]{36}\.[a-f0-9]{48}$/.test(ref)){
            history.replaceState(history.state,'','#room='+ref);
            App.navigate('study-rooms');return;
        }
        if(action==='analysis'&&isCoach())return analyze(ref);
        if(action==='student')return init(ref);
        if(action==='live')return submit({action:'shareLive',advisor:ctx.advisor.username,enabled:!metrics.find(m=>m.user===student)?.sharing});
        if(action==='approve'||action==='revise'){
            const text=prompt('توضیح برای دانش‌آموز', '');
            if(text!==null)return submit({action:'review',ref,verdict:action,text});
            return;
        }
        if(action==='invite'){root.querySelector('.cw-manage').open=true;root.querySelector('[name=username]').focus();return}
        if(action==='unlink'){
            if(isCoach()&&confirm('اتصال به '+student+' قطع شود؟ دسترسی به پرونده متوقف می‌شود.'))return manage('unlinkStudent',{username:student},'DELETE');
            return;
        }
        if(action==='chat')return Messenger.open(isCoach()?student:ctx.advisor.username);
        if(action==='schedule')return isCoach()?Schedule.openForStudent(student):App.navigate('schedule');
        if(action==='remedy'){
            tab='planner';render();
            const box=root.querySelector('.cw-plan');
            const prefill=()=>{const input=box.querySelector('.cp-editor [name=subject]');if(!input)return;input.value=('مرور '+ref).slice(0,60);watch.disconnect();input.focus()};
            const watch=new MutationObserver(prefill);
            watch.observe(box,{childList:true,subtree:true});prefill();return;
        }
        if(action==='tab'){const refresh=tab==='planner'&&ref!=='planner';tab=ref;if(refresh)return init(student);render();return}
        if(action==='accept'||action==='reject')return submit({action:'reply',advisor:ref,at:ctx.invites.find(i=>i.advisor===ref).at,accept:action==='accept'});
        submit({action,ref});
    };
    root.oninput=e=>{
        if(e.target.matches('.cw-search'))root.querySelectorAll('.cw-person').forEach(el=>el.style.display=el.dataset.ref.includes(e.target.value.trim().toLowerCase())?'':'none');
    };
    root.onsubmit=e=>{
        e.preventDefault();
        const body=Object.fromEntries(new FormData(e.target));
        if(e.target.dataset.action==='invite')return manage('linkStudent',{username:body.username.trim().replace(/^@/,'').toLowerCase()},'POST');
        if(e.target.dataset.action==='note')return manage('saveNote',{username:student,note:body.note},'PATCH');
        if(e.target.dataset.action==='publicCard')body.published=body.published==='on';
        if(e.target.dataset.action==='shareFamily'){
            body.ids=new FormData(e.target).getAll('ids');
            if(!body.ids.length)return error(Error('حداقل یک گزارش انتخاب کن.'));
            if(!confirm('گزارش‌های منتخب برای حساب '+body.parent+' قابل مشاهده شوند؟'))return;
        }
        for(const k of ['score','target'])if(body[k])body[k]=Number(body[k]);
        for(const k of ['days','amount','correct','wrong','total'])if(k in body)body[k]=Number(body[k]);
        if(body.start)body.start=new Date(body.start).getTime();
        submit({...body,action:e.target.dataset.action});
    };
    return {init,clear,studentHome};
})();
