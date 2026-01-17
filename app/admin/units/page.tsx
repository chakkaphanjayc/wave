"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-26
///-----------------------------------------------------------------
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";

interface UnitType {
  id: string;
  name: string;
  name_th: string | null;
  is_active: boolean;
}

interface MeasurementUnit {
  id: string;
  unit_type_id: string;
  code: string;
  name: string;
  name_th: string | null;
  abbreviation: string;
  is_base_unit: boolean;
  is_active: boolean;
  sort_order: number;
}

interface UnitConversion {
  id: string;
  from_unit_id: string;
  to_unit_id: string;
  conversion_factor: number;
}

type TabType = "units" | "conversions";

export default function AdminUnitsPage() {
  const [unitTypes, setUnitTypes] = useState<UnitType[]>([]);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [conversions, setConversions] = useState<UnitConversion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("units");

  // Modal states
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [showConversionModal, setShowConversionModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<MeasurementUnit | null>(null);
  const [editingConversion, setEditingConversion] = useState<UnitConversion | null>(null);

  // Form states
  const [unitForm, setUnitForm] = useState({
    unit_type_id: "",
    code: "",
    name: "",
    name_th: "",
    abbreviation: "",
    is_base_unit: false,
  });

  const [conversionForm, setConversionForm] = useState({
    from_unit_id: "",
    to_unit_id: "",
    conversion_factor: "1",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/admin/units");
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to load data");

      setUnitTypes(payload.unitTypes || []);
      setUnits(payload.units || []);
      setConversions(payload.conversions || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load data");
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Unit handlers
  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitForm.code.trim() || !unitForm.name.trim() || !unitForm.unit_type_id) {
      toast.error("Code, name, and type are required");
      return;
    }

    setSaving(true);

    try {
      const unitData = {
        unit_type_id: unitForm.unit_type_id,
        code: unitForm.code.toLowerCase(),
        name: unitForm.name,
        name_th: unitForm.name_th || null,
        abbreviation: unitForm.abbreviation || unitForm.code,
        is_base_unit: unitForm.is_base_unit,
        is_active: true,
      };

      if (editingUnit) {
        const response = await fetch("/api/admin/units/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "unit.update",
            id: editingUnit.id,
            data: unitData,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to update unit");
        toast.success("Unit updated!");
      } else {
        const response = await fetch("/api/admin/units/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "unit.create",
            data: unitData,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to create unit");
        toast.success("Unit created!");
      }

      closeUnitModal();
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }

    setSaving(false);
  };

  const handleDeleteUnit = async (id: string) => {
    if (!confirm("Delete this unit? This may affect inventory items using it.")) return;
    try {
      const response = await fetch("/api/admin/units/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "unit.delete",
          id,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete unit");
      toast.success("Unit deleted!");
      fetchData();
    } catch {
      toast.error("Failed to delete");
    }
  };

  const toggleUnitActive = async (unit: MeasurementUnit) => {
    try {
      const response = await fetch("/api/admin/units/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "unit.toggle",
          id: unit.id,
          is_active: !unit.is_active,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update unit status");
      toast.success(`Unit ${unit.is_active ? "deactivated" : "activated"}`);
      fetchData();
    } catch {
      toast.error("Failed to update");
    }
  };

  // Conversion handlers
  const handleSaveConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conversionForm.from_unit_id || !conversionForm.to_unit_id) {
      toast.error("Both units are required");
      return;
    }

    if (conversionForm.from_unit_id === conversionForm.to_unit_id) {
      toast.error("Cannot convert unit to itself");
      return;
    }

    const factor = parseFloat(conversionForm.conversion_factor);
    if (isNaN(factor) || factor <= 0) {
      toast.error("Conversion factor must be a positive number");
      return;
    }

    setSaving(true);

    try {
      const convData = {
        from_unit_id: conversionForm.from_unit_id,
        to_unit_id: conversionForm.to_unit_id,
        conversion_factor: factor,
      };

      if (editingConversion) {
        const response = await fetch("/api/admin/units/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "conversion.update",
            id: editingConversion.id,
            data: convData,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to update conversion");
        toast.success("Conversion updated!");
      } else {
        const response = await fetch("/api/admin/units/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "conversion.create",
            data: convData,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to create conversion");
        toast.success("Conversion created!");
      }

      closeConversionModal();
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }

    setSaving(false);
  };

  const handleDeleteConversion = async (id: string) => {
    if (!confirm("Delete this conversion?")) return;
    try {
      const response = await fetch("/api/admin/units/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "conversion.delete",
          id,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete conversion");
      toast.success("Conversion deleted!");
      fetchData();
    } catch {
      toast.error("Failed to delete");
    }
  };

  // Modal helpers
  const openUnitModal = (unit?: MeasurementUnit) => {
    if (unit) {
      setEditingUnit(unit);
      setUnitForm({
        unit_type_id: unit.unit_type_id,
        code: unit.code,
        name: unit.name,
        name_th: unit.name_th || "",
        abbreviation: unit.abbreviation,
        is_base_unit: unit.is_base_unit,
      });
    } else {
      setEditingUnit(null);
      setUnitForm({
        unit_type_id: unitTypes[0]?.id || "",
        code: "",
        name: "",
        name_th: "",
        abbreviation: "",
        is_base_unit: false,
      });
    }
    setShowUnitModal(true);
  };

  const closeUnitModal = () => {
    setShowUnitModal(false);
    setEditingUnit(null);
    setUnitForm({
      unit_type_id: "",
      code: "",
      name: "",
      name_th: "",
      abbreviation: "",
      is_base_unit: false,
    });
  };

  const openConversionModal = (conv?: UnitConversion) => {
    if (conv) {
      setEditingConversion(conv);
      setConversionForm({
        from_unit_id: conv.from_unit_id,
        to_unit_id: conv.to_unit_id,
        conversion_factor: conv.conversion_factor.toString(),
      });
    } else {
      setEditingConversion(null);
      setConversionForm({
        from_unit_id: "",
        to_unit_id: "",
        conversion_factor: "1",
      });
    }
    setShowConversionModal(true);
  };

  const closeConversionModal = () => {
    setShowConversionModal(false);
    setEditingConversion(null);
    setConversionForm({
      from_unit_id: "",
      to_unit_id: "",
      conversion_factor: "1",
    });
  };

  // Helper functions
  const getUnitById = (id: string) => units.find((u) => u.id === id);
  const getUnitTypeById = (id: string) => unitTypes.find((t) => t.id === id);

  const groupedUnits = unitTypes.map((type) => ({
    type,
    units: units.filter((u) => u.unit_type_id === type.id),
  }));

  if (loading) {
    return (
      <main className="p-6 max-w-7xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-12 bg-white/20 rounded-xl w-64 mb-6"></div>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-white/10 rounded-2xl border border-white/20"></div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="p-6 max-w-7xl mx-auto">
      <div className="space-y-6">
        {/* Header */}
        <header className="glass-card bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-6 sm:p-8 shadow-xl mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-text-primary drop-shadow-sm">
              📏 Unit Management
            </h1>
            <p className="text-text-secondary text-sm sm:text-base mt-2">
              Manage measurement units and conversions
            </p>
          </div>
          {activeTab === "units" && (
            <button
              onClick={() => openUnitModal()}
              className="px-6 py-3 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:scale-105 hover:shadow-lg transition-all font-semibold shadow-md flex items-center gap-2"
            >
              <span>✨ Add Unit</span>
            </button>
          )}
          {activeTab === "conversions" && (
            <button
              onClick={() => openConversionModal()}
              className="px-6 py-3 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:scale-105 hover:shadow-lg transition-all font-semibold shadow-md flex items-center gap-2"
            >
              <span>🔄 Add Conversion</span>
            </button>
          )}
        </header>

        {/* Tabs */}
        <div className="glass-card p-2 rounded-xl bg-white/60 border border-white/40 flex overflow-x-auto gap-2 mb-6">
          {[
            { id: "units" as TabType, label: "Measurement Units", icon: "📏" },
            { id: "conversions" as TabType, label: "Unit Conversions", icon: "🔄" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-3 px-6 rounded-lg font-medium text-center transition-all flex items-center justify-center gap-2 ${activeTab === tab.id
                  ? "bg-ocean-primary text-white shadow-lg shadow-ocean-primary/30"
                  : "text-text-secondary hover:bg-white/50 hover:text-ocean-primary"
                }`}
            >
              <span className="text-lg">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Units Tab */}
        {activeTab === "units" && (
          <div className="space-y-6">

            {groupedUnits.map(({ type, units: typeUnits }) => (
              <div key={type.id} className="glass-card bg-white/80 border border-white/50 rounded-2xl overflow-hidden shadow-lg">
                <div className="p-4 border-b border-white/40 bg-white/40 backdrop-blur-sm">
                  <h2 className="font-bold text-lg text-ocean-primary capitalize flex items-center gap-2">
                    📦 {type.name_th || type.name}
                  </h2>
                  <p className="text-xs text-text-secondary">{typeUnits.length} units defined</p>
                </div>
                <div className="divide-y divide-white/40">
                  {typeUnits.length === 0 ? (
                    <div className="p-8 text-center text-text-secondary bg-white/20">No units in this category yet.</div>
                  ) : (
                    typeUnits.map((unit) => (
                      <div
                        key={unit.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-white/60 transition-colors gap-4"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-gradient-to-br from-ocean-foam to-white rounded-xl flex items-center justify-center text-ocean-primary font-bold text-xl shadow-inner border border-white/50">
                            {unit.abbreviation}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-text-primary text-lg">{unit.name}</h3>
                              {unit.is_base_unit && (
                                <span className="px-2 py-0.5 bg-blue-500/10 text-blue-600 text-xs rounded-full border border-blue-200/50 font-medium">
                                  Base Unit
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-text-secondary font-medium">
                              <span className="font-mono bg-white/50 px-1 rounded text-xs mr-2 border border-white/30">{unit.code}</span>
                              {unit.name_th || "No Thai name"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <span
                            className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider ${unit.is_active
                                ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                                : "bg-rose-100 text-rose-700 border border-rose-200"
                              }`}
                          >
                            {unit.is_active ? "Active" : "Inactive"}
                          </span>
                          <div className="flex bg-white/50 rounded-lg p-1 border border-white/40">
                            <button
                              onClick={() => openUnitModal(unit)}
                              className="p-2 text-text-secondary hover:text-ocean-primary hover:bg-white rounded-md transition-all"
                              title="Edit"
                            >
                              ✏️
                            </button>
                            <button
                              onClick={() => toggleUnitActive(unit)}
                              className={`p-2 rounded-md transition-all ${unit.is_active
                                  ? "text-text-secondary hover:text-amber-600 hover:bg-amber-50"
                                  : "text-text-secondary hover:text-emerald-600 hover:bg-emerald-50"
                                }`}
                              title={unit.is_active ? "Disable" : "Enable"}
                            >
                              {unit.is_active ? "⏸️" : "▶️"}
                            </button>
                            <button
                              onClick={() => handleDeleteUnit(unit.id)}
                              className="p-2 text-text-secondary hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
                              title="Delete"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Conversions Tab */}
        {activeTab === "conversions" && (
          <div className="glass-card bg-white/80 border border-white/50 rounded-2xl overflow-hidden shadow-lg">

            {/* Mobile cards */}
            <div className="sm:hidden p-4 space-y-3">
              {conversions.length === 0 ? (
                <div className="px-4 py-8 text-center text-gray-500">
                  No conversions yet. Click &quot;Add Conversion&quot; to create one.
                </div>
              ) : (
                conversions.map((conv) => {
                  const fromUnit = getUnitById(conv.from_unit_id);
                  const toUnit = getUnitById(conv.to_unit_id);
                  return (
                    <div key={conv.id} className="rounded-xl border border-white/50 bg-white/90 p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-text-primary">
                            {fromUnit?.name || "Unknown"}
                          </div>
                          <div className="text-xs text-text-secondary">{fromUnit?.abbreviation}</div>
                        </div>
                        <div className="font-mono text-sm font-bold text-ocean-primary bg-ocean-foam/30 px-3 py-1 rounded-lg">
                          × {conv.conversion_factor}
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-text-primary">
                            {toUnit?.name || "Unknown"}
                          </div>
                          <div className="text-xs text-text-secondary">{toUnit?.abbreviation}</div>
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-text-secondary">
                        1 <span className="font-semibold">{fromUnit?.abbreviation}</span> = <span className="font-semibold">{conv.conversion_factor}</span> {toUnit?.abbreviation}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <button
                          onClick={() => openConversionModal(conv)}
                          className="px-3 py-2 rounded-lg bg-white text-text-secondary hover:text-ocean-primary border border-white/60 text-xs font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteConversion(conv.id)}
                          className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-100 text-rose-500 text-xs font-semibold"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop table */}
            <div className="overflow-x-auto hidden sm:block">
              <table className="w-full">
                <thead className="bg-white/50 border-b border-white/40">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-bold text-text-primary uppercase tracking-wider">
                      From Unit
                    </th>
                    <th className="px-6 py-4 text-center text-sm font-bold text-text-primary uppercase tracking-wider">
                      Factor
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-text-primary uppercase tracking-wider">
                      To Unit
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-text-primary uppercase tracking-wider">
                      Example
                    </th>
                    <th className="px-6 py-4 text-right text-sm font-bold text-text-primary uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/40">
                  {conversions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                        No conversions yet. Click &quot;Add Conversion&quot; to create one.
                      </td>
                    </tr>
                  ) : (
                    conversions.map((conv) => {
                      const fromUnit = getUnitById(conv.from_unit_id);
                      const toUnit = getUnitById(conv.to_unit_id);
                      return (
                        <tr key={conv.id} className="hover:bg-white/60 transition-colors">
                          <td className="px-6 py-4">
                            <div className="font-bold text-text-primary">
                              {fromUnit?.name || "Unknown"}
                            </div>
                            <div className="text-xs text-text-secondary bg-white/50 px-2 py-0.5 rounded inline-block border border-white/30">
                              {fromUnit?.abbreviation}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="font-mono text-lg font-bold text-ocean-primary bg-ocean-foam/30 px-3 py-1 rounded-lg inline-block">
                              × {conv.conversion_factor}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-bold text-text-primary">
                              {toUnit?.name || "Unknown"}
                            </div>
                            <div className="text-xs text-text-secondary bg-white/50 px-2 py-0.5 rounded inline-block border border-white/30">
                              {toUnit?.abbreviation}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm text-text-secondary">
                            1 <span className="font-semibold">{fromUnit?.abbreviation}</span> = <span className="font-semibold">{conv.conversion_factor}</span> {toUnit?.abbreviation}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => openConversionModal(conv)}
                                className="p-2 text-text-secondary hover:text-ocean-primary hover:bg-white rounded-lg transition-all border border-transparent hover:border-white/50"
                                title="Edit"
                              >
                                ✏️
                              </button>
                              <button
                                onClick={() => handleDeleteConversion(conv.id)}
                                className="p-2 text-text-secondary hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all border border-transparent hover:border-rose-100"
                                title="Delete"
                              >
                                🗑️
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Modal styling updates */}
        {(showUnitModal || showConversionModal) && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
            <div className="glass-card bg-white border border-white/40 rounded-2xl max-w-lg w-full shadow-2xl transform transition-all animate-in zoom-in-95 duration-200 overflow-hidden">
              <div className="bg-gradient-to-r from-ocean-primary to-wave-teal p-6 border-b border-white/10">
                <h2 className="text-2xl font-bold text-white">
                  {showUnitModal
                    ? (editingUnit ? "✏️ Edit Unit" : "✨ Add Unit")
                    : (editingConversion ? "✏️ Edit Conversion" : "🔄 Add Conversion")
                  }
                </h2>
              </div>

              <form onSubmit={handleSaveUnit} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Unit Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={unitForm.unit_type_id}
                    onChange={(e) => setUnitForm({ ...unitForm, unit_type_id: e.target.value })}
                    className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent"
                    required
                  >
                    <option value="">Select Type</option>
                    {unitTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name_th || type.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Code <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={unitForm.code}
                      onChange={(e) => setUnitForm({ ...unitForm, code: e.target.value })}
                      className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-ocean-primary"
                      placeholder="e.g., kg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Abbreviation <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={unitForm.abbreviation}
                      onChange={(e) => setUnitForm({ ...unitForm, abbreviation: e.target.value })}
                      className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-ocean-primary"
                      placeholder="e.g., kg"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Name (EN) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={unitForm.name}
                    onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })}
                    className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-ocean-primary"
                    placeholder="e.g., Kilogram"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    ชื่อ (TH)
                  </label>
                  <input
                    type="text"
                    value={unitForm.name_th}
                    onChange={(e) => setUnitForm({ ...unitForm, name_th: e.target.value })}
                    className="w-full px-4 py-3 bg-white/50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-ocean-primary"
                    placeholder="เช่น กิโลกรัม"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer bg-white/50 p-3 rounded-xl border border-gray-200">
                  <input
                    type="checkbox"
                    checked={unitForm.is_base_unit}
                    onChange={(e) => setUnitForm({ ...unitForm, is_base_unit: e.target.checked })}
                    className="w-5 h-5 text-ocean-primary rounded focus:ring-ocean-primary"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    Base unit for this type (used as reference)
                  </span>
                </label>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (showUnitModal) closeUnitModal();
                      else closeConversionModal();
                    }}
                    className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-100 font-semibold transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 px-4 py-3 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:scale-105 shadow-md font-semibold transition-all disabled:opacity-50"
                  >
                    {saving ? "Saving..." : (showUnitModal ? (editingUnit ? "Save Changes" : "Create Unit") : (editingConversion ? "Save Changes" : "Create Conversion"))}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}
