import { adminCategories } from "@/server/admin-categories";
import { ProductForm } from "@/components/admin/product-form";

export default async function NewProductPage() {
  const categories = await adminCategories();
  return (
    <div>
      <h1 className="mb-6 font-display text-2xl">Add Product</h1>
      <ProductForm categories={categories} />
    </div>
  );
}
