const {db,getSession,getAccountType,crypto}=require('../api/_supabase');
const storage=require('./chat-files');
const owner='kiankaki', prefix='im_showcase_';
const base='app_data?username=eq.'+owner+'&key=';
const storageFolder=crypto.createHash('sha256').update('ravand-showcase').digest('hex').slice(0,24);
const validId=id=>typeof id==='string' && /^[a-f0-9-]{36}$/.test(id);
// Built-in tutorials use normal showcase rows for edits and deletion markers.
const tutorials=['برنامه‌ریزی','مطالعه فردی','اتاق گروهی','مرور درس'].map((title,i)=>{
    const id='d4c9850f-1a04-4480-a1cd-418c314bfa0'+i;
    return {id,revision:id,title,kind:'story',published:true,priority:104-i,caption:'',code:'',
        asset:{type:'image/png',lesson:i},cover:{type:'image/png',lesson:i}};
});
const banners=[
    ['rooms','به جمع درس‌خونای روند بپیوند!'],
    ['holiday','تعطیلاته، ولی برنامه‌ت سر جاشه!'],
    ['focus','یه دور تمرکز، بعدش استراحت!']
].map(([christmas,title],i)=>{
    const id='a704a03a-ae93-45a1-9ccb-870af10850e'+i;
    return {id,revision:id,title,kind:'banner',published:true,priority:203-i,caption:'',code:'',
        artwork:true,asset:{type:'image/webp',christmas}};
});
const motivation=['پنج دقیقه','یه سرنخ','شروع دوباره'].map((title,i)=>{
    const id='bf692a42-8744-45ed-924e-8d67d9df19c'+i;
    return {id,revision:id,title,kind:'story',published:true,priority:107-i,caption:'',code:'',
        asset:{type:'image/webp',lesson:i+4},cover:{type:'image/webp',lesson:i+4}};
});
const defaults=[...motivation,...tutorials,...banners];
// Earlier uploads stay available to the owner. Saving in the panel supersedes this cutoff.
const campaignStart=Date.parse('2026-12-30T11:57:31.463Z');
function displayState(row){
    const value=row?.value;
    return value?.kind==='banner' && Date.parse(row.updated_at)<campaignStart
        ? {...value,published:false} : value;
}
function reject(status,message){throw Object.assign(Error(message),{status});}
function media(file,cover,video){
    if(typeof file!=='string'||file.length>2900000) reject(400,'فایل نامعتبر است.');
    const data=Buffer.from(file,'base64');
    if(data.length>(cover?180000:2097152)) reject(413,'حجم فایل زیاد است.');
    const webp=data.toString('ascii',0,4)==='RIFF' && data.toString('ascii',8,12)==='WEBP';
    const mp4=video && data.toString('ascii',4,8)==='ftyp' && /^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(data.toString('ascii',8,12));
    if(!webp&&!mp4) reject(400,'تصویر یا ویدیو معتبر نیست.');
    return {type:webp?'image/webp':'video/mp4',data:file};
}
function summary(item){
    const {id,kind,title,caption,code,priority,published,revision}=item;
    return {id,kind,title,caption,code,priority,published,revision,artwork:item.artwork===true,video:item.asset.type==='video/mp4'};
}
async function cleanup(files){
    const paths=files.map(f=>f?.storagePath).filter(Boolean);
    if(paths.length) await storage.remove(owner,paths).catch(()=>console.warn('Showcase cleanup failed'));
}
module.exports=async function showcase(req,res){
    res.setHeader('Cache-Control','private, no-store');
    try {
        if(req.headers?.['sec-fetch-site']==='cross-site') reject(403,'دسترسی غیرمجاز');
        const user=await getSession(req,'username');
        if(!user) reject(401,'ابتدا وارد حساب شو.');
        const {id,part,manage}=req.query;
        const editor=!!manage || req.method!=='GET';
        if(editor && (user.username!==owner || await getAccountType(user.username)!=='admin')) reject(403,'فقط مدیر سایت دسترسی دارد.');
        if(id!==undefined&&!validId(id)) reject(400,'شناسه معتبر نیست.');
        const path=base+'eq.'+prefix+id;
        const builtin=defaults.find(t=>t.id===id);
        const stored=id?displayState((await db(path+'&select=value,updated_at'))[0]):null;
        const old=stored||builtin;
        if(id&&(!old||old.removed||(!editor&&!old.published))) reject(404,'این محتوا در دسترس نیست.');
        if(req.method==='GET'){
            if(!id){
                const rows=await db(base+'like.'+prefix+'*&select=value,updated_at&order=updated_at.desc');
                const values=rows.map(displayState);
                for(const t of defaults) if(!values.some(v=>v?.id===t.id)) values.push(t);
                const items=values.filter(v=>!v?.removed&&validId(v?.id)&&(editor||v.published)).map(summary);
                return res.status(200).json({items:items.sort((a,b)=>b.priority-a.priority)});
            }
            const file=part==='cover'?old.cover:old.asset;
            if(!file) reject(404,'فایل پیدا نشد.');
            if(builtin?.asset.christmas && file.christmas===builtin.asset.christmas){
                res.setHeader('Location','/images/christmas/'+file.christmas+'.webp');
                return res.status(302).end();
            }
            if(builtin && Number.isInteger(file.lesson) && file.lesson===builtin.asset.lesson){
                res.setHeader('Location','/images/learn/'+file.lesson+(part==='cover'?'-cover':'')+(file.type==='image/webp'?'.webp':'.png'));
                return res.status(302).end();
            }
            const bytes=await storage.read(file);
            res.setHeader('Content-Type',file.type);
            res.setHeader('X-Content-Type-Options','nosniff');
            res.setHeader('Cache-Control','private, max-age=300');
            if(file.type==='video/mp4'){
                res.setHeader('Accept-Ranges','bytes');
                const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers?.range||'');
                if(range){
                    const start=Number(range[1]),end=range[2]?Math.min(bytes.length-1,Number(range[2])):bytes.length-1;
                    if(start>end){
                        res.setHeader('Content-Range','bytes */'+bytes.length);
                        return res.status(416).send(Buffer.alloc(0));
                    }
                    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+bytes.length);
                    return res.status(206).send(bytes.subarray(start,end+1));
                }
            }
            return res.status(200).send(bytes);
        }
        if(req.method!=='POST'||!req.headers?.['content-type']?.startsWith('application/json')) reject(405,'درخواست معتبر نیست.');
        const b=req.body||{};
        if(old&&b.revision!==old.revision) reject(409,'محتوا تغییر کرده، فهرست را تازه کن.');
        const guarded=stored?path+'&value->>revision=eq.'+old.revision:null;
        if(b.remove&&old){
            if(builtin){
                const row={value:{id,removed:true},updated_at:new Date().toISOString()};
                if(stored){
                    if(!(await db(guarded,{method:'PATCH',body:JSON.stringify(row)})).length) reject(409,'فهرست را تازه کن.');
                } else await db('app_data',{method:'POST',body:JSON.stringify({...row,username:owner,key:prefix+id})});
                await cleanup([old.cover,old.asset]);
                return res.status(200).json({ok:true});
            }
            if(!(await db(guarded,{method:'DELETE'})).length) reject(409,'فهرست را تازه کن.');
            await cleanup([old.cover,old.asset]);
            return res.status(200).json({ok:true});
        }
        const {kind,priority,published}=b;
        const title=String(b.title||'').trim(),caption=String(b.caption||'').trim(),code=String(b.code||'').trim();
        if(!['story','banner'].includes(kind)||(old&&kind!==old.kind)||!title||title.length>64||caption.length>220||code.length>40||
            !Number.isInteger(priority)||priority<0||priority>999||typeof published!=='boolean') reject(400,'مشخصات محتوا را بررسی کن.');
        if(!old&&(!b.asset||(kind==='story'&&!b.cover))) reject(400,'فایل‌های لازم را انتخاب کن.');
        const files={};
        if(kind==='story'&&b.cover) files.cover=media(b.cover,true,false);
        if(b.asset) files.asset=media(b.asset,false,kind==='story');
        const item={...old,id:id||crypto.randomUUID(),revision:crypto.randomUUID(),kind,title,caption,code,priority,published,artwork:kind==='banner' && b.artwork===true};
        const uploaded=[],obsolete=[];
        try {
            for(const [key,file] of Object.entries(files)){
                item[key]=await storage.save(owner,storageFolder,crypto.randomUUID(),file);
                uploaded.push(item[key]);
                if(old) obsolete.push(old[key]);
            }
            const row={value:item,updated_at:new Date().toISOString()};
            if(stored){
                if(!(await db(guarded,{method:'PATCH',body:JSON.stringify(row)})).length) reject(409,'فهرست را تازه کن.');
            } else await db('app_data',{method:'POST',body:JSON.stringify({...row,username:owner,key:prefix+item.id})});
        } catch(e){await cleanup(uploaded);throw e;}
        await cleanup(obsolete);
        return res.status(200).json({item:summary(item)});
    } catch(e){
        return res.status(e.status||500).json({error:e.status?e.message:'ذخیره یا دریافت محتوا انجام نشد.'});
    }
};
