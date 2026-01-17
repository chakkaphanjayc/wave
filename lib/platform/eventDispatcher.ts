///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import type { EventEnvelope, ServiceName } from "./serviceContracts";

export interface EventDispatcher {
  dispatch<TPayload>(event: EventEnvelope<TPayload>): Promise<void>;
}

export class MockEventDispatcher implements EventDispatcher {
  async dispatch<TPayload>(event: EventEnvelope<TPayload>): Promise<void> {
    // Mock dispatch: log only (replace with real bus in Phase 4)
    console.log("[MockEventDispatcher]", {
      type: event.type,
      source: event.source,
      correlationId: event.correlationId,
      emittedAt: event.emittedAt,
      payload: event.payload,
    });
  }
}

export const eventDispatcher: EventDispatcher = new MockEventDispatcher();

export const createEventEnvelope = <TPayload>(args: {
  type: string;
  source: ServiceName;
  payload: TPayload;
  correlationId: string;
  version?: string;
}): EventEnvelope<TPayload> => {
  return {
    id: crypto.randomUUID(),
    type: args.type,
    version: args.version ?? "v1",
    emittedAt: new Date().toISOString(),
    correlationId: args.correlationId,
    source: args.source,
    payload: args.payload,
  };
};
