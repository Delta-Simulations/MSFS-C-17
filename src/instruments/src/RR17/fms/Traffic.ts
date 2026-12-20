import { rrBus } from '../shared/SimulatorBus';
import { rrGroundMotion } from './Motion';
import { emptyTraffic, TrafficFrame, MAX_TARGETS } from '../shared/TrafficLink';

type Read = (name: string, unit: string) => number;

// One non-looping sound for each encounter, even if several intruders are
// acquired together. A TA becoming an RA and then a TA is still one encounter.
export function trafficCallout() {
  let announced = false;
  let playing = false;
  let clearSince: number | undefined;
  let last = 0;
  return (frame: TrafficFrame, now: number, enabled: boolean): number => {
    if (now < last || frame.status === 'GROUND') {
      announced = false;
      playing = false;
      clearSince = undefined;
    }
    last = now;
    if (!enabled) playing = false;
    if (frame.status !== 'LIVE') {
      clearSince = undefined;
      playing = false;
      return 0;
    }
    const advisory = frame.targets.some(({ level }) => level === 2 || level === 3);
    if (advisory) {
      clearSince = undefined;
      if (enabled && !announced) {
        announced = true;
        playing = true;
      }
    } else if (announced) {
      if (clearSince === undefined) clearSince = now;
      if (now - clearSince >= 2000) {
        announced = false;
        playing = false;
      }
    }
    return playing ? 1 : 0;
  };
}

// A private bus keeps the FMS's indicated altitude and route-dependent clock out of TCAS.
// All classifications and maneuver commands come from MSFS SDK 2.3.3.
export function createTraffic(sdk, read: Read) {
  class PanelTcas extends sdk.Tcas {
    constructor(bus, instrument) {
      super(bus, instrument, {
        maxIntruderCount: MAX_TARGETS,
        realTimeUpdateFreq: 5,
        simTimeUpdateFreq: 5,
        hasActiveSurveillance: true,
      });
    }
    createSensitivity() {
      return new sdk.TcasIISensitivity();
    }
    createIntruderEntry(contact) {
      return new sdk.DefaultTcasIntruder(contact);
    }
    updateSensitivity() {
      const own = this.ownAirplaneSubs;
      this.sensitivity.updateLevel(own.pressureAltitude.get(), own.radarAltitude.get());
    }
  }
  const bus = rrBus(sdk);
  const instrument = new sdk.TrafficInstrument(bus, {
    realTimeUpdateFreq: 2,
    simTimeUpdateFreq: 2,
    contactDeprecateTime: 4000,
  });
  const tcas = new PanelTcas(bus, instrument);
  const modes = sdk.TcasOperatingMode;
  instrument.init();
  tcas.init();
  let alive = true;
  function publish(topic: string, value: unknown) {
    bus.pub(topic, value, false, true);
  }
  function update(): TrafficFrame {
    if (!alive) return emptyTraffic('WAIT');
    const lat = read('PLANE LATITUDE', 'degrees'),
      long = read('PLANE LONGITUDE', 'degrees'),
      alt = read('PLANE ALTITUDE', 'meters'),
      pressure = read('PRESSURE ALTITUDE', 'feet'),
      vertical = read('VERTICAL SPEED', 'feet per minute'),
      radio = read('RADIO HEIGHT', 'feet'),
      ground = read('SIM ON GROUND', 'Bool'),
      simTime = Math.round(read('E:ABSOLUTE TIME', 'seconds') * 1000);
    const motion = rrGroundMotion(
      read('VELOCITY WORLD X', 'knots'),
      read('VELOCITY WORLD Z', 'knots'),
      read('PLANE HEADING DEGREES TRUE', 'degrees')
    );
    if (
      !motion ||
      !(simTime > 0) ||
      ![lat, long, alt, pressure, vertical, radio, simTime].every(Number.isFinite) ||
      Math.abs(lat) > 90 ||
      Math.abs(long) > 180 ||
      ground == null
    ) {
      tcas.setOperatingMode(modes.Standby);
      return emptyTraffic('WAIT');
    }
    tcas.setOperatingMode(ground ? modes.Standby : modes.TA_RA);
    publish('gps-position', { lat, long, alt });
    publish('ground_speed', motion.gs);
    publish('track_deg_true', motion.track);
    publish('pressure_alt', pressure);
    publish('radio_alt', radio);
    publish('vertical_speed', vertical);
    publish('on_ground', !!ground);
    // Both TrafficInstrument and Tcas consume this event. Send it after the sample.
    publish('simTime', simTime);
    if (ground) return emptyTraffic('GROUND');
    // In this SDK a completed GET_AIR_TRAFFIC (even an empty list) updates these timestamps.
    // A hung listener must not leave an old RA on screen.
    if (
      !instrument.lastUpdateRealTime ||
      Math.abs(Date.now() - instrument.lastUpdateRealTime) > 4000 ||
      Math.abs(simTime - instrument.lastUpdateSimTime) > 4000
    )
      return emptyTraffic('WAIT');
    const frame = emptyTraffic('LIVE');
    for (const i of tcas.getIntruders()) {
      const target = {
        lat: i.position.lat,
        lon: i.position.lon,
        altitude: Math.round(i.relativePositionVec[2] / 0.3048),
        verticalSpeed: Math.round(i.verticalSpeed.asUnit(sdk.UnitType.FPM)),
        level: i.alertLevel.get(),
      };
      if (
        [target.lat, target.lon, target.altitude, target.verticalSpeed, target.level].every(Number.isFinite)
      )
        frame.targets.push(target);
    }
    const host = tcas.getResolutionAdvisoryHost();
    const command = (v) => (v && v !== sdk.TcasResolutionAdvisoryType.Clear ? v : '');
    frame.primary = command(host.primaryType);
    frame.secondary = command(host.secondaryType);
    return frame;
  }
  function destroy() {
    alive = false;
    tcas.setOperatingMode(modes.Standby);
    for (const owner of [tcas, instrument, bus]) if (typeof owner.destroy === 'function') owner.destroy();
  }
  return { bus, instrument, tcas, update, destroy };
}
