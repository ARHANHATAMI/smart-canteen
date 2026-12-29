# SmartCanteen | سلف هوشمند

سامانه سفارش غذای سلف دانشگاه با زمان‌بندی پخت به کمک الگوریتم ژنتیک.

## امکانات
- ورود و ثبت‌نام دانشجو
- ثبت سفارش با کنترل ظرفیت و موجودی سمت سرور
- پنل آشپزخانه با به‌روزرسانی زنده و گزارش مدیریت (ویژه کادر)

## فناوری
React، TypeScript، Vite، Tailwind CSS و Supabase (Postgres، Auth، RLS، Realtime)

## اجرا
```bash
npm install
npm run dev
npm test
npm run build   # خروجی در docs ساخته می‌شود (برای GitHub Pages)
```

## راه‌اندازی Supabase
روی یک پروژه خالی، در SQL Editor به همین ترتیب اجرا کنید:

1. `supabase/schema.sql`
2. فایل‌های `supabase/migrations` از `001` تا `005`

سپس Edge Function ثبت سفارش را منتشر کنید:
```bash
supabase functions deploy place-order --project-ref <ref>
```
آدرس و کلید publishable پروژه را در `src/db.ts` بگذارید.

برای کادر کردن یک کاربر:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

## محدودیت‌ها
- آشپزخانه یک ایستگاه پخت دارد، پس توان واقعی هر روز بسیار کمتر از سقف ۲۴ پرس هر بازه است.
- هر دانشجو روزی یک سفارش و حداکثر ۲ پرس دارد.
- ثبت‌نام به ایمیل دانشگاه محدود نیست.
- زمان تخمینی فقط وقتی به‌روز می‌شود که پنل کادر باز باشد.
- غذای جدید علاوه بر دیتابیس باید در `src/domain.ts` هم (عکس و توضیح) اضافه شود.

## حالت دمو
برای ارائه بعد از ساعت ۱۴، کنترل ساعت واقعی را خاموش کنید:
```sql
update public.app_settings set demo = true;
```
