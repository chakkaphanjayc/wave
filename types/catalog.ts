export type Category = {
  id: string;
  name: string;
};

export type OptionValue = {
  id: string;
  label: string;
  priceDelta: number;
};

export type OptionGroup = {
  id: string;
  name: string;
  required: boolean;
  values: OptionValue[];
};

export type Product = {
  id: string;
  categoryId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  basePrice: number;
  options: OptionGroup[];
};

export type Catalog = {
  categories: Category[];
  products: Product[];
};
