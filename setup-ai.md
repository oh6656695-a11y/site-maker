# خطوات تشغيل الذكاء الاصطناعي (Apps Script + Gemini)

## اللي هتعمله بنفسك
1. **مفتاح Gemini**: افتح https://aistudio.google.com/apikey → Create API key → انسخه.
2. **Apps Script**: https://script.google.com → New project → امسح الكود الافتراضي → الصق كل محتوى `apps-script-backend.gs` → احفظ.
3. **المفتاح**: Project Settings (⚙ على الشمال) → Script properties → Add script property:
   - `GEMINI_API_KEY` = المفتاح
4. **النشر**: Deploy → New deployment → نوع **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Deploy → وافق على الصلاحيات → انسخ لينك الـ **/exec**
5. **الربط**: افتح https://oh6656695-a11y.github.io/site-maker/ → زرار ⚙ فوق → الصق اللينك → **احفظ** → جرّب «اختبر الاتصال».

## ملاحظات
- المفتاح محفوظ في Script Properties، ومش بيظهر في الصفحة ولا في الكود.
- لو المفتاح مش موجود أو السيرفر واقف، الصفحة بترجع تلقائي للمحرّك المحلي وبتكمل شغل.
- لو غيّرت الكود، اعمل **New deployment** (مش نفس النسخة) عشان التغيير يظهر.
- الردود محدودة بـ ٤٠٩٦ توكن، والبرومبت بيطلب JSON منظم بس.
