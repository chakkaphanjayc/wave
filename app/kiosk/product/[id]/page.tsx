"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-07
///-----------------------------------------------------------------
import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import Image from "next/image";
import { IconArrowLeft, IconShoppingCart } from "@tabler/icons-react";
import { v4 as uuidv4 } from "uuid";
import { CartSelection, CartItem } from "@/types/cart";

interface Product {
  id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  image_url: string | null;
  base_price: number;
}

interface StoreProductOption {
  id: string;
  name: string;
  name_th: string | null;
  base_price: number;
  is_required: boolean;
  sort_order: number;
}

interface StoreProductOptionValue {
  id: string;
  option_id: string;
  label: string;
  label_th: string | null;
  price_delta: number;
  sort_order: number;
}

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const productId = params?.id as string;
  const storeId = searchParams?.get("storeId") || (typeof window !== "undefined" ? localStorage.getItem("kiosk_store_id") : null);

  const [product, setProduct] = useState<Product | null>(null);
  const [price, setPrice] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [options, setOptions] = useState<StoreProductOption[]>([]);
  const [optionValues, setOptionValues] = useState<StoreProductOptionValue[]>([]);
  // For required: single string value, for optional: string[] array
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string | string[]>>({});
  const [calculatedPrice, setCalculatedPrice] = useState<number>(0);
  const [currentStep, setCurrentStep] = useState<'required' | 'optional' | 'done'>('required');

  useEffect(() => {
    const fetchProduct = async () => {
      if (!productId) return;

      try {
        const url = storeId
          ? `/api/store/products/${productId}?storeId=${storeId}`
          : `/api/store/products/${productId}`;
        const response = await fetch(url);
        const payload = await response.json();

        if (!response.ok || !payload.product) {
          toast.error(payload.error || "Product not found");
          setLoading(false);
          return;
        }

        setProduct(payload.product);

        if (payload.storeProduct) {
          const productPrice = payload.storeProduct.custom_price || payload.storeProduct.price || payload.product.base_price;
          setPrice(productPrice);
          setCalculatedPrice(productPrice);
        } else {
          setPrice(payload.product.base_price);
          setCalculatedPrice(payload.product.base_price);
        }

        setOptions(payload.options || []);
        setOptionValues(payload.optionValues || []);
        setLoading(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
        setLoading(false);
      }
    };

    fetchProduct();
  }, [productId, storeId]);

  // Auto-set initial step based on available options
  useEffect(() => {
    if (options.length === 0) {
      setCurrentStep('done');
      return;
    }

    const hasRequired = options.some(opt => opt.is_required);
    const hasOptional = options.some(opt => !opt.is_required);

    if (hasRequired) {
      setCurrentStep('required');
    } else if (hasOptional) {
      setCurrentStep('optional');
    } else {
      setCurrentStep('done');
    }
  }, [options]);

  // Recalculate price when options change
  useEffect(() => {
    let total = price;

    options.forEach(option => {
      const selectedValue = selectedOptions[option.id];
      
      if (option.is_required && selectedValue) {
        // Required: single value
        const valueId = selectedValue as string;
        total += option.base_price;
        const value = optionValues.find(v => v.id === valueId);
        if (value) {
          total += value.price_delta;
        }
      } else if (!option.is_required && selectedValue) {
        // Optional: multiple values
        const valueIds = Array.isArray(selectedValue) ? selectedValue : [];
        valueIds.forEach(valueId => {
          total += option.base_price;
          const value = optionValues.find(v => v.id === valueId);
          if (value) {
            total += value.price_delta;
          }
        });
      }
    });

    setCalculatedPrice(total);
  }, [selectedOptions, options, optionValues, price]);

  const handleOptionChange = (optionId: string, valueId: string, isRequired: boolean) => {
    if (isRequired) {
      // Required: single selection (radio button behavior)
      setSelectedOptions(prev => ({
        ...prev,
        [optionId]: valueId
      }));
    } else {
      // Optional: multiple selection (checkbox behavior)
      setSelectedOptions(prev => {
        const current = (prev[optionId] as string[]) || [];
        if (current.includes(valueId)) {
          return {
            ...prev,
            [optionId]: current.filter(id => id !== valueId)
          };
        } else {
          return {
            ...prev,
            [optionId]: [...current, valueId]
          };
        }
      });
    }
  };

  const requiredOptions = options.filter(opt => opt.is_required);
  const optionalOptions = options.filter(opt => !opt.is_required);

  const canProceedFromRequired = () => {
    return requiredOptions.every(opt => selectedOptions[opt.id]);
  };

  const handleNextStep = () => {
    if (currentStep === 'required' && canProceedFromRequired()) {
      if (optionalOptions.length > 0) {
        setCurrentStep('optional');
      } else {
        setCurrentStep('done');
      }
    } else if (currentStep === 'optional') {
      setCurrentStep('done');
    }
  };

  const handleBackStep = () => {
    if (currentStep === 'done') {
      setCurrentStep(optionalOptions.length > 0 ? 'optional' : 'required');
    } else if (currentStep === 'optional') {
      setCurrentStep('required');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="loading-spinner" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">🔍</div>
          <h1 className="text-2xl font-bold text-neutral-900 mb-2">Product not found</h1>
          <button onClick={() => router.back()} className="btn-primary mt-4">
            Back to Menu
          </button>
        </div>
      </div>
    );
  }


  const handleAddToCart = () => {
    if (!product) return;

    // Build selection payload
    const selectionRecord: Record<string, CartSelection | CartSelection[]> = {};

    // Required (single)
    for (const option of requiredOptions) {
      const selectedValueId = selectedOptions[option.id] as string | undefined;
      if (!selectedValueId) {
        toast.error(`Please select ${option.name_th || option.name}`);
        return;
      }
      const value = optionValues.find(v => v.id === selectedValueId);
      if (!value) continue;
      selectionRecord[option.id] = {
        id: value.id,
        label: `${option.name_th || option.name}: ${value.label_th || value.label}`,
        priceDelta: value.price_delta + option.base_price,
      };
    }

    // Optional (multiple)
    for (const option of optionalOptions) {
      const valueIds = (selectedOptions[option.id] as string[]) || [];
      if (!Array.isArray(valueIds) || valueIds.length === 0) continue;
      const values = optionValues.filter(v => valueIds.includes(v.id));
      selectionRecord[option.id] = values.map(v => ({
        id: v.id,
        label: `${option.name_th || option.name}: ${v.label_th || v.label}`,
        priceDelta: v.price_delta + option.base_price,
      }));
    }

    const cartItem: CartItem = {
      id: uuidv4(),
      productId: product.id,
      productName: product.name_th || product.name,
      basePrice: price,
      selectedOptions: selectionRecord,
      quantity: 1,
      totalPrice: calculatedPrice,
    };

    try {
      const existing = typeof window !== "undefined" ? localStorage.getItem("cart") : null;
      const cart: CartItem[] = existing ? JSON.parse(existing) : [];
      const newCart = [...cart, cartItem];
      localStorage.setItem("cart", JSON.stringify(newCart));
      toast.success("Added to cart");
      router.push(`/kiosk/cart${storeId ? `?id=${storeId}` : ""}`);
    } catch (err) {
      console.error(err);
      toast.error("Could not add to cart");
    }
  };

  return (
    <main className="min-h-screen bg-neutral-50 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Back Button */}
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-900 transition-colors mb-4"
        >
          <IconArrowLeft size={20} />
          <span className="text-sm font-medium">Back to Menu</span>
        </button>

        {/* Main Content - 2 Column Layout (Desktop) / Vertical (Mobile) */}
        <div className="ocean-card overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
            {/* LEFT COLUMN: Product Info (Image, Description, Promotions) */}
            <div className="p-6 lg:p-8 bg-gradient-to-br from-ocean-foam/30 to-white border-b lg:border-b-0 lg:border-r border-neutral-200">
              {/* Product Image */}
              <div className="w-full max-w-sm mx-auto mb-6">
                <div className="aspect-square rounded-2xl overflow-hidden bg-white elevation-2">
                  <Image 
                    src={product.image_url || "/next.svg"} 
                    alt={product.name} 
                    width={400} 
                    height={400} 
                    className="w-full h-full object-contain p-6"
                  />
                </div>
              </div>

              {/* Product Details */}
              <div className="text-center lg:text-left">
                <h1 className="text-3xl font-bold text-neutral-900 mb-3">
                  {product.name_th || product.name}
                </h1>
                <p className="text-neutral-600 leading-relaxed mb-6">
                  {product.description}
                </p>

                {/* Price Display */}
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-ocean-primary/10 border border-ocean-primary/20">
                    <span className="text-sm font-semibold text-neutral-600">Base Price:</span>
                    <span className="text-3xl font-bold text-ocean-primary">฿{price}</span>
                  </div>
                  
                  {calculatedPrice !== price && (
                    <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-teal-50 border-2 border-teal-500 animate-pulse">
                      <span className="text-sm font-semibold text-teal-700">Total Price:</span>
                      <span className="text-3xl font-bold text-teal-600">฿{calculatedPrice.toFixed(2)}</span>
                      <span className="text-sm text-teal-600">(+฿{(calculatedPrice - price).toFixed(2)})</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Options & Add to Cart */}
            <div className="p-6 lg:p-8 bg-white">
              <div className="max-w-md w-full mx-auto space-y-6">
                {/* Product Options */}
                {options.length > 0 ? (
                  <div className="space-y-6">
                    {/* Step Indicator */}
                    {(requiredOptions.length > 0 || optionalOptions.length > 0) && (
                      <div className="flex items-center justify-center gap-2 pb-4">
                        {requiredOptions.length > 0 && (
                          <div className={`px-4 py-2 rounded-full text-sm font-medium ${
                            currentStep === 'required' ? 'bg-ocean-primary text-white' : 'bg-neutral-200 text-neutral-600'
                          }`}>
                            Required
                          </div>
                        )}
                        {optionalOptions.length > 0 && (
                          <div className={`px-4 py-2 rounded-full text-sm font-medium ${
                            currentStep === 'optional' ? 'bg-ocean-primary text-white' : 'bg-neutral-200 text-neutral-600'
                          }`}>
                            Optional
                          </div>
                        )}
                        <div className={`px-4 py-2 rounded-full text-sm font-medium ${
                          currentStep === 'done' ? 'bg-ocean-primary text-white' : 'bg-neutral-200 text-neutral-600'
                        }`}>
                          Review
                        </div>
                      </div>
                    )}

                    {/* Required Options Step */}
                    {currentStep === 'required' && requiredOptions.length > 0 && (
                      <div className="space-y-6">
                        <div className="text-center">
                          <h2 className="text-2xl font-bold text-neutral-900 mb-2">
                            Required Selections
                          </h2>
                          <p className="text-sm text-neutral-600">
                            Please select all required options to continue
                          </p>
                        </div>
                        
                        {requiredOptions.map(option => {
                          const values = optionValues.filter(v => v.option_id === option.id);
                          return (
                            <div key={option.id} className="space-y-3">
                              <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-neutral-900">
                                  {option.name_th || option.name}
                                  <span className="text-red-500 ml-1">*</span>
                                </h3>
                                {option.base_price > 0 && (
                                  <span className="text-sm font-medium text-teal-600">
                                    +฿{option.base_price.toFixed(2)}
                                  </span>
                                )}
                              </div>

                              <div className="space-y-2">
                                {values.map(value => (
                                  <button
                                    key={value.id}
                                    type="button"
                                    onClick={() => handleOptionChange(option.id, value.id, true)}
                                    className={`
                                      w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all
                                      ${selectedOptions[option.id] === value.id
                                        ? 'border-ocean-primary bg-ocean-primary/10 shadow-md'
                                        : 'border-neutral-200 hover:border-ocean-primary/50 bg-white hover:shadow-sm'
                                      }
                                    `}
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                                        selectedOptions[option.id] === value.id
                                          ? 'border-ocean-primary bg-ocean-primary'
                                          : 'border-neutral-300'
                                      }`}>
                                        {selectedOptions[option.id] === value.id && (
                                          <div className="w-2 h-2 bg-white rounded-full" />
                                        )}
                                      </div>
                                      <span className="font-medium text-neutral-900">
                                        {value.label_th || value.label}
                                      </span>
                                    </div>
                                    {value.price_delta !== 0 && (
                                      <span className={`text-sm font-semibold ${value.price_delta > 0 ? 'text-teal-600' : 'text-red-600'}`}>
                                        {value.price_delta > 0 ? '+' : ''}฿{value.price_delta.toFixed(2)}
                                      </span>
                                    )}
                                  </button>
                                ))}
                              </div>

                              {selectedOptions[option.id] && (
                                <div className="text-sm text-teal-700 bg-teal-50 border border-teal-100 rounded-lg px-3 py-2">
                                  Selected: {
                                    (() => {
                                      const selectedId = selectedOptions[option.id] as string;
                                      const selectedValue = values.find(v => v.id === selectedId);
                                      return selectedValue ? (selectedValue.label_th || selectedValue.label) : '—';
                                    })()
                                  }
                                </div>
                              )}
                            </div>
                          );
                        })}

                        <div className="space-y-3">
                          {calculatedPrice !== price && (
                            <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 text-center">
                              <div className="text-sm text-teal-700 mb-1">Current Total</div>
                              <div className="text-2xl font-bold text-teal-600">฿{calculatedPrice.toFixed(2)}</div>
                              <div className="text-xs text-teal-600">Base ฿{price} + Options ฿{(calculatedPrice - price).toFixed(2)}</div>
                            </div>
                          )}
                          <button
                            onClick={handleNextStep}
                            disabled={!canProceedFromRequired()}
                            className="btn-primary w-full py-4 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {optionalOptions.length > 0 ? 'Continue to Optional' : 'Review Order'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Optional Options Step */}
                    {currentStep === 'optional' && optionalOptions.length > 0 && (
                      <div className="space-y-6">
                        <div className="text-center">
                          <h2 className="text-2xl font-bold text-neutral-900 mb-2">
                            Optional Add-ons
                          </h2>
                          <p className="text-sm text-neutral-600">
                            Customize your order (optional)
                          </p>
                        </div>
                        
                        {optionalOptions.map(option => {
                          const values = optionValues.filter(v => v.option_id === option.id);
                          const selectedValues = (selectedOptions[option.id] as string[]) || [];
                          return (
                            <div key={option.id} className="space-y-3">
                              <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-neutral-900">
                                  {option.name_th || option.name}
                                </h3>
                                {option.base_price > 0 && (
                                  <span className="text-sm font-medium text-teal-600">
                                    +฿{option.base_price.toFixed(2)}
                                  </span>
                                )}
                              </div>

                              <div className="space-y-2">
                                {values.map(value => (
                                  <button
                                    key={value.id}
                                    type="button"
                                    onClick={() => handleOptionChange(option.id, value.id, false)}
                                    className={`
                                      w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all
                                      ${selectedValues.includes(value.id)
                                        ? 'border-ocean-primary bg-ocean-primary/10 shadow-md'
                                        : 'border-neutral-200 hover:border-ocean-primary/50 bg-white hover:shadow-sm'
                                      }
                                    `}
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className={`w-5 h-5 border-2 rounded flex items-center justify-center ${
                                        selectedValues.includes(value.id)
                                          ? 'border-ocean-primary bg-ocean-primary'
                                          : 'border-neutral-300'
                                      }`}>
                                        {selectedValues.includes(value.id) && (
                                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                          </svg>
                                        )}
                                      </div>
                                      <span className="font-medium text-neutral-900">
                                        {value.label_th || value.label}
                                      </span>
                                    </div>
                                    {value.price_delta !== 0 && (
                                      <span className={`text-sm font-semibold ${value.price_delta > 0 ? 'text-teal-600' : 'text-red-600'}`}>
                                        {value.price_delta > 0 ? '+' : ''}฿{value.price_delta.toFixed(2)}
                                      </span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}

                        <div className="space-y-3">
                          {calculatedPrice !== price && (
                            <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 text-center">
                              <div className="text-sm text-teal-700 mb-1">Current Total</div>
                              <div className="text-2xl font-bold text-teal-600">฿{calculatedPrice.toFixed(2)}</div>
                              <div className="text-xs text-teal-600">Base ฿{price} + Options ฿{(calculatedPrice - price).toFixed(2)}</div>
                            </div>
                          )}
                          <div className="flex gap-3">
                            <button
                              onClick={handleBackStep}
                              className="btn-secondary flex-1 py-4"
                            >
                              Back
                            </button>
                            <button
                              onClick={handleNextStep}
                              className="btn-primary flex-1 py-4 text-lg"
                            >
                              Review Order
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Review & Add to Cart Step */}
                    {currentStep === 'done' && (
                      <div className="space-y-6">
                        <div className="text-center">
                          <h2 className="text-2xl font-bold text-neutral-900 mb-2">
                            Order Summary
                          </h2>
                          <p className="text-sm text-neutral-600">
                            Review your selections
                          </p>
                        </div>

                        {/* Selected Options Summary */}
                        <div className="space-y-3 bg-neutral-50 rounded-xl p-4">
                          {options.filter(opt => selectedOptions[opt.id]).map(option => {
                            const selectedValue = selectedOptions[option.id];
                            
                            if (option.is_required) {
                              // Single selection
                              const value = optionValues.find(v => v.id === selectedValue);
                              if (!value) return null;
                              return (
                                <div key={option.id} className="flex justify-between items-start">
                                  <div>
                                    <div className="font-medium text-neutral-900">
                                      {option.name_th || option.name}
                                    </div>
                                    <div className="text-sm text-neutral-600">
                                      {value.label_th || value.label}
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    {option.base_price > 0 && (
                                      <div className="text-xs text-teal-600">+฿{option.base_price.toFixed(2)}</div>
                                    )}
                                    {value.price_delta !== 0 && (
                                      <div className={`text-sm font-semibold ${
                                        value.price_delta > 0 ? 'text-teal-600' : 'text-red-600'
                                      }`}>
                                        {value.price_delta > 0 ? '+' : ''}฿{value.price_delta.toFixed(2)}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            } else {
                              // Multiple selection
                              const valueIds = Array.isArray(selectedValue) ? selectedValue : [];
                              const selectedValues = optionValues.filter(v => valueIds.includes(v.id));
                              if (selectedValues.length === 0) return null;
                              
                              return (
                                <div key={option.id} className="border-t border-neutral-200 pt-3 first:border-t-0 first:pt-0">
                                  <div className="font-medium text-neutral-900 mb-2">
                                    {option.name_th || option.name}
                                  </div>
                                  <div className="space-y-2">
                                    {selectedValues.map(value => (
                                      <div key={value.id} className="flex justify-between items-start text-sm ml-2">
                                        <div className="text-neutral-600">
                                          {value.label_th || value.label}
                                        </div>
                                        <div className="text-right">
                                          {option.base_price > 0 && (
                                            <div className="text-xs text-teal-600">+฿{option.base_price.toFixed(2)}</div>
                                          )}
                                          {value.price_delta !== 0 && (
                                            <div className={`font-semibold ${
                                              value.price_delta > 0 ? 'text-teal-600' : 'text-red-600'
                                            }`}>
                                              {value.price_delta > 0 ? '+' : ''}฿{value.price_delta.toFixed(2)}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            }
                          })}
                        </div>

                        {/* Total Price Summary */}
                        <div className="bg-gradient-to-r from-teal-50 to-ocean-foam border-2 border-teal-500 rounded-2xl p-6">
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-sm font-semibold text-neutral-700">Base Price</span>
                            <span className="text-lg text-neutral-700">฿{price}</span>
                          </div>
                          {calculatedPrice !== price && (
                            <div className="flex items-center justify-between mb-3 pb-3 border-b border-teal-200">
                              <span className="text-sm font-semibold text-teal-700">Add-ons</span>
                              <span className="text-lg text-teal-600">+฿{(calculatedPrice - price).toFixed(2)}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold text-neutral-900">Total</span>
                            <span className="text-3xl font-bold text-ocean-primary">฿{calculatedPrice.toFixed(2)}</span>
                          </div>
                        </div>

                        <div className="flex gap-3">
                          <button
                            onClick={handleBackStep}
                            className="btn-secondary flex-1 py-4"
                          >
                            Back
                          </button>
                          <button
                            onClick={handleAddToCart}
                            className="btn-primary flex-1 py-4 text-lg flex items-center justify-center gap-2"
                          >
                            <IconShoppingCart size={20} />
                            Add to Cart - ฿{calculatedPrice.toFixed(2)}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center space-y-6">
                    <div className="text-6xl mb-6">🛒</div>
                    <h2 className="text-2xl font-bold text-neutral-900 mb-4">
                      Add to your order
                    </h2>
                    <button
                      onClick={handleAddToCart}
                      className="btn-primary w-full py-4 text-lg flex items-center justify-center gap-2"
                    >
                      <IconShoppingCart size={20} />
                      Add to Cart - ฿{calculatedPrice.toFixed(2)}
                    </button>
                    <button
                      onClick={() => router.back()}
                      className="btn-secondary w-full py-3"
                    >
                      Back to Menu
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
