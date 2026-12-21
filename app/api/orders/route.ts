import { createOrder } from "@/lib/services";
import { HttpError } from "@/lib/orderService";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => { throw new HttpError(400, "Invalid JSON"); });
    return Response.json(createOrder(body), { status: 201 });
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}