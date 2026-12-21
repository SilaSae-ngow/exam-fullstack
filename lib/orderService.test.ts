import { beforeEach, describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { createOrderService, HttpError } from "./orderService";

function setup() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(process.cwd(), "sql/schema.sql"), "utf8"));
  db.exec(fs.readFileSync(path.join(process.cwd(), "sql/seed.sql"), "utf8"));
  return { db, ...createOrderService(db) };
}

const stockOf = (db: Database.Database, id: string) =>
  (db.prepare("SELECT stock FROM products WHERE id = ?").get(id) as { stock: number }).stock;
const orderCount = (db: Database.Database) =>
  (db.prepare("SELECT COUNT(*) AS c FROM orders").get() as { c: number }).c;

describe("createOrder", () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it("สำเร็จ: P001 x3 ได้ totalAmount 3600, stock เหลือ 7, มี order 1 แถว", () => {
    const r = ctx.createOrder({ productId: "P001", quantity: 3 });
    expect(r.totalAmount).toBe(3600);
    expect(stockOf(ctx.db, "P001")).toBe(7);
    expect(orderCount(ctx.db)).toBe(1);
  });

  it.each([0, -1, 1.5, "2"])("จำนวนไม่ถูกต้อง (%s): ตอบ 400 และข้อมูลไม่เปลี่ยน", (q) => {
    expect(() => ctx.createOrder({ productId: "P001", quantity: q })).toThrowError(
      expect.objectContaining({ status: 400 }),
    );
    expect(stockOf(ctx.db, "P001")).toBe(10);
    expect(orderCount(ctx.db)).toBe(0);
  });

  it("stock ไม่พอ: P001 x11 ตอบ 409 และข้อมูลไม่เปลี่ยน", () => {
    expect(() => ctx.createOrder({ productId: "P001", quantity: 11 })).toThrowError(
      expect.objectContaining({ status: 409 }),
    );
    expect(stockOf(ctx.db, "P001")).toBe(10);
    expect(orderCount(ctx.db)).toBe(0);
  });

  it("boundary: P001 x10 สำเร็จ stock เป็น 0 แล้วสั่งเพิ่มอีก 1 ได้ 409", () => {
    ctx.createOrder({ productId: "P001", quantity: 10 });
    expect(stockOf(ctx.db, "P001")).toBe(0);
    expect(() => ctx.createOrder({ productId: "P001", quantity: 1 })).toThrow(HttpError);
  });

  it("ไม่พบสินค้า: ตอบ 404", () => {
    expect(() => ctx.createOrder({ productId: "NOPE", quantity: 1 })).toThrowError(
      expect.objectContaining({ status: 404 }),
    );
  });
});