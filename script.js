const dobInput = document.getElementById("dob");
const asOfDateInput = document.getElementById("asOfDate");
const lifeExpectancyInput = document.getElementById("lifeExpectancy");
const localeSelect = document.getElementById("locale");
const calcBtn = document.getElementById("calcBtn");
const resetBtn = document.getElementById("resetBtn");
const mainError = document.getElementById("mainError");
const shareBtn = document.getElementById("shareBtn");
const printBtn = document.getElementById("printBtn");
const themeToggle = document.getElementById("themeToggle");
const tabs = document.querySelectorAll(".tab");
const resultCards = document.querySelectorAll(".result-card[data-panel]");

const bornWeekday = document.getElementById("bornWeekday");
const nextBirthday = document.getElementById("nextBirthday");
const lifeProgressFill = document.getElementById("lifeProgressFill");
const lifeProgressText = document.getElementById("lifeProgressText");

const animatedTargets = {
  years: document.querySelector('[data-animate="years"]'),
  months: document.querySelector('[data-animate="months"]'),
  days: document.querySelector('[data-animate="days"]'),
  hours: document.querySelector('[data-animate="hours"]'),
  minutes: document.querySelector('[data-animate="minutes"]'),
  seconds: document.querySelector('[data-animate="seconds"]'),
  totalDays: document.querySelector('[data-animate="totalDays"]'),
  totalMonths: document.querySelector('[data-animate="totalMonths"]'),
};

const MS_IN_SECOND = 1000;
const MS_IN_MINUTE = 60 * MS_IN_SECOND;
const MS_IN_HOUR = 60 * MS_IN_MINUTE;
const MS_IN_DAY = 24 * MS_IN_HOUR;
const AVG_DAYS_IN_YEAR = 365.2425;


const defaultTheme = safeGetStorage("ageTheme") || "light";
applyTheme(defaultTheme);

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
});

calcBtn.addEventListener("click", () => {
  mainError.textContent = "";
  const dob = parseDate(dobInput.value);
  if (!dob) {
    mainError.textContent = "Please enter a valid from date.";
    return;
  }
  const asOf = resolveAsOfDate(asOfDateInput.value);
  if (asOf < dob) {
    mainError.textContent = "The To Date must be after the From Date.";
    return;
  }
  renderAgeDetails(dob, asOf);
  setActiveTab("exact");
});

resetBtn.addEventListener("click", () => {
  dobInput.value = "";
  asOfDateInput.value = "";
  mainError.textContent = "";
  resetAnimatedTargets();
  bornWeekday.textContent = "-";
  nextBirthday.textContent = "-";
  lifeProgressFill.style.width = "0%";
  lifeProgressText.textContent = "0% of life expectancy";
});

shareBtn.addEventListener("click", async () => {
  if (!hasCalculated()) {
    shareBtn.textContent = "Calculate first";
    setTimeout(() => {
      shareBtn.textContent = "Share Result";
    }, 1400);
    return;
  }
  const message = buildShareMessage();
  if (navigator.share) {
    try {
      await navigator.share({ title: "Age Calculator Result", text: message });
    } catch (error) {
      copyToClipboard(message);
    }
  } else {
    copyToClipboard(message);
  }
});

printBtn.addEventListener("click", () => {
  if (!hasCalculated()) {
    printBtn.textContent = "Calculate first";
    setTimeout(() => {
      printBtn.textContent = "Download Report";
    }, 1400);
    return;
  }
  openPrintableReport();
});

function parseDate(dateValue) {
  if (!dateValue) return null;
  const [year, month, day] = dateValue.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

function resolveAsOfDate(dateValue) {
  const now = new Date();
  const parsed = parseDate(dateValue);
  if (!parsed) return now;
  if (isSameDate(parsed, now)) {
    return new Date(
      parsed.getFullYear(),
      parsed.getMonth(),
      parsed.getDate(),
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      now.getMilliseconds()
    );
  }
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 23, 59, 59, 999);
}

function isSameDate(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getCalendarDiff(from, to) {
  const start = new Date(from.getTime());
  const end = new Date(to.getTime());
  if (end < start) {
    return getCalendarDiff(end, start);
  }

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0);
    days += prevMonth.getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return { years, months, days };
}

function getTimeRemainder(from, years, months, days, to) {
  const base = new Date(from.getTime());
  base.setFullYear(base.getFullYear() + years);
  base.setMonth(base.getMonth() + months);
  base.setDate(base.getDate() + days);
  const diffMs = Math.max(0, to.getTime() - base.getTime());
  const hours = Math.floor(diffMs / MS_IN_HOUR);
  const minutes = Math.floor((diffMs % MS_IN_HOUR) / MS_IN_MINUTE);
  const seconds = Math.floor((diffMs % MS_IN_MINUTE) / MS_IN_SECOND);
  return { hours, minutes, seconds };
}

