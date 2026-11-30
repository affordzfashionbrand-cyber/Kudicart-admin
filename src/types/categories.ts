export interface CategoryItem {
  id: string;
  code: string;
  name: string;
  slug: string;
  description: string;
  image?: string | null;
  productCount: number;
  status: "ACTIVE" | "INACTIVE";
  parentCategory?: string;
  parentId?: string | null;
  level?: number;
  hierarchyPath?: string;
  displayOrder: number;
  createdAt: string;
}
