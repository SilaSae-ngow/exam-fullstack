# Full Stack Developer Assessment V3 — ข้อสอบผู้สมัคร

ชื่อ: ศิลา แซ่โง้ว วันที่: 21/12/2026

framework ที่ใช้ที่ถนัด Next.js

## 1. Requirement & Solution Analysis

1.1 คำถาม

- ต้องรองรับการยกเลิก order และคืน stock ไหม?
  = ผลกระทบ ฝั่ง order ควรเพิ่ม status ของ order ให้มีเรื่องของ การ CANCELLED และคืนค่า stock
- จำกัดจำนวนต่อ order หรือต่อคนไหม กับ ต้องมี login ไหม
  = ผลกระทบ ผู้ใช้ สามารถสั่งได้ไม่จำกัดโดยไม่มีเพดานจำกัดจำนวนการสั่งซื้อ ต้องเพิ่มตาราง ผู้ใช้ และรายการผู้สั่ง และโควตา โดยต้องมีระบบ login เข้ามาเสริม
- Stock เป็นของระบบนี้หรือระบบอื่น (inventory/ERP) และเมื่อสินค้าหมดให้ปฏิเสธหรือรับ backorder?
  = ผลกระทบ ถ้าเป็นของระบบอื่นต้องมี integration, timeout/retry และกำหนด source of truth ถ้ารับ backorder ต้องเพิ่มสถานะ order และผ่อนเงื่อนไข stock ห้ามติดลบ

  1.2 flow

- แสดงรายการสินค้าทั้งหมด ชื่อ, ราคา, จำนวนสต๊อก
  ▼ endpoint api get /api/products
  ▼ database select id, name, price, stock from products
  ▼ ui แสดงรายการสินค้า ชื่อ, ราคา, สต๊อก หรือ ไม่มีสินค้า

- เลือกสินค้ากับจำนวน และปุ่มซื้อ
  ▼ endpoint api post /api/orders
  ▼ เงื่อนไข จำนวนสินค้า stock >= quantity ราคารวม price \* quantity ถ้าผ่านต้องอัพเดต ตัด stock = stock - quantity
  ▼ database insert into orders orderId, productId, quantity && update products set stock where id = productId
  ▼ ทำใน transaction เดียว ถ้า stock ไม่พอ = 409, ไม่พบสินค้า = 404, ข้อมูลไม่ถูกต้อง = 400
  ▼ ui แสดงซื้อสินค้าสำเร็จและรีเฟสจำนวนออเดอร์สินค้า

  1.3 เปรียบเทียบ monolith กับ microservice

- Monolith: รวม UI, API และ logic ไว้ในโปรเจคเดียว deploy เป็นก้อนเดียว
  - ข้อดี: พัฒนาและ debug ง่าย ไม่ต้องเรียกข้ามเครือข่าย ทำ transaction ข้ามตาราง (order กับ stock) ได้ตรงๆ ใน DB เดียว deploy และดูแลง่าย ต้นทุนต่ำ
  - ข้อเสีย: ระบบโตมากๆ โค้ดอาจพันกัน ปัญหาในส่วนหนึ่งอาจกระทบทั้งระบบ และ scale แยกส่วนไม่ได้
- Microservice: แยกเป็นหลาย service เช่น product, order, inventory แต่ละตัว deploy แยกกัน
  - ข้อดี: แยกทีมและ deploy อิสระ scale เฉพาะส่วนที่ใช้หนักได้ ปัญหาถูกจำกัดวง
  - ข้อเสีย: ซับซ้อนกว่ามาก ต้องจัดการการสื่อสารระหว่าง service, timeout/retry, ข้อมูลที่สอดคล้องกันข้าม service (ไม่มี transaction เดียวกัน) และต้องมี monitoring/deployment หลายชุด
