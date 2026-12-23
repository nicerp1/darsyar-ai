window.CoachPlanner=async function(slot,{student,ctx,api,endpoint,esc,fa}){
    const coach=ctx.role==='advisor';
    const load=()=>api(endpoint+'&planner=1&student='+encodeURIComponent(student));
    const send=body=>api(endpoint,{...body,planner:'1'});
    slot.textContent='در حال دریافت برنامه…';
    let schedule,previous=[],templates=[],items=[],batch=crypto.randomUUID(),drag,editing=-1;
    const targets=new Set([student]);
    try{({schedule,previous=[],templates=[]}=await load())}catch(e){slot.textContent=e.message;return}
    if(!slot.isConnected)return;
    const dayOptions=d=>schedule.map((v,i)=>'<option value="'+i+'" '+(i===d?'selected':'')+'>'+esc(v.day)+'</option>').join('');
    const button=(act,label,i='')=>`<button type="button" data-plan="${act}" data-i="${i}">${label}</button>`;
    slot.innerHTML=`<article><div class="cw-bar"><h3>تقویم هفتگی</h3>${coach?(previous.length?button('previous','کپی هفتهٔ قبل'):'')+button('copy','کپی برنامهٔ فعلی')+button('missed','انتقال عقب‌افتاده‌ها به فردا') :button('refresh','دریافت آخرین برنامه')}</div>
    ${coach?'<small>کارت‌های رنگی پیش‌نویس هستند. برای تغییر روز، کارت را بکش یا روی «ویرایش» بزن. انتشار فقط تسک‌های جدید را اضافه می‌کند.</small>':''}
    <div class="cp-week"></div></article>
    ${coach?`<div class="cw-grid"><form class="cp-editor"><h3>تسک برنامه</h3>
    <div class="cp-fields"><label>درس<input name="subject" required maxlength="100"></label>
    <label>روز<select name="day">${dayOptions(0)}</select></label>
    <label>زمان مطالعه به دقیقه<input name="durationMinutes" type="number" value="45" min="5" max="600" required></label>
    <label>اولویت<select name="priority"><option>عادی</option><option>مهم</option><option>ضروری</option></select></label>
    <label>تعداد تست<input name="tests" type="number" min="0" max="1000"></label>
    <label>صفحات<input name="pages" maxlength="30" placeholder="۱۲ تا ۱۸"></label>
    <label>استراحت بعد از درس (دقیقه)<input name="rest" type="number" min="0" max="90"></label></div>
    <label>توضیحات<textarea name="note" maxlength="200"></textarea></label><button type="submit">افزودن به پیش‌نویس</button>${button('reset','پاک کردن فرم')}</form>
    <article><h3>قالب‌ها</h3><div class="cp-templates"></div>${button('save','ذخیره به عنوان قالب')}
    <h3>انتشار برای دانش‌آموزان</h3><div class="cp-students">${ctx.students.map(u=>'<label><input type="checkbox" value="'+esc(u)+'" '+(student===u?'checked':'')+'>'+esc(u)+'</label>').join('')}</div>
    ${button('publish','انتشار برنامه')}${button('clear','حذف پیش‌نویس')}</article></div>`:''}
    <p role="status"></p>`;
    const q=s=>slot.querySelector(s), form=q('form'), status=q('[role=status]');
    function render(){
        q('.cp-week').innerHTML=schedule.map(({day,tasks},d)=>{
            const cards=items.map((t,i)=>({...t,i})).filter(t=>t.day===d);
            const sum=arr=>arr.reduce((v,t)=>v+(Number(t.durationMinutes)||0),0);
            return `<section data-day="${d}"><b>${esc(day)}</b><small>${fa(sum(tasks)+sum(cards))} دقیقه</small>
                ${tasks.map((t,j)=>'<div class="cp-old">'+esc(t.subject)+' · '+fa(t.durationMinutes||0)+'<small>'+esc(t.note)+'</small>'+(t.status==='completed'?'<small>✓ انجام شده</small>':coach&&t.id?button('published','ویرایش',j):'')+'</div>').join('')}
                ${cards.map(t=>`<div draggable="true" data-index="${t.i}" class="cp-new"><strong>${esc(t.subject)}</strong>
                <small>${esc(t.note)}</small><span>${fa(t.durationMinutes)} دقیقه</span>
                <input type="range" min="5" max="600" step="1" value="${t.durationMinutes}" aria-label="مدت ${esc(t.subject)}">
                ${button('edit','ویرایش',t.i)}${button('delete','حذف',t.i)}</div>`).join('')}</section>`
        }).join('');
        if(coach)q('.cp-templates').innerHTML=templates.map((t,i)=>button('load',esc(t.name),i)+button('remove','حذف قالب',i)).join('<br>');
    }
    const reset=()=>{editing=-1;form.reset();form.querySelector('[type=submit]').textContent='افزودن به پیش‌نویس'};
    const changed=()=>{batch=crypto.randomUUID();render()};
    if(form)form.onsubmit=e=>{
        e.preventDefault();e.stopPropagation();
        const fields=Object.fromEntries(new FormData(form));
        if(!fields.subject.trim())return;
        const note=[fields.priority!=='عادی'?fields.priority:'',fields.tests?fields.tests+' تست':'',fields.pages?'صفحات '+fields.pages:'',fields.rest?fields.rest+' دقیقه استراحت':'',fields.note].filter(Boolean).join(' · ');
        const item={subject:fields.subject,day:+fields.day,durationMinutes:+fields.durationMinutes,note,fields};
        if(editing<0)items.push(item);else items[editing]=item;
        reset();changed();
    };
    slot.ondragstart=e=>{drag=e.target.closest('[data-index]')?.dataset.index;if(drag!=null)e.dataTransfer.setData('text/plain',drag)};
    slot.ondragover=e=>{if(drag!=null&&e.target.closest('[data-day]'))e.preventDefault()};
    slot.ondragend=()=>drag=null;
    slot.ondrop=e=>{
        const day=e.target.closest('[data-day]');
        if(!day||drag==null)return;
        e.preventDefault();items[drag].day=+day.dataset.day;drag=null;reset();changed();
    };
    slot.oninput=e=>{
        if(e.target.type==='range')e.target.previousElementSibling.textContent=fa(e.target.value)+' دقیقه';
    };
    slot.onchange=e=>{
        e.stopPropagation();
        if(e.target.type==='checkbox'){
            if(e.target.checked)targets.add(e.target.value);else targets.delete(e.target.value);
        }
        if(e.target.type==='range'){
            items[e.target.closest('[data-index]').dataset.index].durationMinutes=+e.target.value;
            reset();changed();
        }
    };
    slot.onclick=async e=>{
        const el=e.target.closest('[data-plan]');
        if(!el||slot.inert)return;
        const act=el.dataset.plan,i=+el.dataset.i;
        status.textContent='';
        if(act==='published'){
            const day=Number(el.closest('[data-day]').dataset.day),before=schedule[day].tasks[i];
            const dialog=document.createElement('dialog');
            dialog.className='cp-dialog';
            dialog.innerHTML='<form><h3>ویرایش تسک · '+esc(schedule[day].day)+'</h3><label>درس<input required name="subject" maxlength="100" value="'+esc(before.subject)+'"></label><label>زمان به دقیقه<input required type="number" min="5" max="600" name="durationMinutes" value="'+esc(before.durationMinutes||60)+'"></label><label>یادداشت<textarea maxlength="300" rows="4" name="note">'+esc(before.note)+'</textarea></label><p role="alert"></p><button type="submit">ذخیره در برنامهٔ دانش‌آموز</button><button type="button">انصراف</button></form>';
            slot.append(dialog);
            dialog.onclose=()=>dialog.remove();
            dialog.querySelector('[type=button]').onclick=()=>dialog.close();
            dialog.onsubmit=async event=>{
                event.preventDefault();event.stopPropagation();
                const item=Object.fromEntries(new FormData(event.target));
                item.durationMinutes=Number(item.durationMinutes);item.day=day;
                event.target.inert=true;
                try{
                    const result=await send({action:'editPublished',student,id:before.id,before:{subject:before.subject,note:before.note,durationMinutes:before.durationMinutes},item});
                    schedule=result.schedule;dialog.close();render();status.textContent='تغییرات ذخیره شد.';
                }catch(err){dialog.querySelector('[role=alert]').textContent=err.message}
                finally{event.target.inert=false}
            };
            dialog.showModal();return;
        }
        if(act==='edit'){
            const t=items[i];reset();editing=i;
            for(const [k,v] of Object.entries(t.fields||{subject:t.subject,note:t.note}))form.elements[k].value=v;
            form.elements.day.value=t.day;form.elements.durationMinutes.value=t.durationMinutes;
            form.querySelector('[type=submit]').textContent='ثبت تغییرات';
            form.elements.subject.focus();return;
        }
        if(act==='reset')return reset();
        if(act==='delete'){items.splice(i,1);reset();return changed()}
        if(act==='clear'){items=[];reset();return changed()}
        if(act==='load'){items.push(...structuredClone(templates[i].items));return changed()}
        if(act==='previous'){items.push(...structuredClone(previous));return changed()}
        if(act==='copy'||act==='missed'){
            const tomorrow=(new Date().getDay()+2)%7;
            const source=schedule.flatMap((d,day)=>d.tasks.filter(t=>act==='copy'||['partial','missed'].includes(t.status)).map(t=>({subject:t.subject,day:act==='copy'?day:tomorrow,note:t.note||'',durationMinutes:t.durationMinutes||60,color:t.color})));
            if(!source.length){status.textContent='تسکی برای انتقال پیدا نشد.';return}
            items.push(...source);return changed();
        }
        slot.inert=true;
        try{
            if(act==='refresh'){({schedule}=await load());render();return}
            if(act==='remove'&&confirm('این قالب حذف شود؟'))({templates}=await send({action:'removeTemplate',id:templates[i].id}));
            if(act==='save'){
                const name=prompt('نام قالب');
                if(name)({templates}=await send({action:'template',items,name}));
            }
            if(act==='publish'){
                if(!items.length||!targets.size)throw Error('تسک و دانش‌آموز را انتخاب کن.');
                if(!confirm('افزودن '+fa(items.length)+' تسک برای '+[...targets].join('، ')+'؟'))return;
                status.textContent='در حال انتشار…';
                const result=await send({action:'publish',items,batch,targets:[...targets]});
                status.textContent='منتشر شد برای '+fa(result.success.length)+' نفر'+(result.failed.length?' · ناموفق: '+result.failed.join('، '):'');
                for(const u of result.success)targets.delete(u);
                if(!result.failed.length){items=[];batch=crypto.randomUUID();targets.add(student)}
                slot.querySelectorAll('[type=checkbox]').forEach(box=>box.checked=targets.has(box.value));
                reset();({schedule}=await load());
            }
            render();
        }catch(err){status.textContent=err.message}
        finally{slot.inert=false}
    };
    render();
};
