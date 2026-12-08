# RAVAND STUDY ROOM — اتاق مطالعه آنلاین روند

پلتفرم فارسی، کاملاً Responsive و حرفه‌ای برای تمرکز، مطالعه و faint монад bersama با محیط سه‌بعدی، تایمر پومودورو، صدای محیطی، وظایف، اتاق‌های گروهی و چت لحظه‌ای.

> **پروژه مستقل از صفر ساخته‌شده** — هیچ وابستگی به سایت قبلی، دیتابیس یا کد قدیمی ندارد.

## نمایش کلی

| بخش | ویژگی‌ها |
|------|----------|
| صفحه اصلی | خوشامدگویی، تاریخ/ساعت، زمان مطالعه امروز، هدف روزانه، نمودار پیشرفت، جلسات پومودورو، دکمه‌های اتاق شخصی و گروهی، اتاق‌های محبوب، کاربران آنلاین، فعالیت‌های اخیر |
| اتاق شخصی ۳D | ۵ محیط (مدرن، کتابخانه کلاسیک، کافه آرام، جنگل، پنجره بارانی)، میز، صندلی، کتاب، چراغ، پنجره، کف، سایه واقعی |
| تایمر پومودورو | ۲۵/۵، ۵۰/۱۰، سفارشی، حلقه پیشرفت، توقف/ادامه، ذخیره خودکار جلسات، اعلان پایان |
| صدای محیطی | باران، جنگل، پرندگان، کافه، باد، شومینه، موسیقی تمرکز — ترکیب میکس، ذخیره ترکیب |
| وظیفه‌ها و هدف | افزودن/حذف/ویرایش/تکمیل وظیفه، هدف روزانه، نوار پیشرفت |
| اتاق‌های گروهی | ساخت، نام/ظرفیت، عمومی/خصوصی + رمز، جست‌وجو، ورود/خروج، آواتار، وضعیت مطالعه/استراحت، تعداد لحظه‌ای |
| چت گروهی | ارسال پیام، آواتار/نام/زمان، دریافت لحظه‌ای، تاریخچه، مدیریت الفاظ، جلوگیری از اسپم، پیام‌هایخوانده‌نشده |
| آمار | مجموع/روزانه/هفتگی/ماهانه، Sessions، طولانی‌ترین جلسه، رکورد روزهای متوالی، نمودار فعالیت |
| کاربران | ثبت‌نام، ورود، خروج، بازیابی رمز، پروفایل، آواتار، تنظیمات، ذخیره محیط و صدا |
| امنیت | اعتبارسنجی، RLS، بررسی سمت سرور، رمز رمزشده برای اتاق خصوصی، محدودیت اسپم، عدم تکرار Sessions |

## تکنولوژی

