///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-08
///-----------------------------------------------------------------
"use client";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { IconX, IconPlus, IconTrash, IconEdit, IconGripVertical } from "@tabler/icons-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface ProductOption {
  id: string;
  product_id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  is_required: boolean;
  sort_order: number;
}

interface OptionValue {
  id: string;
  option_id: string;
  label: string;
  label_th: string | null;
  price_delta: number;
  sort_order: number;
}

interface Props {
  productId: string;
  productName: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

export function ProductOptionsModal({ productId, productName, isOpen, onClose }: Props) {
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [optionValues, setOptionValues] = useState<OptionValue[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingOption, setEditingOption] = useState<ProductOption | null>(null);
  const [editingValueId, setEditingValueId] = useState<string | null>(null);
  const [newOptionForm, setNewOptionForm] = useState({
    name: "",
    name_th: "",
    description: "",
    is_required: false,
  });
  const [newValueForm, setNewValueForm] = useState({
    label: "",
    label_th: "",
    price_delta: "0",
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const requiredOptions = options.filter(o => o.is_required);
  const optionalOptions = options.filter(o => !o.is_required);

  const loadOptions = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch(`/api/admin/catalog/options?productId=${productId}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to load options");

      setOptions(payload.options || []);
      setOptionValues(payload.values || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load options");
    }

    setLoading(false);
  }, [productId]);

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

    setSaving(true);

    try {
      const maxSort = Math.max(...options.map((o) => o.sort_order), 0);
      const response = await fetch("/api/admin/catalog/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: productId,
          name: newOptionForm.name,
          name_th: newOptionForm.name_th || null,
          description: newOptionForm.description || null,
          is_required: newOptionForm.is_required,
          sort_order: maxSort + 1,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to add option");

      toast.success("Option added!");
      setNewOptionForm({
        name: "",
        name_th: "",
        description: "",
        is_required: false,
      });
      setEditingOption(null);
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to add option");
    }

    setSaving(false);
  };

  const handleAddValue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOption || !newValueForm.label.trim()) {
      toast.error("Option value label is required");
      return;
    }

    setSaving(true);

    try {
      if (editingValueId) {
        const response = await fetch(`/api/admin/catalog/options/values/${editingValueId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: newValueForm.label,
            label_th: newValueForm.label_th || null,
            price_delta: parseFloat(newValueForm.price_delta) || 0,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to update value");
        toast.success("Value updated!");
      } else {
        const maxSort = Math.max(
          ...optionValues.filter((v) => v.option_id === editingOption.id).map((v) => v.sort_order),
          0
        );

        const response = await fetch("/api/admin/catalog/options/values", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            option_id: editingOption.id,
            label: newValueForm.label,
            label_th: newValueForm.label_th || null,
            price_delta: parseFloat(newValueForm.price_delta) || 0,
            sort_order: maxSort + 1,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to add value");
        toast.success("Value added!");
      }

      setNewValueForm({
        label: "",
        label_th: "",
        price_delta: "0",
      });
      setEditingValueId(null);
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error(editingValueId ? "Failed to update value" : "Failed to add value");
    }

    setSaving(false);
  };

  const handleDeleteOption = async (optionId: string) => {
    if (!confirm("Delete this option? All values will be removed.")) return;
    try {
      const response = await fetch(`/api/admin/catalog/options/${optionId}`, { method: "DELETE" });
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

  const handleDeleteValue = async (valueId: string) => {
    if (!confirm("Delete this value?")) return;
    try {
      const response = await fetch(`/api/admin/catalog/options/values/${valueId}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete value");

      toast.success("Value deleted!");
      await loadOptions();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete value");
    }
  };

  const handleDragEndOptions = async (event: DragEndEvent, isRequired: boolean) => {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const itemsList = isRequired ? requiredOptions : optionalOptions;
    const oldIndex = itemsList.findIndex(item => item.id === active.id);
    const newIndex = itemsList.findIndex(item => item.id === over.id);

    const reordered = arrayMove(itemsList, oldIndex, newIndex);
    
    // Update the full options list
    const updatedOptions = isRequired
      ? [...reordered, ...optionalOptions]
      : [...requiredOptions, ...reordered];
    
    setOptions(updatedOptions);

    // Update sort_order in database
    try {
      const response = await fetch("/api/admin/catalog/options/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order: reordered.map((opt, idx) => ({ id: opt.id, sort_order: idx })),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update order");
      toast.success('Order updated');
    } catch (err) {
      console.error(err);
      toast.error('Failed to update order');
      await loadOptions(); // Reload on error
    }
  };

  const handleDragEndValues = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id || !editingOption) return;

    const valuesList = currentOptionValues;
    const oldIndex = valuesList.findIndex(item => item.id === active.id);
    const newIndex = valuesList.findIndex(item => item.id === over.id);

    const reordered = arrayMove(valuesList, oldIndex, newIndex);
    
    // Update local state
    const updatedValues = optionValues.map(v => {
      const newValue = reordered.find(r => r.id === v.id);
      return newValue ? newValue : v;
    });
    setOptionValues(updatedValues);

    // Update sort_order in database
    try {
      const response = await fetch("/api/admin/catalog/options/values/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order: reordered.map((val, idx) => ({ id: val.id, sort_order: idx })),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update order");
      toast.success('Order updated');
    } catch (err) {
      console.error(err);
      toast.error('Failed to update order');
      await loadOptions(); // Reload on error
    }
  };

  if (!isOpen) return null;

  const currentOptionValues = editingOption
    ? optionValues.filter((v) => v.option_id === editingOption.id)
    : [];

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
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
              {/* Required Options Section */}
              {requiredOptions.length > 0 && (
                <div className="mb-8">
                  <div className="flex items-center gap-2 mb-4">
                    <h3 className="text-lg font-bold text-neutral-900">Required Options</h3>
                    <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full font-semibold">
                      {requiredOptions.length}
                    </span>
                  </div>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(e) => handleDragEndOptions(e, true)}
                  >
                    <SortableContext
                      items={requiredOptions.map(o => o.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-3">
                        {requiredOptions.map((option) => (
                          <SortableOptionItem
                            key={option.id}
                            option={option}
                            valueCount={optionValues.filter((v) => v.option_id === option.id).length}
                            onEdit={() => {
                              setEditingOption(option);
                              setEditingValueId(null);
                              setNewValueForm({ label: "", label_th: "", price_delta: "0" });
                            }}
                            onDelete={() => handleDeleteOption(option.id)}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                </div>
              )}

              {/* Optional Options Section */}
              {optionalOptions.length > 0 && (
                <div className="mb-8">
                  <div className="flex items-center gap-2 mb-4">
                    <h3 className="text-lg font-bold text-neutral-900">Optional Add-ons</h3>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-semibold">
                      {optionalOptions.length}
                    </span>
                  </div>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(e) => handleDragEndOptions(e, false)}
                  >
                    <SortableContext
                      items={optionalOptions.map(o => o.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-3">
                        {optionalOptions.map((option) => (
                          <SortableOptionItem
                            key={option.id}
                            option={option}
                            valueCount={optionValues.filter((v) => v.option_id === option.id).length}
                            onEdit={() => {
                              setEditingOption(option);
                              setEditingValueId(null);
                              setNewValueForm({ label: "", label_th: "", price_delta: "0" });
                            }}
                            onDelete={() => handleDeleteOption(option.id)}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                </div>
              )}

              {options.length === 0 && (
                <p className="text-neutral-500 text-sm mb-8 text-center py-8">
                  No options yet. Create one below to get started.
                </p>
              )}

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
                  <textarea
                    placeholder="Description (optional)"
                    value={newOptionForm.description}
                    onChange={(e) => setNewOptionForm({ ...newOptionForm, description: e.target.value })}
                    className="input w-full"
                    rows={2}
                  />
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={newOptionForm.is_required}
                      onChange={(e) => setNewOptionForm({ ...newOptionForm, is_required: e.target.checked })}
                    />
                    <span className="text-sm font-medium">This option is required</span>
                  </label>
                  <button type="submit" disabled={saving} className="btn-primary w-full">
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
                  <h3 className="text-lg font-bold text-neutral-900">{editingOption.name}</h3>
                  {editingOption.name_th && <p className="text-sm text-neutral-600">{editingOption.name_th}</p>}
                </div>
                <button
                  onClick={() => {
                    setEditingOption(null);
                    setEditingValueId(null);
                    setNewValueForm({ label: "", label_th: "", price_delta: "0" });
                  }}
                  className="btn-secondary py-2 px-4 text-sm"
                >
                  ← Back
                </button>
              </div>

              {/* Values List with Drag & Drop */}
              <div className="mb-8">
                <h4 className="text-base font-semibold text-neutral-900 mb-4">
                  Option Values <span className="text-sm text-neutral-500 font-normal">(Drag to reorder)</span>
                </h4>
                {currentOptionValues.length === 0 ? (
                  <p className="text-neutral-500 text-sm">No values yet. Add one below.</p>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEndValues}
                  >
                    <SortableContext
                      items={currentOptionValues.map(v => v.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-3 mb-6">
                        {currentOptionValues.map((value) => (
                          <SortableValueItem
                            key={value.id}
                            value={value}
                            onEdit={() => {
                              setEditingValueId(value.id);
                              setNewValueForm({
                                label: value.label,
                                label_th: value.label_th || "",
                                price_delta: value.price_delta.toString(),
                              });
                            }}
                            onDelete={() => handleDeleteValue(value.id)}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                )}
              </div>

              {/* Add Value Form */}
              <div className="bg-ocean-foam/30 rounded-2xl p-6">
                <h4 className="text-base font-semibold text-neutral-900 mb-4">{editingValueId ? "Edit Value" : "Add Value"}</h4>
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
                  <div className="flex gap-3">
                    <button type="submit" disabled={saving} className="btn-primary flex-1">
                      <IconPlus size={18} />
                      {editingValueId ? "Save" : "Add Value"}
                    </button>
                    {editingValueId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingValueId(null);
                          setNewValueForm({ label: "", label_th: "", price_delta: "0" });
                        }}
                        className="btn-secondary flex-1"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Sortable Option Item Component
interface SortableOptionItemProps {
  option: ProductOption;
  valueCount: number;
  onEdit: () => void;
  onDelete: () => void;
}

function SortableOptionItem({ option, valueCount, onEdit, onDelete }: SortableOptionItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: option.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="ocean-card p-4 flex items-center gap-3"
    >
      <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
        <IconGripVertical size={20} className="text-neutral-400" />
      </div>
      <div className="flex-1">
        <h4 className="font-semibold text-neutral-900">{option.name}</h4>
        {option.name_th && <p className="text-sm text-neutral-600">{option.name_th}</p>}
        {option.description && (
          <p className="text-xs text-neutral-500 mt-1">{option.description}</p>
        )}
        <p className="text-xs text-neutral-500 mt-2">
          {option.is_required ? "✓ Required" : "○ Optional"} • {valueCount} values
        </p>
      </div>
      <div className="flex gap-2">
        <button onClick={onEdit} className="btn-primary py-2 px-4 text-sm">
          <IconEdit size={16} />
          Edit
        </button>
        <button onClick={onDelete} className="btn-ghost text-error py-2 px-4 text-sm">
          <IconTrash size={16} />
        </button>
      </div>
    </div>
  );
}

// Sortable Value Item Component
interface SortableValueItemProps {
  value: OptionValue;
  onEdit: () => void;
  onDelete: () => void;
}

function SortableValueItem({ value, onEdit, onDelete }: SortableValueItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: value.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="ocean-card p-4 flex items-center gap-3"
    >
      <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
        <IconGripVertical size={20} className="text-neutral-400" />
      </div>
      <div className="flex-1">
        <h5 className="font-semibold text-neutral-900">{value.label}</h5>
        {value.label_th && <p className="text-sm text-neutral-600">{value.label_th}</p>}
        {value.price_delta !== 0 && (
          <p className="text-sm font-semibold text-ocean-primary mt-1">
            {value.price_delta > 0 ? "+฿" : "฿"}
            {Math.abs(value.price_delta)}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <button onClick={onEdit} className="btn-secondary py-2 px-3 text-sm">
          <IconEdit size={16} />
          Edit
        </button>
        <button onClick={onDelete} className="btn-ghost text-error py-2 px-4 text-sm">
          <IconTrash size={16} />
        </button>
      </div>
    </div>
  );
}
