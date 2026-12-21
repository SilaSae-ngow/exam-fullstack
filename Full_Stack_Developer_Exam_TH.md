# Full Stack Developer Assessment V3 — ข้อสอบผู้สมัคร

ประสบการณ์ 2–5 ปี | 150 นาที | 100 คะแนน | ความยากเป้าหมาย 5–5.5/10

ชื่อ: __________________ วันที่: __________________

## คำชี้แจง
เลือกภาษาและ framework ที่ถนัด ใช้ starter project ที่ผู้จัดสอบเตรียมและตรวจสอบว่ารันได้ก่อนเริ่มจับเวลา (มี frontend shell, backend shell, database connection, seed และ test runner แต่ไม่มี feature เฉลย) ไม่เน้นความสวยงาม ระบุสมมติฐานและส่วนที่ยังไม่เสร็จ ส่ง repository พร้อม README วิธีรันและคำตอบข้อวิเคราะห์ ผู้จัดสอบแจ้งนโยบายเครื่องมือและให้สภาพแวดล้อมเท่าเทียมกัน

## สถานการณ์ร่วม
ระบบสั่งซื้อสินค้าสำหรับพนักงาน เวอร์ชันนี้หนึ่ง order มีสินค้าหนึ่งชนิด จำนวนเป็นจำนวนเต็มบวก ราคาจริงมาจาก server ตัด stock เมื่อสร้าง order สำเร็จเท่านั้น ไม่อนุญาต stock ติดลบ ไม่ต้องทำระบบ login หรือ payment จริง

| ID | ชื่อ | ราคา (บาท) | Stock |
|---|---|---:|---:|
| P001 | Keyboard | 1200 | 10 |
| P002 | Mouse | 500 | 20 |
| P003 | Monitor | 5500 | 5 |
| P004 | Headphone | 2000 | 0 |

## 1. Requirement & Solution Analysis (10 คะแนน / 10 นาที)
- ระบุคำถามที่ต้องถาม Business เพิ่ม 3 ข้อ เช่น เงื่อนไขที่ยังไม่ได้กำหนด โดยอธิบายผลกระทบ
- วาด flow จาก UI ผ่าน API ถึง database และระบุหน้าที่แต่ละส่วน
- เปรียบเทียบ monolith กับการแยก service สำหรับระบบขนาดเล็กนี้ แล้วเลือกพร้อมเหตุผล

## 2. Frontend Development (20 คะแนน / 30 นาที)
พัฒนาหน้าสั่งซื้อที่เรียก GET /api/products จริง แสดงชื่อ ราคา stock เลือกสินค้าและจำนวน คำนวณยอดประมาณการ ตรวจสอบจำนวนก่อนส่ง POST /api/orders แสดง loading, success, error และปิดปุ่มระหว่างส่งคำขอ เมื่อสำเร็จแสดง orderId และโหลด stock ใหม่ แยก component ตามความเหมาะสม ใช้งานได้บนหน้าจอแคบโดยไม่ต้องตกแต่งมาก

## 3. Backend Development & API (20 คะแนน / 35 นาที)
Implement API ต่อไปนี้ด้วย database ที่เตรียมไว้

| Method | Endpoint | Contract |
|---|---|---|
| GET | /api/products | 200: array ของ {id,name,price,stock} |
| POST | /api/orders | body {productId,quantity}; 201: {orderId,productId,quantity,totalAmount} |

ตรวจสอบข้อมูล (400), ไม่พบสินค้า (404), stock ไม่พอ (409), unexpected error (500 พร้อมข้อความทั่วไป) ใช้ราคา server และ transaction หรือ atomic operation ที่รับประกันว่าบันทึก order และตัด stock สำเร็จร่วมกัน และ stock ไม่ติดลบแม้มีคำขอพร้อมกัน อธิบายสั้น ๆ ว่าจะป้องกัน duplicate request ฝั่ง server อย่างไร (ไม่ต้อง implement idempotency เต็มรูปแบบ) แยก logic ออกจาก HTTP handler ตามสมควร

