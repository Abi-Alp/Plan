برنامه‌ریز وظایف و کلاس‌ها — نسخهٔ PWA
=====================================

محتوای این پوشه:
  index.html            خود اپ
  manifest.webmanifest  مشخصات نصب (نام، آیکون، میانبرها)
  sw.js                 سرویس‌ورکر (کار آفلاین)
  icons/                آیکون‌ها
  _headers              تنظیم اختیاری برای Netlify / Cloudflare Pages

نکتهٔ مهم: PWA فقط از آدرس https (یا localhost) نصب می‌شود؛ بازکردن index.html از روی فایل کار نصب را انجام نمی‌دهد.

سریع‌ترین راه‌های میزبانی رایگان (هیچ‌کدام نیازی به کدنویسی ندارند):
  1) Netlify Drop:  app.netlify.com/drop  ← کل پوشه را بکشید و رها کنید.
  2) Cloudflare Pages: Create project ← Upload assets ← پوشه را آپلود کنید.
  3) GitHub Pages: فایل‌ها را در یک مخزن بگذارید ← Settings ← Pages.

نصب:
  Android / Chrome:  آدرس را باز کنید ← منوی ⋮ ← «نصب برنامه» (یا در تنظیمات خود اپ دکمهٔ نصب را بزنید).
  iPhone / Safari:    دکمهٔ Share ← Add to Home Screen.
  دسکتاپ Chrome/Edge: آیکون نصب در نوار آدرس.

به‌روزرسانی: هر بار index.html را تغییر دادید، در sw.js مقدار CACHE را بالا ببرید (planner-v3 و ...)).
داده‌ها فقط روی همان دستگاه و مرورگر ذخیره می‌شوند؛ از «تنظیمات ← دریافت پشتیبان» استفاده کنید.


اعلان Push و پشتیبان Google Drive (اختیاری)
- پوشهٔ push-server: سرور رایگان اعلان (Cloudflare Worker). راهنما: push-server/README-PUSH.txt
- پشتیبان ابری: تنظیمات ← «پشتیبان Google Drive و اعلان‌های واقعی». سه گزینه: WebDAV (پیش‌فرض، بدون وابستگی به شرکت خارجی)، Dropbox، Google Drive. همچنین ارسال فایل پشتیبان به پیام‌رسان.
