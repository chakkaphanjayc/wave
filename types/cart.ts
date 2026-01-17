export type CartSelection = { id: string; label: string; priceDelta: number };

export type CartItem = {
  id: string; // unique cart item id
  productId: string;
  productName: string;
  basePrice: number;
  // Required options store a single CartSelection; optional options store an array of CartSelection
  selectedOptions: Record<string, CartSelection | CartSelection[]>;
  quantity: number;
  totalPrice: number; // (basePrice + sum(priceDelta)) * quantity
};
