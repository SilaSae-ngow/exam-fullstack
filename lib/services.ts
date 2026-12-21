import { db } from "./db";
import { createOrderService } from "./orderService";

export const { listProducts, createOrder } = createOrderService(db);