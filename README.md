# HSA 4 Study — Browser Local Edition

هذه النسخة مستقلة عن الإنتاج السحابي، وتعمل داخل المتصفح على الجهاز. لا تُدمج مع الفرع الرئيسي قبل نقل البيانات والتحقق من استرجاعها.

[دليل التشغيل والنقل المحلي والنسخ الاحتياطي](BROWSER-LOCAL-README.md)

```
npm ci
npm run build
npx vite preview --host 127.0.0.1 --port 4173
```

اختبارات المنطق والتخزين: `npm test`. اختبار الواجهة دون اتصال: `npm run test:browser` أثناء تشغيل preview.
