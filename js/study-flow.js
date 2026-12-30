const StudyFlow=(()=>{
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const ascii=v=>String(v).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
    const pd=v=>Utils.toPersianDigits(v);
    const jalali=(date=new Date())=>new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
    let week=false,schedule=[],manager=false,busy=false;
    function iso(value){const parts=ascii(value).replace(/-/g,'/').split('/').map(Number);if(parts.length!==3||parts[0]<1300||parts[0]>1600||parts[1]<1||parts[1]>12||parts[2]<1||parts[2]>31)return '';const target=parts.map((p,i)=>i?String(p).padStart(2,'0'):p).join('/');const start=Date.UTC(parts[0]+621,2,18,12);for(let i=0;i<370;i++){const d=new Date(start+i*864e5);if(ascii(jalali(d))===target)return d.toISOString().slice(0,10);}return '';}
    async function post(body){const owner=Storage.getCurrentUser()?.username;await Storage.flush();if(!owner||owner!==Storage.getCurrentUser()?.username)throw Error('حساب تغییر کرده؛ دوباره تلاش کنید.');const r=await fetch('/api/study-progress',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const payload=await r.json();if(owner!==Storage.getCurrentUser()?.username)throw Error('حساب تغییر کرده است.');if(!r.ok)throw Error(payload.error);Storage.applyServerData(payload.data);}
    function decorate(rows,isManager){schedule=rows;manager=Boolean(isManager);const root=document.getElementById('schedule-days-list');if(!root)return;let modes=document.getElementById('sf-view-modes');if(!modes){modes=document.createElement('div');modes.id='sf-view-modes';modes.className='sw-segments';root.parentElement.before(modes);}modes.innerHTML=`<button type="button" aria-pressed="${!week}">نمای روزانه</button><button type="button" aria-pressed="${week}">جدول هفته</button>`;modes.children[0].onclick=()=>{week=false;decorate(schedule,manager);};modes.children[1].onclick=()=>{week=true;decorate(schedule,manager);};root.classList.toggle('sf-week-grid',week);root.querySelectorAll('.schedule-day-card').forEach((day,d)=>day.querySelectorAll('.day-task').forEach((node,t)=>{const task=rows[d].tasks[t];node.classList.toggle('sf-done',task.status==='completed');let checkbox=node.querySelector('.sf-check');if(!checkbox){checkbox=document.createElement('button');checkbox.type='button';checkbox.className='sf-check';node.prepend(checkbox);}checkbox.setAttribute('role','checkbox');checkbox.setAttribute('aria-checked',String(task.status==='completed'));checkbox.setAttribute('aria-label',`ثبت انجام ${task.subject}`);checkbox.disabled=manager||task.status==='completed';checkbox.innerHTML=task.status==='completed'?WebStudio.icon('check'):'';checkbox.onclick=()=>complete(d,t); }));}
    async function complete(day,index) {
        const task = schedule[day]?.tasks[index];
        if (manager) return;
        const button = document.querySelector(`.scm-task[data-d="${day}"][data-t="${index}"] .scm-check`);
        return completeOwn(day, task, button);
    }
    async function completeOwn(day, task, trigger) {
        if (busy || !task || task.status === 'completed') return;
        busy = true;
        const finish = RavandPending.begin(trigger);
        try {
            Pomodoro.finishTaskSession(task.id);
            await Pomodoro.refresh();
            const used = new Set(Storage.get('task_completions',[]).flatMap(c => c.recordIds || []));
            const records = Storage.get('focus_records',[]).filter(r =>
                r.taskId && r.taskId === task.id && r.seconds > 0 && !used.has(r.id));
            if (!records.length) {
                window.PlanLog.open({dayIndex:day,taskId:task.id});
                return;
            }
            await post({source:'timer',dayIndex:day,taskId:task.id,recordIds:records.map(r => r.id)});
            const seconds = records.reduce((sum,r) => sum + Number(r.seconds),0);
            if (document.querySelector('#view-dashboard.active')) Dashboard.init();
            else if (document.querySelector('#view-schedule.active') && !Schedule.getState().manager) await Schedule.init();
            Utils.showToast('تسک انجام شد · ' + StudyWorkspace.duration(seconds), 'success');
        } catch (error) {
            Utils.showToast(error.message || 'ثبت انجام تسک ممکن نشد.', 'error');
        } finally { finish(); busy = false; }
    }
    return {post,decorate,iso,jalali,completeOwn};
})();
window.StudyFlow=StudyFlow;
