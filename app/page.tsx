import { ProductList } from "@/components/ProductList";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-black font-sans">
      <ProductList />
    </div>
  );
}
