// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx dashboard template.
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import {themes as catalog,defaultThemeSlug} from '../astryx-themes';
import {Theme,defineTheme} from '@astryxdesign/core/theme';
import './motion.css';
import {Drawer} from '@astryxdesign/core/Drawer';
import {Dialog} from '@astryxdesign/core/Dialog';
import {List,ListItem} from '@astryxdesign/core/List';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Bars3Icon,XMarkIcon,MagnifyingGlassIcon,ChevronLeftIcon,ChevronRightIcon} from '@heroicons/react/24/outline';
import {useMemo,useEffect,useState,useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import {VStack,HStack,Layout,LayoutContent} from '@astryxdesign/core/Layout';
import {Text,Heading} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {Grid} from '@astryxdesign/core/Grid';
import {Divider} from '@astryxdesign/core/Divider';
import CorbelDashboard,{Chrome,exportRows} from '../components/ui/corbel-sales-dashboard';
function preferences(){
 let values={};
 try{values=JSON.parse(localStorage.getItem('rv-management-display')||'{}')||{}}catch{}
 return {theme:values.theme==='light'?'light':'dark',palette:['pastel','mono','sage','ocean'].includes(values.palette)?values.palette:'ocean',goal:Number(values.goal)>0?Number(values.goal):1000};
}
import {Squares2X2Icon,ChartBarIcon,UsersIcon,DocumentTextIcon,PhotoIcon,BellIcon,TagIcon,EyeIcon,UserPlusIcon,GlobeAltIcon,DevicePhoneMobileIcon,AcademicCapIcon} from '@heroicons/react/24/outline';

const themes={...catalog};
const importedTheme=themes[defaultThemeSlug];
themes[defaultThemeSlug]=defineTheme({
  name:'ravand-management', extends:importedTheme,
  tokens:{
    '--font-family-body':'Kalameh, sans-serif','--font-family-heading':'Kalameh, sans-serif',
    '--color-background-body':['#eff5fb','#0c111b'],'--color-background-card':['#fff','#161f2e'],
    '--color-background-surface':['#fff','#161f2e'],'--color-accent':'#0866ff',
    '--color-text-secondary':['#465969','#afbed5'],'--color-text-accent':['#0866ff','#72afff'],
    '--color-border':'#2b384d'
  }
});
const sections=['نمای کلی','بازدید صفحات','کاربران','مقالات','دسته‌بندی‌ها','بنر و استوری','اعلان‌ها','صفحه معرفی'];
const icons=[Squares2X2Icon,ChartBarIcon,UsersIcon,DocumentTextIcon,TagIcon,PhotoIcon,BellIcon,GlobeAltIcon];
import {TextArea} from '@astryxdesign/core/TextArea';
import {encode} from './encode';
const endpoint='/api/admin-students?manageSite=admin';
const showcase='/api/admin-students?showcase=1&manage=1';
const fa=n=>n.toLocaleString('fa-IR');
const roles={admin:'مدیر',advisor:'مشاور',student:'دانش‌آموز'};
const kinds={banner:'بنر',story:'استوری'};
const appNames={'dashboard':'داشبورد','study-rooms':'اتاق مطالعه','ai-assistant':'هوش مصنوعی',chat:'پیام‌رسان',legal:'قوانین',schedule:'برنامه',stats:'آمار',flashcards:'فلش‌کارت',coaching:'مشاوره',gamification:'لیگ',subscription:'اشتراک',admin:'مدیریت',profile:'پروفایل',pomodoro:'پومودورو',exams:'آزمون'};
async function request(url,body?){
 const res=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 if(res.status===403||res.status===401)throw Error('برای مدیریت، ابتدا در اپ با حساب مدیر اصلی وارد شو.');
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'درخواست انجام نشد.');
 return data;
}
function buildModel(db,period){
 const {days,hits,users,cms,news,items}=db;
 const data=days.map(date=>({date,members:0,day:new Date(date).toLocaleDateString('fa-IR',{weekday:'short',timeZone:'Asia/Tehran'}),app:0,site:0}));
 for(const u of users){
    const t=Date.parse(u.registered_at);
    if(!Number.isFinite(t))continue;
    const d=data.find(x=>x.date===new Date(t+12600000).toISOString().slice(0,10));
    if(d)d.members++;
 }
 const counts=new Map(db.pages.map(k=>[k,0]));
 for(const row of hits){
   const d=data.find(x=>x.date===row.date);if(!d)continue;
   d[row.page.startsWith('app:')?'app':'site']+=row.n;
   if(row.date>=days.at(-period))counts.set(row.page,(counts.get(row.page)||0)+row.n);
 }
 const entries=[
 ...Array.from(counts,([key,n])=>{
   const [source,id]=key.split(':');
   return {id:1,key,n,title:(source==='app'?'اپ · ':'وب · ')+(appNames[id]&&source==='app'?appNames[id]:cms.posts.find(p=>p.id===id)?.title||({index:'صفحه اصلی',articles:'مجله'}[id]||id)),status:fa(n)+' بازدید'};
 }).sort((a,b)=>b.n-a.n),
 ...users.map(u=>({id:2,key:u.username,title:u.name+' · @'+u.username,status:roles[u.role],record:u})),
 ...cms.posts.map(p=>({id:3,key:p.id,title:p.title,status:p.published?'منتشرشده':'مخفی',record:p})),
 ...cms.categories.map(title=>({id:4,key:title,title,status:fa(cms.posts.filter(p=>p.category===title).length)+' مقاله',record:{title}})),
 ...items.map(p=>({id:5,key:p.id,title:p.title,status:kinds[p.kind]+(p.published?' · فعال':' · مخفی'),record:p})),
 ...news.map(p=>({id:6,key:p.id,title:p.title,status:new Date(p.createdAt).toLocaleDateString('fa-IR'),record:p})),
 {id:7,key:'landing',title:'پیام اصلی صفحه معرفی',status:'ویرایش',record:{headline:cms.headline,note:cms.note}}
 ];
 return {entries,data,users,cms,first:hits.map(r=>r.date).sort()[0]};
}
function Editor({item,cms,done,go,busy,setBusy}){
 const {id,key,record}=item;
 const [form,set]=useState(record||{title:'',body:'',summary:'',published:false,category:cms.categories[0],priority:0,kind:'banner'});
 const [error,warn]=useState('');
 const [confirm,ask]=useState('');
 const field=(k,label,rows=0)=>{const Input=rows?TextArea:TextInput;return <Input label={label} {...(rows?{rows}:{})} value={String(form[k]??'')} onChange={v=>set({...form,[k]:v})}/>};
 const toggle=(k,label)=> <Button label={label+(form[k]?' · بله':' · خیر')} variant={form[k]?'primary':'secondary'} onClick={()=>set({...form,[k]:!form[k]})}/>;
 const pick=(k,options)=> <HStack wrap="wrap" gap={2}>{options.map(([value,label])=><Button key={value} label={label} variant={form[k]===value?'primary':'secondary'} onClick={()=>set({...form,[k]:value})}/>)}</HStack>;
 const file=(k,label)=> <VStack gap={1}><Button label={label} onClick={()=>document.getElementById('upload-'+k).click()}/><input hidden type="file" id={'upload-'+k} accept={'image/png,image/webp,image/jpeg'+(form.kind==='story'&&k==='asset'?',video/mp4':'')} onChange={e=>set({...form,[k]:e.target.files[0]})}/><Text type="supporting">{form[k]?.name}</Text></VStack>;
 async function submit(remove){
   if(busy)return;
   setBusy(true);warn('');
   try{
    if(id===5){
      const {asset,cover,...fields}=form;
      await request(showcase+(key?'&id='+key:''),{...fields,remove,priority:Number(form.priority),asset:remove?undefined:await encode(asset,false),cover:remove||form.kind!=='story'?undefined:await encode(cover,true)});
    }else if(id===6&&!remove)await request('/api/community',{action:'news',title:form.title});
    else if(id===2)await request(endpoint,{action:'role',username:key,role:form.role==='advisor'?'student':'advisor'});
    else await request(endpoint,{...form,action:['','','','post','category','','withdraw','landing'][id],revision:cms.revision,old:key,remove});
    await done();
   }catch(e){warn(e.message);ask('')}finally{setBusy(false)}
 }
 const action=id===2?(form.role==='advisor'?'تبدیل به دانش‌آموز':'تبدیل به مشاور'):id===6?'ارسال به همه کاربران':'ذخیره تغییرات';
 const canSave=id!==1&&!(id===6&&key)&&form.role!=='admin';
 return <VStack gap={4} className="rv-enter">
   {id===1&&<><Heading level={2}>{item.status}</Heading><Text>بازه انتخابی · {key}</Text><Button label="همه بازدیدها" onClick={()=>go(1)}/></>}
   {id===2&&<><Text>{item.status} · {form.grade} · عضویت {new Date(form.registered_at).toLocaleDateString('fa-IR')}</Text><Text>تغییر نقش، دسترسی‌های این حساب را تغییر می‌دهد.</Text></>}
   {id===7&&<>{field('headline','تیتر اصلی')}{field('note','توضیح کوتاه')}<Text>با خالی گذاشتن هر فیلد، متن اصلی سایت نمایش داده می‌شود.</Text></>}
   {id===3&&<>{form.builtin&&<Text>تغییرات فقط روی کارت مجله اعمال می‌شود. صفحه و ابزار اصلی حفظ می‌شوند.</Text>}
      {field('title','عنوان')}{field('summary','خلاصه',3)}{!form.builtin&&field('body','متن مقاله',8)}
      {pick('category',cms.categories.map(c=>[c,c]))}{toggle('published','نمایش در مجله')}
      {record?.published&&<Button href={'https://ravandstudy.ir/'+(record.builtin?'':'mag/')+key} target="_blank" label="مشاهده مقاله"/>}</>}
   {id===4&&field('title','نام دسته')}
   {id===5&&<>
     {!key&&pick('kind',Object.entries(kinds))}
     {key&&<Button label="مشاهده فایل فعلی" href={showcase+'&part=asset&id='+key} target="_blank"/>}
     {field('title','عنوان')}{field('caption','توضیح',2)}{field('priority','اولویت از ۰ تا ۹۹۹')}{field('code','کد تخفیف')}
     {file('asset',form.kind==='story'?'تصویر یا ویدیوی MP4':'تصویر بنر')}
     {form.kind==='story'?file('cover','انتخاب کاور'):toggle('artwork','متن داخل تصویر است')}
     {toggle('published','نمایش در اپ')}
   </>}
   {id===6&&(key?<Text>{item.title}</Text>:field('title','متن اعلان عمومی تا ۳۰۰ نویسه',4))}
   {error&&<Text color="error">{error}</Text>}
   {confirm?<><Text>{confirm==='remove'?'این مورد حذف شود؟':action+'؟'}</Text>
    <HStack gap={2}><Button label="تأیید" isLoading={busy} variant="primary" onClick={()=>submit(confirm==='remove')}/><Button label="انصراف" isDisabled={busy} onClick={()=>ask('')}/></HStack></>:
   <HStack gap={2} wrap="wrap">
    {canSave&&<Button label={action} isLoading={busy} variant="primary" onClick={()=>[2,6].includes(id)?ask('save'):submit(false)}/>}
    {key&&[3,4,5,6].includes(id)&&!form.builtin&&<Button label={id===6?'برداشتن از اعلان‌ها':'حذف'} variant="destructive" isDisabled={busy} onClick={()=>ask('remove')}/>}
   </HStack>}
 </VStack>
}
function Results({items,open}){
 const [limit,more]=useState(40);
 return <><Rows items={items.slice(0,limit)} open={open}/>{items.length>limit&&<Button label="نمایش بیشتر" onClick={()=>more(limit+40)}/>}</>
}
const media=matchMedia('(max-width: 860px)');
function subscribe(fn){media.addEventListener('change',fn);return ()=>media.removeEventListener('change',fn)}

