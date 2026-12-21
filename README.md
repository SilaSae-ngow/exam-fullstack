# ระบบสั่งซื้อสินค้าสำหรับพนักงาน (Full Stack Developer Assessment V3)

โปรเจคนี้เป็นงานสอบ Full Stack Developer ทำด้วย **Next.js (App Router) + TypeScript + SQLite**
หนึ่ง order มีสินค้าหนึ่งชนิด จำนวนเป็นจำนวนเต็มบวก ราคามาจาก server และตัด stock เมื่อสร้าง order สำเร็จเท่านั้น

## เทคโนโลยีที่ใช้

- Next.js 16 / React 19 / Tailwind CSS
- SQLite ผ่าน `better-sqlite3`
- Vitest สำหรับ unit test

## วิธีรัน

```bash
npm install
npm run dev
```

เปิดเบราว์เซอร์ที่ http://localhost:3000

ครั้งแรกที่มี request เข้ามา ระบบจะสร้างไฟล์ฐานข้อมูล `data.db` ที่โฟลเดอร์รากของโปรเจค
แล้วรัน `sql/schema.sql` และ `sql/seed.sql` ให้อัตโนมัติ (ใช้ `IF NOT EXISTS` และ `INSERT OR IGNORE`
จึงรันซ้ำได้โดยไม่ซ้ำข้อมูล) หากต้องการเริ่มข้อมูลใหม่ ให้หยุดเซิร์ฟเวอร์แล้วลบไฟล์ `data.db`

## วิธีรัน test

```bash
npm test
```

unit test อยู่ที่ `lib/orderService.test.ts` ใช้ SQLite แบบ in-memory (`:memory:`)
จึงไม่แตะข้อมูลใน `data.db` และครอบคลุมกรณีต่อไปนี้

| กรณี | ผลที่คาดหวัง |
|---|---|
| P001 จำนวน 3 | สำเร็จ, totalAmount 3600, stock เหลือ 7, มี order 1 แถว |
| จำนวน 0, -1, 1.5, "2" | 400, stock และ orders ไม่เปลี่ยน |
| P001 จำนวน 11 | 409, stock และ orders ไม่เปลี่ยน |
| P001 จำนวน 10 แล้วสั่งเพิ่มอีก 1 | สำเร็จ stock เป็น 0 แล้วสั่งเพิ่มได้ 409 |
| productId ที่ไม่มีอยู่ | 404 |

## ตัวอย่างเรียก API

PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/api/products

Invoke-RestMethod -Uri http://localhost:3000/api/orders -Method Post `
  -ContentType "application/json" -Body '{"productId":"P001","quantity":3}'
```

bash:

```bash
curl http://localhost:3000/api/products
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{"productId":"P001","quantity":3}'
```

## API

| Method | Endpoint | ผลลัพธ์ |
|---|---|---|
| GET | `/api/products` | 200: array ของ `{id, name, price, stock}` |
| POST | `/api/orders` | body `{productId, quantity}`; 201: `{orderId, productId, quantity, totalAmount}` |

รหัสข้อผิดพลาดของ `POST /api/orders`

| Status | เมื่อไร |
|---|---|
| 400 | JSON ไม่ถูกต้อง, `productId` ไม่ใช่ข้อความ, `quantity` ไม่ใช่จำนวนเต็มบวก |
| 404 | ไม่พบสินค้า |
| 409 | stock ไม่พอ |
| 500 | ข้อผิดพลาดที่ไม่คาดคิด (ตอบข้อความทั่วไป `Internal server error` และบันทึก log ฝั่ง server) |

## โครงสร้างโปรเจค

```
app/
  page.tsx                 หน้าหลัก
  api/products/route.ts    GET /api/products
  api/orders/route.ts      POST /api/orders (แปลง error เป็น HTTP status)
components/
  ProductList.tsx          โหลดและแสดงรายการสินค้า (loading / error / retry)
  OrderForm.tsx            ฟอร์มสั่งซื้อ ตรวจจำนวน คำนวณยอดประมาณการ
lib/
  db.ts                    เปิดการเชื่อมต่อ SQLite และรัน schema/seed
  orderService.ts          business logic ของ order (รับ db เข้ามา ทดสอบได้)
  services.ts              สร้าง service ที่ผูกกับฐานข้อมูลจริง
  orderService.test.ts     unit test
sql/
  schema.sql               ตาราง products, orders และ index
  seed.sql                 ข้อมูลสินค้าตั้งต้น P001-P004
ANSWERS.md                 คำตอบข้อวิเคราะห์ข้อ 1-9
```

## การตัดสินใจทางเทคนิคและสมมติฐาน

- **ราคามาจาก server เสมอ**: API ไม่อ่านราคาจาก request body ยอดที่แสดงบนหน้าจอเป็นเพียงยอดประมาณการ
- **ไม่ให้ stock ติดลบ**: ใช้ `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`
  แล้วดูจำนวนแถวที่ถูกแก้ ถ้าไม่มีแถวถูกแก้ตอบ 409 และมี `CHECK (stock >= 0)` ที่ฐานข้อมูลเป็นชั้นสำรอง
- **บันทึก order และตัด stock พร้อมกัน**: ทำใน transaction เดียว (`db.transaction`)
  ถ้าขั้นใดล้มเหลว ทั้งหมดจะถูก rollback
- **monolith**: ระบบเล็กและทีมเล็ก จึงเลือก Next.js ตัวเดียวทั้ง UI และ API เพื่อ deploy ง่าย
- **สถานะ order**: order ใหม่เป็น `COMPLETED` ตามโจทย์
- **ฐานข้อมูล**: ใช้ SQLite ไฟล์เดียวเพื่อให้รันง่ายโดยไม่ต้องติดตั้งฐานข้อมูลเพิ่ม
- ไม่มีระบบ login และไม่มี payment จริง ตามที่โจทย์กำหนด

## ส่วนที่ยังไม่ได้ทำ

- **Idempotency key**: อธิบายแนวทางไว้ใน `ANSWERS.md` ข้อ 3 แต่ยังไม่ได้ implement
  ถ้ากดสั่งซื้อซ้ำหรือ client ส่งคำขอซ้ำ จะเกิดหลาย order (ฝั่ง UI ปิดปุ่มระหว่างส่งคำขอไว้แล้วเพื่อลดโอกาสนี้)
- **Integration test**: อธิบายแนวทางไว้ใน `ANSWERS.md` ข้อ 7 แต่ยังไม่มีโค้ดทดสอบ API กับฐานข้อมูลจริง
- **Test ฝั่ง UI** ยังไม่มี การตรวจ UI ทำด้วยมือ
- ยังไม่ได้แยก repository เป็นไฟล์ต่างหาก (ตอนนี้ SQL อยู่ใน `orderService.ts`)
  แม้ใน `ANSWERS.md` ข้อ 5 จะเขียน pseudocode แบบแยกชั้นไว้
- ยังไม่มีการตรวจสอบสิทธิ์ (authentication / authorization)
