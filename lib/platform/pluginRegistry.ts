///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

export type PluginSlot =
  | "admin.sidebar"
  | "admin.header"
  | "inventory.actions"
  | "inventory.table.column"
  | "reports.widgets";

export interface PluginDefinition {
  id: string;
  name: string;
  version: string;
  description?: string;
  slots: PluginSlot[];
  enabledByDefault?: boolean;
  capabilities?: string[];
}

export class PluginRegistry {
  private readonly plugins = new Map<string, PluginDefinition>();

  register(plugin: PluginDefinition): void {
    if (this.plugins.has(plugin.id)) return;
    this.plugins.set(plugin.id, plugin);
  }

  unregister(pluginId: string): void {
    this.plugins.delete(pluginId);
  }

  list(): PluginDefinition[] {
    return Array.from(this.plugins.values());
  }

  getBySlot(slot: PluginSlot): PluginDefinition[] {
    return this.list().filter(plugin => plugin.slots.includes(slot));
  }
}

export const pluginRegistry = new PluginRegistry();