- เลือก monolith: ระบบนี้เล็ก มี 2 endpoint และต้องตัด stock กับบันทึก order ให้สำเร็จพร้อมกัน ซึ่งทำใน transaction เดียวของ DB เดียวได้ง่ายและปลอดภัยที่สุด ความซับซ้อนของ microservice ไม่คุ้ม ถ้าอนาคตโตขึ้นหรือต้องต่อ inventory ภายนอก ค่อยแยกส่วนนั้นออกมาได้ โดยแยก logic เป็นชั้น (handler, service, repository) ไว้ก่อนซึ่งทำให้แยกภายหลังได้ง่าย

## 3. Backend Development & API

การรับประกันความถูกต้องของ stock และ order (ที่ implement จริง)

- ใช้ db.transaction ของ better-sqlite3 ครอบขั้นตอน ตรวจสินค้า, ตัด stock และบันทึก order ถ้าขั้นใดล้มเหลวจะ rollback ทั้งหมด
- ตัด stock ด้วย UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ? ซึ่งเป็น atomic operation ถ้าไม่มีแถวถูกแก้ (stock ไม่พอ) ตอบ 409 จึงไม่ติดลบแม้มีคำขอพร้อมกัน และมี CHECK (stock >= 0)`ที่ฐานข้อมูลเป็นชั้นสำรอง
- ราคาอ่านจากตาราง products ฝั่ง server เท่านั้น ไม่รับราคาจาก request
- logic อยู่ใน lib/orderService.ts ส่วน route handler app/api/orders/route.ts แปลง error เป็น HTTP status (400, 404, 409, 500)

ป้องกัน duplicate request ฝั่ง server (แนวทาง ยังไม่ได้ implement)
- Client ส่ง Idempotency-Key (UUID) มากับ request และใช้คีย์เดิมเมื่อส่งซ้ำ
- Server เก็บคีย์ไว้ในตารางที่ห้ามซ้ำ (unique) พร้อมผลลัพธ์ของ order แรก
- ถ้าคีย์ซ้ำ ให้ตอบผลเดิมกลับไป ไม่สร้าง order ใหม่และไม่ตัด stock ซ้ำ

## 4. Database & SQL

- SELECT p.name AS product_name, SUM(o.quantity) AS total_quantity,
  SUM(o.quantity \* o.unit_price) AS total_sales
  FROM orders o JOIN products p ON p.id = o.product_id
  WHERE o.status = 'COMPLETED'
  GROUP BY p.id, p.name
  ORDER BY total_sales DESC
- PK คือ ส่วนที่ระบุรายการของแต่ละ row / FK คือ ส่วนเป็นอ้างอิงไปยัง table ที่เป็น relation 
- index ที่เสนอ: `CREATE INDEX idx_orders_status_product ON orders (status, product_id)` (อยู่ใน sql/schema.sql) เพราะรายงานกรอง `status = 'COMPLETED'` แล้ว join และจัดกลุ่มตาม `product_id` index นี้ให้ DB หาแถว COMPLETED และจัดกลุ่มตามสินค้าได้โดยไม่ต้องอ่านทั้งตาราง ช่วยให้รายงานเร็วขึ้นเมื่อ orders มีข้อมูลมาก
- ต้อง rollback กลับทั้งหมดทั้ง stock และ order จะไม่มี เพราะข้อมูลจะไม่ตรงกัน ยกตัวอย่างซื้อสินค้าไม่ได้ทั้งๆ ที่มีสืนค้าเหลืออยู่ จริง

## 5. Code Review & Software Engineering

- ปัญหา การใช้ req.body.price จาก client สามารถปลอมราคาได้ ต้องใช้คำนวณแค่เฉพราะหลังบ้านเท่านั้น
- ไม่มี transaction: setStock สำเร็จแต่ insertOrder ล้ม stock หายโดยไม่มี order ครอบด้วย transaction
- ไม่ validate input ไม่เช็ค product เป็น null ไม่มีการใช้ try/catch
- อ่านแล้วเขียน stock ไม่ atomic: `p.stock - quantity` ถ้ามีสองคำขอพร้อมกัน ทั้งคู่อ่าน stock เท่ากันแล้วตัดซ้ำ ทำให้ขายเกินของที่มี แก้โดยใช้ UPDATE ... WHERE stock >= qty ใน transaction

Pseudocode refactor

1. Handler: app/api/orders/route.ts
   POST(request):
   try
   body = อ่าน JSON จาก request (ถ้าอ่านไม่ได้ → 400)
   result = orderService.createOrder(body)
   return JSON(result, status 201)
   catch error
   ถ้าเป็น error ที่รู้จัก → ตอบ 400 / 404 / 409 พร้อมข้อความ
   ถ้าไม่รู้จัก → บันทึก log แล้วตอบ 500 "Internal server error"

2. Service: server/orderService.ts
   createOrder(body):
   ตรวจ productId ต้องเป็นข้อความ และ quantity ต้องเป็นจำนวนเต็มบวก (ไม่ผ่าน > 400)
   ไม่อ่าน price จาก body
   return repository.transaction(tx =>
   product = tx.findProduct(productId)
   ถ้าไม่พบ > 404
   ตัด stock สำเร็จไหม = tx.decrementStock(productId, quantity)
   ถ้าไม่สำเร็จ (stock ไม่พอ) > 409
   orderId = tx.insertOrder(productId, quantity, product.price)
   return { orderId, productId, quantity, totalAmount: product.price × quantity }
   )

3. Repository: server/orderRepository.ts
   findProduct(id): SELECT ... FROM products WHERE id = ?
   decrementStock(id, qty):
   UPDATE products SET stock = stock - qty WHERE id = id AND stock >= qty
   คืน true ถ้าแก้ได้ 1 แถว
   insertOrder(...): INSERT INTO orders (...) VALUES (?, ?, ?, 'COMPLETED')
   transaction(fn): เริ่ม transaction > รัน fn → ถ้า error ให้ rollback ทั้งหมด

ช่วยเรื่องการทดสอบ

- Service ทดสอบได้โดยไม่ต้องมี DB หรือ HTTP โดยใส่ repository ปลอมเข้าไป ส่วน repository ทดสอบกับ DB จริง และ handler ทดสอบแค่ว่า error แปลงเป็น status ถูก

ช่วยเรื่องการดูแลรักษา

- แต่ละชั้นรับผิดชอบเรื่องเดียว เช่น เปลี่ยน DB แก้แค่ repository เพิ่มส่วนลดแก้แค่ service และแก้รูปแบบ response แก้แค่ handler

วิธีใช้ Git เพื่อส่งงานผ่าน review และย้อนการเปลี่ยนแปลงที่ผิดพลาด

- แตก branch จาก `main` ต่อหนึ่งงาน (`feature/create-order`), commit เล็กและสื่อความหมาย (`feat:`/`fix:`)
- เปิด Pull Request: CI รัน lint/test/build, ต้องผ่าน review อย่างน้อย 1 คนก่อน merge (branch protection ห้าม push ตรง main)
- Merge แบบ squash/merge commit เพื่อให้ย้อนได้เป็นหน่วยเดียว
- ย้อนเมื่อผิดพลาด: โค้ดที่ merge แล้วใช้ `git revert <sha>` (สร้าง commit ย้อน ไม่เขียนประวัติทับ) ส่วนงานบน branch ตัวเองที่ยังไม่แชร์ใช้ `git reset`/`rebase` ได้; deploy ผิดให้ rollback เป็น release ก่อนหน้า แล้วค่อย revert/แก้

## 6. Troubleshooting & Problem Solving

สมมติฐานหลัก

- inventory service ภายนอกช้าหรือค้าง และเราไม่ได้ตั้ง timeout สั้นๆ ไว้ จึงรอจนครบ 30 วินาที

ต้องตรวจเพิ่ม

- inventory ช้าทุกคำขอหรือบางคำขอ
- เริ่มช้าตั้งแต่เมื่อไหร่ (หลัง deploy หรือเปลี่ยน config ไหม)
- ฝั่งเจ้าของ inventory มีปัญหาหรือเปล่า
- ค่า timeout ที่เราตั้งไว้ตอนนี้

แก้ระยะสั้น

- ตั้ง timeout ให้สั้น แล้วตอบ error ที่ชัดเจนแทนการรอนาน

แก้ระยะยาว

- ใช้ circuit breaker, retry ที่ปลอดภัย และเฝ้าดูระบบด้วย monitoring

Timeout

- กำหนดเวลารอสูงสุด เกินแล้วเลิกรอ ไม่ปล่อยให้คำขอค้างจนระบบอื่นพลอยช้า

Retry ที่ปลอดภัย

- ลองใหม่เฉพาะคำขอที่ทำซ้ำได้โดยไม่เกิดผลเสีย (เช่น GET) จำกัดจำนวนครั้ง (2-3) และรอเว้นช่วงก่อนลองใหม่ ห้าม retry การสร้าง order แบบไม่มีการป้องกัน เพราะอาจตัด stock ซ้ำ

Circuit breaker

- เหมือนเบรกเกอร์ไฟ ถ้า inventory พังติดกันหลายครั้ง ให้หยุดเรียกชั่วคราวและตอบ error ทันที พอผ่านไปสักพักค่อยลองเรียกใหม่ ถ้ากลับมาปกติก็เปิดใช้ต่อ

Cache รายการสินค้า

- ดี: เร็วขึ้น ลดภาระ DB และ inventory
- เสี่ยง: stock ที่เห็นอาจเก่า เห็นว่ามีของแต่สั่งไม่ได้
- วิธีรับมือ: cache ชื่อและราคาได้ แต่ stock ควร cache สั้นมากหรือไม่ cache และตอนสั่งซื้อต้องตรวจ stock จริงเสมอ

## 7. Software Testing

- Test case
  - กรณีสำเร็จ เลื่อกสินค้ากับจำนวน P001 qty 3 status 201, totalAmount 3600, stock P001 = 7, มี order COMPLETED 1 แถว
  - กรณีจำนวนไม่ถูกต้อง qty 0, -1, 1.5, "2" status 400, stock/orders ไม่เปลี่ยน
  - กรณี stock ไม่พอ P001 qty 11 (หรือ P004 qty 1) status 409, stock/orders ไม่เปลี่ยน
  - boundary P001 qty 10 status 201, stock = 0; สั่งเพิ่มอีก 1 → 409

- Unit test อัตโนมัติ
  - ไฟล์: `lib/orderService.test.ts` ใช้ vitest รันด้วย `npm test` ใช้ SQLite แบบ in-memory (`:memory:`) ที่สร้างจาก `sql/schema.sql` และ `sql/seed.sql` จึงไม่แตะ `data.db`
  - เงื่อนไขที่ทดสอบ:
    - สำเร็จ: P001 จำนวน 3 ได้ totalAmount 3600, stock เหลือ 7, มี order 1 แถว
    - จำนวนไม่ถูกต้อง: 0, -1, 1.5, "2" ได้ 400 และ stock/orders ไม่เปลี่ยน
    - stock ไม่พอ: P001 จำนวน 11 ได้ 409 และ stock/orders ไม่เปลี่ยน
    - boundary: P001 จำนวน 10 สำเร็จ stock เป็น 0 แล้วสั่งเพิ่มอีก 1 ได้ 409
    - ไม่พบสินค้า: productId ที่ไม่มีอยู่ ได้ 404
  - ผลที่ได้: ผ่านทุกกรณีเมื่อรัน `npm test`

- Integration test
  - ยิง POST /api/orders {productId: "P001", quantity: 3} เข้า API จริง ต่อ database จริง
  - ตรวจ response: status 201 และ totalAmount = 3600

## 8. Impact Analysis & Technical Decision

ผลกระทบ

- ui ยอดรวมหลังลดราคา
- api ต้องสร้างฟิลด์ใหม่ discountAmount และนำไปเพิ่มสูตรคำนวณ totalAmount หลังจากส่วนลด discountAmount
- logic เพิ่มการคำนวณราคาส่วนลด
- database เก็บ discount_amount ไว้ตอนสั่ง order เก่าตั้งเป็น 0 ราคาจึงไม่เปลี่ยน
- test ต้องทดสอบแยกออกเป็นสองส่วน ในส่วนที่เป็นสมาชิกและไม่เป็นสมาชิก

client กับ server

- ควรเลือกเป็น server เพราะ ฝั่ง client ข้อมูลไม่น่าเชื่อถือมีโอกาศที่จะถูกเปลี่ยนแปลงข้อมูลภายใน req.body ได้

ขั้นตอนส่งมอบผ่าน SIT/UAT และ deployment เบื้องต้น

- Dev: เขียนโค้ดและ test แล้วเปิด Pull Request ให้เพื่อนร่วมทีม review ถ้า test อัตโนมัติผ่านจึงรวมโค้ดได้
- SIT: นำขึ้นระบบทดสอบ ให้ทีมทดสอบ ตรวจว่าระบบทำงานถูกตาม requirement
- UAT: ให้ Business หรือผู้ใช้จริงลองใช้และยืนยันว่าตรงกับที่ต้องการ
- Production: สำรองข้อมูล DB ก่อน แล้วรัน migration (เพิ่มคอลัมน์) จากนั้น deploy โค้ด ตรวจว่าระบบใช้งานได้ และเตรียมแผนย้อนกลับถ้ามีปัญหา

## 9. Security & Technical Fundamentals

- authentication ต่างจาก authorization อย่างไร
  - authentication ระบุเป็นตัวตนว่าเป็นใคร
  - authorization ระบุสิทธิ์การเข้าถึง ทำอะไร เข้าถึงส่วนไหนได้
  - ยกตัวอย่าง: พนักงาน A ล็อกอินได้ (authentication) แต่ดูหรือยกเลิก order ของพนักงาน B ไม่ได้ (authorization)

- ป้องกัน SQL injection อย่างไร
  - ใช้ parameterized query / prepared statement ไม่ต่อ string จากข้อมูลผู้ใช้
  - ตรวจชนิดและรูปแบบของ input
  - ไม่ส่ง error ของ SQL กลับไปให้ client

- จัดเก็บ DB password และ endpoint ต่าง environment อย่างไร
  - เก็บใน environment variable ไม่เขียนลงโค้ด และไม่ commit ลง Git ใส่ env ใน .gitignore
  - แยกค่าตาม environment (dev/SIT/UAT/prod) แต่ละที่ใช้ password และ DB ของตัวเอง

- เมื่อ library มี vulnerability ควรทำอะไร
  - ตรวจว่า CVE กระทบการใช้งานเราจริงไหม (ดู severity/exploitability) > อัปเกรดเป็นเวอร์ชันที่แก้แล้ว (npm audit, Dependabot) → รัน test > deploy; ถ้ายังไม่มีเวอร์ชันแก้ ใช้ mitigation ชั่วคราว (ปิดฟีเจอร์, WAF, เปลี่ยน library) และบันทึก/ติดตาม; ใส่ SCA scan ใน CI

- token เช่น JWT/OAuth access token ควรตรวจสอบอะไรฝั่ง server
  - ตรวจลายเซ็น ถูกต้อง
  - ยังไม่หมดอายุ
  - ส่งผ่าน HTTPS เท่านั้น และไม่เชื่อข้อมูลที่ client
  - ตรวจผู้ออก token (iss) และออกมาให้ API ของเรา (aud)
  - มีสิทธิ์ (scope/role) พอสำหรับ endpoint นั้น
  - ใช้ algorithm ที่กำหนดไว้เท่านั้น
