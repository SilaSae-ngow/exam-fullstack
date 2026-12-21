import { connection } from "next/server";
import { listProducts } from "@/lib/services";

export async function GET() {
  // บังคับให้ทำงานทุก request ไม่ให้ถูก prerender ตอน build (stock ต้องเป็นค่าล่าสุดเสมอ)
  await connection();
  return Response.json(listProducts());
}