function formatNumber(value, locale = "en-US") {
  return new Intl.NumberFormat(locale).format(value);
}


function getNextBirthday(dob, asOf) {
  const nextYear = asOf.getFullYear();
  const targetMonth = dob.getMonth();
  let targetDay = dob.getDate();
  if (targetMonth === 1 && targetDay === 29 && !isLeapYear(nextYear)) {
    targetDay = 28;
  }
  const next = new Date(nextYear, targetMonth, targetDay, 0, 0, 0);
  if (next < asOf) {
    const followYear = nextYear + 1;
    const followDay =
      targetMonth === 1 && dob.getDate() === 29 && !isLeapYear(followYear) ? 28 : dob.getDate();
    next.setFullYear(followYear, targetMonth, followDay);
  }
  return next;
}

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function renderAgeDetails(dob, asOf) {
  const locale = localeSelect.value || "en-US";
  const { years, months, days } = getCalendarDiff(dob, asOf);
  const { hours, minutes, seconds } = getTimeRemainder(dob, years, months, days, asOf);
  const diffMs = asOf.getTime() - dob.getTime();
  const totalDays = Math.floor(diffMs / MS_IN_DAY);
  const totalMonths = years * 12 + months;

  animateValue(animatedTargets.years, years, locale);
  animateValue(animatedTargets.months, months, locale);
  animateValue(animatedTargets.days, days, locale);
  animateValue(animatedTargets.hours, hours, locale);
  animateValue(animatedTargets.minutes, minutes, locale);
  animateValue(animatedTargets.seconds, seconds, locale);
  animateValue(animatedTargets.totalDays, totalDays, locale);
  animateValue(animatedTargets.totalMonths, totalMonths, locale);

  bornWeekday.textContent = dob.toLocaleDateString(locale, { weekday: "long" });

  const nextBday = getNextBirthday(dob, asOf);
  const remainingMs = nextBday.getTime() - asOf.getTime();
  const daysLeft = Math.ceil(remainingMs / MS_IN_DAY);
  nextBirthday.textContent = `${formatNumber(daysLeft, locale)} days (${nextBday.toLocaleDateString(
    locale,
    { day: "numeric", month: "short", year: "numeric" }
  )})`;

  const expectancy = Number(lifeExpectancyInput.value) || 80;
  const ageYearsDecimal = diffMs / (MS_IN_DAY * AVG_DAYS_IN_YEAR);
  const progress = Math.min(100, Math.max(0, (ageYearsDecimal / expectancy) * 100));
  lifeProgressFill.style.width = `${progress.toFixed(1)}%`;
  lifeProgressText.textContent = `${progress.toFixed(1)}% of life expectancy`;
}

function animateValue(element, value, locale) {
  if (!element) return;
  const start = Number(element.textContent.replace(/,/g, "")) || 0;
  const duration = 800;
  const startTime = performance.now();

  function update(now) {
    const elapsed = Math.min((now - startTime) / duration, 1);
    const current = start + (value - start) * easeOutCubic(elapsed);
    element.textContent = formatNumber(Math.round(current), locale);
    if (elapsed < 1) {
      requestAnimationFrame(update);
    }
  }
  requestAnimationFrame(update);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function resetAnimatedTargets() {
  Object.values(animatedTargets).forEach((el) => {
    if (el) el.textContent = "0";
  });
}

function buildShareMessage() {
  const years = animatedTargets.years.textContent;
  const months = animatedTargets.months.textContent;
  const days = animatedTargets.days.textContent;
  const nextBday = nextBirthday.textContent;
  return `My exact age is ${years} years, ${months} months, ${days} days. Next birthday: ${nextBday}.`;
}

function copyToClipboard(text) {
  const done = () => {
    shareBtn.textContent = "Copied!";
    setTimeout(() => {
      shareBtn.textContent = "Share Result";
    }, 1600);
  };

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, onDone) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "absolute";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand("copy");
  } catch (error) {
    // Ignore and still show feedback.
  }
  document.body.removeChild(textarea);
  onDone();
}

function hasCalculated() {
  return Number(animatedTargets.years.textContent.replace(/,/g, "")) > 0;
}

