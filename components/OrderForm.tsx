"use client";

import { useState } from "react";
import type { Product } from "./ProductList";

type Status =
  | { type: "idle" }
  | { type: "submitting" }
  | { type: "success"; orderId: number }
  | { type: "error"; message: string };

export function OrderForm({
  products,
  onOrdered,
}: {
  products: Product[];
  onOrdered: () => Promise<void>;
}) {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [status, setStatus] = useState<Status>({ type: "idle" });

  const product = products.find((p) => p.id === productId);
  const qty = Number(quantity);
  const qtyIsInteger = quantity.trim() !== "" && Number.isInteger(qty) && qty > 0;

  let validationError: string | null = null;
  if (!product) validationError = "กรุณาเลือกสินค้า";
  else if (!qtyIsInteger) validationError = "จำนวนต้องเป็นจำนวนเต็มบวก";
  else if (qty > product.stock) validationError = `สินค้าเหลือ ${product.stock} ชิ้น`;

  const estimate = product && qtyIsInteger ? product.price * qty : 0;
  const submitting = status.type === "submitting";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (validationError || submitting) return;

    setStatus({ type: "submitting" });
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity: qty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "สั่งซื้อไม่สำเร็จ");

      setStatus({ type: "success", orderId: data.orderId });
      setQuantity("1");
      await onOrdered(); // โหลด stock ใหม่
    } catch (err) {
      setStatus({
        type: "error",
        message: err instanceof Error ? err.message : "เกิดข้อผิดพลาด",
      });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded border border-zinc-700 p-4">
      <label className="block">
        <span className="text-sm text-zinc-400">สินค้า</span>
        <select
          value={productId}
          onChange={(e) => { setProductId(e.target.value); setStatus({ type: "idle" }); }}
          disabled={submitting}
          className="mt-1 w-full rounded bg-zinc-800 p-2"
        >
          <option value="">-- เลือกสินค้า --</option>
          {products.map((p) => (
            <option key={p.id} value={p.id} disabled={p.stock === 0}>
              {p.name} {p.stock === 0 ? "(หมด)" : ""}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="text-sm text-zinc-400">จำนวน</span>
        <input
          type="number"
          min={1}
          step={1}
          value={quantity}
          onChange={(e) => { setQuantity(e.target.value); setStatus({ type: "idle" }); }}
          disabled={submitting}
          className="mt-1 w-full rounded bg-zinc-800 p-2"
        />
      </label>

      <p>ยอดประมาณการ: <strong>{estimate.toLocaleString()} บาท</strong></p>

      {validationError && productId && (
        <p className="text-sm text-yellow-400">{validationError}</p>
      )}

      <button
        type="submit"
        disabled={!!validationError || submitting}
        className="w-full rounded bg-blue-600 p-2 font-medium disabled:opacity-50"
      >
        {submitting ? "กำลังสั่งซื้อ..." : "สั่งซื้อ"}
      </button>

      {status.type === "success" && (
        <p className="text-green-400">สั่งซื้อสำเร็จ Order ID: {status.orderId}</p>
      )}
      {status.type === "error" && <p className="text-red-400">{status.message}</p>}
    </form>
  );
}