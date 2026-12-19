// Earlier MSFS 2020 hosts only provide the SDK's FlowEvent transport.
export function rrBus(sdk, host?: Window) {
  host = host || (typeof window !== 'undefined' ? window : undefined);
  return new sdk.EventBus(
    host?.rr17Sim2020 === true && typeof (host as any).RegisterGenericDataListener !== 'function'
  );
}
