import { CategoryCreateForm } from "@/components/admin/category-create-form";

export const metadata = {
  title: "New category",
  robots: { index: false, follow: false },
};

export default function NewCategoryPage() {
  return <CategoryCreateForm />;
}