- [Next.js 15](https://nextjs.org/) (App Router)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS v4](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/)
- [React Three Fiber](https://github.com/pmndrs/react-three-fiber) + [drei](https://github.com/pmndrs/drei) + [Three.js](https://threejs.org/)
- [Supabase](https://supabase.com/) (Auth, PostgreSQL, Realtime)
- [Zustand](https://zustand-demo.pmnd.rs/) (مدیریت حالت)
- [Recharts](https://recharts.org/) (نمودارها)
- [Lucide React](https://lucide.dev/) (آیکون‌ها)
- [Vazirmatn](https://github.com/rastikerdar/vazirmatn) (تایپوگرافی فارسی)

## نصب و راه‌اندازی

### ۱. prerequisiteها

- Node.js ۲۰ یا بالاتر
- npm یا yarn
- یک پروژه Supabase (برای حالتreal؛ در غیر این صورت برنامه در حالت نمایشی demo اجرا می‌شود)

### ۲. Clone و نصب依存ها

```bash
git clone <repository-url>
cd ravand-study-room
npm install
```

### ۳. متغیرهای محیطی

فایل نمونه را کپی کنید و مقادیر را وارد کنید:

```bash
cp .env.example .env.local
```

ویرایش `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> `SUPABASE_SERVICE_ROLE_KEY` فقط روی سرور استفاده می‌شود و هرگز در فرانت‌اند قرار نمی‌گیرد.  
> اگر مقادیر Supabase ارائه نشده باشد، برنامه در حالت نمایشی (demo) با `localStorage` اجرا می‌شود و هرگونه اطلاعات اتصال جعلی ارائه نمی‌شود.

### ۴. Migration دیتابیس

در داشبورد Supabase به **SQL Editor** بروید و محتوای فایل زیر را اجرا کنید:

```
supabase/migrations/001_initial_schema.sql
```

این migration جداول زیر را می‌سازد و ر[row level security] را فعال می‌کند:

- `profiles` — پروفایل کاربران
- `study_sessions` — جلسات مطالعه
- `tasks` — وظایف روزانه
- `rooms` — اتاق‌های گروهی
- `room_members` — اعضا و وضعیتAttendance
- `messages` — پیام‌های چت
- `sound_presets` — ترکیب‌های صوتی ذخیره‌شده

برای فعال‌سازی Realtime (چت لحظه‌ای و تعداد اعضا)، در داشبورد Supabase به **Realtime > Tables** بروید و جداول `rooms`, `room_members`, `messages` را اضافه کنید.

### ۵. اجرا در حالت توسعه

```bash
npm run dev
```

سپس به `http://localhost:3000` مراجعه کنید.

### ۶.Build و استقرار

```bash
npm run build
npm start
```

برای استقرار روی Vercel،_netlify_ یا هر پلتفرم Node.js دیگر، متغیرهای محیطی را در پنل استقرار تنظیم کنید و دیتابیس Supabase را اتصال دهید.

## ساخت‌ خود پروژه

```
ravand-study-room/
├── public/                # فایل‌های استاتیک
├── src/
│   ├── app/               # Next.js App Router (صفحات و API)
│   │   ├── page.tsx       # صفحه اصلی
│   │   ├── layout.tsx     # لایه‌ی RTL و Providers
│   │   ├── room/          # اتاق شخصی ۳D
│   │   ├── rooms/         # فهرست و جزئیات اتاق‌های گروهی
│   │   ├── stats/         # پنل آمار
│   │   ├── profile/       # پروفایل و تنظیمات
│   │   ├── login/         # ورود
│   │   ├── register/      # ثبت‌نام
│   │   ├── reset-password/# بازیابی رمز
│   │   └── api/           # مسیرهای سرور (اتاق‌ها)
│   ├── components/        # کامپوننت‌های React
│   │   ├── ui.tsx         # ب 우ff ausgestahlt (دکمه، کارت، مودال، toast، …)
│   │   ├── Avatar.tsx     # آواتار و انتخاب آواتار
│   │   ├── Pomodoro.tsx   # تایمر پومودورو
│   │   ├── SoundMixer.tsx # میکسر صدای محیطی
│   │   ├── TaskPanel.tsx  # وظایف و هدف روزانه
│   │   ├── Scene.tsx      # محیط سه‌بعدی Three.js
│   │   ├── Navbar.tsx     # ناوبری
│   │   └── Footer.tsx     # فوتر
│   ├── lib/
│   │   ├── auth.tsx       # احراز هویت (Supabase + demo)
│   │   ├── store.ts       # Zustand (تایمر، تنظیمات، toast)
│   │   ├── data.ts        # لایه داده (Supabase + localStorage demo)
│   │   ├── audio/engine.ts# موتور صدای Web Audio
│   │   ├── supabase/      # کلاینت‌های Supabase
│   │   ├── types.ts       # تایپ‌های مشترک
│   │   └── utils.ts       # توابع کمکی (فارسی، تاریخ، …)
│   ├── types/             # گسترش تایپ‌های Three.js
│   └── globals.css        # استایل‌های RTL و پوسته
├── supabase/migrations/   # Migrationهای دیتابیس
├── .env.example           # نمونه متغیرهای محیطی
├── README.md              # این فایل
└── package.json           # وابستگی‌ها و اسکریپت‌ها
```

## حالت نمایشی (Demo Mode)

اگر متغیرهای Supabase تنظیم نشده باشند:

- کاربر به‌عنوان مهمان در `localStorage` ذخیره می‌شود.
- Sessions، وظیفه‌ها، اتاق‌ها و پیام‌ها در `localStorage` نگهداری می‌شوند.
- هرگونه اتصال Supabase غیرفعال است و هیچ اطلاعات اتصال جعلی ارائه نمی‌شود.

## امنیت و پایداری

- اعتبارسنجی ورودی با Zod (مسیرهای API) و بررسی سمت کلاینت.
- [Row Level Security](https://supabase.com/docs/guides/auth/row-level-security) روی همه جداول.
- رمز عبور اتاق‌های خصوصی رمز화 شده (SHA-256) سمت سرور ذخیره می‌شود.
- محدودیت ظرفیت اتاق، جلوگیری از عضویت تکراری، جلوگیری از ارسال پیام تکراری (spam limit).
- عدم ثبت Sessions تکراری (duplicate-session prevention).
- مدیریت قطع اتصال و خطاهای شبکه با حالت‌های empty/error/loading.

## بهینه‌سازی ۳D

- بارگذاری تدریجی مدل‌ها (Suspense)
- RNDrlow calidad برای موبایل و دستگاه‌های ضعیف
- امکان غیرفعال‌سازی کامل محیط سه‌بعدی
- نورپردازی طبیعی و سایه reais بدون بار فشار بر GPU
- Valent accessibility (قلة حرکت، اسکرین‌ریدر)

## مشارکت و لایسنس

این پروژه برای آموزش و استفاده شخصی ساخته شده است. لطفاً قبل از استفاده تجاری، منابع و آيكون‌ها را بررسی کنید.

---

ساخته شده با ❤️ برای تمرکز بهتر — RAVAND STUDY ROOM
