// مسار أصول يعمل محلياً وعلى GitHub Pages معاً:
// محلياً BASE_URL = "/" وعند النشر النسبي = "./" — وكلاهما يعطي المسار الصحيح
// بدل المسار المطلق "/logo.jpg" الذي ينكسر عند الاستضافة تحت مجلد فرعي (/xlxwi/).
export const asset = (path: string): string =>
  `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
