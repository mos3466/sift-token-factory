# طريقة التشغيل (بالعربي)
المتطلبات: Node.js 18+ و Python 3.10+.

افتح **طرفيتين** داخل مجلد المشروع:

1. السيرفر (Python):
   ```
   cd server
   pip install -r requirements.txt
   uvicorn app:app --port 8000 --reload
   ```
2. الموقع:
   ```
   npm install
   npm run dev
   ```
   ثم افتح http://localhost:5173

- تبويب **Scan**: لعبة Token Factory كما هي (اختر LIVE API لاستخدام الـ Scanner الحقيقي).
- تبويب **Parse**: اختر مثالًا (T1–T5) أو اكتب برنامجًا ثم اضغط **Run Parser**.
- الاختبارات: `python tests/parser/run_tests.py --api` (والسيرفر يعمل).
