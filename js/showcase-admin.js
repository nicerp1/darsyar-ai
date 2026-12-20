const {endpoint,url,esc}=window.Showcase;
const route=endpoint+'&manage=1';
async function request(id,data){
    const res=await fetch(route+(id?'&id='+id:''),data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});
    const result=await res.json();
    if(!res.ok) throw Error(result.error||'درخواست انجام نشد.');
    return result;
}
async function encode(file,cover){
    if(!file)return;
    const max=cover?180000:2097152;
    let blob=file;
    if(file.type!=='video/mp4'){
        if(!/^image\/(webp|jpeg|png)$/.test(file.type)||file.size>15000000) throw Error('عکس JPG، PNG یا WebP تا ۱۵ مگابایت انتخاب کن.');
        const bitmap=await createImageBitmap(file);
        const ratio=Math.min(1,(cover?360:1920)/Math.max(bitmap.width,bitmap.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
        canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
        canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
        bitmap.close();
        blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.86));
    }
    if(!blob||blob.size>max)throw Error('حجم خروجی بیش از حد مجاز است. فایل کوچک‌تری انتخاب کن.');
    return new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.onerror=()=>reject(Error('فایل خوانده نشد.'));
        reader.readAsDataURL(blob);
    });
}
export async function openEditor(root){
    if(!root.classList.contains('platform-owner'))return;
    let panel=root.querySelector('.rv-admin');
    if(panel) return;
    panel=document.createElement('section');
    panel.className='rv-admin';
    root.querySelector('.platform-nav').after(panel);
    panel.innerHTML=`<aside><h3>محتوای داشبورد</h3><div class="rv-add"><button type="button">＋ استوری</button><button type="button">＋ اسلایدر</button></div><div class="rv-list"></div></aside><form></form>`;
    const list=panel.querySelector('.rv-list'),form=panel.querySelector('form');
    let urls=[];
    const images='image/webp,image/jpeg,image/png';
    async function load(){
        list.textContent='در حال دریافت…';
        try{
            const {items}=await request();
            list.innerHTML=items.map(i=>'<button type="button"><img loading="lazy" src="'+url(i,i.kind==='story'?'cover':'asset',true)+'" alt=""><span>'+esc(i.title)+'<small>'+(i.kind==='story'?'استوری':'اسلایدر')+' · '+(i.published?'منتشر شده':'پیش‌نویس')+'</small></span></button>').join('')||'هنوز محتوایی نساختی.';
            list.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>edit(items[i]));
        } catch {list.innerHTML='<button type="button">دریافت ناموفق بود، تلاش دوباره</button>';list.firstChild.onclick=load;}
    }
    function edit(item){
        urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
        const story=item.kind==='story';
        const upload=(name,label,accept)=>`<label>${label}<input type="file" name="${name}" accept="${accept}" ${item.id?'':'required'}><span class="rv-preview"></span></label>`;
        form.innerHTML=`<h3>${item.id?'ویرایش':'ساخت'} ${story?'استوری':'اسلایدر'}</h3>
            <label>عنوان<input name="title" maxlength="64" required value="${esc(item.title)}"></label>
            <label>توضیحات کوتاه<textarea maxlength="220" name="caption" rows="2">${esc(item.caption)}</textarea></label>
            <div class="rv-fields">
            ${story?upload('cover','کاور مربعی',images):''}
            ${upload('asset',story?'استوری عمودی · عکس یا MP4 تا ۲ مگابایت':'بنر افقی · سوژه سمت چپ تصویر',images+(story?',video/mp4':''))}
            </div>
            <small>عکس‌ها خودکار فشرده می‌شن. ${item.id?'برای حفظ فایل قبلی، فایل تازه انتخاب نکن.':''}</small>
            <div class="rv-fields"><label>کد تخفیف (اختیاری)<input name="code" dir="ltr" maxlength="40" value="${esc(item.code)}"></label>
            <label>اولویت (بالاتر، زودتر)<input type="number" min="0" max="999" name="priority" value="${item.priority||0}" required></label></div>
            ${story?'':'<label class="rv-switch"><input name="artwork" type="checkbox" '+(item.artwork?'checked':'')+'> بنر آماده · نمایش کامل عکس بدون نوشتهٔ اضافه</label>'}
            <label class="rv-switch"><input name="published" type="checkbox" ${item.published?'checked':''}> نمایش در داشبورد</label>
            <div class="rv-add"><button type="submit">ذخیره</button>${item.id?'<button type="button" class="rv-delete">حذف</button>':''}</div>
            <span role="status"></span>`;
        form.querySelectorAll('[type=file]').forEach(input=>{
            function preview(){
                const file=input.files[0],slot=input.nextElementSibling;
                slot.replaceChildren();
                if(!file&&!item.id)return;
                const video=file?file.type==='video/mp4':item.video&&input.name==='asset';
                const el=document.createElement(video?'video':'img');
                if(video){el.controls=true;el.preload='none';}
                el.src=file?URL.createObjectURL(file):url(item,input.name,true);
                if(file)urls.push(el.src);
                slot.append(el);
            }
            input.onchange=preview;preview();
        });
        async function submit(remove){
            if(panel.inert)return;
            if(remove&&!confirm('«'+item.title+'» حذف شود؟'))return;
            const f=form.elements,status=form.querySelector('[role=status]');
            panel.inert=true;
            form.setAttribute('aria-busy','true');
            status.textContent='در حال ذخیره…';
            try{
                const data=remove?{remove:true}:{kind:item.kind,artwork:!!f.artwork?.checked,title:f.namedItem('title').value,caption:f.caption.value,priority:Number(f.priority.value),code:f.code.value,published:f.published.checked,
                    cover:await encode(f.cover?.files[0],true),asset:await encode(f.asset.files[0],false)};
                const result=await request(item.id,{...data,revision:item.revision});
                window.Showcase.invalidate();
                edit(result.item||{kind:item.kind});
                form.querySelector('[role=status]').textContent=remove?'حذف شد.':data.published?'در داشبورد منتشر شد.':'پیش‌نویس ذخیره شد.';
                await load();
            } catch(e){status.textContent=e.message||'ذخیره نشد.';}
            finally {panel.inert=false;form.removeAttribute('aria-busy');}
        }
        form.onsubmit=e=>{e.preventDefault();submit(false);};
        const del=form.querySelector('.rv-delete');
        if(del)del.onclick=()=>submit(true);
    }
    panel.querySelectorAll('aside .rv-add button').forEach((b,i)=>b.onclick=()=>edit({kind:i?'banner':'story'}));
    edit({kind:'story'});
    await load();
}
