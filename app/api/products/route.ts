import { listProducts } from "@/lib/services";

export async function GET() {
  return Response.json(listProducts());
}