function applyTheme(theme) {
  document.body.dataset.theme = theme;
  safeSetStorage("ageTheme", theme);
  const isDark = theme === "dark";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.querySelector(".toggle-label").textContent = isDark ? "Dark" : "Light";
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.getAttribute("data-tab");
    tabs.forEach((btn) => {
      const isActive = btn === tab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    resultCards.forEach((card) => {
      const panel = card.getAttribute("data-panel");
      const show = target === "all" || panel === target;
      card.classList.toggle("is-hidden", !show);
    });
  });
});

resultCards.forEach((card) => card.classList.remove("is-hidden"));

function safeGetStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // Ignore storage errors (e.g., blocked in file://)
  }
}

function setActiveTab(target) {
  tabs.forEach((btn) => {
    const isActive = btn.getAttribute("data-tab") === target;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });
  resultCards.forEach((card) => {
    const panel = card.getAttribute("data-panel");
    const show = target === "all" || panel === target;
    card.classList.toggle("is-hidden", !show);
  });
}

function openPrintableReport() {
  const locale = localeSelect.value || "en-US";
  const reportHtml = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Age Report</title>
      <style>
        body { font-family: 'Manrope', Arial, sans-serif; padding: 36px; color: #111; background: #f6f7fb; }
        .hero { padding: 24px; border-radius: 18px; background: linear-gradient(135deg, #2a0d5a, #5a1fbe, #ff8a1e); color: #f8f3ff; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
        .logo { width: 44px; height: 44px; border-radius: 14px; background: linear-gradient(135deg, #0a3d2f, #2fd3a6, #ff8a1e); display: grid; place-items: center; color: #fff; font-weight: 700; font-size: 18px; }
        h1 { margin: 0 0 6px; font-size: 28px; }
        p { margin: 0 0 16px; color: rgba(242, 255, 250, 0.85); }
        .grid { display: grid; grid-template-columns: repeat(3, minmax(120px, 1fr)); gap: 12px; margin-top: 18px; }
        .card { position: relative; border-radius: 14px; padding: 12px; background: #fff; box-shadow: 0 12px 24px rgba(0,0,0,0.08); border: 1px solid rgba(42, 13, 90, 0.18); overflow: hidden; }
        .card::before { content: ''; position: absolute; left: 0; top: 0; right: 0; height: 6px; background: linear-gradient(90deg, #2a0d5a, #5a1fbe, #ff8a1e); opacity: 0.85; }
        .card h2 { margin: 0 0 10px; font-size: 18px; background: linear-gradient(135deg, #2a0d5a, #5a1fbe, #ff8a1e); -webkit-background-clip: text; background-clip: text; color: transparent; }
        .meta { margin-top: 18px; background: #fff; }
        .accent { height: 8px; border-radius: 999px; background: linear-gradient(90deg, #2a0d5a, #5a1fbe, #ff8a1e); margin: 18px 0; }
        .meta ul { margin: 0; padding-left: 18px; }
        .meta li { margin: 6px 0; }
        .footer { margin-top: 24px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <section class="hero">
        <div>
          <h1>Age Calculator Report</h1>
          <p>Generated on ${new Date().toLocaleString(locale)}</p>
        </div>
        <div class="logo">AC</div>
      </section>
      <div class="accent"></div>
      <div class="card">
        <h2>Exact Age</h2>
        <div class="grid">
          <div class="card">Years: ${animatedTargets.years.textContent}</div>
          <div class="card">Months: ${animatedTargets.months.textContent}</div>
          <div class="card">Days: ${animatedTargets.days.textContent}</div>
          <div class="card">Hours: ${animatedTargets.hours.textContent}</div>
          <div class="card">Minutes: ${animatedTargets.minutes.textContent}</div>
          <div class="card">Seconds: ${animatedTargets.seconds.textContent}</div>
        </div>
      </div>
      <div class="card meta">
        <h2>Highlights</h2>
        <ul>
          <li>Total Days Lived: ${animatedTargets.totalDays.textContent}</li>
          <li>Total Months Lived: ${animatedTargets.totalMonths.textContent}</li>
          <li>Born On: ${bornWeekday.textContent}</li>
          <li>Next Birthday: ${nextBirthday.textContent}</li>
        </ul>
      </div>
      <div class="card meta">
        <h2>Life Progress</h2>
        <p>${lifeProgressText.textContent}</p>
      </div>
      <div class="footer">Tip: Use “Save as PDF” in the print dialog.</div>
    </body>
    </html>
  `;
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    window.print();
    return;
  }
  win.document.open();
  win.document.write(reportHtml);
  win.document.close();
  win.focus();
  win.print();
}
