// Globals supplied by the MSFS Coherent instrument host. No runtime shims.
declare class BaseInstrument extends HTMLElement {
  connectedCallback(): void;
  disconnectedCallback(): void;
  Init(): void;
  Update(): void;
}
interface SimApi {
  GetSimVarValue(name: string, unit: string, source?: string): any;
  SetSimVarValue(name: string, unit: string, value: unknown, source?: string): Promise<void>;
  GetGameVarValue(name: string, unit: string): any;
}
declare const SimVar: SimApi;
declare function registerInstrument(tag: string, controller: new () => BaseInstrument): void;
declare function RegisterViewListener(name: string, ready: () => void): any;
declare const EWeatherRadar: { OFF: number | string; HORIZONTAL: number | string },
  EBingMode: { PLANE: number | string },
  EBingReference: { SEA: number | string; PLANE: number | string },
  BingMapsFlags: object;
declare class LatLong {
  constructor(lat: number, lon: number);
  lat: number;
  long: number;
}
interface Window {
  rr17Sim2020?: boolean;
  GetStoredData?: (key: string) => string;
  SimVar: SimApi;
  RR17D5: any;
  rr17sdk: any;
  msfssdk: any;
  wtlinesdk: any;
  Avionics: any;
  rr17sdkError?: string;
  rrActiveTimer?: number;
  rr17Atlas: any;
  rrMapError?: string;
  rr17OpenMap: (el: HTMLElement, host: Window, track: any) => () => void;
  rr17OpenRoutes: (el: HTMLElement) => () => void;
}
