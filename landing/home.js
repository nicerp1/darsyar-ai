(() => {
  const fa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* header border once the page scrolls */
  const header = document.querySelector(".site-header");
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* mobile menu */
  const menuBtn = document.querySelector(".menu-btn");
  const nav = document.getElementById("nav");
  const setMenu = (open) => {
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
    nav.classList.toggle("open", open);
  };
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); menuBtn.focus(); } });

  const compactNav = window.matchMedia('(max-width: 880px)');
  const samples = document.getElementById('feature-samples');
  const tiles = Array.from(samples.querySelectorAll('.tile'));
  const switcher = document.createElement('div');
  switcher.className = 'feature-switch';
  switcher.setAttribute('role', 'group');
  switcher.setAttribute('aria-label', 'انتخاب نمونهٔ امکانات');
  const titles = ['برنامه', 'آمار', 'اتاق‌ها', 'پیام‌ها', 'دستگاه‌ها'];
  const icons = [
    'M6 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M7 3v4m10-4v4M3 10h18M8 15l3 3 5-5',
    'M4 20V10m8 10V4m8 16v-7',
    'M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 20c0-7 15-7 15 0M18 5a4 4 0 0 1 0 7m1 3q3 1 3 5',
    'M5 18a9 9 0 1 1 4 2.5L3 22ZM8 10h8m-8 4h5',
    'M11 18H3V5h17v3M2 21h9m4-10h6v10h-6Z'
  ];
  function showFeature(index) {
    tiles.forEach((tile, i) => {
      tile.hidden = i !== index;
      switcher.children[i].setAttribute('aria-pressed', String(i === index));
    });
  }
  tiles.forEach((tile, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[i]}"/></svg><span class="short-name">${titles[i]}</span><span class="long-name"></span>`;
    button.querySelector('.long-name').textContent = tile.querySelector('h3').textContent;
    tile.id = 'sample-' + i;
    button.setAttribute('aria-controls', tile.id);
    button.addEventListener('click', () => showFeature(i));
    switcher.append(button);
  });
  samples.before(switcher);
  samples.parentElement.classList.add('interactive');
  showFeature(0);
  compactNav.addEventListener('change', () => setMenu(false));
  document.addEventListener('click', event => {
    if (nav.classList.contains('open') && !header.contains(event.target)) setMenu(false);
  });
  header.addEventListener('focusout', event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
  });

  /* planner demo: ticking tasks updates the counter and the bar */
  const tasks = [...document.querySelectorAll(".tasks input")];
  const doneEl = document.querySelector("[data-done]");
  const bar = document.querySelector("[data-bar]");
  const sync = () => {
    const done = tasks.filter((t) => t.checked).length;
    doneEl.textContent = fa(done);
    bar.style.width = `${(done / tasks.length) * 100}%`;
  };
  tasks.forEach((t) => t.addEventListener("change", sync));
  sync();

  /* assistant demo: canned example conversation */
  const answers = [
    {
      q: "برای امتحان شیمی ۵ روز وقت دارم. چطور بخوانم؟",
      a: `پنج روز کافی است اگر منظم پیش بروی:
        <ol>
          <li>روز ۱ و ۲: خواندن درسنامه و خلاصه‌نویسی هر فصل</li>
          <li>روز ۳: حل تمرین‌های کتاب درسی</li>
          <li>روز ۴: یک آزمون زمان‌دار</li>
          <li>روز ۵: مرور اشتباه‌ها و نکته‌های مهم</li>
        </ol>
        می‌خواهی همین را به تسک‌های برنامه‌ات اضافه کنم؟`,
    },
    {
      q: "برنامهٔ این هفته‌ام خیلی شلوغ است.",
      a: `بیا اولویت‌ها را جدا کنیم. اول تسک‌هایی که مهلتشان نزدیک است، بعد درسی که طبق آمارت این هفته کمتر از بقیه خوانده‌ای. دو تسک کم‌اهمیت‌تر را هم می‌شود به جمعه منتقل کرد تا هر روز حداکثر ۳ ساعت برنامه داشته باشی.`,
    },
    {
      q: "فرق میتوز و میوز چیست؟",
      a: `در <b>میتوز</b> یک سلول به دو سلول با همان تعداد کروموزوم تقسیم می‌شود و برای رشد و ترمیم بدن است. در <b>میوز</b> چهار سلول با نصف تعداد کروموزوم‌ها ساخته می‌شود که برای تولید گامت‌هاست.`,
    },
  ];
  const log = document.querySelector(".ai-log");
  const buttons = [...document.querySelectorAll(".prompts button")];
  let busy = false;

  const add = (cls, html) => {
    const el = document.createElement("div");
    if (cls === "typing") {
      el.className = "msg bot typing new";
      el.innerHTML = "<i></i><i></i><i></i>";
      el.setAttribute("aria-label", "در حال نوشتن");
    } else {
      el.className = `msg ${cls} new`;
      el.innerHTML = html;
    }
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  };

  buttons.forEach((btn) => {
    btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", () => {
      if (busy) return;
      busy = true;
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      const item = answers[Number(btn.dataset.q)];
      add("me", item.q);
      const typing = add("typing");
      setTimeout(() => {
        typing.remove();
        add("bot", item.a);
        busy = false;
      }, reduce ? 0 : 900);
    });
  });
})();
