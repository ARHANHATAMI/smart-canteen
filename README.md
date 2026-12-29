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

## دیتابیس
ساختار کامل در `supabase/schema.sql` است. برای کادر کردن یک کاربر:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

## محدودیت‌ها
ساعت آشپزخانه شبیه‌سازی‌شده است. هر دانشجو روزی یک سفارش و حداکثر ۲ پرس دارد.

## حالت دمو
برای ارائه بعد از ساعت ۱۴، کنترل ساعت واقعی را خاموش کنید:
```sql
update public.app_settings set demo = true;
```
