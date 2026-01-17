///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface UnitTypeDto {
  id: string;
  name: string;
  name_th: string | null;
  is_active: boolean;
}

export interface MeasurementUnitDto {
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

export interface UnitConversionDto {
  id: string;
  from_unit_id: string;
  to_unit_id: string;
  conversion_factor: number;
}

export interface AdminUnitsSnapshot {
  unitTypes: UnitTypeDto[];
  units: MeasurementUnitDto[];
  conversions: UnitConversionDto[];
}

export interface AdminUnitsService {
  listSnapshot(): Promise<AdminUnitsSnapshot>;
  createUnit(payload: Omit<MeasurementUnitDto, "id" | "sort_order"> & { sort_order?: number }): Promise<void>;
  updateUnit(unitId: string, payload: Partial<MeasurementUnitDto>): Promise<void>;
  deleteUnit(unitId: string): Promise<void>;
  createConversion(payload: Omit<UnitConversionDto, "id">): Promise<void>;
  updateConversion(conversionId: string, payload: Partial<UnitConversionDto>): Promise<void>;
  deleteConversion(conversionId: string): Promise<void>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminUnitsService implements AdminUnitsService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listSnapshot(): Promise<AdminUnitsSnapshot> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const [typesRes, unitsRes, convRes] = await Promise.all([
      adminClient.from("unit_types").select("id, name, name_th, is_active").order("name"),
      adminClient.from("measurement_units").select("*").order("sort_order"),
      adminClient.from("unit_conversions").select("*"),
    ]);

    if (typesRes.error) throw typesRes.error;
    if (unitsRes.error) throw unitsRes.error;
    if (convRes.error) throw convRes.error;

    return {
      unitTypes: (typesRes.data as UnitTypeDto[]) || [],
      units: (unitsRes.data as MeasurementUnitDto[]) || [],
      conversions: (convRes.data as UnitConversionDto[]) || [],
    };
  }

  async createUnit(payload: Omit<MeasurementUnitDto, "id" | "sort_order"> & { sort_order?: number }): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let sortOrder = payload.sort_order;
    if (!sortOrder) {
      const { data } = await adminClient
        .from("measurement_units")
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1);
      sortOrder = (data && data[0]?.sort_order ? data[0].sort_order : 0) + 1;
    }

    const { error } = await adminClient
      .from("measurement_units")
      .insert({
        ...payload,
        sort_order: sortOrder,
      });

    if (error) throw error;
  }

  async updateUnit(unitId: string, payload: Partial<MeasurementUnitDto>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("measurement_units")
      .update(payload)
      .eq("id", unitId);

    if (error) throw error;
  }

  async deleteUnit(unitId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    await adminClient
      .from("unit_conversions")
      .delete()
      .or(`from_unit_id.eq.${unitId},to_unit_id.eq.${unitId}`);

    const { error } = await adminClient
      .from("measurement_units")
      .delete()
      .eq("id", unitId);

    if (error) throw error;
  }

  async createConversion(payload: Omit<UnitConversionDto, "id">): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("unit_conversions")
      .insert(payload);

    if (error) throw error;
  }

  async updateConversion(conversionId: string, payload: Partial<UnitConversionDto>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("unit_conversions")
      .update(payload)
      .eq("id", conversionId);

    if (error) throw error;
  }

  async deleteConversion(conversionId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("unit_conversions")
      .delete()
      .eq("id", conversionId);

    if (error) throw error;
  }
}

export const adminUnitsService: AdminUnitsService = new SupabaseAdminUnitsService();
