import type Database from "better-sqlite3";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function createOrderService(db: Database.Database) {
  function listProducts() {
    return db.prepare("SELECT id, name, price, stock FROM products").all();
  }

  const createOrder = db.transaction((body: unknown) => {
    const { productId, quantity } = (body ?? {}) as Record<string, unknown>;
    if (typeof productId !== "string" || !Number.isInteger(quantity) || (quantity as number) <= 0)
      throw new HttpError(400, "Invalid input");
    const qty = quantity as number;

    const p = db.prepare("SELECT price FROM products WHERE id = ?").get(productId) as
      | { price: number }
      | undefined;
    if (!p) throw new HttpError(404, "Product not found");

    const r = db
      .prepare("UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?")
      .run(qty, productId, qty);
    if (r.changes === 0) throw new HttpError(409, "Insufficient stock");

    const o = db
      .prepare("INSERT INTO orders (product_id, quantity, unit_price, status) VALUES (?, ?, ?, 'COMPLETED')")
      .run(productId, qty, p.price);

    return { orderId: Number(o.lastInsertRowid), productId, quantity: qty, totalAmount: p.price * qty };
  });

  return { listProducts, createOrder };
}