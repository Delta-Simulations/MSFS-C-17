/** Position in degrees, in the simulator coordinate system. */
export interface Coordinates {
  lat: number;
  lon: number;
}
export interface Icao {
  type: string;
  region?: string;
  airport?: string;
  ident: string;
}
export interface Runway {
  number: string | number;
  designator?: string;
  runwayNumber?: number;
}
/** Fields used to compare a request with the route serialized by WTLine. */
export interface FlightPlanRoute {
  departureAirport: Icao;
  destinationAirport: Icao;
  departureRunway?: Runway;
  destinationRunway?: Runway;
  departure?: string;
  arrival?: string;
  departureTransition?: string;
  arrivalTransition?: string;
  approach?: { type?: string; suffix?: string; runway?: Runway };
  approachTransition?: string;
  enroute: { fixIcao: Icao; via?: string }[];
}
/** A named fix or intermediate point along the calculated curve. */
export interface DisplayPoint extends Coordinates {
  id: string;
  type: number;
  gap: boolean;
  hidden: boolean;
}
export interface DisplayRoute {
  points: DisplayPoint[];
  source?: number;
  state?: number;
  status?: string;
  modId?: number;
  modified?: (Coordinates | null)[];
  samples?: (Coordinates | null)[];
}
export interface RouteCache {
  source?: number;
  serial?: number;
  value?: DisplayRoute;
}
export type SimRead = SimApi['GetSimVarValue'];
export type Side = 'P' | 'CP';
