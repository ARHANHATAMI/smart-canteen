-- فقط بعد از انتشار نسخه جدید سایت اجرا شود: مسیر قدیمی ثبت سفارش بسته می‌شود
revoke execute on function public.place_order from public, anon, authenticated;
