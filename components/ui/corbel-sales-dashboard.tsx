"use client";
/**
 * Corbel — Sales Analytics Dashboard, a free piece by Code and Chill.
 * Full Corbel app, every page: https://codeandchill.store/templates/corbel?utm_source=21st&utm_medium=code
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  Bell,
  ChartColumn,
  Check,
  ChevronDown,
  CircleHelp,
  Clock,
  Download,
  Globe,
  Info,
  Kanban,
  LayoutGrid,
  Lock,
  Mail,
  MessageSquare,
  MessageSquareHeart,
  Moon,
  MoreHorizontal,
  Package,
  Plug,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Store,
  Sun,
  TriangleAlert,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
// Adapted for Ravand's live traffic and publishing workflows.
import { RefreshCw, BookOpen, PanelsTopLeft, ChartNoAxesCombined, House, Tags, FileText, Menu, Palette, GraduationCap } from 'lucide-react';
import './corbel.css';
const num=(n:number)=>Math.round(n).toLocaleString('fa-IR');
const fillY=(v:number,max:number)=>100-100*v/Math.max(1,max);
const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
/* calm: no overshoot anywhere */
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];
function Count({ value, format, duration = 1.2, delay = 0, className }: { value: number; format: (n: number) => string; duration?: number; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) { mv.set(value); return; }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}
function InfoDot({ text }: { text: string }) {
  return (
    <span className="cb-faint inline-grid place-items-center rounded-full" tabIndex={0} role="note" aria-label={text} title={text}>
      <Info size={14} aria-hidden="true" />
    </span>
  );
}
function Land({ i = 0, className = "", children, as = "section", label }: { i?: number; className?: string; children: ReactNode; as?: "section" | "div"; label?: string }) {
  const Comp = as === "section" ? motion.section : motion.div;
  return (
    <Comp
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: EXPO, delay: 0.05 + i * 0.07 }}
    >
      {children}
    </Comp>
  );
}
function KpiTile({ i, tone, label, tip, value, format, delta, points, more, onMore, children }: {
  i: number; tone: "sky" | "mint" | "lemon" | "coral"; label: string; tip: string; value: number; format: (n: number) => string; delta: string; points?: boolean; more: string; onMore: () => void; children: ReactNode;
}) {
  return (
    <motion.article
      className={`cb-tile cb-${tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: i * 0.05 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">{label} <InfoDot text={tip} /></h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px]">
            <Count value={value} format={format} duration={1.3} delay={0.1} />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12.5px]">{delta}</p>
        </div>
        <div className="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">{children}</div>
      </div>
      <button type="button" onClick={onMore} className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-right text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs">
        {more}
      </button>
    </motion.article>
  );
}

function MiniBars({ values, delay }: { values: number[]; delay: number }) {
  const max = Math.max(...values);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[13px] overflow-hidden rounded-[5px]">
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v * 0.92, max)}%` }}
            transition={{ duration: 1, ease: EXPO, delay: delay + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  );
}
function MiniRing({ share, delay }: { share: number; delay: number }) {
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="var(--cb-well)" />
        <motion.circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="var(--cb-c3)" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: share }} transition={{ duration: 1.4, ease: IN_OUT, delay }} />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[11px] font-semibold"><Count value={share * 100} format={(n) => `${num(n)}٪`} duration={1.4} delay={delay} /></b>
    </span>
  );
}

function Equaliser({ values, delay }: { values: number[]; delay: number }) {
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[5px] overflow-hidden rounded-[3px]">
          <motion.span
            className="absolute inset-0 rounded-[3px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v, 1)}%` }}
            transition={{ duration: 0.9, ease: EXPO, delay: delay + i * 0.04 }}
          />
        </span>
      ))}
    </span>
  );
}

const TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104, r2 = i % 5 === 0 ? 113 : 109;
  return { x1: 120 + r1 * Math.cos(a), y1: 125 - r1 * Math.sin(a), x2: 120 + r2 * Math.cos(a), y2: 125 - r2 * Math.sin(a) };
});

