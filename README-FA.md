# آتی نما هاست — راهنمای راه‌اندازی

این پروژه یک فرانت‌اند استاتیک برای GitHub Pages و یک Cloudflare Worker برای صدور لینک آپلود موقت دارد. خود فایل ویدئو مستقیماً از مرورگر به Cloudflare R2 ارسال می‌شود.

## پیش‌نیازها
- حساب GitHub
- حساب Cloudflare
- نصب Node.js نسخه LTS و npm روی کامپیوتر برای Deploy کردن Worker

## بخش ۱: ساخت فضای ذخیره‌سازی R2
1. وارد Cloudflare Dashboard شوید و از بخش **R2 Object Storage** یک bucket با نام `atinama-videos` بسازید.
2. در تنظیمات bucket، بخش **Custom Domains** را باز کنید و یک زیردامنه مانند `media.yourdomain.com` به آن متصل کنید. دامنه باید تحت مدیریت Cloudflare باشد.
3. آدرس نهایی را یادداشت کنید؛ این آدرس مقدار `PUBLIC_BASE_URL` خواهد بود.
4. از بخش R2، یک API Token بسازید که فقط دسترسی Object Read & Write به همین bucket را داشته باشد. مقادیر Access Key ID و Secret Access Key را نگه دارید.
5. در تنظیمات bucket، CORS Policy را اضافه کنید. مقدار origin را دقیقاً با آدرس GitHub Pages خود جایگزین کنید:

```json
[
  {
    "AllowedOrigins": ["https://YOUR-GITHUB-USERNAME.github.io"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["Content-Type", "*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

برای دامنه اختصاصی GitHub Pages، همان دامنه اختصاصی را در AllowedOrigins قرار دهید.

## بخش ۲: انتشار سایت در GitHub Pages
1. در GitHub یک repository جدید بسازید؛ مثلاً `atinama-host`.
2. فایل‌های `index.html`، `style.css` و `app.js` را در ریشه repository قرار دهید.
3. در `app.js` مقدار `API_BASE` را بعداً با آدرس Worker جایگزین کنید.
4. از Settings → Pages، گزینه Deploy from a branch و شاخه `main` و پوشه `/ (root)` را انتخاب کنید.
5. آدرس سایت معمولاً `https://USERNAME.github.io/REPOSITORY/` خواهد بود.

## بخش ۳: انتشار Worker
در پوشه `worker` ترمینال باز کنید و اجرا کنید:

```bash
npm install
npx wrangler login
```

فایل `wrangler.toml` را ویرایش کنید:
- `ALLOWED_ORIGIN`: آدرس دقیق سایت GitHub Pages (بدون مسیر repository).
- `PUBLIC_BASE_URL`: دامنه عمومی R2 که در مرحله قبل ساختید.
- `bucket_name`: نام دقیق bucket.

سپس secretها را ثبت کنید:

```bash
npx wrangler secret put R2_ACCOUNT_ID
npx wrangler secret put R2_ACCESS_KEY_ID
npx wrangler secret put R2_SECRET_ACCESS_KEY
npx wrangler secret put R2_BUCKET_NAME
```

برای هر دستور مقدار خواسته‌شده را وارد کنید. `R2_BUCKET_NAME` را برابر `atinama-videos` قرار دهید.

انتشار:

```bash
npx wrangler deploy
```

خروجی، آدرس Worker را نمایش می‌دهد؛ مثلاً `https://atinama-upload.username.workers.dev`.

## بخش ۴: اتصال سایت به Worker
در `app.js` خط `API_BASE` را به آدرس Worker تغییر دهید:

```js
const API_BASE = "https://atinama-upload.username.workers.dev";
```

فایل را در GitHub commit کنید و صبر کنید Pages به‌روزرسانی شود.

## نکات مهم
- لینک‌ها عمومی هستند؛ هرکس URL را داشته باشد می‌تواند ویدئو را ببیند. اطلاعات حساس آپلود نکنید.
- فایل‌ها فعلاً حذف خودکار ندارند و هزینه R2 ممکن است با مصرف و خروجی داده ایجاد شود؛ مصرف و صورتحساب را در Cloudflare بررسی کنید.
- سقف فعلی هر فایل در این نمونه ۵۰۰ مگابایت است. برای فایل‌های بزرگ‌تر باید آپلود چندبخشی (multipart) پیاده‌سازی شود.
- برای جلوگیری از سوءاستفاده، این نمونه فقط Origin سایت را بررسی می‌کند؛ Origin به‌تنهایی احراز هویت نیست و جلوی درخواست‌های خارج از مرورگر را نمی‌گیرد. پیش از استفاده عمومی/پرترافیک، احراز هویت، محدودیت نرخ، سهمیه و سیاست حذف فایل اضافه کنید.
- این پروژه پنل مدیریت، فهرست فایل‌ها یا حذف ویدئوها ندارد؛ فقط آپلود و تحویل لینک عمومی را انجام می‌دهد.
