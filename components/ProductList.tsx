"use client";

import { useCallback, useEffect, useState } from "react";
import { OrderForm } from "./OrderForm";

export type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
};

export function ProductList() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      
      if (!res.ok) throw new Error("โหลดรายการสินค้าไม่สำเร็จ");
      setProducts(await res.json());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="p-4 text-white">กำลังโหลดสินค้า...</p>;
  if (error)
    return (
      <div className="p-4 text-red-400">
        <p>{error}</p>
        <button className="mt-2 underline" onClick={load}>
          ลองใหม่
        </button>
      </div>
    );

  return (
    <div className="w-full max-w-xl p-4 text-white">
      <h1 className="mb-4 text-xl font-bold">สั่งซื้อสินค้า</h1>

      <ul className="mb-6 divide-y divide-zinc-700 rounded border border-zinc-700">
        {products.map((p) => (
          <li
            key={p.id}
            className="flex items-center justify-between gap-2 p-3"
          >
            <div>
              <p className="font-medium">{p.name}</p>
              <p className="text-sm text-zinc-400">
                {p.price.toLocaleString()} บาท
              </p>
            </div>
            <span className={p.stock === 0 ? "text-red-400" : "text-green-400"}>
              {p.stock === 0 ? "สินค้าหมด" : `เหลือ ${p.stock}`}
            </span>
          </li>
        ))}
      </ul>

      <OrderForm products={products} onOrdered={load} />
    </div>
  );
}