/** One tweened value drives the arc, the knob, the ticks and the figure. */
function Gauge({ score, scoreD }: { score: number; scoreD: number }) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const v = useMotionValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (reduce) { v.set(score); return; }
    const c = animate(v, score, { duration: 1.05, delay: first.current ? 0.15 : 0, ease: IN_OUT });
    first.current = false;
    return () => c.stop();
  }, [score, reduce, v]);
  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => num(x));
  const [lit, setLit] = useState(-1);
  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((p) => (p === n ? p : n));
  });
  return (
    <div className="relative mx-auto mt-0.5 w-full max-w-[290px]">
      <svg viewBox="0 0 240 136" className="block h-auto w-full overflow-visible" role="img" aria-label={`تحقق هدف ${score} درصد`}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--cb-c2)" }} />
            <stop offset=".55" style={{ stopColor: "var(--cb-c1)" }} />
            <stop offset="1" style={{ stopColor: "var(--cb-c4)" }} />
          </linearGradient>
        </defs>
        <g>
          {TICK_LINES.map((t, i) => (
            <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="var(--cb-primary)" strokeWidth={2} strokeLinecap="round" style={{ opacity: i <= lit ? 0.85 : 0.14, transition: "opacity .25s" }} />
          ))}
        </g>
        <path d={GAUGE_ARC} fill="none" stroke="var(--cb-well)" strokeWidth={16} strokeLinecap="round" />
        <motion.path d={GAUGE_ARC} fill="none" stroke={`url(#${id}g)`} strokeWidth={16} strokeLinecap="round" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} fill="var(--cb-surface)" stroke="var(--cb-primary)" strokeWidth={3} />
        <motion.circle r={4} cx={kx} cy={ky} fill="var(--cb-primary)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <p className="flex items-center gap-1.5">
          <motion.b className="text-[34px] font-semibold leading-none tracking-[-0.035em]">{txt}</motion.b>
          <span>٪</span>
        </p>
        <small className="cb-faint text-xs">از هدف بازدید</small>
      </div>
    </div>
  );
}
const GAP = 1.4;
function Donut({parts}) {
  const scope="roles";
  const v={label:"ترکیب کاربران",parts,total:parts.reduce((s,p)=>s+p.value,0)};
  const [focus, setFocus] = useState(-1);
  const first = useRef(true);
  useEffect(() => { first.current = false; }, []);
  let acc = 0;
  const segs = v.parts.map((p) => { const s = { start: acc, len: (p.value / Math.max(v.total,1)) * 100 }; acc += s.len; return s; });
  const big = v.parts.reduce((b, p, j) => (p.value > (v.parts[b]?.value ?? 0) ? j : b), 0);
  const k = focus < 0 ? big : focus;
  const p = v.parts[k];
  return (
    <>
      <header className="mb-3.5 flex min-h-8 items-center"><h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{v.label} <InfoDot text="تعداد حساب‌ها به تفکیک نقش" /></h2></header>
      <div className="grid grid-cols-[minmax(0,1fr)_168px] items-center gap-[18px] max-sm:grid-cols-1">
        <div className="min-w-0">
          <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]"><Count value={v.total} format={num} duration={1.3} delay={first.current ? 0.8 : 0.1} /></p>
          <p className="cb-faint mt-1.5">حساب ثبت‌شده</p>
          <ul className="m-0 mt-3.5 grid list-none gap-0.5 p-0">
            {v.parts.map((part, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={focus === i}
                  aria-label={`${part.label}: ${num(part.value)} (${Math.round((part.value / Math.max(v.total,1)) * 100)}%)`}
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(-1)}
                  onClick={() => setFocus((f) => (f === i ? -1 : i))}
                  className={`-ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[var(--cb-well)] ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}
                >
                  <i className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: `var(--cb-c${i + 1})` }} />
                  <motion.span key={`${scope}-${part.label}`} className="cb-muted flex-1 text-left text-[12.5px]" initial={first.current ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.1 + i * 0.05 }}>{part.label}</motion.span>
                  <b className="text-[12.5px] font-semibold"><Count value={part.value} format={num} duration={1.1} delay={first.current ? 0.8 : 0.1} /></b>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-square w-[168px] max-sm:row-start-1 max-sm:w-40 max-sm:justify-self-center">
          <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible" role="img" aria-label={`${v.label} به تفکیک نقش`}>
            <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" strokeWidth={20} />
            {segs.map((s, i) => (
              <motion.circle
                key={i}
                cx="80" cy="80" r="62" fill="none" strokeWidth={20}
                stroke={`var(--cb-c${i + 1})`}
                className="cursor-pointer"
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus(-1)}
                initial={{ pathLength: 0, rotate: -90 }}
                animate={{ pathLength: Math.max(0, s.len - GAP) / 100, rotate: -90 + (s.start + GAP / 2) * 3.6, opacity: focus < 0 || focus === i ? 1 : 0.32, scale: focus === i ? 1.06 : 1 }}
                transition={{ pathLength: { duration: first.current ? 1.1 : 0.9, ease: IN_OUT, delay: first.current ? 0.7 + i * 0.18 : 0.1 }, rotate: { duration: first.current ? 1.1 : 0.9, ease: IN_OUT, delay: first.current ? 0.7 + i * 0.18 : 0.1 }, default: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
                style={{ originX: "50%", originY: "50%" }}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <b className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]"><Count value={p ? (p.value / Math.max(v.total,1)) * 100 : 0} format={(n) => `${num(n)}٪`} duration={0.6} /></b>
            <small className="cb-faint text-xs">{p?.label}</small>
          </div>
        </div>
      </div>
    </>
  );
}

const faDate=date=>new Date(date).toLocaleDateString('fa-IR',{day:'numeric',month:'short',timeZone:'Asia/Tehran'});
const palettes={ocean:'اقیانوس',pastel:'پاستلی',sage:'مریم‌گلی',mono:'تک‌رنگ'};
const navIcons=[House,ChartNoAxesCombined,Users,BookOpen,Tags,PanelsTopLeft,Bell,Globe];
const sum=(list,fn)=>list.reduce((s,x)=>s+fn(x),0);
export function exportRows(rows,title){
 const text=rows.map(row=>row.map(cell=>{
  const str=String(cell??'');
  return '"'+(/^[\s]*[=+@-]/.test(str)?"'":"")+str.replaceAll('"','""')+'"'
 }).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='روند-'+title+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
export function Chrome({children,settings,change,page,go,sections,menu,search,refresh,small}){
 const [show,setShow]=useState(false);
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
   const close=e=>{if(!ref.current?.contains(e.target))setShow(false)};
   const key=e=>{if(e.key==='Escape')setShow(false)};
   document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);
   return ()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key)}
 },[]);
 return <MotionConfig reducedMotion="user"><div dir="rtl" data-palette={settings.palette} data-theme={settings.theme} className="cb rv-cb">
  <div aria-hidden className="cb-mesh"><i/><i/><i/></div>
  <div className="cb-frame">
   <header className="cb-head">
    {small&&<button aria-label="منوی مدیریت" onClick={menu}><Menu/></button>}
    <button className="cb-brand" onClick={()=>go(0)}><GraduationCap size={29}/>روند</button>
    {!small&&<nav>{[0,1,2,3,5,7].map(i=><button key={i} aria-current={page===i?'page':undefined} onClick={()=>go(i)}>
      {i===page&&<motion.i layoutId="page" transition={{duration:.38,ease:EXPO}}/>}<span>{sections[i]}</span></button>)}</nav>}
    <div className="cb-tools">
     <button title="جست‌وجو Ctrl K" aria-label="جست‌وجو" onClick={search}><Search size={19}/></button>
     <button aria-label="تازه‌سازی" title="تازه‌سازی" onClick={refresh}><RefreshCw size={17}/></button>
     <button aria-label="تغییر حالت رنگ" title="تغییر حالت رنگ" onClick={()=>change({theme:settings.theme==='dark'?'light':'dark'})}>{settings.theme==='dark'?<Sun size={19}/>:<Moon size={19}/>}</button>
     <div ref={ref} className="relative">
      <button title="تنظیمات نمایش" aria-label="تنظیمات نمایش" aria-expanded={show} onClick={()=>setShow(!show)}><Settings size={19}/></button>
      <AnimatePresence>{show&&<motion.div initial={{opacity:0,y:-9}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}} className="cb-options">
       <strong>رنگ‌بندی پنل</strong>
       {Object.entries(palettes).map(([v,label])=><button key={v} onClick={()=>change({palette:v})}>{label}{v===settings.palette&&<Check size={17}/>}</button>)}
       <label>هدف بازدید ۷ روزه<input type="number" min="1" max="99999999" defaultValue={settings.goal} onBlur={e=>{const goal=Math.max(1,Math.min(99999999,Math.round(Number(e.target.value)||settings.goal)));change({goal});e.target.value=String(goal)}}/></label>
       <small>تنظیمات روی همین دستگاه ذخیره می‌شود.</small>
       <button className="cb-btn cb-btn-ink" onClick={()=>setShow(false)}>بستن</button>
      </motion.div>}</AnimatePresence>
     </div>
    </div>
   </header>
   <div className="cb-body">
    {!small&&<aside>{navIcons.map((Icon,i)=><button key={i} title={sections[i]} aria-label={'رفتن به '+sections[i]} aria-current={page===i?'page':undefined} onClick={()=>go(i)}><Icon size={20}/></button>)}</aside>}
    <main className="min-w-0">{children}</main>
   </div>
  </div>
 </div></MotionConfig>
}
function Selector({items,value,change}){
 const id=useId();
 return <div className="cb-select">{items.map(([v,label])=><button key={v} aria-pressed={value===v} onClick={()=>change(v)}>
  {value===v&&<motion.i layoutId={id} transition={{duration:.32,ease:EXPO}}/>}<span>{label}</span></button>)}</div>
}
export default function CorbelDashboard({model,period,setPeriod,goal,go,open}){
 const {data,entries,cms,users,first}=model;
 const [scope,setScope]=useState('all');
 const [hot,point]=useState(null);
 const [cell,focus]=useState(null);
 const list=data.slice(-period),before=data.slice(-period*2,-period);
 const metric=d=>scope==='all'?d.app+d.site:d[scope];
 const weekly=sum(data.slice(-7),d=>d.app+d.site);
 const current=sum(list,metric),previous=sum(before,metric);
 const best=Math.max(...list.map(metric),1);
 const peak=list.find(d=>metric(d)===best);
 const day=list[hot]||peak||list.at(-1);
 const roles=[['student','دانش‌آموز'],['advisor','مشاور'],['admin','مدیر']].map(([role,label])=>({label,value:users.filter(x=>x.role===role).length}));
 const signup=d=>d.members;
 const newCount=sum(list,signup);
 const active=cms.posts.filter(p=>p.published).length;
 const trend=(x,y)=>y?(x===y?'بدون تغییر':num(Math.abs(x-y)*100/y)+'٪ '+(x>y?'رشد':'کاهش'))+' نسبت به قبل':'بدون مبنای مقایسه';
 const reliable=first&&before[0].date>=first;
 const top=entries.filter(x=>x.id===1&&x.n&&(scope==='all'||(x.key.startsWith('app:')?'app':'site')===scope)).slice(0,5);
 const heat=data.slice(-28);
 const scale=Math.max(...heat.map(metric),1);
 return <>
  <div className="cb-toolbar">
   <div><h1>نمای کلی</h1><p className="cb-muted">{faDate(list[0].date)} تا {faDate(list.at(-1).date)} · به وقت ایران</p></div>
   <Selector value={scope} items={[['all','همه'],['app','اپ'],['site','لندینگ']]} change={setScope}/>
   <Selector value={period} items={[7,14,30].map(v=>[v,num(v)+' روز'])} change={v=>{point(null);setPeriod(v)}}/>
   <button className="cb-btn" onClick={()=>exportRows([['تاریخ','اپ','لندینگ','عضو جدید'],...list.map(d=>[d.date,d.app,d.site,d.members])],'گزارش')}><Download size={17}/>خروجی CSV</button>
   <button className="cb-btn cb-btn-ink" onClick={()=>open({id:3,title:'مقاله جدید'})}><Plus size={18}/>مقاله جدید</button>
  </div>
  <div className="cb-kpis">
    <KpiTile i={0} tone="sky" label="بازدید صفحات" tip="بازدیدهای ثبت‌شده در کانال و بازه انتخابی" value={current} format={num} delta={reliable?trend(current,previous):'دادهٔ مقایسه کامل نیست'} more="گزارش بازدید" onMore={()=>go(1)}><MiniBars values={list.slice(-4).map(metric)} delay={.1}/></KpiTile>
    <KpiTile i={1} tone="mint" label="کل کاربران" tip="همه حساب‌های ثبت‌شده" value={users.length} format={num} delta={num(roles[1].value)+' مشاور'} more="مدیریت کاربران" onMore={()=>go(2)}><MiniRing share={roles[0].value/Math.max(1,users.length)} delay={.1}/></KpiTile>
    <KpiTile i={2} tone="lemon" label="اعضای جدید" tip="ثبت‌نام‌های بازه انتخابی براساس تاریخ عضویت" value={newCount} format={num} delta={trend(newCount,sum(before,signup))} more="مشاهده ثبت‌نام‌ها" onMore={()=>go(2,'new')}><Equaliser values={list.slice(-10).map(d=>d.members/Math.max(1,...list.map(signup)))} delay={.1}/></KpiTile>
    <KpiTile i={3} tone="coral" label="مقالات مجله" tip="تعداد مطالب منتشرشده" value={active} format={num} delta={num(cms.posts.length-active)+' مطلب مخفی'} more="مدیریت مجله" onMore={()=>go(3)}><MiniRing share={active/Math.max(1,cms.posts.length)} delay={.1}/></KpiTile>
  </div>
  <div className="cb-charts">
   <Land className="cb-ocean cb-pad"><h2>هدف هفتگی بازدید</h2>
    <Gauge score={Math.min(100,weekly*100/goal)} scoreD={0}/>
    <div className="cb-goal">{num(weekly)} از {num(goal)} بازدید</div>
    <p className="cb-muted">{weekly>=goal?'به هدف رسیدی!':num(goal-weekly)+' بازدید تا هدف'} · اپ و لندینگ</p>
   </Land>
   <Land i={1} className="cb-pane cb-pad">
    <div className="cb-between"><h2>روند بازدید</h2><span className="cb-muted">{peak?'اوج بازدید در '+faDate(peak.date):'هنوز بازدید ثبت نشده'}</span></div>
    <p className="cb-readout" aria-live="polite">{faDate(day.date)} · {first&&day.date>=first?num(metric(day))+' بازدید':'بدون داده'}</p>
    <div className="cb-bars" dir="ltr" onPointerLeave={()=>point(null)}>
     {list.map((d,i)=><button key={d.date} aria-label={faDate(d.date)+'، '+num(metric(d))+' بازدید'} onPointerEnter={()=>point(i)} onClick={()=>point(i)} onFocus={()=>point(i)} onBlur={()=>point(null)}>
       {d===day&&<motion.i layoutId="lens" transition={{duration:.25,ease:EXPO}}/>}
       <motion.b initial={{scaleY:0}} animate={{scaleY:metric(d)/best}} transition={{duration:.48,ease:EXPO,delay:i*.009}} data-active={d===day}/>
       <small>{i%Math.ceil(period/7)===0?new Date(d.date).toLocaleDateString('fa-IR',{day:'numeric'}):''}</small>
     </button>)}
    </div>
    <small className="cb-faint">{!first?'شمارش از اولین بازدید آغاز می‌شود.':list[0].date<first?'اولین دادهٔ موجود در '+faDate(first):'برای مشاهده جزئیات، یک روز را انتخاب کن.'}</small>
   </Land>
  </div>
  <div className="cb-bottom">
   <Land i={2} className="cb-pane cb-pad"><h2>شدت بازدید در ۲۸ روز اخیر</h2>
    <div className="cb-heat">{heat.map((d,i)=><button key={d.date} data-missing={!first||d.date<first} onFocus={()=>focus(i)} onClick={()=>focus(i)} onPointerEnter={()=>focus(i)} style={{background:'var(--cb-heat-'+Math.ceil(metric(d)*4/scale)+')'}} title={faDate(d.date)} aria-label={faDate(d.date)+' '+num(metric(d))}/>)}</div>
    <p>{faDate(heat[cell??27].date)} · {first&&heat[cell??27].date>=first?num(metric(heat[cell??27]))+' بازدید':'بدون داده'}</p>
   </Land>
   <Land i={3} className="cb-pane cb-pad"><Donut parts={roles}/></Land>
   <Land i={4} className="cb-pane cb-pad"><div className="cb-between"><h2>صفحات پربازدید</h2><button className="cb-muted" onClick={()=>go(1)}>همه ←</button></div>
    {!top.length&&<p>هنوز بازدید ثبت نشده.</p>}
    {top.map(t=><button key={t.key} className="cb-between cb-rank" onClick={()=>open(t)}><span>{t.title}</span><b>{num(t.n)}</b></button>)}
   </Land>
  </div>
 </>
}
