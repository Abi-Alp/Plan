اعلان Push وقتی برنامه بسته است (اختیاری و پیشرفته)
====================================================
نیازها: PWA نصب‌شده از آدرس https، حساب رایگان Cloudflare، و اینکه سرویس پوش مرورگر شما
(برای Chrome/Android همان FCM گوگل) در شبکهٔ شما در دسترس باشد.

۱) در Cloudflare: Workers & Pages ← Create ← Worker. محتوای worker.js را جایگزین کد کنید و Deploy بزنید.
۲) Storage & Databases ← KV ← یک namespace بسازید. در Worker: Settings ← Bindings ← KV namespace با نام متغیر  KV
۳) در اپ: تنظیمات ← «پشتیبان Google Drive و اعلان‌های واقعی» ← «ساخت کلید VAPID».
   - کلید عمومی (خودکار در کادر می‌نشیند) را کپی کنید.
   - کلید خصوصی (کادر زیر دکمه) را کپی کنید.
۴) در Worker ← Settings ← Variables and Secrets:
   VAPID_PUBLIC = کلید عمومی
   VAPID_PRIVATE_JWK = کلید خصوصی (به‌صورت Secret)
   VAPID_SUBJECT = mailto:ایمیل-شما
   ALLOWED_ORIGIN = آدرس سایت اپ (مثلاً https://xxx.pages.dev) — اختیاری ولی بهتر است
۵) Worker ← Settings ← Triggers ← Cron Trigger:  * * * * *
۶) در اپ: آدرس Worker (مثلاً https://planner-push.yourname.workers.dev) را در «آدرس سرور Push» بگذارید و «فعال‌سازی» را بزنید.
   یادآور کلاس‌ها (در تنظیمات) و یادآور وظیفه‌ها (در فرم وظیفه) از همین به بعد روی سرور هم ثبت می‌شوند.

نکته‌ها
- سرور فقط عنوان و زمان یادآورها را نگه می‌دارد (نه کل برنامه).
- اگر Push کار نکرد، راه ساده‌تر: فایل تقویم (ICS) با آلارم را در تقویم گوشی وارد کنید.
