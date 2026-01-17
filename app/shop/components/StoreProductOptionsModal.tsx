///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-13
///-----------------------------------------------------------------
"use client";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { IconX, IconPlus, IconTrash } from "@tabler/icons-react";

interface MasterProductOption {
  id: string;
  master_product_id: string;
  name: string;
  name_th: string | null;
  is_required: boolean;
  sort_order: number;
}

interface MasterProductOptionValue {
  id: string;
  option_id: string;
  label: string;
  label_th: string | null;
  price_delta: number;
  sort_order: number;
}

interface StoreProductOption {
  id: string;
  store_product_id: string;
  master_option_id: string | null;
  name: string;
  name_th: string | null;
  is_required: boolean;
  allow_multiple: boolean;
  min_selections: number;
  max_selections: number | null;
  sort_order: number;
  is_active: boolean;
  is_visible: boolean;
  base_price?: number | null;
}

interface StoreProductOptionValue {
  id: string;
  option_id: string;
  master_value_id: string | null;
  label: string;
  label_th: string | null;
  price_delta: number;
  sort_order: number;
  is_available: boolean;
  is_visible: boolean;
  is_default: boolean;
}

interface Props {
  masterProductId: string;
  storeId: string;
  productName: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

export function StoreProductOptionsModal({
  masterProductId,
  storeId,
  productName,
  isOpen,
  onClose,
}: Props) {
  const [storeProductId, setStoreProductId] = useState<string | null>(null);
  const [masterOptions, setMasterOptions] = useState<MasterProductOption[]>([]);
  const [masterValues, setMasterValues] = useState<MasterProductOptionValue[]>([]);
  const [options, setOptions] = useState<StoreProductOption[]>([]);
  const [optionValues, setOptionValues] = useState<StoreProductOptionValue[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingOption, setEditingOption] = useState<StoreProductOption | null>(null);
  const [newOptionForm, setNewOptionForm] = useState({
    name: "",
    name_th: "",
    is_required: false,
  });
  const [newValueForm, setNewValueForm] = useState({
    label: "",
    label_th: "",
    price_delta: "0",
  });

  const loadOptions = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch(
        `/api/store/products/options?storeId=${storeId}&masterProductId=${masterProductId}`
      );
      const payload = await response.json();

      if (!response.ok) {
        toast.error(payload.error || "Failed to load options");
        setLoading(false);
        return;
      }

      setStoreProductId(payload.storeProductId);
      setMasterOptions(payload.masterOptions || []);
      setMasterValues(payload.masterValues || []);
      setOptions(payload.options || []);
      setOptionValues(payload.optionValues || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load options");
    }

    setLoading(false);
  }, [masterProductId, storeId]);

  useEffect(() => {
    if (isOpen) {
      loadOptions();
    }
  }, [isOpen, loadOptions]);

  const handleAddOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOptionForm.name.trim()) {
      toast.error("Option name is required");
      return;
    }

    if (!storeProductId) {
      toast.error("Store product not ready");
      return;
    }

    try {
      const response = await fetch("/api/store/products/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          storeProductId,
          name: newOptionForm.name,
          name_th: newOptionForm.name_th || null,
          is_required: newOptionForm.is_required,
        }),
      });
      const payload = await response.json();

      if (!response.ok) throw new Error(payload.error || "Failed to add option");

      toast.success("Option added!");
      setNewOptionForm({
        name: "",
        name_th: "",
        is_required: false,
      });
      setEditingOption(null);
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to add option");
    }
  };

  const handleAddValue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOption || !newValueForm.label.trim()) {
      toast.error("Option value label is required");
      return;
    }

    try {
      const response = await fetch("/api/store/products/options/values", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          optionId: editingOption.id,
          label: newValueForm.label,
          label_th: newValueForm.label_th || null,
          price_delta: parseFloat(newValueForm.price_delta) || 0,
          sort_order: optionValues.filter((v) => v.option_id === editingOption.id).length,
        }),
      });
      const payload = await response.json();

      if (!response.ok) throw new Error(payload.error || "Failed to add value");

      toast.success("Value added!");
      setNewValueForm({
        label: "",
        label_th: "",
        price_delta: "0",
      });
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to add value");
    }
  };

  const handleDeleteOption = async (optionId: string, masterOptionId: string | null) => {
    if (masterOptionId) {
      toast.error("Options from Menu Management cannot be deleted. Hide instead.");
      return;
    }

    if (!confirm("Delete this option? All values will be removed.")) return;

    try {
      const response = await fetch(`/api/store/products/options/${optionId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storeId }),
        }
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete option");

      toast.success("Option deleted!");
      setEditingOption(null);
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete option");
    }
  };

  const handleDeleteValue = async (valueId: string, masterValueId: string | null) => {
    if (masterValueId) {
      toast.error("Values from Menu Management cannot be deleted. Hide instead.");
      return;
    }

    if (!confirm("Delete this value?")) return;

    try {
      const response = await fetch(`/api/store/products/options/values/${valueId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storeId }),
        }
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete value");

      toast.success("Value deleted!");
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete value");
    }
  };

  const handleToggleOptionVisibility = async (optionId: string, visible: boolean) => {
    try {
      const response = await fetch(`/api/store/products/options/${optionId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storeId, update: { is_visible: visible } }),
        }
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update visibility");
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update visibility");
    }
  };

  const handleToggleValueVisibility = async (valueId: string, visible: boolean) => {
    try {
      const response = await fetch(`/api/store/products/options/values/${valueId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storeId, update: { is_visible: visible } }),
        }
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update value visibility");
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update value visibility");
    }
  };

  const handleResetOption = async (option: StoreProductOption) => {
    if (!option.master_option_id) return;
    try {
      const response = await fetch(`/api/store/products/options/${option.id}/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, masterOptionId: option.master_option_id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to reset option");

      toast.success("Option reset to Menu defaults");
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to reset option");
    }
  };

  const isInherited = (option: StoreProductOption) => Boolean(option.master_option_id);

  const isOptionModified = (option: StoreProductOption) => {
    if (!option.master_option_id) return false;
    const masterOpt = masterOptions.find((m) => m.id === option.master_option_id);
    if (!masterOpt) return false;

    const fieldsChanged =
      option.name !== masterOpt.name ||
      option.name_th !== masterOpt.name_th ||
      option.is_required !== masterOpt.is_required ||
      option.sort_order !== masterOpt.sort_order ||
      option.is_visible === false;

    const storeVals = optionValues.filter((v) => v.option_id === option.id);
    const masterVals = masterValues.filter((v) => v.option_id === masterOpt.id);

    if (storeVals.length !== masterVals.length) return true;

    const valueChanged = storeVals.some((sv) => {
      const mv = masterVals.find((m) => m.id === sv.master_value_id);
      if (!mv) return true;
      return (
        sv.label !== mv.label ||
        sv.label_th !== mv.label_th ||
        sv.price_delta !== mv.price_delta ||
        sv.sort_order !== mv.sort_order ||
        sv.is_visible === false
      );
    });

    return fieldsChanged || valueChanged;
  };

  // const getOutOfStockIngredients = (ingredientIds: string[] | null) => {
  //   return [];
  // };

  // const isValueDisabled = (value: MasterProductOptionValue): boolean => {
  //   return false;
  // };

  if (!isOpen) return null;

  const currentOptionValues = editingOption
    ? optionValues.filter((v) => v.option_id === editingOption.id)
    : [];

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-gradient-to-r from-ocean-primary to-wave-mint p-6 flex items-center justify-between z-10">
          <div>
            <h2 className="text-2xl font-bold text-white">Product Options</h2>
            <p className="text-white/80 text-sm">{productName}</p>
          </div>
          <button onClick={onClose} className="text-white hover:bg-white/20 p-2 rounded-lg transition">
            <IconX size={24} />
          </button>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="text-center py-8">
              <div className="loading-spinner mx-auto mb-4" />
            </div>
          ) : !editingOption ? (
            <>
              {/* Options List */}
              <div className="mb-8">
                <h3 className="text-lg font-bold text-neutral-900 mb-4">Options</h3>
                {options.length === 0 ? (
                  <p className="text-neutral-500 text-sm">No options yet. Create one to get started.</p>
                ) : (
                  <div className="space-y-3 mb-6">
                    {options.map((option) => {
                      const inherited = isInherited(option);
                      const modified = isOptionModified(option);
                      const valueCount = optionValues.filter((v) => v.option_id === option.id).length;

                      return (
                        <div key={option.id} className="ocean-card p-4 flex items-center justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-neutral-900">{option.name}</h4>
                              <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide ${inherited ? "bg-indigo-100 text-indigo-700" : "bg-emerald-100 text-emerald-700"}`}>
                                {inherited ? "From Menu" : "Store Custom"}
                              </span>
                              {modified && (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide bg-amber-100 text-amber-700">
                                  Modified
                                </span>
                              )}
                              {!option.is_visible && (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide bg-slate-200 text-slate-700">
                                  Hidden
                                </span>
                              )}
                            </div>
                            {option.name_th && <p className="text-sm text-neutral-600">{option.name_th}</p>}
                            <p className="text-xs text-neutral-500 mt-2">
                              {option.is_required ? "✓ Required" : "○ Optional"} • {valueCount} values
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap justify-end">
                            {inherited && modified && (
                              <button
                                onClick={() => handleResetOption(option)}
                                className="btn-ghost text-amber-700 border border-amber-200 text-sm px-3 py-2"
                              >
                                Reset
                              </button>
                            )}
                            <button
                              onClick={() => setEditingOption(option)}
                              className="btn-primary py-2 px-4 text-sm"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleToggleOptionVisibility(option.id, !option.is_visible)}
                              className={`py-2 px-3 rounded-full text-sm font-semibold border ${option.is_visible ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-slate-100 text-slate-600 border-slate-200"}`}
                            >
                              {option.is_visible ? "Hide" : "Show"}
                            </button>
                            <button
                              onClick={() => handleDeleteOption(option.id, option.master_option_id)}
                              disabled={inherited}
                              className={`btn-ghost text-error py-2 px-4 text-sm ${inherited ? "opacity-40 cursor-not-allowed" : ""}`}
                              title={inherited ? "Menu options cannot be deleted" : "Delete option"}
                            >
                              <IconTrash size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add New Option Form */}
              <div className="bg-ocean-foam/30 rounded-2xl p-6">
                <h3 className="text-lg font-bold text-neutral-900 mb-4">Add New Option</h3>
                <form onSubmit={handleAddOption} className="space-y-4">
                  <input
                    type="text"
                    placeholder="Option name (e.g., Size, Sweetness)"
                    value={newOptionForm.name}
                    onChange={(e) => setNewOptionForm({ ...newOptionForm, name: e.target.value })}
                    className="input w-full"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Thai name (ชื่อเป็นไทย)"
                    value={newOptionForm.name_th}
                    onChange={(e) => setNewOptionForm({ ...newOptionForm, name_th: e.target.value })}
                    className="input w-full"
                  />
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={newOptionForm.is_required}
                      onChange={(e) => setNewOptionForm({ ...newOptionForm, is_required: e.target.checked })}
                    />
                    <span className="text-sm font-medium">This option is required</span>
                  </label>
                  <button type="submit" className="btn-primary w-full">
                    <IconPlus size={18} />
                    Add Option
                  </button>
                </form>
              </div>
            </>
          ) : (
            <>
              {/* Edit Option - Values */}
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-neutral-900">{editingOption.name}</h3>
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide ${isInherited(editingOption) ? "bg-indigo-100 text-indigo-700" : "bg-emerald-100 text-emerald-700"}`}>
                      {isInherited(editingOption) ? "From Menu" : "Store Custom"}
                    </span>
                    {isOptionModified(editingOption) && (
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide bg-amber-100 text-amber-700">
                        Modified
                      </span>
                    )}
                    {!editingOption.is_visible && (
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide bg-slate-200 text-slate-700">
                        Hidden
                      </span>
                    )}
                  </div>
                  {editingOption.name_th && <p className="text-sm text-neutral-600">{editingOption.name_th}</p>}
                </div>
                <div className="flex gap-2">
                  {isInherited(editingOption) && isOptionModified(editingOption) && (
                    <button
                      onClick={() => handleResetOption(editingOption)}
                      className="btn-ghost text-amber-700 border border-amber-200 text-sm px-3 py-2"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    onClick={() => setEditingOption(null)}
                    className="btn-secondary py-2 px-4 text-sm"
                  >
                    ← Back
                  </button>
                </div>
              </div>

              {/* Values List */}
              <div className="mb-8">
                <h4 className="text-base font-semibold text-neutral-900 mb-4">Option Values</h4>
                {currentOptionValues.length === 0 ? (
                  <p className="text-neutral-500 text-sm">No values yet. Add one below.</p>
                ) : (
                  <div className="space-y-3 mb-6">
                    {currentOptionValues.map((value) => {
                      const isMasterValue = Boolean(value.master_value_id);
                      return (
                        <div key={value.id} className="ocean-card p-4 flex items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h5 className="font-semibold text-neutral-900">{value.label}</h5>
                              <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide ${isMasterValue ? "bg-indigo-100 text-indigo-700" : "bg-emerald-100 text-emerald-700"}`}>
                                {isMasterValue ? "From Menu" : "Store Custom"}
                              </span>
                              {!value.is_visible && (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wide bg-slate-200 text-slate-700">
                                  Hidden
                                </span>
                              )}
                            </div>
                            {value.label_th && <p className="text-sm text-neutral-600">{value.label_th}</p>}
                            {value.price_delta !== 0 && (
                              <p className="text-sm font-semibold text-ocean-primary mt-1">
                                {value.price_delta > 0 ? "+฿" : "฿"}
                                {Math.abs(value.price_delta)}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleToggleValueVisibility(value.id, !value.is_visible)}
                              className={`py-2 px-3 rounded-full text-sm font-semibold border ${value.is_visible ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-slate-100 text-slate-600 border-slate-200"}`}
                            >
                              {value.is_visible ? "Hide" : "Show"}
                            </button>
                            <button
                              onClick={() => handleDeleteValue(value.id, value.master_value_id)}
                              disabled={isMasterValue}
                              className={`btn-ghost text-error py-2 px-4 text-sm ${isMasterValue ? "opacity-40 cursor-not-allowed" : ""}`}
                              title={isMasterValue ? "Menu values cannot be deleted" : "Delete value"}
                            >
                              <IconTrash size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add Value Form */}
              <div className="bg-ocean-foam/30 rounded-2xl p-6">
                <h4 className="text-base font-semibold text-neutral-900 mb-4">Add Value</h4>
                <form onSubmit={handleAddValue} className="space-y-4">
                  <input
                    type="text"
                    placeholder="Value label (e.g., Small, Medium, Large)"
                    value={newValueForm.label}
                    onChange={(e) => setNewValueForm({ ...newValueForm, label: e.target.value })}
                    className="input w-full"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Thai label (ชื่อเป็นไทย)"
                    value={newValueForm.label_th}
                    onChange={(e) => setNewValueForm({ ...newValueForm, label_th: e.target.value })}
                    className="input w-full"
                  />
                  <input
                    type="number"
                    placeholder="Price delta (0)"
                    value={newValueForm.price_delta}
                    onChange={(e) => setNewValueForm({ ...newValueForm, price_delta: e.target.value })}
                    className="input w-full"
                    step="0.01"
                  />

                  <button type="submit" className="btn-primary w-full">
                    <IconPlus size={18} />
                    Add Value
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