## 4. Database & SQL (10 คะแนน / 15 นาที)
ใช้ schema products(id PK,name,price,stock), orders(id PK,product_id FK,quantity,unit_price,status,created_at) โดย order ใหม่มีสถานะ COMPLETED
- เขียน SQL แสดงชื่อสินค้า จำนวนที่ขายรวม และยอดขายรวม เฉพาะ COMPLETED เรียงยอดขายมากไปน้อย
- อธิบาย PK/FK และเสนอ index หนึ่งรายการพร้อมเหตุผล
- หากตัด stock สำเร็จแต่ insert order ล้มเหลว ควรเกิดอะไรขึ้น เพราะเหตุใด

## 5. Code Review & Software Engineering (15 คะแนน / 20 นาที)
```javascript
async function order(req, res) {
  const p = await db.findProduct(req.body.productId);
  const total = req.body.price * req.body.quantity;
  await db.setStock(p.id, p.stock - req.body.quantity);
  await db.insertOrder(p.id, req.body.quantity, total);
  res.send('ok');
}
```
ระบุปัญหา 4 ประเด็นพร้อมผลกระทบและวิธีแก้ เขียน pseudocode refactor โดยแยก handler, service, repository หรือโครงสร้างที่เทียบเท่า อธิบายว่าช่วยเรื่องการทดสอบและการดูแลรักษาอย่างไร และเสนอวิธีใช้ Git เพื่อส่งงานผ่าน review และย้อนการเปลี่ยนแปลงที่ผิดพลาด

## 6. Troubleshooting & Problem Solving (10 คะแนน / 15 นาที)
```text
GET /api/products 200 100ms
POST /api/orders 504 30000ms
ERROR external inventory request timeout
DB pool: 4/20; CPU: 20%
```
ระบบรุ่นถัดไปเรียก inventory service ภายนอก ระบุสมมติฐานหลักและหลักฐานที่ยังต้องตรวจสอบ เสนอวิธีแก้ระยะสั้นและระยะยาว อธิบาย timeout, retry ที่ปลอดภัย และ circuit breaker เบื้องต้น รวมถึงข้อดีและความเสี่ยงของการ cache รายการสินค้า (โดยเฉพาะ stock)

## 7. Software Testing (5 คะแนน / 10 นาที)
ระบุ test case 4 กรณีพร้อม expected result (สำเร็จ, จำนวนไม่ถูกต้อง, stock ไม่พอ, boundary) 
เขียน automated unit test 1 กรณีด้วย test runner ที่เตรียมไว้ และอธิบาย integration test ที่ตรวจสอบ UI/API หรือ API/database จริงหนึ่งกรณี

## 8. Impact Analysis & Technical Decision (5 คะแนน / 10 นาที)
Business ต้องการส่วนลดสมาชิก 10% โดย order เก่าต้องไม่เปลี่ยนราคา วิเคราะห์ผลกระทบ UI, API, logic, database และ test เปรียบเทียบการคำนวณส่วนลดที่ client กับ server แล้วเลือกพร้อมเหตุผล ระบุขั้นตอนส่งมอบผ่าน SIT/UAT และ deployment เบื้องต้น

## 9. Security & Technical Fundamentals (5 คะแนน / 5 นาที)
ตอบสั้น ๆ: authentication ต่างจาก authorization อย่างไร (ยกตัวอย่าง order); ป้องกัน SQL injection อย่างไร; จัดเก็บ DB password และ endpoint ต่าง environment อย่างไร; เมื่อ library มี vulnerability ควรทำอะไร; token เช่น JWT/OAuth access token ควรตรวจสอบอะไรฝั่ง server

## การส่งงาน
ส่ง source code, schema/seed หรือคำอธิบายการใช้ของที่เตรียมไว้, README, test และคำตอบข้อ 1–9 ตามที่เกี่ยวข้อง พร้อมสาธิตการสร้าง order จาก UI ถึง database ให้ผู้ตรวจสอบได้