const normalize=text=>text.trim().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[‌ ]/g,'');
function Rows({items,open}){
  if(!items.length)return <Text color="secondary">موردی برای نمایش وجود ندارد.</Text>;
  return <List hasDividers>
    {items.map(item=><ListItem key={item.id+'-'+item.key} label={item.title}
      startContent={<Icon icon={icons[item.id]} color="blue"/>}
      endContent={<HStack gap={2} vAlign="center"><Text color="secondary">{item.status}</Text><Icon icon={ChevronLeftIcon} size="sm"/></HStack>}
      onClick={()=>open(item)}/>)}
  </List>
}
function Dashboard({settings,change}){
  const [model,save]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,warn]=useState('');
  async function load(){
    warn('');
    try{
      const [db,show]=await Promise.all([request(endpoint),request(showcase)]);
      save({...db,items:show.items});
    }catch(e){warn(e.message);save(null)}
  }
  useEffect(()=>{load()},[]);
  const [q,setQ]=useState('');

  const [page,setPage]=useState(0);
  const [period,setPeriod]=useState(7);
  const [kind,select]=useState('');
  const [order,sort]=useState('default');
  const prepared=useMemo(()=>model?buildModel(model,period):null,[model,period]);
  const [collapsed,collapse]=useState(false);
  const [drawer,setDrawer]=useState(false);
  const [popup,setPopup]=useState(null);
  const [query,filter]=useState('');
  const small=useSyncExternalStore(subscribe,()=>media.matches);

  const mini=!small&&collapsed;
  const go=(id,by='')=>{select(by);sort('default');setPage(id);window.scrollTo(0,0);setDrawer(false);setPopup(null);setQ('');filter('')};
  const search=()=>{filter('');setDrawer(false);setPopup('search')};
  useEffect(()=>{
    const key=e=>{
      if(!busy&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();search()
      }
    };
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key)
  },[busy]);
  useEffect(()=>{if(!small)setDrawer(false)},[small]);
  if(!model)return <VStack padding={6} gap={4} className="rv-enter">
    <Heading level={2}>مدیریت روند</Heading>
    {error?<><Text>{error}</Text><Button label="ورود به اپ" href="/"/><Button label="تلاش دوباره" onClick={load}/></>:<Button isLoading label="در حال دریافت اطلاعات"/>}
  </VStack>;
  const {entries,data,cms}=prepared;
  const conditions={2:{student:'دانش‌آموز',advisor:'مشاور',admin:'مدیر',new:'تازه‌وارد'},3:{published:'منتشرشده',hidden:'مخفی'},5:{banner:'بنر',story:'استوری',published:'فعال',hidden:'مخفی'}};
  const shown=entries.filter(item=>{
    if(item.id!==page||!normalize(item.title+item.status+' '+(item.record?.category||'')).includes(normalize(q)))return false;
    const r=item.record;
    if(!kind)return true;
    if(kind==='new')return Date.parse(r.registered_at)>=Date.parse(data.at(-period).date+'T00:00:00+03:30');
    if(kind==='published'||kind==='hidden')return r.published===(kind==='published');
    return [r.role,r.kind].includes(kind)
  });
  if(order==='name')shown.sort((a,b)=>a.title.localeCompare(b.title,'fa'));
  if(order==='recent')shown.sort((a,b)=>Date.parse(b.record.registered_at)-Date.parse(a.record.registered_at));
  const pending=entries.filter(i=>i.id===3&&!i.record.published).length;
  const tools=page!==0&&<div className="cb-toolbar">
    <div><h1>{sections[page]}</h1><p className="cb-muted">{fa(shown.length)} مورد {page===3&&' · '+fa(pending)+' مخفی'}</p></div>
    {[1,2].includes(page)&&<select className="cb-btn" aria-label="بازه گزارش" value={period} onChange={e=>setPeriod(Number(e.target.value))}>{[7,14,30].map(n=><option key={n} value={n}>{fa(n)} روز اخیر</option>)}</select>}
    {conditions[page]&&<select className="cb-btn" aria-label="فیلتر" value={kind} onChange={e=>select(e.target.value)}><option value="">همه</option>{Object.entries(conditions[page]).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>}
    <select aria-label="ترتیب" className="cb-btn" value={order} onChange={e=>sort(e.target.value)}><option value="default">ترتیب اصلی</option><option value="name">الفبایی</option>{page===2&&<option value="recent">جدیدترین</option>}</select>
    <button className="cb-btn" onClick={()=>exportRows([['عنوان','وضعیت'],...shown.map(i=>[i.title,i.status])],sections[page])}>خروجی CSV</button>
  </div>;
  const matches=entries.filter(item=>normalize(item.title+' '+sections[item.id]).includes(normalize(query)));
  const nav=<VStack gap={4}>
    <HStack hAlign="between" vAlign="center">
      {!mini&&<HStack gap={2} vAlign="center"><Icon icon={AcademicCapIcon} color="blue" size="lg"/><Heading level={3}>مدیریت روند</Heading></HStack>}
      <Button isIconOnly label={small?'بستن منو':mini?'باز کردن منو':'جمع کردن منو'}
        variant="ghost" icon={<Icon icon={small?XMarkIcon:mini?Bars3Icon:ChevronRightIcon}/>}
        onClick={()=>small?setDrawer(false):collapse(!mini)}/>
    </HStack>
    <Divider/>
    {[[0,1,2],[7,3,4,5,6]].map((group,j)=><VStack gap={2} key={j}>
      {!mini&&<Text type="supporting" color="secondary">{j?'محتوا و ارتباطات':'مدیریت'}</Text>}
      {group.map(i=><Button key={i} size="lg" isIconOnly={mini} label={sections[i]} tooltip={mini?sections[i]:undefined}
        width="100%" icon={<Icon icon={icons[i]}/>} className={page===i?"rv-primary":undefined} variant={page===i?'primary':'ghost'} onClick={()=>go(i)}/>)}
    </VStack>)}
  </VStack>
  const detail=popup&&popup!=='search'?popup:null;
  return <>
    <Drawer label="منوی مدیریت" side="start" width="min(84vw, 320px)" isOpen={drawer} onOpenChange={setDrawer}>
      {nav}
    </Drawer>
    <Dialog isOpen={!!popup} onOpenChange={open=>{if(!open&&!busy)setPopup(null)}} aria-label={detail?sections[detail.id]:'جست‌وجوی سریع'} width={570} padding={5}>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={3}>{detail?sections[detail.id]:'جست‌وجوی سریع'}</Heading>
          <Button isIconOnly label="بستن" isDisabled={busy} icon={<Icon icon={XMarkIcon}/>} variant="ghost" onClick={()=>setPopup(null)}/>
        </HStack>
        {detail?<><Text weight="bold">{detail.title}</Text><Editor item={detail} cms={cms} busy={busy} setBusy={setBusy} go={go} done={async()=>{setPopup(null);filter('');setQ('');await load()}}/></>:<>
          <TextInput hasAutoFocus hasClear isLabelHidden label="جست‌وجو" placeholder="نام صفحه، مقاله، بنر یا اعلان" value={query} onChange={filter} startIcon={<Icon icon={MagnifyingGlassIcon}/>}/>
          <Results items={matches} open={setPopup}/>
        </>}
      </VStack>
    </Dialog>

    <Chrome page={page} go={go} settings={settings} change={change} sections={sections} small={small} search={search} menu={()=>setDrawer(true)} refresh={()=>{save(null);load()}}>
      <div key={page} className="rv-enter">
        {tools}
        {page!==0?<Card className="rv-glass"><VStack gap={4}>
          {[3,4,5,6].includes(page)&&<Button label={['','','','مقاله جدید','دسته جدید','بنر یا استوری جدید','اعلان عمومی جدید'][page]} variant="primary" onClick={()=>setPopup({id:page,title:'ایجاد '+sections[page]})}/>}
          {page===6&&<Text>۲۰ اعلان عمومی اخیر</Text>}
          <TextInput label="جست‌وجو در این بخش" isLabelHidden hasClear placeholder={'جست‌وجو در '+sections[page]} value={q} onChange={setQ} startIcon={<Icon icon={MagnifyingGlassIcon}/>}/>
          <Results items={shown} open={setPopup}/>

        </VStack></Card>:<CorbelDashboard model={prepared} period={period} setPeriod={setPeriod} goal={settings.goal} go={go} open={setPopup}/>}
      </div>
    </Chrome>
  </>
}
function Root(){
 useEffect(()=>{
   async function validate(){
     if(document.hidden)return;
     try{await request('/api/admin-students?manageSite=check')}catch{location.reload()}
   }
   function restore(e){if(e.persisted)location.reload()}
   const timer=setInterval(validate,60000);
   document.addEventListener('visibilitychange',validate);
   window.addEventListener('pageshow',restore);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',validate);window.removeEventListener('pageshow',restore)}
 },[]);
 const [settings,set]=useState(preferences);
 function change(patch){
  const next={...settings,...patch};set(next);try{localStorage.setItem('rv-management-display',JSON.stringify(next))}catch{}
 }
 return <Theme theme={themes[defaultThemeSlug]} mode={settings.theme}><Dashboard settings={settings} change={change}/></Theme>
}
createRoot(document.getElementById('root')).render(<Root/>);
