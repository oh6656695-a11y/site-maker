/**
 * البغدادي — مولّد المواقع | backend (Google Apps Script)
 * ------------------------------------------------------
 * بيربط الصفحة بـ Gemini، والمفتاح بيتحفظ في Script Properties (مش في الكود ولا في الصفحة).
 *
 * خطوات التركيب:
 * 1) افتح https://script.google.com → New project → الصق الملف ده كله.
 * 2) Project Settings → Script properties → Add script property:
 *      Name:  GEMINI_API_KEY
 *      Value: المفتاح من https://aistudio.google.com/apikey
 * 3) Deploy → New deployment → Web app
 *      Execute as: Me
 *      Who has access: Anyone
 *    → Deploy → انسخ لينك الـ /exec
 * 4) حط اللينك في الصفحة: زرار ⚙ → الصق اللينك → احفظ (أو في AI_CONFIG.endpoint).
 */

var MODEL_CANDIDATES = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.idea) {
    var out = buildSite(p.idea, p.type, p.city);
    if (p.callback) return jsCallback_(p.callback, out);
    return json_(out);
  }
  var hasKey = !!(PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY'));
  var info = { ok: true, service: 'baghdadi-site-maker', hasKey: hasKey, models: MODEL_CANDIDATES };
  if (p.callback) return jsCallback_(p.callback, info);
  return json_(info);
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { body = {}; }
  var out = buildSite(body.idea || '', body.type || '', body.city || '');
  return json_(out);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function jsCallback_(cb, o) {
  var safe = String(cb).replace(/[^A-Za-z0-9_$.]/g, '');
  return ContentService.createTextOutput(safe + '(' + JSON.stringify(o) + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function buildSite(idea, type, city) {
  idea = String(idea || '').slice(0, 600).trim();
  if (idea.length < 3) return { ok: false, error: 'idea_too_short' };
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) return { ok: false, error: 'no_key', message: 'حط GEMINI_API_KEY في Script properties' };

  var prompt = buildPrompt_(idea, type, city);
  var lastErr = '';
  for (var i = 0; i < MODEL_CANDIDATES.length; i++) {
    var model = MODEL_CANDIDATES[i];
    try {
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model +
                ':generateContent?key=' + encodeURIComponent(key);
      var payload = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.85, topP: 0.95, maxOutputTokens: 4096, responseMimeType: 'application/json' }
      };
      var res = UrlFetchApp.fetch(url, {
        method: 'post', contentType: 'application/json',
        payload: JSON.stringify(payload), muteHttpExceptions: true
      });
      var code = res.getResponseCode();
      var txt = res.getContentText();
      if (code !== 200) { lastErr = 'http_' + code + ':' + txt.slice(0, 180); continue; }
      var data = JSON.parse(txt);
      var raw = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
                data.candidates[0].content.parts && data.candidates[0].content.parts[0] &&
                data.candidates[0].content.parts[0].text;
      if (!raw) { lastErr = 'empty_response'; continue; }
      var site = parseJsonLoose_(raw);
      if (!site || !site.name) { lastErr = 'bad_json'; continue; }
      site.model = model;
      return { ok: true, site: sanitize_(site) };
    } catch (err) {
      lastErr = String(err).slice(0, 200);
    }
  }
  return { ok: false, error: 'gemini_failed', detail: lastErr };
}

function buildPrompt_(idea, type, city) {
  return [
    'انت خبير تسويق ومصمم مواقع مصري. هتكتب محتوى موقع كامل بالعربي المصري الفصيح البسيط (مش فصحى جافة، ومش عامية زيادة) لفكرة النشاط اللي هتوصلك.',
    'فكرة النشاط: "' + idea + '"',
    type ? ('نوع النشاط المقترح: ' + type) : '',
    city ? ('المدينة: ' + city) : '',
    '',
    'قواعد مهمة:',
    '- اكتب كل حاجة بالعربي. ممنوع أي كلمة انجليزي في النصوص (الأسعار بالجنيه المصري زي: 180 ج.م).',
    '- الأسعار تكون واقعية للسوق المصري 2026 ومناسبة لنوع النشاط.',
    '- 8 خدمات أو منتجات على الأقل، كل واحد له اسم وسعر ووصف سطر واحد.',
    '- 4 مميزات، 3 آراء عملاء بأسماء مصرية واقعية، ومواعيد عمل منطقية.',
    '- العنوان: مدينة + شارع واقعي.',
    '- الالوان: primary غامق ومناسب للنشاط، accent فاتح مكمل. hex سداسي.',
    '- مفيش وعود قانونية أو طبية مبالغ فيها، ومفيش أسعار مخترعة لخدمات حكومية.',
    '',
    'رجّع JSON فقط بالشكل ده بالظبط (من غير أي كلام قبله أو بعده):',
    '{',
    '  "category": "restaurant|cafe|clothing|store|sweets|course|clinic|pharmacy|barber|repair|realestate|gym|photography|mobile|cars|travel|generic",',
    '  "name": "اسم النشاط",',
    '  "headline": "عنوان رئيسي قصير قوي (٦ كلمات بحد أقصى)",',
    '  "tagline": "سطر أو اتنين وصف تحت العنوان",',
    '  "cta": "نص زرار الواجهة",',
    '  "about": "فقرة عن النشاط (٤-٦ سطور) من غير ما تقول انك ذكاء اصطناعي",',
    '  "services_title": "عنوان قسم الخدمات",',
    '  "services": [{"name":"", "price":"", "desc":""}],',
    '  "features": [{"title":"", "text":""}],',
    '  "testimonials": [{"name":"", "text":""}],',
    '  "hours": [{"day":"", "hours":""}],',
    '  "address": "",',
    '  "city": "",',
    '  "phone": "",',
    '  "colors": {"primary":"#0b3d2e", "accent":"#10b981"}',
    '}'
  ].filter(Boolean).join('\n');
}

function parseJsonLoose_(raw) {
  var s = String(raw).trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  var a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a > -1 && b > a) s = s.slice(a, b + 1);
  try { return JSON.parse(s); } catch (e) { return null; }
}

function sanitize_(s) {
  function t(v, n) { return String(v == null ? '' : v).slice(0, n || 400); }
  var out = {
    category: t(s.category, 20) || 'generic',
    name: t(s.name, 60),
    headline: t(s.headline, 90),
    tagline: t(s.tagline, 200),
    cta: t(s.cta, 30),
    about: t(s.about, 1200),
    services_title: t(s.services_title, 40),
    address: t(s.address, 120),
    city: t(s.city, 40),
    phone: t(s.phone, 20).replace(/[^\d+]/g, ''),
    colors: {
      primary: /^#[0-9a-fA-F]{6}$/.test((s.colors || {}).primary || '') ? s.colors.primary : '#0b3d2e',
      accent: /^#[0-9a-fA-F]{6}$/.test((s.colors || {}).accent || '') ? s.colors.accent : '#10b981'
    },
    services: (s.services || []).slice(0, 14).map(function (x) {
      return { name: t(x.name, 60), price: t(x.price, 30), desc: t(x.desc, 120) };
    }),
    features: (s.features || []).slice(0, 8).map(function (x) {
      return { title: t(x.title, 60), text: t(x.text, 140) };
    }),
    testimonials: (s.testimonials || []).slice(0, 6).map(function (x) {
      return { name: t(x.name, 40), text: t(x.text, 200) };
    }),
    hours: (s.hours || []).slice(0, 7).map(function (x) {
      return { day: t(x.day, 30), hours: t(x.hours, 40) };
    })
  };
  return out;
}
