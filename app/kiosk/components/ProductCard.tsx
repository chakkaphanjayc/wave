"use client";

import Image from "next/image";
import { Product, OptionGroup, OptionValue } from "@/types/catalog";
import { useState } from "react";

export type SelectedOption = Record<string, OptionValue>;

export function ProductCard({ product, onAdd }: { product: Product; onAdd: (p: Product, opts: SelectedOption) => void }) {
  const [selected, setSelected] = useState<SelectedOption>({});
  const price = product.basePrice + Object.values(selected).reduce((acc, v) => acc + (v?.priceDelta ?? 0), 0);

  const setOpt = (group: OptionGroup, value: OptionValue) => {
    setSelected((prev) => ({ ...prev, [group.id]: value }));
  };

  const canAdd = product.options.every((g) => !g.required || selected[g.id]);

  return (
    <div className="rounded-xl border border-gray-200 p-4 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow bg-white">
      <div className="flex items-center gap-3">
        {product.imageUrl && (
          <Image src={product.imageUrl} alt={product.name} width={72} height={72} className="rounded-lg" />
        )}
        <div>
          <div className="font-bold text-lg text-gray-900">{product.name}</div>
          {product.description && <div className="text-sm text-gray-600">{product.description}</div>}
        </div>
      </div>
      <div className="grid gap-2">
        {product.options.map((g) => (
          <div key={g.id}>
            <div className="text-sm font-semibold text-gray-700">{g.name}{g.required ? " *" : ""}</div>
            <div className="flex flex-wrap gap-2 mt-2">
              {g.values.map((v) => {
                const active = selected[g.id]?.id === v.id;
                return (
                  <button
                    key={v.id}
                    className={`px-3 py-1.5 rounded-full border text-sm font-medium ${active ? "bg-black text-white border-black" : "bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200"}`}
                    onClick={() => setOpt(g, v)}
                  >
                    {v.label}{v.priceDelta ? ` (+${v.priceDelta})` : ""}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <div className="font-bold text-xl text-gray-900">฿{price}</div>
        <button
          disabled={!canAdd}
          className="px-4 py-2 rounded-lg bg-emerald-600 text-white disabled:opacity-50 hover:bg-emerald-700"
          onClick={() => onAdd(product, selected)}
        >
          เพิ่มลงตะกร้า
        </button>
      </div>
    </div>
  );
}
