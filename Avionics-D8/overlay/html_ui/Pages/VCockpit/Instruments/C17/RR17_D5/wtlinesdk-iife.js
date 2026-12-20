var wtlinesdk = (function (exports, msfsSdk) {
    'use strict';

    // import { WTLineAPUtils } from './WTLineAPUtils';
    // import { WT21VNavManager } from '../navigation/WTLineVNavManager';
    // import { MessageService, WT21FmsUtils } from '@microsoft/msfs-wt21-shared';
    //import { WT21NavToNavManager } from './WT21NavToNavManager';
    //import { WT21VariableBankManager } from './WT21VariableBankManager';
    /**
     * A WT Line autopilot configuration.
     */
    class WTLineAPConfig {
        /**
         * Instantiates the AP Config for the Autopilot.
         * @param bus is an instance of the Event Bus.
         * @param flightPlanner is an instance of the flight planner.
         * @param verticalPathCalculator The instance of the vertical path calculator to use for the vnav director.
         * @param gpsSteerCommand The steering command for the GPSS director to follow.
         */
        constructor(bus, flightPlanner, 
        //private readonly messageService: MessageService,
        verticalPathCalculator, 
        //private readonly activePerformancePlan: PerformancePlan,
        gpsSteerCommand) {
            this.bus = bus;
            this.flightPlanner = flightPlanner;
            this.verticalPathCalculator = verticalPathCalculator;
            this.gpsSteerCommand = gpsSteerCommand;
            this.defaultLateralMode = msfsSdk.APLateralModes.ROLL;
            this.defaultVerticalMode = msfsSdk.APVerticalModes.PITCH;
            this.defaultMaxBankAngle = 35;
        }
        /** @inheritDoc */
        createLateralDirectors(apValues) {
            return [
                { mode: msfsSdk.APLateralModes.HEADING, director: this.createHeadingDirector(apValues) },
                { mode: msfsSdk.APLateralModes.ROLL, director: this.createRollDirector(apValues) },
                { mode: msfsSdk.APLateralModes.LEVEL, director: this.createWingLevelerDirector(apValues) },
                { mode: msfsSdk.APLateralModes.GPSS, director: this.createGpssDirector(apValues) },
                // { mode: APLateralModes.VOR, director: this.createVorDirector(apValues) },
                // { mode: APLateralModes.LOC, director: this.createLocDirector(apValues) },
                // { mode: APLateralModes.BC, director: this.createBcDirector(apValues) },
                { mode: msfsSdk.APLateralModes.TO, director: this.createToLateralDirector(apValues) },
                { mode: msfsSdk.APLateralModes.GA, director: this.createGaLateralDirector(apValues) },
            ].filter(entry => entry.director !== undefined);
        }
        /** @inheritDoc */
        createVerticalDirectors(apValues) {
            return [
                { mode: msfsSdk.APVerticalModes.PITCH, director: this.createPitchDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.VS, director: this.createVsDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.FLC, director: this.createFlcDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.ALT, director: this.createAltHoldDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.CAP, director: this.createAltCapDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.PATH, director: this.createVNavPathDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.GP, director: this.createGpDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.GS, director: this.createGsDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.TO, director: this.createToVerticalDirector(apValues) },
                { mode: msfsSdk.APVerticalModes.GA, director: this.createGaVerticalDirector(apValues) },
            ].filter(entry => entry.director !== undefined);
        }
        /**
         * Creates the autopilot's heading mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's heading mode director, or `undefined` to omit the director.
         */
        createHeadingDirector(apValues) {
            return new msfsSdk.APHdgDirector(this.bus, apValues, { turnReversalThreshold: 360 });
        }
        /**
         * Creates the autopilot's roll mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's roll mode director, or `undefined` to omit the director.
         */
        createRollDirector(apValues) {
            return new msfsSdk.APRollDirector(apValues);
        }
        /**
         * Creates the autopilot's wing level mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's wing level mode director, or `undefined` to omit the director.
         */
        createWingLevelerDirector(apValues) {
            return new msfsSdk.APLvlDirector(apValues);
        }
        /**
         * Creates the autopilot's GPSS mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's GPSS mode director, or `undefined` to omit the director.
         */
        createGpssDirector(apValues) {
            return new msfsSdk.APGpsSteerDirector(apValues, this.gpsSteerCommand, {
                canActivate: (apValuesInner, state) => {
                    return state.rollSteerCommand !== null
                        && state.rollSteerCommand.isValid
                        && Math.abs(state.rollSteerCommand.xtk) < 0.6
                        && Math.abs(state.rollSteerCommand.tae) < 110
                        && SimVar.GetSimVarValue('RADIO HEIGHT', msfsSdk.SimVarValueType.Feet) >= 401;
                },
            });
        }
        /**
         * Creates the autopilot's VOR mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's VOR mode director, or `undefined` to omit the director.
         */
        // protected createVorDirector(apValues: APValues): APNavDirector {
        //   return new APNavDirector(this.bus, apValues, APLateralModes.VOR, { lateralInterceptCurve: WTLineAPUtils.navInterceptCurve });
        // }
        // /**
        //  * Creates the autopilot's localizer mode director.
        //  * @param apValues The autopilot's state values.
        //  * @returns The autopilot's localizer mode director, or `undefined` to omit the director.
        //  */
        // protected createLocDirector(apValues: APValues): APNavDirector {
        //   return new APNavDirector(this.bus, apValues, APLateralModes.LOC, { lateralInterceptCurve: WTLineAPUtils.navInterceptCurve });
        // }
        // /**
        //  * Creates the autopilot's localizer backcourse mode director.
        //  * @param apValues The autopilot's state values.
        //  * @returns The autopilot's localizer backcourse mode director, or `undefined` to omit the director.
        //  */
        // protected createBcDirector(apValues: APValues): APBackCourseDirector {
        //   return new APBackCourseDirector(this.bus, apValues, {
        //     lateralInterceptCurve: (distanceToSource: number, deflection: number, xtk: number, tas: number) =>
        // WTLineAPUtils.localizerInterceptCurve(deflection, xtk, tas)
        //   });
        // }
        /**
         * Creates the autopilot's takeoff lateral mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's takeoff lateral mode director, or `undefined` to omit the director.
         */
        createToLateralDirector(apValues) {
            return new msfsSdk.APHdgDirector(this.bus, apValues, { isToGaMode: true });
        }
        /**
         * Creates the autopilot's go-around lateral mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's go-around lateral mode director, or `undefined` to omit the director.
         */
        createGaLateralDirector(apValues) {
            return new msfsSdk.APHdgDirector(this.bus, apValues, { isToGaMode: true });
        }
        /**
         * Creates the autopilot's pitch mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's pitch mode director, or `undefined` to omit the director.
         */
        createPitchDirector(apValues) {
            return new msfsSdk.APPitchDirector(this.bus, apValues, { minPitch: -20, maxPitch: 25 });
        }
        /**
         * Creates the autopilot's vertical speed mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's vertical speed mode director, or `undefined` to omit the director.
         */
        createVsDirector(apValues) {
            return new msfsSdk.APVSDirector(apValues);
        }
        /**
         * Creates the autopilot's flight level change mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's flight level change mode director, or `undefined` to omit the director.
         */
        createFlcDirector(apValues) {
            return new msfsSdk.APFLCDirector(apValues, { maxPitchUpAngle: 25, maxPitchDownAngle: 25 });
        }
        /**
         * Creates the autopilot's altitude hold mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's altitude hold mode director, or `undefined` to omit the director.
         */
        createAltHoldDirector(apValues) {
            return new msfsSdk.APAltDirector(apValues);
        }
        /**
         * Creates the autopilot's altitude capture mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's altitude capture mode director, or `undefined` to omit the director.
         */
        createAltCapDirector(apValues) {
            return new msfsSdk.APAltCapDirector(apValues, { captureAltitude: this.captureAltitude.bind(this) });
        }
        /**
         * Creates the autopilot's VNAV path mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's VNAV path mode director, or `undefined` to omit the director.
         */
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        createVNavPathDirector(apValues) {
            return new msfsSdk.APVNavPathDirector(this.bus);
        }
        /**
         * Creates the autopilot's glidepath mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's glidepath mode director, or `undefined` to omit the director.
         */
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        createGpDirector(apValues) {
            return new msfsSdk.APGPDirector(this.bus, apValues);
        }
        /**
         * Creates the autopilot's glideslope mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's glideslope mode director, or `undefined` to omit the director.
         */
        createGsDirector(apValues) {
            return new msfsSdk.APGSDirector(this.bus, apValues);
        }
        /**
         * Creates the autopilot's takeoff vertical mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's takeoff vertical mode director, or `undefined` to omit the director.
         */
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        createToVerticalDirector(apValues) {
            //TODO: This value should be read in from the systems.cfg 'pitch_takeoff_ga' value
            return new msfsSdk.APTogaPitchDirector(10);
        }
        /**
         * Creates the autopilot's go-around vertical mode director.
         * @param apValues The autopilot's state values.
         * @returns The autopilot's go-around vertical mode director, or `undefined` to omit the director.
         */
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        createGaVerticalDirector(apValues) {
            return new msfsSdk.APTogaPitchDirector(8);
        }
        // private vnavManager?: WT21VNavManager;
        // /** @inheritdoc */
        // // eslint-disable-next-line @typescript-eslint/no-unused-vars
        // public createVNavManager(apValues: APValues): WT21VNavManager {
        //   return this.vnavManager ??= new WT21VNavManager(
        //     this.bus,
        //     this.flightPlanner,
        //     this.verticalPathCalculator,
        //     this.activePerformancePlan,
        //     this.messageService,
        //     apValues,
        //     WT21FmsUtils.PRIMARY_ACT_PLAN_INDEX,
        //   );
        // }
        // /** @inheritdoc */
        // // eslint-disable-next-line @typescript-eslint/no-unused-vars
        // public createNavToNavManager(apValues: APValues): WT21NavToNavManager {
        //   return new WT21NavToNavManager(this.bus, apValues, this.messageService);
        // }
        // /** @inheritdoc */
        // public createVariableBankManager(apValues: APValues): WT21VariableBankManager {
        //   return new WT21VariableBankManager(this.bus, apValues);
        // }
        /**
         * Method to use for capturing a target altitude.
         * @param targetAltitude is the captured targed altitude
         * @param indicatedAltitude is the current indicated altitude
         * @param initialFpa is the FPA when capture was initiatiated
         * @returns The target pitch value to set.
         */
        captureAltitude(targetAltitude, indicatedAltitude, initialFpa) {
            const altCapDeviation = indicatedAltitude - targetAltitude;
            const altCapPitchPercentage = Math.min(Math.abs(altCapDeviation) / 300, 1);
            const desiredPitch = (initialFpa * altCapPitchPercentage);
            return msfsSdk.MathUtils.clamp(desiredPitch, -6, 6);
        }
    }

    /**
     * A WT Line autopilot state manager.
     */
    class WTLineAPStateManager extends msfsSdk.APStateManager {
        constructor() {
            super(...arguments);
            this.vsLastPressed = 0;
        }
        /** @inheritdoc */
        onAPListenerRegistered() {
            super.onAPListenerRegistered();
            // const hEvent = this.bus.getSubscriber<HEvent>();
            // hEvent.on('hEvent').handle((e: string) => {
            //     if (e === 'AS1000_VNAV_TOGGLE') {
            //         this.toggleVnav();
            //     }
            // });
        }
        /** @inheritdoc */
        setupKeyIntercepts(manager) {
            //AP master status
            manager.interceptKey('AP_MASTER', false);
            manager.interceptKey('AUTOPILOT_ON', false);
            manager.interceptKey('AUTOPILOT_OFF', false);
            manager.interceptKey('AUTOPILOT_DISENGAGE_SET', true);
            manager.interceptKey('AUTOPILOT_DISENGAGE_TOGGLE', true);
            //alt modes
            manager.interceptKey('AP_ALT_HOLD', false);
            manager.interceptKey('AP_ALT_HOLD', false);
            manager.interceptKey('AP_ALT_HOLD_ON', false);
            manager.interceptKey('AP_ALT_HOLD_OFF', false);
            manager.interceptKey('AP_PANEL_ALTITUDE_HOLD', false);
            manager.interceptKey('AP_PANEL_ALTITUDE_ON', false);
            manager.interceptKey('AP_PANEL_ALTITUDE_OFF', false);
            manager.interceptKey('AP_PANEL_ALTITUDE_SET', false);
            //vs modes
            manager.interceptKey('AP_PANEL_VS_HOLD', false);
            manager.interceptKey('AP_PANEL_VS_ON', false);
            manager.interceptKey('AP_PANEL_VS_OFF', false);
            manager.interceptKey('AP_PANEL_VS_SET', false);
            manager.interceptKey('AP_VS_HOLD', false);
            manager.interceptKey('AP_VS_ON', false);
            manager.interceptKey('AP_VS_OFF', false);
            manager.interceptKey('AP_VS_SET', false);
            //pitch modes
            manager.interceptKey('AP_ATT_HOLD', false);
            manager.interceptKey('AP_ATT_HOLD_ON', false);
            manager.interceptKey('AP_ATT_HOLD_OFF', false);
            manager.interceptKey('AP_PITCH_LEVELER', false);
            manager.interceptKey('AP_PITCH_LEVELER_ON', false);
            manager.interceptKey('AP_PITCH_LEVELER_OFF', false);
            //roll modes
            manager.interceptKey('AP_BANK_HOLD', false);
            manager.interceptKey('AP_BANK_HOLD_ON', false);
            manager.interceptKey('AP_BANK_HOLD_OFF', false);
            manager.interceptKey('AP_WING_LEVELER', false);
            manager.interceptKey('AP_WING_LEVELER_ON', false);
            manager.interceptKey('AP_WING_LEVELER_OFF', false);
            //flc modes
            manager.interceptKey('FLIGHT_LEVEL_CHANGE', false);
            manager.interceptKey('FLIGHT_LEVEL_CHANGE_ON', false);
            manager.interceptKey('FLIGHT_LEVEL_CHANGE_OFF', false);
            //nav modes
            manager.interceptKey('AP_NAV1_HOLD', false);
            manager.interceptKey('AP_NAV1_HOLD_ON', false);
            manager.interceptKey('AP_NAV1_HOLD_OFF', false);
            manager.interceptKey('AP_NAV_SELECT_SET', false);
            manager.interceptKey('TOGGLE_GPS_DRIVES_NAV1', false);
            //hdg modes
            manager.interceptKey('AP_HDG_HOLD', false);
            manager.interceptKey('AP_HDG_HOLD_ON', false);
            manager.interceptKey('AP_HDG_HOLD_OFF', false);
            manager.interceptKey('AP_PANEL_HEADING_HOLD', false);
            manager.interceptKey('AP_PANEL_HEADING_ON', false);
            manager.interceptKey('AP_PANEL_HEADING_OFF', false);
            manager.interceptKey('AP_PANEL_HEADING_SET', false);
            //bank modes
            manager.interceptKey('AP_BANK_HOLD', false);
            manager.interceptKey('AP_BANK_HOLD_ON', false);
            manager.interceptKey('AP_BANK_HOLD_OFF', false);
            //appr modes
            manager.interceptKey('AP_LOC_HOLD', false);
            manager.interceptKey('AP_LOC_HOLD_ON', false);
            manager.interceptKey('AP_LOC_HOLD_OFF', false);
            manager.interceptKey('AP_APR_HOLD', false);
            manager.interceptKey('AP_APR_HOLD_ON', false);
            manager.interceptKey('AP_APR_HOLD_OFF', false);
            manager.interceptKey('AP_BC_HOLD', false);
            manager.interceptKey('AP_BC_HOLD_ON', false);
            manager.interceptKey('AP_BC_HOLD_OFF', false);
            //baro set intercept
            manager.interceptKey('BAROMETRIC', true);
            //TOGA intercept
            manager.interceptKey('AUTO_THROTTLE_TO_GA', false);
        }
        /** @inheritdoc */
        handleKeyIntercepted({ key, value0 }) {
            const controlEventPub = this.bus.getPublisher();
            switch (key) {
                case 'AP_MASTER': {
                    // We get the AP master state directly from the simvar instead of the apMasterOn subject because the subject
                    // is only updated at the glass cockpit refresh rate, and we want the most up-to-date state possible.
                    const isApMasterOn = SimVar.GetSimVarValue('AUTOPILOT MASTER', msfsSdk.SimVarValueType.Bool);
                    this.onApMasterStatusEvent(key, !isApMasterOn, isApMasterOn);
                    break;
                }
                case 'AUTOPILOT_ON':
                    // We get the AP master state directly from the simvar instead of the apMasterOn subject because the subject
                    // is only updated at the glass cockpit refresh rate, and we want the most up-to-date state possible.
                    this.onApMasterStatusEvent(key, true, SimVar.GetSimVarValue('AUTOPILOT MASTER', msfsSdk.SimVarValueType.Bool));
                    break;
                case 'AUTOPILOT_OFF':
                    // We get the AP master state directly from the simvar instead of the apMasterOn subject because the subject
                    // is only updated at the glass cockpit refresh rate, and we want the most up-to-date state possible.
                    this.onApMasterStatusEvent(key, false, SimVar.GetSimVarValue('AUTOPILOT MASTER', msfsSdk.SimVarValueType.Bool));
                    break;
                case 'AUTOPILOT_DISENGAGE_TOGGLE':
                case 'AUTOPILOT_DISENGAGE_SET': {
                    // We get the AP master state directly from the simvar instead of the apMasterOn subject because the subject
                    // is only updated at the glass cockpit refresh rate, and we want the most up-to-date state possible.
                    const isApMasterOn = SimVar.GetSimVarValue('AUTOPILOT MASTER', msfsSdk.SimVarValueType.Bool);
                    if (isApMasterOn) {
                        this.onApMasterStatusEvent(key, false, isApMasterOn);
                    }
                    break;
                }
                case 'AP_NAV1_HOLD':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.NAV);
                    break;
                case 'AP_NAV1_HOLD_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.NAV, true);
                    break;
                case 'AP_NAV1_HOLD_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.NAV, false);
                    break;
                case 'AP_LOC_HOLD':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.LOC);
                    break;
                case 'AP_LOC_HOLD_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.LOC, true);
                    break;
                case 'AP_LOC_HOLD_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.LOC, false);
                    break;
                case 'AP_APR_HOLD':
                    this.sendApModeEvent(msfsSdk.APModeType.APPROACH);
                    break;
                case 'AP_APR_HOLD_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.APPROACH, undefined, true);
                    break;
                case 'AP_APR_HOLD_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.APPROACH, undefined, false);
                    break;
                case 'AP_BC_HOLD':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.BC);
                    break;
                case 'AP_BC_HOLD_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.BC, true);
                    break;
                case 'AP_BC_HOLD_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.BC, false);
                    break;
                case 'AP_HDG_HOLD':
                case 'AP_PANEL_HEADING_HOLD':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.HEADING);
                    break;
                case 'AP_PANEL_HEADING_ON':
                case 'AP_HDG_HOLD_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.HEADING, true);
                    break;
                case 'AP_PANEL_HEADING_OFF':
                case 'AP_HDG_HOLD_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.HEADING, false);
                    break;
                case 'AP_PANEL_HEADING_SET':
                    if (value0 !== undefined) {
                        this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.HEADING, value0 === 1 ? true : false);
                    }
                    break;
                case 'AP_BANK_HOLD':
                case 'AP_BANK_HOLD_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.ROLL, true);
                    break;
                case 'AP_WING_LEVELER':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.LEVEL);
                    break;
                case 'AP_WING_LEVELER_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.LEVEL, true);
                    break;
                case 'AP_WING_LEVELER_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.LATERAL, msfsSdk.APLateralModes.LEVEL, false);
                    break;
                case 'AP_PANEL_VS_HOLD':
                case 'AP_VS_HOLD':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.VS);
                    break;
                case 'AP_PANEL_VS_ON':
                case 'AP_VS_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.VS, true);
                    break;
                case 'AP_PANEL_VS_OFF':
                case 'AP_VS_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.VS, false);
                    break;
                case 'AP_PANEL_VS_SET':
                case 'AP_VS_SET':
                    // TODO Remove this when the Bravo default mapping is fixed.
                    if (value0 !== undefined && this.vsLastPressed < Date.now() - 100) {
                        this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.VS, value0 === 1 ? true : false);
                    }
                    this.vsLastPressed = Date.now();
                    break;
                case 'AP_ALT_HOLD':
                case 'AP_PANEL_ALTITUDE_HOLD':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.ALT);
                    break;
                case 'AP_ALT_HOLD_ON':
                case 'AP_PANEL_ALTITUDE_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.ALT, true);
                    break;
                case 'AP_ALT_HOLD_OFF':
                case 'AP_PANEL_ALTITUDE_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.ALT, false);
                    break;
                case 'AP_PANEL_ALTITUDE_SET':
                    if (value0 !== undefined) {
                        this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.ALT, value0 === 1 ? true : false);
                    }
                    break;
                case 'FLIGHT_LEVEL_CHANGE':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.FLC);
                    break;
                case 'FLIGHT_LEVEL_CHANGE_ON':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.FLC, true);
                    break;
                case 'FLIGHT_LEVEL_CHANGE_OFF':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.FLC, false);
                    break;
                case 'AP_NAV_SELECT_SET':
                    if (value0 !== undefined && value0 >= 1 && value0 <= 2) {
                        controlEventPub.pub('cdi_src_set', { type: msfsSdk.NavSourceType.Nav, index: value0 }, true);
                    }
                    break;
                case 'TOGGLE_GPS_DRIVES_NAV1':
                    controlEventPub.pub('cdi_src_gps_toggle', true, true);
                    break;
                case 'BAROMETRIC':
                    controlEventPub.pub('baro_set', true, true);
                    break;
                case 'AUTO_THROTTLE_TO_GA':
                    this.sendApModeEvent(msfsSdk.APModeType.VERTICAL, msfsSdk.APVerticalModes.TO);
            }
        }
        /**
         * Responds to when an key event that changes the master autopilot status is intercepted.
         * @param key The intercepted key event.
         * @param commandedState The autopilot activation state commanded by the key event.
         * @param currentState The current autopilot activation state.
         */
        onApMasterStatusEvent(key, commandedState, currentState) {
            if (!commandedState && !currentState) {
                SimVar.SetSimVarValue('L:WT_Boeing_Autopilot_Disconnected', msfsSdk.SimVarValueType.Bool, 0);
            }
            this.setApMasterStatus(key, commandedState, currentState);
        }
        /**
         * Sets the master autopilot status in response to an intercepted key event.
         * @param key The intercepted key event.
         * @param commandedState The autopilot activation state commanded by the key event.
         * @param currentState The current autopilot activation state.
         */
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        setApMasterStatus(key, commandedState, currentState) {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            this.keyEventManager.triggerKey(commandedState ? 'AUTOPILOT_ON' : 'AUTOPILOT_OFF', true);
            // if (commandedState) {
            //   SimVar.SetSimVarValue('K:AUTOPILOT_ON', SimVarValueType.Bool, 1);
            // } else {
            //   SimVar.SetSimVarValue('K:AUTOPILOT_OFF', SimVarValueType.Bool, 1);
            // }
        }
    }

    /**
     * A utility class for working with WT Line autopilots.
     */
    class WTLineAPUtils {
        /**
         * Calculates intercept angles for radio nav.
         * @param distanceToSource The distance from the plane to the source of the navigation signal, in nautical miles.
         * @param deflection The lateral deflection of the desired track relative to the plane, normalized from `-1` to `1`.
         * Positive values indicate that the desired track is to the right of the plane.
         * @param xtk The cross-track error of the plane from the desired track, in nautical miles. Positive values indicate
         * indicate that the plane is to the right of the track.
         * @param tas The true airspeed of the plane, in knots.
         * @param isLoc Whether the source of the navigation signal is a localizer. Defaults to `false`.
         * @returns The intercept angle, in degrees, to capture the desired track from the navigation signal.
         */
        static navInterceptCurve(distanceToSource, deflection, xtk, tas, isLoc) {
            if (isLoc) {
                return WTLineAPUtils.localizerInterceptCurve(deflection, xtk, tas);
            }
            else {
                return WTLineAPUtils.defaultInterceptCurve(xtk, tas);
            }
        }
        /**
         * Calculates intercept angles for LNAV.
         * @param dtk The desired track, in degrees true.
         * @param xtk The cross-track error, in nautical miles. Negative values indicate that the plane is to the left of the
         * desired track.
         * @param tas The true airspeed of the plane, in knots.
         * @returns The intercept angle, in degrees, to capture the desired track from the navigation signal.
         */
        static lnavInterceptCurve(dtk, xtk, tas) {
            return WTLineAPUtils.defaultInterceptCurve(xtk, tas);
        }
        /**
         * Calculates intercept angles for localizers.
         * @param deflection The lateral deflection of the desired track relative to the plane, normalized from `-1` to `1`.
         * Negative values indicate that the desired track is to the left of the plane.
         * @param xtk The cross-track error of the plane from the desired track, in nautical miles. Positive values indicate
         * indicate that the plane is to the right of the track.
         * @param tas The true airspeed of the plane, in knots.
         * @returns The intercept angle, in degrees, to capture the localizer course.
         */
        static localizerInterceptCurve(deflection, xtk, tas) {
            const xtkMeters = msfsSdk.UnitType.NMILE.convertTo(xtk, msfsSdk.UnitType.METER);
            const xtkMetersAbs = Math.abs(xtkMeters);
            if (Math.abs(deflection) < .02 || xtkMetersAbs < 4) {
                return 0;
            }
            else if (xtkMetersAbs < 200) {
                return msfsSdk.NavMath.clamp(Math.abs(xtk * 75), 1, 5);
            }
            const turnRadiusMeters = msfsSdk.NavMath.turnRadius(tas, 22.5);
            const interceptAngle = WTLineAPUtils.calculateTurnBasedInterceptAngle(turnRadiusMeters, xtkMeters);
            return msfsSdk.NavMath.clamp(interceptAngle, 0, 20);
        }
        /**
         * Calculates non-localizer intercept angles.
         * @param xtk The cross-track error, in nautical miles. Negative values indicate that the plane is to the left of the
         * desired track.
         * @param tas The true airspeed of the plane, in knots.
         * @returns The intercept angle, in degrees, to capture the desired track.
         */
        static defaultInterceptCurve(xtk, tas) {
            const xtkMeters = msfsSdk.UnitType.NMILE.convertTo(xtk, msfsSdk.UnitType.METER);
            const xtkMetersAbs = Math.abs(xtkMeters);
            if (xtkMetersAbs < 250) {
                return msfsSdk.MathUtils.clamp(Math.abs(xtk * 75), 0, 5);
            }
            const turnRadiusMeters = msfsSdk.NavMath.turnRadius(tas, 22.5);
            const interceptAngle = WTLineAPUtils.calculateTurnBasedInterceptAngle(turnRadiusMeters, xtkMeters);
            return msfsSdk.MathUtils.clamp(interceptAngle, 0, 45);
        }
        /**
         * Calculates an intercept angle to a track such that the intercept course, projected forward from the plane's
         * position, intercepts the desired track at the same point as a constant-radius turn overlapping the plane's
         * position configured to be tangent to the desired track. This has the effect of producing an intercept angle which
         * guarantees a no-overshoot intercept for all initial ground tracks for which a no-overshoot intercept is possible
         * given the specified turn radius and cross-track error.
         *
         * If the magnitude of the cross-track error is greater than twice the turn radius, no constant-radius turn
         * overlapping the plane's position will be tangent to the desired track; in this case the maximum possible intercept
         * angle of 90 degrees is returned.
         * @param turnRadius The turn radius, in the same units as `xtk`.
         * @param xtk The cross-track error, in the same units as `turnRadius`.
         * @returns The calculated intercept angle, in degrees.
         */
        static calculateTurnBasedInterceptAngle(turnRadius, xtk) {
            // The following formula is derived by solving for the intercept angle in Euclidean rather than spherical space.
            // The error from this simplification is negligible when turn radius and cross-track are small (less than 1% of
            // earth radius, or ~63km).
            // The Euclidean solution is chosen over the spherical one: asin(sin(xtk) / sqrt(1 - (1 - sin(xtk) * tan(radius))^2))
            // for performance reasons.
            return Math.asin(Math.min(Math.sqrt(Math.abs(xtk) / (2 * turnRadius)), 1)) * Avionics.Utils.RAD2DEG;
        }
    }

    /**
     * Valid CDI scale labels for the LVar scale enum.
     */
    exports.CDIScaleLabel = void 0;
    (function (CDIScaleLabel) {
        CDIScaleLabel[CDIScaleLabel["Departure"] = 0] = "Departure";
        CDIScaleLabel[CDIScaleLabel["Terminal"] = 1] = "Terminal";
        CDIScaleLabel[CDIScaleLabel["TerminalDeparture"] = 2] = "TerminalDeparture";
        CDIScaleLabel[CDIScaleLabel["TerminalArrival"] = 3] = "TerminalArrival";
        CDIScaleLabel[CDIScaleLabel["Enroute"] = 4] = "Enroute";
        CDIScaleLabel[CDIScaleLabel["Oceanic"] = 5] = "Oceanic";
        CDIScaleLabel[CDIScaleLabel["Approach"] = 6] = "Approach";
        CDIScaleLabel[CDIScaleLabel["MissedApproach"] = 7] = "MissedApproach";
    })(exports.CDIScaleLabel || (exports.CDIScaleLabel = {}));

    /**
     * WTLine FMS flight plan indices
     *
     * Note: This should only be used if your FMS uses {@link WTLineLegacyDefaultFlightPlanRepository}. If you have your own
     * implementation of the flight plan repository, use your own types.
     */
    exports.WTLineLegacyFlightPlans = void 0;
    (function (WTLineLegacyFlightPlans) {
        WTLineLegacyFlightPlans[WTLineLegacyFlightPlans["Active"] = 0] = "Active";
        WTLineLegacyFlightPlans[WTLineLegacyFlightPlans["Mod"] = 1] = "Mod";
        WTLineLegacyFlightPlans[WTLineLegacyFlightPlans["Secondary"] = 10] = "Secondary";
    })(exports.WTLineLegacyFlightPlans || (exports.WTLineLegacyFlightPlans = {}));

    /**
     * Utility Methods for the WT21 FMS.
     */
    class WTLineFmsUtils {
        /**
         * Gets the active segment in the Lateral Flight Plan.
         * @param plan The Lateral Flight Plan.
         * @returns The Active Flight Plan Segment or undefined.
         */
        static getActiveSegment(plan) {
            if (plan.length > 0 && plan.activeLateralLeg >= 0 && plan.activeLateralLeg < plan.length) {
                return plan.getSegment(plan.getSegmentIndex(plan.activeLateralLeg));
            }
            return undefined;
        }
        /**
         * Empties a given flight plan
         * @param plan the plan to empty
         * @param notify whether to send out sync events
         */
        static emptyFlightPlan(plan, notify = true) {
            for (let i = plan.segmentCount - 1; i >= 0; i--) {
                plan.removeSegment(i, notify);
            }
            plan.addSegment(0, msfsSdk.FlightPlanSegmentType.Departure, undefined, notify);
            plan.addSegment(1, msfsSdk.FlightPlanSegmentType.Enroute, undefined, notify);
            plan.removeOriginAirport(notify);
            plan.removeDestinationAirport(notify);
            plan.setDirectToData(-1, notify);
            plan.setCalculatingLeg(0, notify);
            plan.setLateralLeg(0, notify);
            plan.setVerticalLeg(0, notify);
            plan.calculate(0);
        }
        /**
         * Checks whether a leg exists in a segment with the specified ICAO and, if so, returns the leg index of that leg.
         * @param segment The segment to check for the icao.
         * @param icao The ICAO to check for in the segment.
         * @returns The segment leg index of the leg with the matching icao, or -1.
         */
        static findIcaoInSegment(segment, icao) {
            if (icao !== undefined) {
                for (let l = 0; l < segment.legs.length; l++) {
                    const leg = segment.legs[l];
                    if (leg !== undefined && leg.leg !== undefined && leg.leg.fixIcao && leg.leg.fixIcao === icao) {
                        return l;
                    }
                }
            }
            return undefined;
        }
        /**
         * Utility method to return a one-way runway leg
         * @param airport The runway's parent airport.
         * @param oneWayRunway is the one wway runway object
         * @param isOriginRunway is a bool whether this is the origin or destination (origin = true, dest = false)
         * @returns a leg object for the runway
         */
        static buildRunwayLeg(airport, oneWayRunway, isOriginRunway) {
            const leg = msfsSdk.FlightPlan.createLeg({
                lat: oneWayRunway.latitude,
                lon: oneWayRunway.longitude,
                type: isOriginRunway ? msfsSdk.LegType.IF : msfsSdk.LegType.TF,
                fixIcaoStruct: msfsSdk.RunwayUtils.getRunwayFacilityIcaoValue(airport, oneWayRunway),
                altitude1: isOriginRunway ? oneWayRunway.elevation : oneWayRunway.elevation + 15 //Arrival runway leg altitude should be 50 feet above threshold
            });
            return leg;
        }
        /**
         * Utility method to return a visual approach for a runway.
         * @param facRepo is a facility repository in which to store the created faf leg facility
         * @param airport is the airport facility for the visual approach.
         * @param runway is the runway to build the visual approach for.
         * @param finalLegDistance is the distance from the runway to place the faf leg in NM.
         * @param name is the optional name for the approach.
         * @param finalLegIdent is the optional name for the faf leg.
         * @returns an approach procedure.
         */
        static buildVisualApproach(facRepo, airport, runway, finalLegDistance, name, finalLegIdent) {
            const RUNWAY_THRESHOLD_CROSSING_ALTITUDE = 15.24; // 50ft is 15.24 meters
            const runwayVec = msfsSdk.GeoPoint.sphericalToCartesian(runway.latitude, runway.longitude, WTLineFmsUtils.vec3Cache[0]);
            const approachPath = WTLineFmsUtils.geoCircleCache[0].setAsGreatCircle(runwayVec, runway.course);
            const runwayCode = msfsSdk.RunwayUtils.getRunwayCode(runway.direction);
            const runwayLetter = msfsSdk.RunwayUtils.getDesignatorLetter(runway.runwayDesignator).padStart(1, '-');
            const fafLatLon = approachPath.offsetDistanceAlong(runwayVec, msfsSdk.UnitType.NMILE.convertTo(-finalLegDistance, msfsSdk.UnitType.GA_RADIAN), WTLineFmsUtils.geoPointCache[0]);
            const runwayIdent = msfsSdk.RunwayUtils.getRunwayNameString(runway.direction, runway.runwayDesignator);
            finalLegIdent !== null && finalLegIdent !== void 0 ? finalLegIdent : (finalLegIdent = `RX${runwayIdent}`);
            const icao = msfsSdk.ICAO.value(msfsSdk.IcaoType.VisualApproach, `${runwayCode}${runwayLetter}`, airport.icaoStruct.ident, finalLegIdent);
            // Add facility to facRepo
            const fafFacility = msfsSdk.UserFacilityUtils.createFromLatLon(icao, fafLatLon.lat, fafLatLon.lon);
            facRepo.add(fafFacility);
            const fafLeg = msfsSdk.FlightPlan.createLeg({
                type: msfsSdk.LegType.TF,
                fixIcaoStruct: icao,
                course: msfsSdk.MagVar.trueToMagnetic(approachPath.bearingAt(fafLatLon), fafLatLon),
                fixTypeFlags: msfsSdk.FixTypeFlags.FAF,
                lat: fafLatLon.lat,
                lon: fafLatLon.lon,
                altDesc: msfsSdk.AltitudeRestrictionType.AtOrAbove,
                altitude1: RUNWAY_THRESHOLD_CROSSING_ALTITUDE + runway.elevation +
                    (Math.tan(msfsSdk.UnitType.DEGREE.convertTo(3, msfsSdk.UnitType.RADIAN)) * msfsSdk.UnitType.NMILE.convertTo(finalLegDistance, msfsSdk.UnitType.METER))
            });
            const runwayLeg = WTLineFmsUtils.buildRunwayLeg(airport, runway, false);
            runwayLeg.altitude1 += RUNWAY_THRESHOLD_CROSSING_ALTITUDE;
            runwayLeg.fixTypeFlags = msfsSdk.FixTypeFlags.MAP;
            const finalLegs = [];
            finalLegs.push(fafLeg);
            finalLegs.push(runwayLeg);
            const proc = {
                name: name !== null && name !== void 0 ? name : `Visual RW${runway.designation}`,
                runway: runway.designation,
                icaos: [],
                transitions: [{ name: 'VECTORS', legs: [] }],
                finalLegs: finalLegs,
                missedLegs: [],
                approachType: msfsSdk.AdditionalApproachType.APPROACH_TYPE_VISUAL,
                approachSuffix: '',
                runwayDesignator: runway.runwayDesignator,
                runwayNumber: runway.direction,
                rnavTypeFlags: msfsSdk.RnavTypeFlags.None,
                rnpAr: false,
                missedApproachRnpAr: false,
            };
            return proc;
        }
        /**
         * Utility method to check whether an approach is authorized for GPS guidance.
         * @param approachType The approach type.
         * @returns True if GPS guidance is authorized, false otherwise.
         */
        static isGpsApproach(approachType) {
            switch (approachType) {
                case ApproachType.APPROACH_TYPE_GPS:
                case ApproachType.APPROACH_TYPE_RNAV:
                    return true;
            }
            return false;
        }
        /**
         * Utility method to check for an approach with a a tunable localizer.
         * @param approachType The approach procedure type
         * @returns True if a localizer needs to be tuned, otherwise false.
         */
        static isLocalizerApproach(approachType) {
            switch (approachType) {
                case ApproachType.APPROACH_TYPE_ILS:
                case ApproachType.APPROACH_TYPE_LDA:
                case ApproachType.APPROACH_TYPE_LOCALIZER:
                case ApproachType.APPROACH_TYPE_LOCALIZER_BACK_COURSE:
                case ApproachType.APPROACH_TYPE_SDF:
                    return true;
            }
            return false;
        }
        /**
         * Gets an approach procedure from a flight plan.
         * @param plan A flight plan.
         * @param destination The detsination airport of the flight plan.
         * @returns The approach procedure from the flight plan, or undefined if the plan has no approach.
         */
        static getApproachFromPlan(plan, destination) {
            let approach = destination.approaches[plan.procedureDetails.approachIndex];
            if (!approach) {
                const visualRwyDesignation = plan.getUserData('visual_approach');
                if (visualRwyDesignation && plan.destinationAirport) {
                    const runway = msfsSdk.RunwayUtils.matchOneWayRunwayFromDesignation(destination, visualRwyDesignation);
                    if (runway) {
                        approach = {
                            name: `VISUAL ${visualRwyDesignation}`,
                            runway: runway.designation,
                            icaos: [],
                            transitions: [],
                            finalLegs: [],
                            missedLegs: [],
                            approachType: msfsSdk.AdditionalApproachType.APPROACH_TYPE_VISUAL,
                            approachSuffix: '',
                            runwayDesignator: runway.runwayDesignator,
                            runwayNumber: runway.direction,
                            rnavTypeFlags: msfsSdk.RnavTypeFlags.None,
                            rnpAr: false,
                            missedApproachRnpAr: false,
                        };
                    }
                }
            }
            return approach;
        }
        /**
         * Checks whether a flight plan has an approach loaded.
         * @param plan A flight plan.
         * @returns Whether the flight plan has an approach loaded.
         */
        static isApproachLoaded(plan) {
            return plan.procedureDetails.approachIndex >= 0 || (plan.getUserData('visual_approach') !== undefined && plan.destinationAirport !== undefined);
        }
        /**
         * Checks whether a plan has a vectors-to-final approach loaded.
         * @param plan A flight plan.
         * @returns Whether the flight plan has a vectors-to-final approach loaded.
         */
        static isVtfApproachLoaded(plan) {
            return !!WTLineFmsUtils.getApproachVtfLeg(plan);
        }
        /**
         * Gets the vectors-to-final leg of a flight plan.
         * @param plan A flight plan.
         * @returns The vectors-to-final leg of the flight plan, or undefined if one could not be found.
         */
        static getApproachVtfLeg(plan) {
            if (!WTLineFmsUtils.isApproachLoaded(plan) || plan.procedureDetails.approachTransitionIndex >= 0) {
                return undefined;
            }
            // There should only be one approach segment
            for (const approachSegment of plan.segmentsOfType(msfsSdk.FlightPlanSegmentType.Approach)) {
                return approachSegment.legs.find(leg => msfsSdk.BitFlags.isAll(leg.flags, exports.WT21LegDefinitionFlags.VectorsToFinal) && msfsSdk.BitFlags.isAll(leg.leg.fixTypeFlags, msfsSdk.FixTypeFlags.FAF));
            }
            return undefined;
        }
        /**
         * Gets the procedure index and transition index from procedure details of the lateral plan based on segment type.
         * @param segmentType The segment type.
         * @param lateralPlan The lateral flight plan.
         * @returns an array of procedureIndex, transitionIndex.
         */
        static getProcedureIndexAndTransitionIndexFromSegmentType(segmentType, lateralPlan) {
            switch (segmentType) {
                case msfsSdk.FlightPlanSegmentType.Departure:
                    return [lateralPlan.procedureDetails.departureIndex, lateralPlan.procedureDetails.departureTransitionIndex];
                case msfsSdk.FlightPlanSegmentType.Arrival:
                    return [lateralPlan.procedureDetails.arrivalIndex, lateralPlan.procedureDetails.arrivalTransitionIndex];
                case msfsSdk.FlightPlanSegmentType.Approach:
                    return [lateralPlan.procedureDetails.approachIndex, lateralPlan.procedureDetails.approachTransitionIndex];
            }
            return [-1, -1];
        }
        /**
         * Combiner method to get a procedure name as a string for the FPLN Page.
         * @param segmentType The segment type.
         * @param facility The facility.
         * @param procedureIndex The procedure index.
         * @param transitionIndex The transition index.
         * @returns the name as a string.
         */
        static getProcedureNameAsString(segmentType, facility, procedureIndex, transitionIndex) {
            if (facility === undefined) {
                return 'NO FACILITY';
            }
            switch (segmentType) {
                case msfsSdk.FlightPlanSegmentType.Departure:
                    return this.getDepartureNameAsString(facility, procedureIndex);
                case msfsSdk.FlightPlanSegmentType.Arrival:
                    if (transitionIndex !== undefined) {
                        return this.getArrivalNameAsString(facility, procedureIndex, transitionIndex);
                    }
                    break;
                case msfsSdk.FlightPlanSegmentType.Approach:
                    if (procedureIndex === -1 && transitionIndex === -1) {
                        // must be visual
                        return 'VISUAL';
                    }
                    else if (transitionIndex !== undefined) {
                        return this.getApproachNameAsString(facility, procedureIndex, transitionIndex);
                    }
            }
            return 'PROC NAME ERROR';
        }
        /**
         * Gets the name of a departure procedure as a string.
         * @param facility The Facility.
         * @param procedureIndex The procedure index.
         * @returns The name of the departure procedure.
         */
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        static getDepartureNameAsString(facility, procedureIndex) {
            // let name = '';
            const departure = facility.departures[procedureIndex];
            // if (runway) {
            //   name += `RW${runway.designation}.`;
            // }
            // const transition = departure.enRouteTransitions[transitionIndex];
            // if (transition !== undefined && transitionIndex > -1 && transition.legs.length > 0) {
            //   name += `${departure.name}.${ICAO.getIdent(transition.legs[transition.legs.length - 1].fixIcao)}`;
            // } else if (departure.commonLegs.length > 0) {
            //   name += `${departure.name}.${ICAO.getIdent(departure.commonLegs[departure.commonLegs.length - 1].fixIcao)}`;
            // } else {
            //   name += `${departure.name}`;
            // }
            return `${departure.name}`;
        }
        /**
         * Gets the name of a arrival procedure as a string.
         * @param facility The airport to which the arrival belongs.
         * @param procedureIndex An arrival procedure index.
         * @param transitionIndex The index of the arrival enroute transition.
         * @returns The name of the arrival procedure.
         */
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        static getArrivalNameAsString(facility, procedureIndex, transitionIndex) {
            const arrival = facility.arrivals[procedureIndex];
            // TODO We may need to add back the transition name
            const transition = arrival.enRouteTransitions[transitionIndex];
            if (transition !== undefined && transitionIndex > -1 && transition.legs.length > 0) {
                return `${msfsSdk.ICAO.getIdent(transition.legs[0].fixIcao)}.${arrival === null || arrival === void 0 ? void 0 : arrival.name}`;
            }
            else {
                return `${arrival === null || arrival === void 0 ? void 0 : arrival.name}`;
            }
            // else if (arrival.commonLegs.length > 0) {
            //   name += `${ICAO.getIdent(arrival.commonLegs[0].fixIcao)}.${arrival?.name}`;
            // }
            // if (runway) {
            //   name += `.RW${runway.designation}`;
            // }
            // return `${arrival?.name}`;
        }
        /**
         * Utility method to analyze an approach for its name components and
         * pack them into a custom type.
         * @param proc The approach procedure.
         * @param transitionIndex The transition index.
         * @param includeTransition Whether to include the transition identifier.
         * @returns The name as an ApproachNameParts
         */
        static getApproachNameAsParts(proc, transitionIndex, includeTransition = true) {
            let type;
            switch (proc.approachType) {
                case ApproachType.APPROACH_TYPE_GPS:
                    type = 'GPS';
                    break;
                case ApproachType.APPROACH_TYPE_VOR:
                    type = 'VOR';
                    break;
                case ApproachType.APPROACH_TYPE_NDB:
                    type = 'NDB';
                    break;
                case ApproachType.APPROACH_TYPE_ILS:
                    type = 'ILS';
                    break;
                case ApproachType.APPROACH_TYPE_LOCALIZER:
                    type = 'LOC';
                    break;
                case ApproachType.APPROACH_TYPE_SDF:
                    type = 'SDF';
                    break;
                case ApproachType.APPROACH_TYPE_LDA:
                    type = 'LDA';
                    break;
                case ApproachType.APPROACH_TYPE_VORDME:
                    type = 'V/D';
                    break;
                case ApproachType.APPROACH_TYPE_NDBDME:
                    type = 'N/D';
                    break;
                case ApproachType.APPROACH_TYPE_RNAV:
                    type = 'RNV';
                    break;
                case ApproachType.APPROACH_TYPE_LOCALIZER_BACK_COURSE:
                    type = 'B/C';
                    break;
                case msfsSdk.AdditionalApproachType.APPROACH_TYPE_VISUAL:
                    type = 'RW';
                    break;
                default:
                    type = '???';
                    break;
            }
            let transition = '';
            if (includeTransition) {
                transition = transitionIndex > -1 && proc.transitions.length > 0 ? proc.transitions[transitionIndex].name
                    : transitionIndex === 0 && proc.transitions.length === 0 && proc.finalLegs.length > 0 ? msfsSdk.ICAO.getIdent(proc.finalLegs[0].fixIcao)
                        : 'VECTORS';
            }
            return {
                type: type,
                suffix: proc.approachSuffix ? proc.approachSuffix : undefined,
                runway: proc.runwayNumber === 0 ? undefined : msfsSdk.RunwayUtils.getRunwayNameString(proc.runwayNumber, proc.runwayDesignator, true),
                transition: transition
            };
        }
        /**
         * Utility method that gets an approach and returns its name as a flat
         * string suitable for use in embedded text content.
         * @param facility The Facility.
         * @param procedureIndex The approach index.
         * @param transitionIndex The index of the approach transition.
         * @param includeTransition Whether to include the transition identifier.
         * @param padSuffix Whether to include space for the suffix even where there isn't one.
         * @returns The formatted name as a string.
         */
        static getApproachNameAsString(facility, procedureIndex, transitionIndex, includeTransition = true, padSuffix = false) {
            const approach = facility.approaches[procedureIndex];
            const parts = WTLineFmsUtils.getApproachNameAsParts(approach, transitionIndex, includeTransition);
            let name = parts.transition ? parts.transition + '.' + parts.type : parts.type;
            parts.suffix && (name += ` ${parts.suffix}`);
            padSuffix && (name += parts.suffix ? '' : '  ');
            parts.runway && (name += ` ${parts.runway}`);
            return name;
        }
        /**
         * Checks whether an approach has a primary NAV frequency based on its type. Only approaches of the following types
         * have primary NAV frequencies: ILS, LOC (BC), LDA, SDF, VOR(DME).
         * @param approach The approach to check.
         * @returns Whether the specified approach has a primary NAV frequency based on its type.
         */
        static approachHasNavFrequency(approach) {
            switch (approach.approachType) {
                case ApproachType.APPROACH_TYPE_ILS:
                case ApproachType.APPROACH_TYPE_LOCALIZER:
                case ApproachType.APPROACH_TYPE_LOCALIZER_BACK_COURSE:
                case ApproachType.APPROACH_TYPE_LDA:
                case ApproachType.APPROACH_TYPE_SDF:
                case ApproachType.APPROACH_TYPE_VOR:
                case ApproachType.APPROACH_TYPE_VORDME:
                    return true;
                default:
                    return false;
            }
        }
        /**
         * Gets the nominal leg from which a specified flight plan leg originates. The nominal from leg excludes any legs
         * which are part of a direct to or vectors-to-final sequence.
         * @param plan A flight plan.
         * @param segmentIndex The index of the segment containing the leg for which to get the from leg.
         * @param segmentLegIndex The index of the leg for which to get the from leg in its segment.
         * @returns The nominal leg from which the specified flight plan leg originates.
         */
        static getNominalFromLeg(plan, segmentIndex, segmentLegIndex) {
            let leg = plan.getPrevLeg(segmentIndex, segmentLegIndex);
            if (!leg) {
                return undefined;
            }
            for (leg of plan.legs(true, plan.getLegIndexFromLeg(leg))) {
                if (!msfsSdk.BitFlags.isAny(leg.flags, exports.WT21LegDefinitionFlags.DirectTo | exports.WT21LegDefinitionFlags.VectorsToFinal)) {
                    return leg;
                }
            }
            return undefined;
        }
        /**
         * Gets the global leg index of the nominal leg from which a specified flight plan leg originates. The nominal from
         * leg excludes any legs which are part of a direct to or vectors-to-final sequence.
         * @param plan A flight plan.
         * @param segmentIndex The index of the segment containing the leg for which to get the from leg.
         * @param segmentLegIndex The index of the leg for which to get the from leg in its segment.
         * @returns The nominal leg from which the specified flight plan leg originates.
         */
        static getNominalFromLegIndex(plan, segmentIndex, segmentLegIndex) {
            let leg = plan.getPrevLeg(segmentIndex, segmentLegIndex);
            if (!leg) {
                return -1;
            }
            let index = plan.getLegIndexFromLeg(leg);
            for (leg of plan.legs(true, index)) {
                if (!msfsSdk.BitFlags.isAny(leg.flags, exports.WT21LegDefinitionFlags.DirectTo | exports.WT21LegDefinitionFlags.VectorsToFinal)) {
                    return index;
                }
                index--;
            }
            return -1;
        }
        /**
         * Returns the index of the first previous leg starting from a given index whose termination is
         * defined (i.e. not a (VECT) or a discontinuity), wrapping around to the end of the plan if necessary
         * @param plan the flight plan
         * @param fromIndex the index from which to start searching for the previous leg with a defined termination. If the value is
         * `undefined`, the search starts from the end of the flight plan (inclusively).
         * @returns a number, -1 if no such leg is found
         */
        static getPreviousLegWithDefinedTermination(plan, fromIndex) {
            if (fromIndex !== undefined && (fromIndex > plan.length - 1 || fromIndex < 0)) {
                return -1;
            }
            const indexToUse = fromIndex !== null && fromIndex !== void 0 ? fromIndex : plan.length;
            for (let i = 0; i < plan.length; i++) {
                const index = (plan.length + indexToUse - 1 - i) % plan.length; // Handles wrap-around
                const leg = plan.getLeg(index);
                if (msfsSdk.FlightPlanUtils.isDiscontinuityLeg(leg.leg.type) || msfsSdk.FlightPlanUtils.isManualDiscontinuityLeg(leg.leg.type)) {
                    continue;
                }
                return index;
            }
            return -1;
        }
        /**
         * Returns the index of the next leg starting from a given index whose termination is
         * defined (i.e. not a (VECT) or a discontinuity), wrapping around to the start of the plan if necessary
         * @param plan the flight plan
         * @param fromIndex the index from which to start searching for the next leg with a defined termination. If the value is
         * `undefined`, the search starts from the start of the flight plan (inclusively).
         * @returns a number, -1 if no such leg is found
         */
        static getNextLegWithDefinedTermination(plan, fromIndex) {
            if (fromIndex !== undefined && (fromIndex > plan.length - 1 || fromIndex < 0)) {
                return -1;
            }
            const indexToUse = fromIndex !== null && fromIndex !== void 0 ? fromIndex : -1;
            for (let i = 0; i < plan.length; i++) {
                const index = (plan.length + indexToUse + 1 + i) % plan.length;
                const leg = plan.getLeg(index);
                if (msfsSdk.FlightPlanUtils.isDiscontinuityLeg(leg.leg.type) || msfsSdk.FlightPlanUtils.isManualDiscontinuityLeg(leg.leg.type)) {
                    continue;
                }
                return index;
            }
            return -1;
        }
        /** Copied from the CJ4 mod
         * @param value The scratchpad value.
         * @param verticalData The existing leg vertical data.
         * @returns False if invalid entry. */
        static parseConstraintInput(value, verticalData) {
            let re = /(\.?\d*)\/(F?|FL?)(-?\d+)([AB]?)(F?|FL?)(-?\d+)?([AB]?)/;
            // 1 = speed
            // 2 = F/FL
            // 3 = ALT
            // 4 = A/B
            // 5 = F/FL
            // 6 = ALT
            // 7 = A/B
            let match = value.match(re);
            if (!match) {
                // no match, input without speed?
                // eslint-disable-next-line no-useless-escape
                re = /()(F?|FL?)([\.-]?\d+)([AB]?)(F?|FL?)(-?\d+)?([AB]?)/;
                match = value.match(re);
                if (!match) {
                    return false;
                }
                // if 0 <= alt < 500 and no FL it's a speed, if negative it's an altitude
                if (match[2] === '' && match[3] !== '' && isFinite(match[3])) {
                    const speed = Number(match[3]);
                    if (speed >= 0 && speed < 500) {
                        match[1] = speed;
                        match[3] = '';
                    }
                }
            }
            // speed
            if (match[1] !== '') {
                const speed = Number(match[1]);
                if (isFinite(speed) && speed >= 100 && speed < 500) {
                    verticalData.speed = speed;
                    verticalData.speedUnit = msfsSdk.SpeedUnit.IAS;
                    verticalData.speedDesc = msfsSdk.SpeedRestrictionType.AtOrBelow;
                }
                else if (isFinite(speed) && speed >= 0.10 && speed <= 0.99) {
                    verticalData.speed = speed;
                    verticalData.speedUnit = msfsSdk.SpeedUnit.MACH;
                    verticalData.speedDesc = msfsSdk.SpeedRestrictionType.AtOrBelow;
                }
                else {
                    return false;
                }
            }
            // alt 1
            if (match[3] !== '') {
                const fl = match[2];
                let alt = Number(match[3]);
                if (isFinite(alt)) {
                    const multi = (fl === 'F' || fl === 'FL') ? 100 : 1;
                    alt *= multi;
                    if (alt >= -1300 && alt <= 65000) {
                        verticalData.altitude1 = msfsSdk.UnitType.FOOT.convertTo(alt, msfsSdk.UnitType.METER);
                        // alt desc
                        if (match[4] !== '') {
                            verticalData.altDesc = (match[4] === 'A') ? msfsSdk.AltitudeRestrictionType.AtOrAbove : msfsSdk.AltitudeRestrictionType.AtOrBelow;
                        }
                        else {
                            verticalData.altDesc = msfsSdk.AltitudeRestrictionType.At;
                        }
                    }
                    else {
                        return false;
                    }
                }
                else {
                    return false;
                }
            }
            // alt 2
            if (match[6] !== '' && match[6] !== undefined) {
                const fl = match[5];
                let alt = Number(match[6]);
                if (isFinite(alt)) {
                    const multi = (fl === 'F' || fl === 'FL') ? 100 : 1;
                    alt *= multi;
                    if (alt >= -1300 && alt <= 65000) {
                        verticalData.altitude2 = msfsSdk.UnitType.FOOT.convertTo(alt, msfsSdk.UnitType.METER);
                        // alt desc
                        if (match[7] !== '') {
                            verticalData.altitude2 = verticalData.altitude1;
                            verticalData.altitude1 = msfsSdk.UnitType.FOOT.convertTo(alt, msfsSdk.UnitType.METER);
                            verticalData.altDesc = msfsSdk.AltitudeRestrictionType.Between;
                        }
                        else {
                            verticalData.altDesc = msfsSdk.AltitudeRestrictionType.At;
                        }
                    }
                    else {
                        return false;
                    }
                }
                else {
                    return false;
                }
            }
            return true;
        }
        /**
         * Method to get the FMS FPA display data for a leg from a VNavConstraint and VNavLeg.
         * @param vnavLeg The VNav Leg from the vertical flight plan that cooresponds to this leg index.
         * @param vnavConstraint The VNav Constraint from the Vertical Flight Plan that cooresponds to this leg index.
         * @param phase The vertical flight phase of this leg.
         * @returns A string to display on the FMC.
         */
        static getFpaDisplayForLegs(vnavLeg, vnavConstraint, phase) {
            let display;
            if (vnavLeg.invalidConstraintAltitude !== undefined) {
                display = `${phase === msfsSdk.VerticalFlightPhase.Climb ? '↑' : '↓'}[s-text yellow]`;
            }
            else if ((vnavConstraint === null || vnavConstraint === void 0 ? void 0 : vnavConstraint.type) === 'climb' || (vnavConstraint === null || vnavConstraint === void 0 ? void 0 : vnavConstraint.type) === 'missed') {
                display = '↑[s-text green]';
            }
            else if (vnavConstraint !== undefined) {
                display = vnavLeg.fpa.toPrecision(2) + '°     ↓[s-text green]';
            }
            else {
                display = '';
            }
            return display;
        }
        /**
         * Method to get the FMS constraint display data from a verticalData object.
         * @param performancePlanData performance plan data
         * @param verticalData The Vertical Data object for the leg.
         * @param transitionAltitude The transition altitude that applies to the constraint.
         * @param constraintInvalid If the constraint is invalid.
         * @param isRunway If the constraint is a runway.
         * @returns A string to display on the FMC.
         */
        static getConstraintDisplayForLegs(performancePlanData, verticalData, transitionAltitude = 18000, constraintInvalid, isRunway) {
            let display;
            if (verticalData.speed && verticalData.speed > 0) {
                if (verticalData.speedUnit === msfsSdk.SpeedUnit.MACH) {
                    display = (verticalData.speed.toFixed(2).substring(1).padStart(3, ' ') + '/');
                }
                else {
                    display = (verticalData.speed.toFixed(0).padStart(3, ' ') + '/');
                }
            }
            else {
                display = '---/';
            }
            // Makes sure that the left side, including the / is always green, in case the right side needs to be yellow
            display += '[green]';
            if (isRunway) {
                display += 'RWY '.padStart(6, ' ');
            }
            else {
                switch (verticalData.altDesc) {
                    case msfsSdk.AltitudeRestrictionType.At:
                        display += WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude1, transitionAltitude);
                        display += ' ';
                        break;
                    case msfsSdk.AltitudeRestrictionType.AtOrAbove:
                        display += WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude1, transitionAltitude) + 'A';
                        break;
                    case msfsSdk.AltitudeRestrictionType.AtOrBelow:
                        display += WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude1, transitionAltitude) + 'B';
                        break;
                    case msfsSdk.AltitudeRestrictionType.Between:
                        display += (WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude2, transitionAltitude) + 'A'
                            + WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude1, transitionAltitude) + 'B').replace(/ /g, '');
                        break;
                    case msfsSdk.AltitudeRestrictionType.Unused:
                        display += '----- ';
                }
            }
            // Flight plan altitude constraints that exceed the
            // Cruise Altitude (CRZ ALT) specified by the crew
            // on the PERF INIT page show in yellow on the
            // ACT/MOD LEGS page
            let crzAlt = performancePlanData.cruiseAltitude.get();
            crzAlt = crzAlt == null ? null : crzAlt;
            let exceedsCrzAlt = false;
            if ([msfsSdk.AltitudeRestrictionType.At, msfsSdk.AltitudeRestrictionType.AtOrAbove].includes(verticalData.altDesc)) {
                if (crzAlt && msfsSdk.UnitType.METER.convertTo(verticalData.altitude1, msfsSdk.UnitType.FOOT) > crzAlt) {
                    exceedsCrzAlt = true;
                }
            }
            else if (verticalData.altDesc === msfsSdk.AltitudeRestrictionType.Between) {
                // We only care about the above portion, which in this case is altitude2
                if (crzAlt && msfsSdk.UnitType.METER.convertTo(verticalData.altitude2, msfsSdk.UnitType.FOOT) > crzAlt) {
                    exceedsCrzAlt = true;
                }
            }
            if (exceedsCrzAlt || constraintInvalid) {
                display += '[yellow]';
            }
            else {
                display += '[green]';
            }
            return display;
        }
        /**
         * Method to get the FMS constraint display data from a verticalData object
         * @param verticalData is the Vertical Data object for the leg
         * @param transitionAltitude is the transition altitude that applies to the constraint
         * @returns A string to display on the FMC
         */
        static getConstraintDisplayForDirectPage(verticalData, transitionAltitude = 18000) {
            let display;
            switch (verticalData.altDesc) {
                case msfsSdk.AltitudeRestrictionType.At:
                    display = WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude1, transitionAltitude);
                    break;
                case msfsSdk.AltitudeRestrictionType.AtOrAbove:
                    display = WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude1, transitionAltitude);
                    break;
                case msfsSdk.AltitudeRestrictionType.AtOrBelow:
                    display = WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude1, transitionAltitude);
                    break;
                case msfsSdk.AltitudeRestrictionType.Between:
                    display = WTLineFmsUtils.parseAltitudeForDisplay(verticalData.altitude2, transitionAltitude);
                    break;
                case msfsSdk.AltitudeRestrictionType.Unused:
                    display = '-----';
            }
            return display + '>[green]';
        }
        /**
         * Gets an altitude for display with padding, Flight Level Handling
         * @param altitudeMeters the altitude IN METERS to evaluate
         * @param transitionAltitudeFeet the transition altitude IN FEET to evaluate
         * @returns A display string
         */
        static parseAltitudeForDisplay(altitudeMeters, transitionAltitudeFeet) {
            const altitudeFeet = Math.round(msfsSdk.UnitType.METER.convertTo(altitudeMeters, msfsSdk.UnitType.FOOT));
            transitionAltitudeFeet = Math.round(transitionAltitudeFeet);
            if (altitudeFeet >= transitionAltitudeFeet) {
                return 'FL' + (altitudeFeet / 100).toFixed(0).padStart(3, '0');
            }
            return altitudeFeet.toFixed(0).padStart(5, ' ');
        }
        /**
         * Gets a DTK and Distance string for the FMC Legs Page Display.
         * @param leg The Leg Definition.
         * @param isToLeg Whether the leg is the TO loeg or not.
         * @param ppos The plane's present position.
         * @param distance A manual distance to calculate with.
         * @returns A Display string.
         */
        static parseDtkDistanceForDisplay(leg, isToLeg, ppos, distance) {
            if (!leg.calculated) {
                return ' ---°';
            }
            const legType = leg.leg.type;
            let dtkString = '';
            if (WTLineFmsUtils.isHoldAtLeg(legType)) {
                return ' HOLD AT';
            }
            else if (legType === msfsSdk.LegType.PI) {
                return ' P-TURN';
            }
            else if (!isToLeg && legType === msfsSdk.LegType.DF) {
                dtkString += ' (DIR)';
            }
            else {
                let dtk;
                if (isToLeg && msfsSdk.BitFlags.isAll(leg.flags, exports.WT21LegDefinitionFlags.DirectTo) && (legType === msfsSdk.LegType.DF || legType === msfsSdk.LegType.CF)) {
                    dtk = WTLineFmsUtils.getDirectToCourse(leg);
                }
                else if (WTLineFmsUtils.shouldShowLegCourse(legType)) {
                    // For course and heading leg types, we show the actual course of the leg, instead of the initial dtk,
                    // because the initial dtk could be different if you have to turn first,
                    // and for these leg types the specific course or heading to fly is more important.
                    dtk = leg.leg.course;
                }
                else {
                    dtk = leg.calculated.initialDtk;
                }
                if (dtk) {
                    dtk = Math.round(dtk);
                    if (dtk === 0) {
                        dtk = 360;
                    }
                }
                dtkString += dtk ? (' ' + dtk.toString().padStart(3, '0') + '°') : ' ---°';
                if (WTLineFmsUtils.isHeadingToLeg(legType)) {
                    dtkString += 'H';
                }
                if (legType === msfsSdk.LegType.AF || legType === msfsSdk.LegType.RF || legType === msfsSdk.LegType.VI) {
                    const letter = leg.leg.turnDirection === msfsSdk.LegTurnDirection.Left ? 'L' : leg.leg.turnDirection === msfsSdk.LegTurnDirection.Right ? 'R' : ' ';
                    dtkString = dtkString.replace(/^./, letter);
                }
            }
            dtkString = dtkString.padEnd(6, ' ');
            const distanceActual = distance !== undefined ? distance : msfsSdk.UnitType.METER.convertTo(leg.calculated.distance, msfsSdk.UnitType.NMILE);
            const distanceString = DISTANCE_FORMATTER(distanceActual).padStart(4, ' ') + 'NM';
            return dtkString + distanceString;
        }
        /**
         * Checks if leg type is a "heading to" leg type.
         * @param legType The LegType.
         * @returns Whether the leg type is a "heading to" leg type.
         * @deprecated use {@link FlightPlanUtils.isHeadingToLeg} instead
         */
        static isHeadingToLeg(legType) {
            return headingToLegTypes.includes(legType);
        }
        /**
         * Checks if leg type is a "hold at" leg type.
         * @param legType The LegType.
         * @returns Whether the leg type is a "hold at" leg type.
         * @deprecated use {@link FlightPlanUtils.isHoldLeg} instead
         */
        static isHoldAtLeg(legType) {
            return holdAtLegTypes.includes(legType);
        }
        /**
         * Checks if leg type is an "to altitude" leg type.
         * @param legType The LegType.
         * @returns Whether the leg type is a "to altitude" leg type.
         * @deprecated use {@link FlightPlanUtils.isAltitudeLeg } instead
         */
        static isAltitudeLeg(legType) {
            return altitudeLegTypes.includes(legType);
        }
        /**
         * Checks if leg type is a "course to" leg type.
         * @param legType The LegType.
         * @returns Whether the leg type is a "course to" leg type.
         */
        static isCourseToLeg(legType) {
            return courseToLegTypes.includes(legType);
        }
        /**
         * Checks if leg type is a "discontinuity" leg type.
         * @param legType The LegType.
         * @returns Whether the leg type is a "discontinuity" leg type.
         * @deprecated use {@link FlightPlanUtils.isDiscontinuityLeg} instead
         */
        static isDiscontinuityLeg(legType) {
            return discontinuityLegTypes.includes(legType);
        }
        /**
         * Checks if leg type is a "vectors" leg type.
         * @param legType The LegType.
         * @returns Whether the leg type is a "vectors" leg type.
         * @deprecated use {@link FlightPlanUtils.isManualDiscontinuityLeg} instead
         */
        static isVectorsLeg(legType) {
            return vectorsTypes.includes(legType);
        }
        /**
         * Checks if leg type is a course or heading leg,
         * which should have the leg course shown instead of the initial dtk.
         * @param legType The LegType.
         * @returns Whether the leg type is a course or heading leg.
         */
        static shouldShowLegCourse(legType) {
            return showCourseLegTypes.includes(legType);
        }
        /**
         * Gets the direct to magnetic course from the leg vectors.
         * @param leg The Leg Definition
         * @returns the magnetic course.
         */
        static getDirectToCourse(leg) {
            let course = 360;
            if (leg.leg.type === msfsSdk.LegType.DF && leg.calculated !== undefined) {
                const vector = leg.calculated.flightPath[leg.calculated.flightPath.length - 1];
                if (vector !== undefined) {
                    const circle = msfsSdk.FlightPathUtils.setGeoCircleFromVector(vector, this.geoCircleCache[0]);
                    // If it is a great circle, then it's basically the "straight" part of the path, so we want to get the bearing at the start,
                    // otherwise it's the turn, so we want the bearing from the end of the turn.
                    const point = circle.isGreatCircle()
                        ? this.geoPointCache[0].set(vector.startLat, vector.startLon)
                        : this.geoPointCache[0].set(vector.endLat, vector.endLon);
                    course = circle.bearingAt(point, Math.PI);
                    course = msfsSdk.MagVar.trueToMagnetic(course, msfsSdk.MagVar.get(point));
                }
            }
            else if (leg.leg.type === msfsSdk.LegType.CF && leg.calculated !== undefined) {
                course = leg.leg.course;
            }
            return course;
        }
        /**
         * Returns an airway with a given ident crossing a facility with a given ICAO
         * @param facLoader The facility loader.
         * @param icao The icao of the facility to check.
         * @param airwayIdent The ident of the airway to search for.
         * @returns The airway object or undefined
         */
        static async getAirwayFromFacility(facLoader, icao, airwayIdent) {
            const facility = await facLoader.tryGetFacility(msfsSdk.FacilityType.Intersection, icao);
            if (facility === null) {
                return undefined;
            }
            const matchedRoute = facility.routes.find((r) => r.name === airwayIdent);
            if (!matchedRoute) {
                return undefined;
            }
            let airway;
            try {
                airway = await facLoader.getAirway(matchedRoute.name, matchedRoute.type, icao);
            }
            catch (e) {
                return undefined;
            }
            return airway;
        }
        /**
         * Checks for an airway at a leg and returns the airway or undefined
         * @param facLoader The facility loader.
         * @param icao The icao of the entry to check.
         * @param airwayName The airway to search for.
         * @returns The airway object or undefined
         * @deprecated use {@link getAirwayFromFacility} instead
         */
        static async isAirwayAtLeg(facLoader, icao, airwayName) {
            const facility = await facLoader.getFacility(msfsSdk.FacilityType.Intersection, icao);
            if (facility) {
                const matchedRoute = facility.routes.find((r) => r.name === airwayName);
                if (matchedRoute) {
                    const airway = await facLoader.getAirway(matchedRoute.name, matchedRoute.type, icao);
                    return airway;
                }
            }
            return undefined;
        }
        /**
         * Checks for an airway exit at a given icao.
         * @param airway The Airway Object.
         * @param icao The icao of the entry to check.
         * @returns The Intersection Facility if the leg is a valid exit to the airway.
         */
        static isLegValidAirwayExit(airway, icao) {
            return airway.waypoints.find((w) => w.icao === icao);
        }
        /**
         * Checks for an airway exit matching an input ident
         * @param airway The AirwayObject.
         * @param ident The Ident to search for.
         * @returns The Intersection Facility if the leg is a valid exit to the airway.
         */
        static matchIdentToAirway(airway, ident) {
            return airway.waypoints.find((w) => msfsSdk.ICAO.getIdent(w.icao) === ident);
        }
        /**
         * Checks whether a leg should appear on the Direct To Page based on leg type.
         * @param leg The FlightPlanLeg to evaluate.
         * @returns whether or not the leg should appear on the Direct To page.
         */
        static canLegBeSelectedOnDirectPage(leg) {
            switch (leg.type) {
                case msfsSdk.LegType.CA:
                case msfsSdk.LegType.FA:
                case msfsSdk.LegType.VA:
                case msfsSdk.LegType.FM:
                case msfsSdk.LegType.VM:
                case msfsSdk.LegType.HA:
                case msfsSdk.LegType.HM:
                case msfsSdk.LegType.HF:
                case msfsSdk.LegType.PI:
                case msfsSdk.LegType.CI:
                case msfsSdk.LegType.VI:
                case msfsSdk.LegType.CR:
                case msfsSdk.LegType.VR:
                    return false;
                default:
                    return true;
            }
        }
        /**
         * Builds leg names using default nomenclature.
         * @param leg The leg to build a name for.
         * @returns The name of the leg.
         */
        static buildWT21LegName(leg) {
            // Name for PPOS hold leg
            if (leg.fixIcao === msfsSdk.ICAO.emptyIcao && WTLineFmsUtils.isHoldAtLeg(leg.type)) {
                return 'PPOS';
            }
            let legDistanceNM;
            switch (leg.type) {
                case msfsSdk.LegType.CA:
                case msfsSdk.LegType.FA:
                case msfsSdk.LegType.VA:
                    return `(${msfsSdk.UnitType.METER.convertTo(leg.altitude1, msfsSdk.UnitType.FOOT).toFixed(0)})`;
                case msfsSdk.LegType.FM:
                case msfsSdk.LegType.VM:
                    return '(VECT)';
                case msfsSdk.LegType.FC:
                    legDistanceNM = Math.round(msfsSdk.UnitType.METER.convertTo(leg.distance, msfsSdk.UnitType.NMILE));
                    return `D${leg.course.toFixed(0).padStart(3, '0')}${String.fromCharCode(64 + Utils.Clamp(legDistanceNM, 1, 26))}`;
                case msfsSdk.LegType.CD:
                case msfsSdk.LegType.FD:
                case msfsSdk.LegType.VD:
                    legDistanceNM = msfsSdk.UnitType.METER.convertTo(leg.distance, msfsSdk.UnitType.NMILE);
                    return `${msfsSdk.ICAO.getIdent(leg.originIcao)}${legDistanceNM.toFixed(1)}`;
                case msfsSdk.LegType.CR:
                case msfsSdk.LegType.VR:
                    return `${msfsSdk.ICAO.getIdent(leg.originIcao)}${leg.theta.toFixed(0)}`;
                case msfsSdk.LegType.CI:
                case msfsSdk.LegType.VI:
                case msfsSdk.LegType.PI:
                    return '(INTC)';
                default:
                    return msfsSdk.ICAO.getIdent(leg.fixIcao);
            }
        }
        /**
         * Reconciles a flight plan's Direct-To data with its internal leg structure. Scans the legs of the flight plan for
         * Direct-To legs and sets the segment index and segment leg index of the plan's Direct-To data to point to the leg
         * immediately preceding the first Direct-To leg found, or to -1 for both if the plan contains no Direct-To legs.
         * @param plan A flight plan.
         */
        static reconcileDirectToData(plan) {
            // Scan flight plan for DTO legs
            for (let i = 0; i < plan.segmentCount; i++) {
                const segment = plan.getSegment(i);
                for (let j = 0; j < segment.legs.length; j++) {
                    const leg = segment.legs[j];
                    if (msfsSdk.BitFlags.isAll(leg.flags, exports.WT21LegDefinitionFlags.DirectTo)) {
                        plan.directToData.segmentIndex = i;
                        plan.directToData.segmentLegIndex = j - 1;
                        return;
                    }
                }
            }
            plan.directToData.segmentIndex = -1;
            plan.directToData.segmentLegIndex = -1;
        }
        /**
         * Removes the direct to existing legs from the primary flight plan. If a direct to existing is currently active,
         * this will effectively cancel it.
         * @param plan The flight plan.
         * @param lateralLegIndex The index of the leg to set as the active lateral leg after the removal operation. Defaults
         * @param calculate Whether to calculate the flight plan
         * to the index of the current active primary flight plan leg.
         */
        static removeDirectToExisting(plan, lateralLegIndex, calculate = true) {
            const directToData = plan.directToData;
            if (directToData && directToData.segmentIndex > -1) {
                plan.removeLeg(directToData.segmentIndex, directToData.segmentLegIndex + 1, true);
                plan.removeLeg(directToData.segmentIndex, directToData.segmentLegIndex + 1, true);
                plan.removeLeg(directToData.segmentIndex, directToData.segmentLegIndex + 1, true);
                const activateIndex = lateralLegIndex !== null && lateralLegIndex !== void 0 ? lateralLegIndex : plan.activeLateralLeg;
                const adjustedActivateIndex = activateIndex - Utils.Clamp(activateIndex - (plan.getSegment(directToData.segmentIndex).offset + directToData.segmentLegIndex), 0, 3);
                plan.setDirectToData(-1, true);
                plan.setCalculatingLeg(adjustedActivateIndex);
                plan.setLateralLeg(adjustedActivateIndex);
                if (calculate) {
                    plan.calculate(0);
                }
            }
        }
        /**
         * Removes all of a flight plan's Direct-To data, but from the DirectToData object and from any legs in the plan.
         * Scans the legs of the flight plan for Direct-To legs and removes them.
         * @param plan A flight plan.
         */
        static removeAllDirectToData(plan) {
            // Scan flight plan for DTO legs
            for (let i = 0; i < plan.segmentCount; i++) {
                const segment = plan.getSegment(i);
                for (let j = 0; j < segment.legs.length; j++) {
                    const leg = segment.legs[j];
                    if (msfsSdk.BitFlags.isAll(leg.flags, exports.WT21LegDefinitionFlags.DirectTo)) {
                        plan.removeLeg(i, j, true);
                    }
                }
            }
            plan.setDirectToData(-1, true);
        }
        /**
         * Removes all of a flight plan's Displaced Active Legs,
         * which are flagged when a procedure is added and the active leg array is moved to enroute.
         * @param plan A flight plan.
         */
        static removeDisplacedActiveLegs(plan) {
            // Scan flight plan for DTO legs
            for (let i = 0; i < plan.segmentCount; i++) {
                const segment = plan.getSegment(i);
                for (let j = 0; j < segment.legs.length; j++) {
                    const leg = segment.legs[j];
                    if (msfsSdk.BitFlags.isAll(leg.flags, exports.WT21LegDefinitionFlags.DisplacedActiveLeg)) {
                        plan.removeLeg(i, j, true);
                    }
                }
            }
        }
        /**
         * Removes fix type flags from legs being moved from an approach procedure to the enroute segment.
         * @param legs The FlightPlanLegs to remove fix type flags from.
         * @returns The array of FlightPlanLegs with the flags removed.
         */
        static removeFixTypeFlags(legs) {
            for (let i = 0; i < legs.length; i++) {
                legs[i].fixTypeFlags = 0;
            }
            return legs;
        }
        /**
         * Returns `true` if the leg is a hold leg
         *
         * @param leg the leg in question
         *
         * @returns the result
         */
        static isLegHold(leg) {
            switch (leg.type) {
                case msfsSdk.LegType.HA:
                case msfsSdk.LegType.HF:
                case msfsSdk.LegType.HM:
                    return true;
                default:
                    return false;
            }
        }
        /**
         * Returns true if a leg is a vector of discontinuity.
         * @param leg The FlightPlanLeg
         * @returns Whether the leg is a vector of discontinuity
         */
        static isLegVectOrDisco(leg) {
            switch (leg.type) {
                case msfsSdk.LegType.FM:
                case msfsSdk.LegType.VM:
                case msfsSdk.LegType.Discontinuity:
                case msfsSdk.LegType.ThruDiscontinuity:
                    return true;
                default:
                    return false;
            }
        }
        /**
         * Returns hold legs in the flight plan. Used to determine and show appropriate HOLD pages.
         *
         * @param plan     the flight plan in question
         * @param inMissed whether to only include missed approach holds
         *
         * @returns the result
         */
        static getPlanHolds(plan, inMissed = false) {
            var _a;
            const holdLegs = [];
            for (const leg of plan.legs()) {
                const legSegment = (_a = plan.getSegmentFromLeg(leg)) === null || _a === void 0 ? void 0 : _a.segmentType;
                if (!inMissed && legSegment === msfsSdk.FlightPlanSegmentType.MissedApproach) {
                    continue;
                }
                if (inMissed && legSegment !== msfsSdk.FlightPlanSegmentType.MissedApproach) {
                    continue;
                }
                if (this.isLegHold(leg.leg)) {
                    holdLegs.push(leg);
                }
            }
            return holdLegs;
        }
        /**
         * Calculates time in seconds to fly a certain distance at a ground speed
         *
         * @param distance distance to fly
         * @param groundSpeed GS to predict with
         *
         * @returns time in number of seconds
         */
        static estimateSecondsForDistance(distance, groundSpeed) {
            return (distance / groundSpeed) * 3600;
        }
        /**
         * Calculates distance flown for a number of seconds at a ground speed
         *
         * @param seconds time flown in number of seconds
         * @param groundSpeed GS to predict with
         *
         * @returns distance in nautical miles
         */
        static estimateDistanceForSeconds(seconds, groundSpeed) {
            return (seconds / 3600) * groundSpeed;
        }
        /**
         * Returns the index of the last non-missed approach leg in the flight plan
         *
         * @param plan the plan to use for lookup
         *
         * @returns array of index and ident, or undefined if no approach segment
         *
         * @deprecated use {@link getMissedApproachPointIndex} instead
         */
        static getLastNonMissedApproachLeg(plan) {
            if (plan.length === 0) {
                return -1;
            }
            let legIndex = plan.length - 1;
            while (msfsSdk.BitFlags.isAll(plan.getLeg(legIndex).flags, msfsSdk.LegDefinitionFlags.MissedApproach)) {
                legIndex--;
            }
            return legIndex;
        }
        /**
         * Returns the index of the last leg in the flight plan that is marked as a missed approach point
         * @param plan the flight plan
         * @returns the index of the leg, or -1 if none exists
         */
        static getMissedApproachPointIndex(plan) {
            if (plan.length === 0) {
                return -1;
            }
            for (let i = plan.length - 1; i >= 0; i--) {
                const leg = plan.getLeg(i);
                if (msfsSdk.BitFlags.isAll(leg.leg.fixTypeFlags, msfsSdk.FixTypeFlags.MAP)) {
                    return i;
                }
            }
            return -1;
        }
        /**
         * Returns the distance between the end of a leg before a discontinuity and the start of the leg after that discontinuity
         *
         * @param prevLeg the leg before the discontinuity
         * @param nextLeg the leg after the discontinuity
         *
         * @returns the great circle distance between the end of the previous leg and the start of the next leg, in metres
         */
        static distanceBetweenDiscontinuedLegs(prevLeg, nextLeg) {
            var _a, _b;
            let distance;
            if (prevLeg && nextLeg && ((_a = prevLeg.calculated) === null || _a === void 0 ? void 0 : _a.endLat) && prevLeg.calculated.endLon && ((_b = nextLeg.calculated) === null || _b === void 0 ? void 0 : _b.endLat) && nextLeg.calculated.endLon) {
                const term = new msfsSdk.GeoPoint(prevLeg.calculated.endLat, prevLeg.calculated.endLon);
                const start = new msfsSdk.GeoPoint(nextLeg.calculated.endLat, nextLeg.calculated.endLon);
                distance = msfsSdk.UnitType.GA_RADIAN.convertTo(term.distance(start), msfsSdk.UnitType.METER);
            }
            else {
                distance = 0;
            }
            return distance;
        }
        /**
         * Formats a facility frequency's type for display on the FMC
         *
         * @param frequency  the frequency
         * @param noneString (optional) the string to return when the type is "None"
         *
         * @returns a string
         */
        static formatFacilityFrequencyType(frequency, noneString = 'UNKNOWN') {
            switch (frequency.type) {
                case msfsSdk.FacilityFrequencyType.ASOS:
                    return 'ASOS';
                case msfsSdk.FacilityFrequencyType.ATIS:
                    return 'ATIS';
                case msfsSdk.FacilityFrequencyType.AWOS:
                    return 'AWOS';
                case msfsSdk.FacilityFrequencyType.Approach:
                    return 'APR';
                case msfsSdk.FacilityFrequencyType.CPT:
                case msfsSdk.FacilityFrequencyType.Clearance:
                    return 'CLEARANCE';
                case msfsSdk.FacilityFrequencyType.CTAF:
                    return 'CTAF';
                case msfsSdk.FacilityFrequencyType.Center:
                    return 'CTR';
                case msfsSdk.FacilityFrequencyType.Departure:
                    return 'DEP';
                case msfsSdk.FacilityFrequencyType.FSS:
                    return 'FSS';
                case msfsSdk.FacilityFrequencyType.GCO:
                    return 'GCO';
                case msfsSdk.FacilityFrequencyType.Ground:
                    return 'GND';
                case msfsSdk.FacilityFrequencyType.Multicom:
                    return 'MULTICOM';
                case msfsSdk.FacilityFrequencyType.Tower:
                    return 'TWR';
                case msfsSdk.FacilityFrequencyType.Unicom:
                    return 'UNICOM';
                default:
                    return noneString;
            }
        }
        /**
         * Returns the distance from PPOS to the end of a leg, given a lateral plan and a global leg index
         * @param lateralPlan the lateral plan
         * @param globalLegIndex the global leg index
         * @param legDistanceRemaining The remaining distance to the end of the leg currently tracked by LNAV, in nautical
         * miles.
         * @returns the distance, in metres
         */
        static getDistanceFromPposToLegEnd(lateralPlan, globalLegIndex, legDistanceRemaining) {
            var _a, _b;
            const legDistanceRemainingMetres = msfsSdk.UnitType.METER.convertFrom(legDistanceRemaining, msfsSdk.UnitType.NMILE);
            const currentLeg = lateralPlan.getLeg(lateralPlan.activeLateralLeg);
            const targetLeg = lateralPlan.getLeg(globalLegIndex);
            if (currentLeg.calculated && targetLeg.calculated) {
                const cumulativeDistanceToCurrentLeg = (_a = currentLeg.calculated) === null || _a === void 0 ? void 0 : _a.cumulativeDistanceWithTransitions;
                const cumulativeDistanceToTargetLeg = (_b = targetLeg.calculated) === null || _b === void 0 ? void 0 : _b.cumulativeDistanceWithTransitions;
                const distanceBetweenLegs = cumulativeDistanceToTargetLeg - cumulativeDistanceToCurrentLeg;
                return legDistanceRemainingMetres + distanceBetweenLegs;
            }
            return undefined;
        }
        /**
         * Calculates the distance, from the present position along a leg, to the "destination" of the plan.
         * If the last non-missed approach leg is a missed approach point, the distance along the plan to it is returned.
         * Otherwise, the great-circle distance to the destination airport reference point is added.
         * @param plan the flight plan
         * @param facClient a facility client
         * @param legDistanceRemaining the distance remaining on the active leg
         * @returns the distance in metres, or `null` if it cannot be computed
         */
        static async getDistanceToDestination(plan, facClient, legDistanceRemaining) {
            const destinationIcao = plan.destinationAirportIcao;
            if (destinationIcao === undefined || msfsSdk.ICAO.isValueEmpty(destinationIcao)) {
                return null;
            }
            const lastNonMissedApproachLeg = WTLineFmsUtils.getLastNonMissedApproachLeg(plan);
            if (lastNonMissedApproachLeg === -1) {
                return null;
            }
            const leg = plan.getLeg(lastNonMissedApproachLeg);
            if (leg.calculated === undefined || leg.calculated.endLat === undefined || leg.calculated.endLon === undefined) {
                return null;
            }
            const isMissedApproachPoint = msfsSdk.BitFlags.isAny(leg.leg.fixTypeFlags, msfsSdk.FixTypeFlags.MAP);
            const distanceToLastNonMissedApproachLeg = WTLineFmsUtils.getDistanceFromPposToLegEnd(plan, lastNonMissedApproachLeg, legDistanceRemaining);
            if (distanceToLastNonMissedApproachLeg === undefined) {
                return null;
            }
            if (isMissedApproachPoint) {
                return distanceToLastNonMissedApproachLeg;
            }
            // If the leg is not the missed approach point, add the great circle distance to the airport to it
            const destinationFacility = await facClient.getFacility(msfsSdk.FacilityType.Airport, destinationIcao);
            const additionalDistance = msfsSdk.GeoPoint.distance(leg.calculated.endLat, leg.calculated.endLon, destinationFacility.lat, destinationFacility.lon);
            const additionalDistanceMetres = msfsSdk.UnitType.METER.convertFrom(additionalDistance, msfsSdk.UnitType.GA_RADIAN);
            return distanceToLastNonMissedApproachLeg + additionalDistanceMetres;
        }
        /**
         * Gets the alternate airport ICAO of a flight plan
         * @param plan thw flight plan
         * @returns the alternate airport ICAO, or undefined
         */
        static getFlightPlanAlternate(plan) {
            const altnIcaoV1 = plan.getUserData(WTLineFmsUtils.USER_DATA_KEY_ALTN);
            if (altnIcaoV1 === undefined) {
                return undefined;
            }
            return msfsSdk.ICAO.stringV1ToValue(altnIcaoV1);
        }
        /**
         * Sets the alternate airport of a flight plan
         * @param plan the flight plan
         * @param alternate the ICAO of the alternate airport, or null
         */
        static setFlightPlanAlternate(plan, alternate) {
            plan.setUserData(WTLineFmsUtils.USER_DATA_KEY_ALTN, alternate ? msfsSdk.ICAO.valueToStringV1(alternate) : undefined);
        }
        /**
         * Gets the procedure identifiers of a flight plan
         *
         * @param plan the flight plan
         *
         * @returns the procedure idents
         *
         * @throws if an internal error occurs
         */
        static getFlightPlanProcedureIdents(plan) {
            const idents = plan.getUserData(WTLineFmsUtils.USER_DATA_KEY_PROCEDURE_IDENTS);
            if (!idents) {
                throw new Error('[WTLineFMS](getFlightPlanProcedureIdents) Procedure idents object was undefined');
            }
            return idents;
        }
        /**
         * Sets the procedure identifiers of a flight plan
         *
         * @param plan the flight plan
         * @param idents the procedure idents
         *
         * @throws if an internal error occurs
         */
        static setFlightPlanProcedureIdents(plan, idents) {
            plan.setUserData(WTLineFmsUtils.USER_DATA_KEY_PROCEDURE_IDENTS, idents);
        }
        /**
         * Determines whether a given facility would create a duplicate waypoint if inserted at a given leg index
         * @param plan the flight plan to verify
         * @param facClient a facility client, used to load the previous leg's termination fix facility
         * @param facility the facility to be inserted
         * @param segmentIndex the segment index where the facility would be inserted as
         * a waypoint - if `undefined`, leg is assumed to be appended to the end of the plan
         * @param legIndex the local leg index where the facility would be inserted as
         * a waypoint - if `undefined`, leg is assumed to be appended to the end of the plan
         * @returns a boolean
         */
        static async wouldFacilityBeDuplicate(plan, facClient, facility, segmentIndex, legIndex) {
            if ((segmentIndex === undefined) != (legIndex === undefined)) {
                throw new Error('[WTLineFmsUtils](wouldFacilityBeDuplicate) segmentIndex and legIndex must either be both undefined or both specified');
            }
            if (plan.segmentCount === 0) {
                return false;
            }
            const segment = segmentIndex !== undefined ? plan.getSegment(segmentIndex) : plan.getSegment(plan.segmentCount - 1);
            const globalLegIndex = segment.offset + (legIndex !== undefined ? legIndex : segment.legs.length);
            const previousLeg = plan.tryGetLeg(globalLegIndex - 1);
            if (!previousLeg) {
                return false;
            }
            const isXFLeg = msfsSdk.FlightPlanUtils.isToFixLeg(previousLeg.leg.type);
            if (!isXFLeg) {
                return false;
            }
            const previousFix = await facClient.getFacility(msfsSdk.ICAO.getFacilityTypeFromValue(previousLeg.leg.fixIcaoStruct), previousLeg.leg.fixIcaoStruct);
            return msfsSdk.GeoPoint.equals(facility.lat, facility.lon, previousFix.lat, previousFix.lon);
        }
        /**
         * Returns the coordinates of the last database fix that is the termination of a leg in the flight plan
         * @param plan the flight plan to query
         * @param facClient a facility client instance, used to get the coordinates of leg termination facilities
         * @param segmentIndex the segment index of the leg to start searching backwards from. If `undefined`, will search from the last leg
         * @param legIndex the local leg index of the leg to start searching backwards from. If `undefined`, will search from the last leg
         * @param out the {@link GeoPoint} to write the results to. Defaults to a new {@link GeoPoint}.
         * @returns a {@link GeoPointInterface}
         * @throws if {@link segmentIndex} and {@link legIndex} are not both undefined or specified
         */
        static async getLastFixCoordinates(plan, facClient, segmentIndex, legIndex, out = new msfsSdk.GeoPoint(NaN, NaN)) {
            if ((segmentIndex === undefined) != (legIndex === undefined)) {
                throw new Error('[WTLineFmsUtils](getLastFixCoordinates) segmentIndex and legIndex must either be both undefined or both specified');
            }
            if (plan.segmentCount === 0) {
                return out;
            }
            const segment = segmentIndex !== undefined ? plan.getSegment(segmentIndex) : plan.getSegment(plan.segmentCount - 1);
            let globalLegIndex = segment.offset + (legIndex !== undefined ? legIndex : segment.legs.length - 1);
            while (!out.isValid() && globalLegIndex >= 0) {
                const leg = plan.tryGetLeg(globalLegIndex--);
                if (leg === null) {
                    // If we get here, there are no legs in the plan for us to check
                    break;
                }
                if (!msfsSdk.FlightPlanUtils.isToFixLeg(leg.leg.type)) {
                    continue;
                }
                const facility = await facClient.getFacility(msfsSdk.ICAO.getFacilityTypeFromValue(leg.leg.fixIcaoStruct), leg.leg.fixIcaoStruct);
                out.set(facility.lat, facility.lon);
            }
            return out;
        }
    }
    WTLineFmsUtils.vec3Cache = [new Float64Array(3)];
    WTLineFmsUtils.geoPointCache = [new msfsSdk.GeoPoint(0, 0)];
    WTLineFmsUtils.geoCircleCache = [new msfsSdk.GeoCircle(new Float64Array(3), 0)];
    /** @deprecated use {@link WTLineLegacyFlightPlans} instead */
    WTLineFmsUtils.PRIMARY_ACT_PLAN_INDEX = exports.WTLineLegacyFlightPlans.Active;
    /** @deprecated use {@link WTLineLegacyFlightPlans} instead */
    WTLineFmsUtils.PRIMARY_MOD_PLAN_INDEX = exports.WTLineLegacyFlightPlans.Mod;
    /** @deprecated not used */
    WTLineFmsUtils.PROC_PREVIEW_PLAN_INDEX = 2;
    WTLineFmsUtils.DTO_LEG_OFFSET = 3;
    WTLineFmsUtils.USER_DATA_KEY_ALTN = 'wt21.altn';
    WTLineFmsUtils.USER_DATA_KEY_FIX_INFO = 'wt21.fix-info';
    WTLineFmsUtils.USER_DATA_KEY_PROCEDURE_IDENTS = 'wtline.procedure-idents';
    /**
     * Utility method to return a single RnavTypeFlag from multiple possible flags.
     * @param rnavTypeFlags The input RnavTypeFlags.
     * @returns A single RnavTypeFlag
     */
    WTLineFmsUtils.getBestRnavType = msfsSdk.ApproachUtils.getBestRnavType;
    /**
     * Bitflags describing a leg definition specific to the WT21.
     *
     * FIXME we need this to be refactored into entirely separate flags, either higher in the bitfield or on another property entirely
     */
    exports.WT21LegDefinitionFlags = void 0;
    (function (WT21LegDefinitionFlags) {
        WT21LegDefinitionFlags[WT21LegDefinitionFlags["None"] = 0] = "None";
        WT21LegDefinitionFlags[WT21LegDefinitionFlags["DirectTo"] = 1] = "DirectTo";
        WT21LegDefinitionFlags[WT21LegDefinitionFlags["MissedApproach"] = 2] = "MissedApproach";
        WT21LegDefinitionFlags[WT21LegDefinitionFlags["Obs"] = 4] = "Obs";
        WT21LegDefinitionFlags[WT21LegDefinitionFlags["VectorsToFinal"] = 8] = "VectorsToFinal";
        /**
         * A leg that was part of the active leg pair in a procedure when the procedure was removed,and was subsequently
         * moved to another segment in the plan.
         */
        WT21LegDefinitionFlags[WT21LegDefinitionFlags["DisplacedActiveLeg"] = 536870912] = "DisplacedActiveLeg";
        WT21LegDefinitionFlags[WT21LegDefinitionFlags["ProcedureLeg"] = 1073741824] = "ProcedureLeg";
        /**
         * Applied to the target leg of a direct to
         */
        WT21LegDefinitionFlags[WT21LegDefinitionFlags["DirectToTarget"] = -2147483648] = "DirectToTarget";
    })(exports.WT21LegDefinitionFlags || (exports.WT21LegDefinitionFlags = {}));
    const DISTANCE_FORMATTER = msfsSdk.NumberFormatter.create({ precision: 0.1, maxDigits: 3, forceDecimalZeroes: true, nanString: ' ' });
    /** Array of "heading to" leg types. */
    const headingToLegTypes = [msfsSdk.LegType.VA, msfsSdk.LegType.VD, msfsSdk.LegType.VI, msfsSdk.LegType.VM, msfsSdk.LegType.VR];
    /** Array of "hold at" leg types. */
    const holdAtLegTypes = [msfsSdk.LegType.HA, msfsSdk.LegType.HF, msfsSdk.LegType.HM];
    /** Array of "to altitude" leg types. */
    const altitudeLegTypes = [msfsSdk.LegType.CA, msfsSdk.LegType.FA, msfsSdk.LegType.VA];
    /** Array of "course to" leg types. */
    const courseToLegTypes = [msfsSdk.LegType.CF];
    /**
     * Array of "discontinuity" leg types
     */
    const discontinuityLegTypes = [msfsSdk.LegType.Discontinuity, msfsSdk.LegType.ThruDiscontinuity];
    /** Leg types where the leg course should be shown instead of the initial dtk. */
    const showCourseLegTypes = [msfsSdk.LegType.CA, msfsSdk.LegType.CD, msfsSdk.LegType.CF, msfsSdk.LegType.CI, msfsSdk.LegType.CR,
        msfsSdk.LegType.FM, msfsSdk.LegType.VA, msfsSdk.LegType.VD, msfsSdk.LegType.VI, msfsSdk.LegType.VM, msfsSdk.LegType.VR];
    /** Array of "vectors" leg types */
    const vectorsTypes = [msfsSdk.LegType.FM, msfsSdk.LegType.VM];

    /**
     * Utility for predicting ALTN data
     */
    class WTLineAlternatePredictor {
        /**
         * Ctor
         * @param planner the flight planner
         * @param facLoader the facility loader
         * @param predictor the flight plan predictor
         */
        constructor(planner, facLoader, predictor) {
            this.planner = planner;
            this.facLoader = facLoader;
            this.predictor = predictor;
            /**
             * The current predictions for the alternate destination
             */
            this.alternateData = {
                kind: 'activeOrUpcoming',
                ident: '',
                distance: 0,
                fob: 0,
                estimatedTimeEnroute: 0,
                estimatedTimeOfArrival: 0,
            };
            this.alternatePredictions = null;
            this._cachedDestinationFacility = null;
            this._cachedAlternateFacility = null;
            this._destinationPos = new msfsSdk.GeoPoint(0, 0);
            this._alternatePos = new msfsSdk.GeoPoint(0, 0);
        }
        /**
         * Update loop
         */
        async update() {
            if (this.planner.hasFlightPlan(WTLineFmsUtils.PRIMARY_ACT_PLAN_INDEX)) {
                const plan = this.planner.getFlightPlan(WTLineFmsUtils.PRIMARY_ACT_PLAN_INDEX);
                const destinationFacilityIcao = plan.destinationAirport;
                if (destinationFacilityIcao && destinationFacilityIcao !== msfsSdk.ICAO.emptyIcao) {
                    let destinationFacility = this._cachedDestinationFacility;
                    if (!destinationFacility || destinationFacility.icao !== destinationFacilityIcao) {
                        destinationFacility = await this.facLoader.getFacility(msfsSdk.FacilityType.Airport, destinationFacilityIcao);
                        this._cachedDestinationFacility = destinationFacility;
                    }
                    if (destinationFacility) {
                        this._destinationPos.set(destinationFacility.lat, destinationFacility.lon);
                        const destinationPredictions = this.predictor.getDestinationPrediction(destinationFacility);
                        if (destinationPredictions) {
                            const destinationDistance = destinationPredictions.distance;
                            const altnFacilityIcao = plan.getUserData(WTLineFmsUtils.USER_DATA_KEY_ALTN);
                            if (altnFacilityIcao && altnFacilityIcao !== msfsSdk.ICAO.emptyIcao) {
                                let altnFacility = this._cachedAlternateFacility;
                                if (!altnFacility || altnFacility.icao !== altnFacilityIcao) {
                                    altnFacility = await this.facLoader.getFacility(msfsSdk.FacilityType.Airport, altnFacilityIcao);
                                    this._cachedAlternateFacility = altnFacility;
                                }
                                if (altnFacility) {
                                    this._alternatePos.set(altnFacility.lat, altnFacility.lon);
                                    this.alternateData.ident = msfsSdk.ICAO.getIdent(altnFacilityIcao);
                                    const destinationToAlternateDistance = this._destinationPos.distance(this._alternatePos);
                                    const destinationToAlternateDistanceNM = msfsSdk.UnitType.NMILE.convertFrom(destinationToAlternateDistance, msfsSdk.UnitType.GA_RADIAN);
                                    const totalDistanceToAlternate = destinationDistance + destinationToAlternateDistanceNM;
                                    this.alternateData.distance = totalDistanceToAlternate;
                                    this.predictor.applyPredictionsForDistance(totalDistanceToAlternate, this.alternateData);
                                    this.alternatePredictions = this.alternateData;
                                    return;
                                }
                            }
                        }
                    }
                }
            }
            this.alternatePredictions = null;
        }
    }

    const SHORT_END_LLA_FORMAT_REGEX = /^([NS])(\d{2})(\d{2})([WE])(?:\/(\w{1,5}))?$/;
    const SHORT_MID_LLA_FORMAT_REGEX = /^([NS])(\d{2})([WE])(\d{2})(?:\/(\w{1,5}))?$/;
    const LONG_LLA_FORMAT_REGEX = /^([NS])(\d{2}(?:\d{1,2}(?:\.\d{1,2})?)?)\s*([WE])(\d{3}(?:\d{1,2}(?:\.\d{1,2})?)?)(?:\/(\w{1,5}))?$/;
    /**
     * Utilities for parsing coordinates in the WT21 supported formats
     */
    class WTLineCoordinatesUtils {
        /**
         * Parses a string according to the LAT LONG format
         *
         * @param str             the string to parse
         * @param acceptShortForm whether to accept the short (XYYZUU/XYYUUZ) formats
         *
         * @returns a {@link LatLongInterface} object if a valid PBPB definition and `null` otherwise
         */
        static parseLatLong(str, acceptShortForm = true) {
            if (acceptShortForm) {
                const shortEndMatch = SHORT_END_LLA_FORMAT_REGEX.exec(str);
                if (shortEndMatch) {
                    const latDir = shortEndMatch[1];
                    const latNum = shortEndMatch[2];
                    const lonNum = shortEndMatch[3];
                    const lonDir = shortEndMatch[4];
                    const parsedLat = this.parseLatitude(latDir, latNum);
                    const parsedLon = this.parseLongitude(lonDir, lonNum);
                    if (!parsedLat || !parsedLon) {
                        return null;
                    }
                    const lla = { lat: parsedLat, long: parsedLon };
                    let ident = shortEndMatch[5];
                    if (!ident) {
                        ident = `${latDir}${latNum}${lonNum}${lonDir}`;
                    }
                    return { lla, ident };
                }
                const shortMidMatch = SHORT_MID_LLA_FORMAT_REGEX.exec(str);
                if (shortMidMatch) {
                    const latDir = shortMidMatch[1];
                    const latNum = shortMidMatch[2];
                    const lonDir = shortMidMatch[3];
                    const lonNum = shortMidMatch[4];
                    const parsedLat = this.parseLatitude(latDir, latNum);
                    const parsedLon = this.parseLongitude(lonDir, `1${lonNum}`);
                    if (!parsedLat || !parsedLon) {
                        return null;
                    }
                    const lla = { lat: parsedLat, long: parsedLon };
                    let ident = shortMidMatch[5];
                    if (!ident) {
                        ident = `${latDir}${latNum}${lonDir}${lonNum}`;
                    }
                    return { lla, ident };
                }
            }
            const fullMatch = LONG_LLA_FORMAT_REGEX.exec(str);
            if (!fullMatch) {
                return null;
            }
            const latDir = fullMatch[1];
            const latNum = fullMatch[2];
            const lonDir = fullMatch[3];
            const lonNum = fullMatch[4];
            const parsedLat = this.parseLatitude(latDir, latNum);
            const parsedLon = this.parseLongitude(lonDir, lonNum);
            if (!parsedLat || !parsedLon) {
                return null;
            }
            const lla = { lat: parsedLat, long: parsedLon };
            const ident = fullMatch[5];
            return {
                lla,
                ident: ident !== null && ident !== void 0 ? ident : undefined,
            };
        }
        /**
         * Parses a latitude string
         *
         * @param dirStr the N or S string part
         * @param numStr the numerical string part
         *
         * @returns the latitude in degrees
         */
        static parseLatitude(dirStr, numStr) {
            let lat;
            const splitLatNum = numStr.split('.');
            const latLeft = splitLatNum[0];
            const latRight = splitLatNum[1];
            // Parse latitude degrees + minutes
            if (latLeft.length > 2) {
                const deg = parseInt(latLeft.substring(0, 2));
                const min = parseInt(latLeft.substring(2));
                if (min >= 60) {
                    return null;
                }
                const minDecimal = min / 60;
                lat = deg + (Number.isFinite(minDecimal) ? minDecimal : 0);
            }
            else {
                lat = parseInt(latLeft);
            }
            // If we have digits after a decimal, we consider them as decimals of a minute
            if (latRight) {
                const secs = parseFloat(`0.${latRight}`);
                const add = secs / 60;
                lat += add;
            }
            // If direction is S, negate latitude
            if (dirStr === 'S') {
                lat *= -1;
            }
            if (Math.abs(lat) > 90) {
                return null;
            }
            return lat;
        }
        /**
         * Parses a longitude string
         *
         * @param dirStr the W or E string part
         * @param numStr the numerical string part
         *
         * @returns the longitude in degrees
         */
        static parseLongitude(dirStr, numStr) {
            let lon;
            const splitLonNum = numStr.split('.');
            const lonLeft = splitLonNum[0];
            const lonRight = splitLonNum[1];
            // Parse longitude degrees + minutes
            if (lonLeft.length > 3) {
                const deg = parseInt(lonLeft.substring(0, 3));
                const min = parseInt(lonLeft.substring(3));
                if (min >= 60) {
                    return null;
                }
                const minDecimal = min / 60;
                lon = deg + (Number.isFinite(minDecimal) ? minDecimal : 0);
            }
            else {
                lon = parseInt(lonLeft);
            }
            // If we have digits after a decimal, we consider them as decimals of a minute
            if (lonRight) {
                const secs = parseFloat(`0.${lonRight}`);
                const add = secs / 60;
                lon += add;
            }
            // If direction is W, negate longitude
            if (dirStr === 'W') {
                lon *= -1;
            }
            if (Math.abs(lon) > 180) {
                return null;
            }
            return lon;
        }
    }

    var _a;
    /** A calculator for fix info intersections and predictions data */
    class WTLineFixInfoCalculator {
        /**
         * Instantiates a Fix Info Calculator
         * @param bus The event bus
         * @param maxDistance Maximum distance in metres
         * @param activeRoutePredictor The active route predictor
         */
        constructor(bus, maxDistance, activeRoutePredictor) {
            this.bus = bus;
            this.maxDistance = maxDistance;
            this.activeRoutePredictor = activeRoutePredictor;
            /** sim time as a unix timestamp in milliseconds */
            this.simTime = msfsSdk.ConsumerValue.create(null, 0);
            this.ppos = new msfsSdk.GeoPoint(0, 0);
            /** global leg index of the current lnav leg */
            this.activeLegIndex = msfsSdk.ConsumerValue.create(null, 0);
            /** distance to go on the active leg in nautical miles */
            this.activeLegDtg = msfsSdk.ConsumerValue.create(null, 0);
            /** FIXME hook up when true ref exists */
            this.trueRef = msfsSdk.Subject.create(false);
            /** Whether FMS position is currently available */
            this.fmsPositionAvailable = msfsSdk.ConsumerValue.create(null, false);
            this.simTime.setConsumer(this.bus.getSubscriber().on('simTime'));
            // FIXME don't rely on that enum, it was originally for the WT21
            this.fmsPositionAvailable.setConsumer(this.bus.getSubscriber().on('fms_pos_valid'));
            this.bus.getSubscriber().on('gps-position').atFrequency(1).handle(pos => this.ppos.set(pos.lat, pos.long));
            this.activeLegIndex.setConsumer(this.bus.getSubscriber().on('lnav_tracked_leg_index'));
            this.activeLegDtg.setConsumer(this.bus.getSubscriber().on('lnav_leg_distance_remaining'));
        }
        /**
         * Calculates the time or altitude distance prediction
         * @param plan Active flight plan
         * @param fixInfo The pilot-entered input data
         * @param calcData Output data for the CDU page
         */
        calculateEtaAltitudePrediction(plan, fixInfo, calcData) {
            // calculate predicted distance to altitude or time
            if (this.activeRoutePredictor && fixInfo.predictedTime !== null && fixInfo.predictedTime > this.simTime.get()) {
                const prediction = this.activeRoutePredictor.getPredictionsForTime(fixInfo.predictedTime / 1000, true);
                calcData.etaAltitudePrediction = prediction && isFinite(prediction.distance) ? prediction.distance : null;
                if (calcData.etaAltitudePrediction !== null) {
                    this.calculatePointFromDistanceAlongPlan(plan, calcData.etaAltitudePrediction, fixInfo.etaAltitudePoint);
                }
                else {
                    fixInfo.etaAltitudePoint.set(NaN, NaN);
                }
            }
            else if (this.activeRoutePredictor && fixInfo.predictedAltitude !== null) {
                const prediction = this.activeRoutePredictor.getPredictionsForAltitude(fixInfo.predictedAltitude, true);
                calcData.etaAltitudePrediction = prediction && isFinite(prediction.distance) ? prediction.distance : null;
                if (calcData.etaAltitudePrediction !== null) {
                    this.calculatePointFromDistanceAlongPlan(plan, calcData.etaAltitudePrediction, fixInfo.etaAltitudePoint);
                }
                else {
                    fixInfo.etaAltitudePoint.set(NaN, NaN);
                }
            }
            else {
                calcData.etaAltitudePrediction = null;
                fixInfo.etaAltitudePoint.set(NaN, NaN);
            }
        }
        /**
         * Calculate a point along the flight plan given a distance relative to the active leg (i.e. from WT21FlightPlanPredictionsProvider)
         * @param plan Active flight plan
         * @param distance Distance along the plan in metres
         * @param out GeoPoint to write the result to
         * @todo Easier to calculate this in the predictions provider interpolation functions.. move code there and refactor
         * @returns The GeoPoint given as {@link out}, set to NaN/NaN if no point could be calculated
         */
        calculatePointFromDistanceAlongPlan(plan, distance, out) {
            var _b;
            const activeLeg = plan.tryGetLeg(this.activeLegIndex.get());
            if (!activeLeg || !activeLeg.calculated) {
                out.set(NaN, NaN);
                return out;
            }
            const pposCumulativeDistance = activeLeg.calculated.cumulativeDistanceWithTransitions - msfsSdk.UnitType.METER.convertFrom(this.activeLegDtg.get(), msfsSdk.UnitType.NMILE);
            for (const leg of plan.legs(false, this.activeLegIndex.get())) {
                if (!leg.calculated) {
                    break;
                }
                if (distance <= ((_b = leg.calculated.cumulativeDistanceWithTransitions) !== null && _b !== void 0 ? _b : 0)) {
                    const legStartDistance = leg.calculated.cumulativeDistanceWithTransitions - leg.calculated.distanceWithTransitions - pposCumulativeDistance;
                    if (legStartDistance >= distance) {
                        break;
                    }
                    let accumulatedVectorDistance = 0;
                    const _arr_1 = leg.calculated.flightPath;
                    for (let _i_1 = 0; _i_1 < _arr_1.length; ++_i_1) {
                        const vector = _arr_1[_i_1];
                        const desiredDistanceAlongVector = distance - legStartDistance - accumulatedVectorDistance;
                        if (desiredDistanceAlongVector <= vector.distance) {
                            const vecCircle = msfsSdk.FlightPathUtils.setGeoCircleFromVector(vector, _a.geoCircleCache[0]);
                            const vecStart = _a.geoPointCache[0].set(vector.startLat, vector.startLon);
                            const point = vecCircle.offsetDistanceAlong(vecStart, msfsSdk.UnitType.GA_RADIAN.convertFrom(desiredDistanceAlongVector, msfsSdk.UnitType.METER), _a.vec3Cache[0], msfsSdk.MathUtils.HALF_PI);
                            out.setFromCartesian(point);
                            return out;
                        }
                        accumulatedVectorDistance += vector.distance;
                    }
                }
            }
            out.set(NaN, NaN);
            return out;
        }
        /**
         * Calculates fix info predictions and intersections
         * @param plan Active flight plan
         * @param fixInfo The pilot-entered input data
         * @param calcData Output data for the CDU page
         */
        calculateFixPredictions(plan, fixInfo, calcData) {
            if (!plan) {
                this.clearCalculatedFixData(calcData);
                return;
            }
            for (const _arr_2 of fixInfo.latitudeLongitudeIntersections.entries()) {
                const i = _arr_2[0], intersection = _arr_2[1];
                const predictions = calcData.latitudeLongitudePredictions[i];
                this.predictIntersection(plan, fixInfo, intersection, predictions);
            }
            if (fixInfo.fix === null) {
                this.clearCalculatedFixData(calcData, true);
                return;
            }
            calcData.fixIdent = fixInfo.fixIdent;
            // calculate the bearing/distance from the fix to ppos
            if (this.fmsPositionAvailable.get()) {
                calcData.fixDistance = msfsSdk.MathUtils.clamp(msfsSdk.UnitType.GA_RADIAN.convertTo(this.ppos.distance(fixInfo.fix.lat, fixInfo.fix.lon), msfsSdk.UnitType.METER), 0, this.maxDistance);
                const trueBearing = this.ppos.bearingFrom(fixInfo.fix.lat, fixInfo.fix.lon);
                calcData.fixBearing = this.trueRef.get() ? trueBearing : msfsSdk.MagVar.trueToMagnetic(trueBearing, fixInfo.fixMagVar);
            }
            else {
                calcData.fixDistance = null;
                calcData.fixBearing = null;
            }
            calcData.abeamCalculated = fixInfo.calculateAbeamPoint;
            this.predictIntersection(plan, fixInfo, fixInfo.abeamIntersection, calcData.abeamPredictions);
            for (const _arr_3 of fixInfo.bearingDistanceIntersections.entries()) {
                const i = _arr_3[0], intersection = _arr_3[1];
                const predictions = calcData.bearingDistancePredictions[i];
                this.predictIntersection(plan, fixInfo, intersection, predictions);
            }
        }
        /**
         * Clear all the calculated data from the object
         * @param calcData Calculated data object
         * @param skipLatLon Whether to skip clearing of lat/lon intersection data.
         */
        clearCalculatedFixData(calcData, skipLatLon = false) {
            calcData.abeamPredictions.bearing = null;
            calcData.abeamPredictions.distance = null;
            calcData.abeamPredictions.eta = null;
            calcData.abeamPredictions.dtg = null;
            calcData.abeamPredictions.altitude = null;
            calcData.bearingDistancePredictions.forEach((p) => {
                p.bearing = null;
                p.distance = null;
                p.eta = null;
                p.dtg = null;
                p.altitude = null;
            });
            if (!skipLatLon) {
                calcData.latitudeLongitudePredictions.forEach((p) => {
                    p.latitude = null;
                    p.longitude = null;
                    p.eta = null;
                    p.dtg = null;
                    p.altitude = null;
                });
            }
            calcData.fixBearing = null;
            calcData.fixDistance = null;
            calcData.fixIdent = null;
        }
        /**
         * Predict the bearing/distance/eta/dtg/altitude for a flight plan intersection
         * @param plan Flight plan
         * @param fixInfo Fix Info
         * @param intersection Intersection to predict
         * @param predictions Object to store the results
         */
        predictIntersection(plan, fixInfo, intersection, predictions) {
            var _b;
            if (!this.fmsPositionAvailable.get() || !this.isIntersectionValid(intersection)) {
                this.resetIntersectionPrediction(predictions);
                return;
            }
            const distanceFromPpos = this.calculateDistanceFromPpos(plan, intersection);
            const prediction = distanceFromPpos !== null ? (_b = this.activeRoutePredictor) === null || _b === void 0 ? void 0 : _b.getPredictionsForDistance(distanceFromPpos, true) : undefined;
            if ((prediction === null || prediction === void 0 ? void 0 : prediction.valid) && isFinite(prediction.estimatedTimeOfArrival) && isFinite(prediction.distance) && isFinite(prediction.altitude)) {
                predictions.eta = prediction.estimatedTimeOfArrival * 1000;
                predictions.dtg = prediction.distance;
                predictions.altitude = prediction.altitude;
            }
            else {
                this.resetIntersectionPrediction(predictions);
                // dtg is still filled if possible
                if (distanceFromPpos !== null) {
                    predictions.dtg = distanceFromPpos;
                }
            }
        }
        /**
         * Reset on intersection prediction object to empty values
         * @param predictions Object to store the results
         */
        resetIntersectionPrediction(predictions) {
            predictions.eta = null;
            predictions.dtg = null;
            predictions.altitude = null;
        }
        /**
         * Checks if an intersection is valid
         * @param intersection Flight plan intersection data
         * @returns true if the intersection is valid/calculated
         */
        isIntersectionValid(intersection) {
            return intersection.distanceAlongLeg !== null && intersection.flightPlanLeg !== null;
        }
        /**
         * Calculate the cumulative distance for a distance along a flight plan leg
         * @param plan Flight plan
         * @param intersection Intersection to predict
         * @returns distance in metres or null
         */
        calculateDistanceFromPpos(plan, intersection) {
            if (intersection.flightPlanLeg === null || intersection.distanceAlongLeg === null) {
                return null;
            }
            const leg = plan.tryGetLeg(intersection.flightPlanLeg);
            if (!leg || !leg.calculated) {
                return null;
            }
            const activeLeg = plan.tryGetLeg(this.activeLegIndex.get());
            if (!activeLeg || !activeLeg.calculated) {
                return null;
            }
            const pposCumulativeDistance = activeLeg.calculated.cumulativeDistanceWithTransitions - msfsSdk.UnitType.METER.convertFrom(this.activeLegDtg.get(), msfsSdk.UnitType.NMILE);
            return leg.calculated.cumulativeDistanceWithTransitions - leg.calculated.distanceWithTransitions + intersection.distanceAlongLeg - pposCumulativeDistance;
        }
        /**
         * Reset a flight plan intersection bearing and distance to null values
         * @param predictions The predictions object to reset bearing/distance on
         */
        resetIntersectionBearingDistance(predictions) {
            predictions.bearing = null;
            predictions.distance = null;
        }
        /**
         * Calculate the bearing and distance from the fix info fix to a flight plan intersection point
         * @param fixInfo The fix info this relates to
         * @param intersection The flight plan ntersection
         * @param predictions The predictions object for output
         * @param pilotBearing Pilot entered bearing in true degrees or null if none
         * @param pilotDistance Pilot entered distance in metres or null if none
         */
        calculateIntersectionBearingDistance(fixInfo, intersection, predictions, pilotBearing = null, pilotDistance = null) {
            let trueBearing = pilotBearing;
            let distance = pilotDistance;
            if (this.isIntersectionValid(intersection)) {
                if (trueBearing === null) {
                    trueBearing = fixInfo.fixLocationSpherical.bearingTo(intersection.point);
                }
                if (distance === null) {
                    distance = msfsSdk.UnitType.METER.convertFrom(fixInfo.fixLocationSpherical.distance(intersection.point), msfsSdk.UnitType.GA_RADIAN);
                }
            }
            predictions.bearing = this.trueRef.get() || trueBearing === null ? trueBearing : msfsSdk.MagVar.trueToMagnetic(trueBearing, fixInfo.fixMagVar);
            predictions.distance = distance;
        }
        /**
         * Calculate the latitude/longitude of a flight plan intersection point
         * @param intersection The flight plan ntersection
         * @param predictions The predictions object for output
         * @param pilotLatitude Pilot entered latitude in degrees or null if none
         * @param pilotLongitude Pilot entered longitude in degrees or null if none
         */
        calculateIntersectionLatLon(intersection, predictions, pilotLatitude = null, pilotLongitude = null) {
            predictions.latitude = pilotLatitude;
            predictions.longitude = pilotLongitude;
            if (this.isIntersectionValid(intersection)) {
                // we prefer to keep the pilot entries to avoid unexpected rounding
                if (predictions.latitude === null) {
                    predictions.latitude = intersection.point.lat;
                }
                if (predictions.longitude === null) {
                    predictions.longitude = intersection.point.lon;
                }
            }
        }
        /**
         * Calculates the bearings and distances from the fix to flight plan intersections
         * @param fixInfos All of the fix infos
         * @param calcDatas Corresponding calculated data objects
         */
        calculateIntersectionBearingDistances(fixInfos, calcDatas) {
            for (const _arr_4 of fixInfos.entries()) {
                const i = _arr_4[0], fixInfo = _arr_4[1];
                const calcData = calcDatas[i];
                if (fixInfo.calculateAbeamPoint) {
                    this.calculateIntersectionBearingDistance(fixInfo, fixInfo.abeamIntersection, calcData.abeamPredictions);
                }
                else {
                    this.resetIntersectionBearingDistance(calcData.abeamPredictions);
                }
                for (const _arr_5 of fixInfo.bearingDistanceIntersections.entries()) {
                    const j = _arr_5[0], intersection = _arr_5[1];
                    const _arr_6 = fixInfo.bearingDistances[j];
                    const pilotBearing = _arr_6[0], pilotDistance = _arr_6[1];
                    this.calculateIntersectionBearingDistance(fixInfo, intersection, calcData.bearingDistancePredictions[j], pilotBearing, pilotDistance);
                }
                for (const _arr_7 of fixInfo.latitudeLongitudeIntersections.entries()) {
                    const j = _arr_7[0], intersection = _arr_7[1];
                    const _arr_8 = fixInfo.latitudeLongitudes[j];
                    const pilotLatitude = _arr_8[0], pilotLongitude = _arr_8[1];
                    this.calculateIntersectionLatLon(intersection, calcData.latitudeLongitudePredictions[j], pilotLatitude, pilotLongitude);
                }
            }
        }
        /**
         * Clear data from a calculated flight plan intersection
         * @param intersection Flight plan intersection object to clear
         */
        clearIntersection(intersection) {
            intersection.distanceAlongLeg = null;
            intersection.flightPlanLeg = null;
        }
        /**
         * Clear data from a calculated flight plan intersection
         * @param fixInfo The fix info to clear
         */
        clearFixIntersections(fixInfo) {
            this.clearIntersection(fixInfo.abeamIntersection);
            const _arr_9 = fixInfo.bearingDistanceIntersections;
            for (let _i_2 = 0; _i_2 < _arr_9.length; ++_i_2) {
                const intersection = _arr_9[_i_2];
                this.clearIntersection(intersection);
            }
            const _arr_10 = fixInfo.latitudeLongitudeIntersections;
            for (let _i_3 = 0; _i_3 < _arr_10.length; ++_i_3) {
                const intersection = _arr_10[_i_3];
                this.clearIntersection(intersection);
            }
        }
        /**
         * Reset flight plan intersections to null values for all fix infos
         * @param fixInfos All of the fix infos
         */
        clearAllFixIntersections(fixInfos) {
            for (let _i_4 = 0; _i_4 < fixInfos.length; ++_i_4) {
                const fixInfo = fixInfos[_i_4];
                this.clearFixIntersections(fixInfo);
            }
        }
        /**
         * Calculates intersections with the active flight plan for fix infos
         * @param plan The active flight plan
         * @param fixInfos All of the fix infos
         */
        calculateAllIntersections(plan, fixInfos) {
            this.clearAllFixIntersections(fixInfos);
            if (plan.length < 2) {
                return;
            }
            for (let globalLegIndex = this.activeLegIndex.get();; globalLegIndex++) {
                const leg = plan.tryGetLeg(globalLegIndex);
                if (!leg) {
                    break;
                }
                const allIntersectionsFound = this.calculateIntersectionsForLeg(leg, globalLegIndex, globalLegIndex === this.activeLegIndex.get(), fixInfos);
                if (allIntersectionsFound) {
                    return;
                }
            }
        }
        /**
         * Calculates intersections with the flightplan for the given set of fix infos, where intersections don't already exist
         * @param leg Flight plan leg to intersect
         * @param globalLegIndex Index of this leg
         * @param isActiveLeg Is this the current active leg?
         * @param fixInfos The fix infos that should try to intersect the vector
         * @returns true if there are no remaining intersections to find
         */
        calculateIntersectionsForLeg(leg, globalLegIndex, isActiveLeg, fixInfos) {
            if (!leg.calculated || leg.calculated.flightPath.length < 1) {
                return false;
            }
            const pposDistanceAlongLeg = isActiveLeg ? leg.calculated.distanceWithTransitions - msfsSdk.UnitType.METER.convertFrom(this.activeLegDtg.get(), msfsSdk.UnitType.NMILE) : undefined;
            let remainingIntersections = false;
            let accumulatedDistance = 0;
            const _arr_11 = leg.calculated.flightPath;
            for (let _i_5 = 0; _i_5 < _arr_11.length; ++_i_5) {
                const vector = _arr_11[_i_5];
                // make a great circle through the centre of the flight path arc, and the fix... find intercepts with the flight path circle
                const vectorCircle = msfsSdk.FlightPathUtils.setGeoCircleFromVector(vector, _a.geoCircleCache[0]);
                const vectorStart = _a.geoPointCache[0].set(vector.startLat, vector.startLon);
                const vectorEnd = _a.geoPointCache[1].set(vector.endLat, vector.endLon);
                const vectorDistance = msfsSdk.FlightPathUtils.getAlongArcSignedDistance(vectorCircle, vectorStart, vectorEnd, vectorEnd);
                for (let _i_6 = 0; _i_6 < fixInfos.length; ++_i_6) {
                    const fixInfo = fixInfos[_i_6];
                    for (const _arr_12 of fixInfo.latitudeLongitudes.entries()) {
                        const i = _arr_12[0], [pilotLatitude, pilotLongitude] = _arr_12[1];
                        if (this.isIntersectionValid(fixInfo.latitudeLongitudeIntersections[i])) {
                            continue;
                        }
                        let latLonCircle;
                        // intersections are only calculated if pilot enteres either bearing *or* distance, not both
                        if (pilotLatitude !== null && pilotLongitude === null) {
                            latLonCircle = this.calculateLatitudeCrossingCircle(pilotLatitude);
                        }
                        else if (pilotLatitude === null && pilotLongitude !== null) {
                            latLonCircle = this.calculateLongitudeCrossingCircle(pilotLongitude);
                        }
                        else {
                            continue;
                        }
                        if (!this.calculateFlightPathIntersection(globalLegIndex, accumulatedDistance, pposDistanceAlongLeg, vectorDistance, latLonCircle, vectorCircle, vectorStart, vectorEnd, fixInfo.latitudeLongitudeIntersections[i])) {
                            remainingIntersections = true;
                        }
                    }
                    // need a fix set for abeam and bearing/distance
                    if (fixInfo.fix === null) {
                        continue;
                    }
                    if (fixInfo.calculateAbeamPoint && !this.isIntersectionValid(fixInfo.abeamIntersection)) {
                        const abeamCircle = this.calculateAbeamCircle(fixInfo, vectorCircle);
                        if (!this.calculateFlightPathIntersection(globalLegIndex, accumulatedDistance, pposDistanceAlongLeg, vectorDistance, abeamCircle, vectorCircle, vectorStart, vectorEnd, fixInfo.abeamIntersection)) {
                            remainingIntersections = true;
                        }
                    }
                    for (const _arr_13 of fixInfo.bearingDistances.entries()) {
                        const i = _arr_13[0], [pilotBearing, pilotDistance] = _arr_13[1];
                        if (this.isIntersectionValid(fixInfo.bearingDistanceIntersections[i])) {
                            continue;
                        }
                        let bearingDistanceCircle;
                        // intersections are only calculated if pilot enteres either bearing *or* distance, not both
                        if (pilotBearing !== null && pilotDistance === null) {
                            bearingDistanceCircle = this.calculateFixBearingCircle(fixInfo, pilotBearing);
                        }
                        else if (pilotBearing === null && pilotDistance !== null) {
                            bearingDistanceCircle = this.calculateFixDistanceCircle(fixInfo, pilotDistance);
                        }
                        else {
                            continue;
                        }
                        if (!this.calculateFlightPathIntersection(globalLegIndex, accumulatedDistance, pposDistanceAlongLeg, vectorDistance, bearingDistanceCircle, vectorCircle, vectorStart, vectorEnd, fixInfo.bearingDistanceIntersections[i])) {
                            remainingIntersections = true;
                        }
                    }
                }
                if (!remainingIntersections) {
                    break;
                }
                accumulatedDistance += vectorDistance;
            }
            return !remainingIntersections;
        }
        /**
         * Create a great circle from a fix info fix through the centre of a flight path vector circle
         * @param fixInfo A fix info
         * @param pathCircle A flight path vector circle
         * @returns A great circle
         */
        calculateAbeamCircle(fixInfo, pathCircle) {
            return _a.geoCircleCache[1].setAsGreatCircle(fixInfo.fixLocationCartesian, pathCircle.center);
        }
        /**
         * Create a great circle from a fix info fix at a true bearing
         * @param fixInfo A fix info
         * @param bearing Bearing from the fix info in true degrees
         * @returns A great circle
         */
        calculateFixBearingCircle(fixInfo, bearing) {
            return _a.geoCircleCache[1].setAsGreatCircle(fixInfo.fixLocationCartesian, bearing);
        }
        /**
         * Create a small circle around a fix info fix at a given radius/distance
         * @param fixInfo A fix info
         * @param distance Distance from the fix info in metres
         * @returns A small circle
         */
        calculateFixDistanceCircle(fixInfo, distance) {
            return _a.geoCircleCache[1].set(fixInfo.fixLocationCartesian, msfsSdk.UnitType.GA_RADIAN.convertFrom(distance, msfsSdk.UnitType.METER));
        }
        /**
         * Create a great circle for a latitude crossing
         * @param latitude Latitude in degrees
         * @returns A great circle
         */
        calculateLatitudeCrossingCircle(latitude) {
            // create a small circle centred on the pole
            const latitudePoint = _a.geoPointCache[2];
            if (latitude < 0) {
                // south pole
                _a.geoPointCache[2].set(-90, 0);
            }
            else {
                // north pole
                _a.geoPointCache[2].set(90, 0);
            }
            return _a.geoCircleCache[1].set(latitudePoint, (1 - Math.abs(latitude / 90)) * Math.PI / 2);
        }
        /**
         * Create a great circle for a longitude crossing
         * @param longitude Latitude in degrees
         * @returns A great circle
         */
        calculateLongitudeCrossingCircle(longitude) {
            const longitudePoint = _a.geoPointCache[2].set(0, longitude);
            return _a.geoCircleCache[1].setAsGreatCircle(longitudePoint, 0);
        }
        /**
         * Finds an intersection with a flight path vector
         * @param globalLegIndex index of the flight plan leg this vector belongs to
         * @param accumulatedDistance distance along the leg up to the start of this vector in great circle radians
         * @param minimumDistanceAlongLeg minimum distance along the leg in metres that an intersection can occur, defaults to none
         * @param vectorDistance distance along this vector in great circle radians
         * @param intersectionCircle the small or great circle defined by the fix info, must be centred at the fix info fix
         * @param vectorCircle the flight path circle
         * @param vectorStart starting point of the flight path vector
         * @param vectorEnd ending point of the flight path vector
         * @param intersectionData output data if an intersection is found
         * @returns true if intersection found
         */
        calculateFlightPathIntersection(globalLegIndex, accumulatedDistance, minimumDistanceAlongLeg, vectorDistance, intersectionCircle, vectorCircle, vectorStart, vectorEnd, intersectionData) {
            let foundIntersection = false;
            const numIntersections = intersectionCircle.intersection(vectorCircle, _a.vec3Cache);
            if (numIntersections > 0) {
                for (let i = 0; i < numIntersections; i++) {
                    const intersection = _a.vec3Cache[i];
                    const alongPathDistance = msfsSdk.FlightPathUtils.getAlongArcNormalizedDistance(vectorCircle, vectorStart, vectorEnd, intersection);
                    if (alongPathDistance >= 0 && alongPathDistance <= 1) {
                        const distanceAlongLeg = Math.abs(msfsSdk.UnitType.METER.convertFrom(accumulatedDistance + alongPathDistance * vectorDistance, msfsSdk.UnitType.GA_RADIAN));
                        // only take a closer intersection
                        if ((intersectionData.distanceAlongLeg !== null && distanceAlongLeg >= intersectionData.distanceAlongLeg)
                            || (minimumDistanceAlongLeg !== undefined && distanceAlongLeg < minimumDistanceAlongLeg)) {
                            continue;
                        }
                        intersectionData.flightPlanLeg = globalLegIndex;
                        intersectionData.distanceAlongLeg = Math.abs(msfsSdk.UnitType.METER.convertFrom(accumulatedDistance + alongPathDistance * vectorDistance, msfsSdk.UnitType.GA_RADIAN));
                        intersectionData.point.setFromCartesian(intersection);
                        foundIntersection = true;
                    }
                }
            }
            return foundIntersection;
        }
    }
    _a = WTLineFixInfoCalculator;
    WTLineFixInfoCalculator.vec3Cache = [msfsSdk.Vec3Math.create(), msfsSdk.Vec3Math.create(), msfsSdk.Vec3Math.create(), msfsSdk.Vec3Math.create(), msfsSdk.Vec3Math.create()];
    WTLineFixInfoCalculator.geoCircleCache = [new msfsSdk.GeoCircle(_a.vec3Cache[0], 0), new msfsSdk.GeoCircle(_a.vec3Cache[0], 0)];
    WTLineFixInfoCalculator.geoPointCache = [new msfsSdk.GeoPoint(0, 0), new msfsSdk.GeoPoint(0, 0), new msfsSdk.GeoPoint(0, 0)];

    const WTLineFixInfoConfig = {
        numberOfFixes: 5,
        numberOfBearingDistances: 1,
        numberOfLatLonCrossings: 1,
        maxDistance: msfsSdk.UnitType.METER.convertFrom(500, msfsSdk.UnitType.NMILE),
    };

    /** WT21 Fix Info Implementation */
    class WTLineFixInfoManager {
        /**
         * Instantiates the Fix Info subsystem
         * @param bus Event Bus
         * @param facLoader Facility Loader
         * @param activeRoutePlanIndex Index of the active route flight plan
         * @param flightPlanner The flight planner
         * @param options Options for fix info.
         * @param activeRoutePredictor The active route predictor
         */
        constructor(bus, facLoader, activeRoutePlanIndex, flightPlanner, options, activeRoutePredictor) {
            this.bus = bus;
            this.facLoader = facLoader;
            this.activeRoutePlanIndex = activeRoutePlanIndex;
            this.flightPlanner = flightPlanner;
            this.activeRoutePredictor = activeRoutePredictor;
            this.needPredictionsUpdate = false;
            this.needIntersectionsUpdate = false;
            this.ignoreSync = false;
            this.ndMarkers = msfsSdk.ArraySubject.create();
            this.ndWaypoints = msfsSdk.ArraySubject.create();
            this.ndWaypointsCache = [];
            /** FIXME hook up when true ref exists */
            this.trueRef = msfsSdk.Subject.create(false);
            this.pendingIntersectionCalculateHandlers = [];
            this.options = {
                numberOfFixes: (options === null || options === void 0 ? void 0 : options.numberOfFixes) !== undefined ? options.numberOfFixes : 1,
                numberOfBearingDistances: (options === null || options === void 0 ? void 0 : options.numberOfBearingDistances) !== undefined ? options.numberOfBearingDistances : 1,
                numberOfLatLonCrossings: (options === null || options === void 0 ? void 0 : options.numberOfLatLonCrossings) !== undefined ? options.numberOfLatLonCrossings : 1,
                maxDistance: (options === null || options === void 0 ? void 0 : options.maxDistance) !== undefined ? options.maxDistance : 99999,
            };
            this.syncDataCache = Array.from({ length: this.options.numberOfFixes }, () => ({
                fixIcao: null,
                bearingDistances: [],
                latitudeLongitudes: [],
                predictedTime: null,
                predictedAltitude: null,
                calculateAbeamPoint: false,
            }));
            this.fixInfos = Array.from({ length: this.options.numberOfFixes }, () => ({
                fixIcao: null,
                fix: null,
                fixIdent: null,
                fixLocationSpherical: new msfsSdk.GeoPoint(NaN, NaN),
                fixLocationCartesian: msfsSdk.Vec3Math.create(),
                fixMagVar: 0,
                bearingDistances: Array.from({ length: this.options.numberOfBearingDistances }, () => [null, null]),
                latitudeLongitudes: Array.from({ length: this.options.numberOfLatLonCrossings }, () => [null, null]),
                calculateAbeamPoint: false,
                predictedTime: null,
                predictedAltitude: null,
                bearingDistanceIntersections: Array.from({ length: this.options.numberOfBearingDistances }, () => ({
                    flightPlanLeg: null,
                    distanceAlongLeg: null,
                    point: new msfsSdk.GeoPoint(NaN, NaN),
                })),
                latitudeLongitudeIntersections: Array.from({ length: this.options.numberOfLatLonCrossings }, () => ({
                    flightPlanLeg: null,
                    distanceAlongLeg: null,
                    point: new msfsSdk.GeoPoint(NaN, NaN),
                })),
                abeamIntersection: {
                    flightPlanLeg: null,
                    distanceAlongLeg: null,
                    point: new msfsSdk.GeoPoint(NaN, NaN),
                },
                etaAltitudePoint: new msfsSdk.GeoPoint(NaN, NaN),
            }));
            this.calculatedData = Array.from({ length: this.options.numberOfFixes }, () => ({
                fixIdent: null,
                fixBearing: null,
                fixDistance: null,
                bearingDistancePredictions: Array.from({ length: this.options.numberOfBearingDistances }, () => ({ bearing: null, distance: null, eta: null, dtg: null, altitude: null, fuelOnBoard: null })),
                latitudeLongitudePredictions: Array.from({ length: this.options.numberOfLatLonCrossings }, () => ({ latitude: null, longitude: null, eta: null, dtg: null, altitude: null, fuelOnBoard: null })),
                abeamCalculated: false,
                abeamPredictions: { bearing: null, distance: null, eta: null, dtg: null, altitude: null, fuelOnBoard: null },
                etaAltitudePrediction: null,
            }));
            this.ndMarkersCache = Array.from({ length: this.options.numberOfFixes }, () => ({
                location: new msfsSdk.GeoPoint(NaN, NaN),
                altitude: null,
                estimatedTimeOfArrival: null,
            }));
            this.calculator = new WTLineFixInfoCalculator(this.bus, this.options.maxDistance, this.activeRoutePredictor);
            const sub = this.bus.getSubscriber();
            sub.on('simTime').atFrequency(1 / 3).handle(() => this.needPredictionsUpdate = true);
            sub.on('realTime').handle(this.onUpdate.bind(this));
            //sub.on('fms_operating_phase').handle((phase) => phase === FmsOperatingPhase.COMPLETE && this.clearAllFixes());
            sub.on('fplCalculated').handle((ev) => ev.planIndex === this.activeRoutePlanIndex && (this.needIntersectionsUpdate = true));
            this.trueRef.sub(() => this.needIntersectionsUpdate = true);
            const planEvents = this.bus.getSubscriber();
            planEvents.on('fplUserDataSet').handle(this.onPlanUserDataSet.bind(this));
            planEvents.on('fplLoaded').handle(x => x.planIndex === this.activeRoutePlanIndex && this.readFixInfoFromUserData());
        }
        /**
         * Handle the flightplan user data changed event
         * @param event User data event
         */
        onPlanUserDataSet(event) {
            if (event.planIndex === this.activeRoutePlanIndex && event.key === WTLineFmsUtils.USER_DATA_KEY_FIX_INFO) {
                this.onFlightPlanFixInfoDataChanged();
            }
        }
        /**
         * Handle the flightplan user data changed event
         */
        onFlightPlanFixInfoDataChanged() {
            if (this.ignoreSync) {
                return;
            }
            this.readFixInfoFromUserData();
        }
        /**
         * Read the pilot-entered fix info data from the flightplan.
         * Used for syncing data from other FMS instances
         */
        async readFixInfoFromUserData() {
            const userData = this.getFlightPlanFixInfos(this.activeRoutePlanIndex);
            if (!userData) {
                return;
            }
            for (let i = 0; i < this.options.numberOfFixes; i++) {
                const planData = userData[i];
                const fixInfo = this.fixInfos[i];
                if (fixInfo.fixIcao !== (planData === null || planData === void 0 ? void 0 : planData.fixIcao)) {
                    // fill in all the data that is cached locally
                    if (planData === null || planData === void 0 ? void 0 : planData.fixIcao) {
                        const fix = await this.facLoader.getFacility(msfsSdk.ICAO.getFacilityType(planData.fixIcao), planData.fixIcao);
                        fixInfo.fix = fix;
                        fixInfo.fixIdent = msfsSdk.ICAO.getIdent(fix.icao);
                        fixInfo.fixLocationSpherical.set(fix.lat, fix.lon);
                        fixInfo.fixLocationSpherical.toCartesian(fixInfo.fixLocationCartesian);
                        fixInfo.fixMagVar = msfsSdk.FacilityUtils.getMagVar(fix);
                    }
                    else {
                        fixInfo.fix = null;
                        fixInfo.fixIdent = null;
                        fixInfo.fixMagVar = 0;
                    }
                }
                Object.assign(fixInfo, userData[i]);
            }
            this.needIntersectionsUpdate = true;
            this.needPredictionsUpdate = true;
        }
        /**
         * Write the pilot-entered fix info data to the flightplan.
         * Used for syncing data to other FMS instances.
         */
        writeFixInfoToUserData() {
            this.ignoreSync = true;
            for (const _arr_1 of this.fixInfos.entries()) {
                const i = _arr_1[0], fixInfo = _arr_1[1];
                this.syncDataCache[i].fixIcao = fixInfo.fixIcao;
                this.syncDataCache[i].bearingDistances = fixInfo.bearingDistances;
                this.syncDataCache[i].latitudeLongitudes = fixInfo.latitudeLongitudes;
                this.syncDataCache[i].predictedAltitude = fixInfo.predictedAltitude;
                this.syncDataCache[i].predictedTime = fixInfo.predictedTime;
                this.syncDataCache[i].calculateAbeamPoint = fixInfo.calculateAbeamPoint;
            }
            this.setFlightPlanFixInfos(this.activeRoutePlanIndex, this.syncDataCache);
            this.ignoreSync = false;
        }
        /**
         * Periodic update of fix info calculated data
         */
        onUpdate() {
            if (!this.flightPlanner.hasFlightPlan(this.activeRoutePlanIndex)) {
                return;
            }
            const plan = this.flightPlanner.getFlightPlan(this.activeRoutePlanIndex);
            if (this.needIntersectionsUpdate) {
                this.needIntersectionsUpdate = false;
                this.calculator.calculateAllIntersections(plan, this.fixInfos);
                this.calculator.calculateIntersectionBearingDistances(this.fixInfos, this.calculatedData);
                this.refreshNdWaypoints();
                this.checkAbeamIntersectionsValid();
                this.pendingIntersectionCalculateHandlers.forEach((handler) => handler());
                this.pendingIntersectionCalculateHandlers.length = 0;
                this.needPredictionsUpdate = true;
                // punt the predictions onto another frame
                return;
            }
            if (!this.needPredictionsUpdate) {
                return;
            }
            this.needPredictionsUpdate = false;
            for (let i = 0; i < this.options.numberOfFixes; i++) {
                const fixInfo = this.fixInfos[i];
                const calculated = this.calculatedData[i];
                // update the time/altitude prediction
                this.calculator.calculateEtaAltitudePrediction(plan, fixInfo, calculated);
                // update CDU data
                this.calculator.calculateFixPredictions(plan, fixInfo, calculated);
                this.checkAbeamPredictionsValid();
                this.bus.getPublisher().pub('fix_info_calculated', i, false, false);
            }
            this.refreshNdMarkers();
        }
        /**
         * Refresh the set of ND ETA/altitude prediction markers
         */
        refreshNdMarkers() {
            const newMarkers = this.gatherNdMarkers();
            // remove markers that don't exist any more
            for (let i = this.ndMarkers.length - 1; i >= 0; i--) {
                const oldMarker = this.ndMarkers.get(i);
                if (newMarkers.find((m) => this.ndMarkerEquality(oldMarker, m)) === undefined) {
                    this.ndMarkers.removeAt(i);
                }
            }
            // insert new/updated markers
            for (let _i_1 = 0; _i_1 < newMarkers.length; ++_i_1) {
                const newMarker = newMarkers[_i_1];
                // we use latitude being finite as a proxy for "this marker is valid"
                if (isFinite(newMarker.location.lat) && this.ndMarkers.getArray().find((m) => this.ndMarkerEquality(newMarker, m)) === undefined) {
                    this.ndMarkers.insert(newMarker);
                }
            }
        }
        /**
         * Gather current ND ETA/altitude prediction markers
         * @returns the current markers that should be displayed
         */
        gatherNdMarkers() {
            for (const _arr_2 of this.fixInfos.entries()) {
                const i = _arr_2[0], fixInfo = _arr_2[1];
                const ndMarker = this.ndMarkersCache[i];
                if (!isFinite(fixInfo.etaAltitudePoint.lat) || !isFinite(fixInfo.etaAltitudePoint.lon)) {
                    ndMarker.location.set(NaN, NaN);
                    ndMarker.altitude = null;
                    ndMarker.estimatedTimeOfArrival = null;
                }
                else if (fixInfo.predictedAltitude !== null) {
                    ndMarker.location.set(fixInfo.etaAltitudePoint);
                    ndMarker.altitude = msfsSdk.UnitType.FOOT.convertFrom(fixInfo.predictedAltitude, msfsSdk.UnitType.METER);
                    ndMarker.estimatedTimeOfArrival = null;
                }
                else if (fixInfo.predictedTime !== null) {
                    ndMarker.location.set(fixInfo.etaAltitudePoint);
                    ndMarker.altitude = null;
                    ndMarker.estimatedTimeOfArrival = fixInfo.predictedTime;
                }
            }
            return this.ndMarkersCache;
        }
        /**
         * Check if two {@link WTLineFixInfoMarker} instances are equal
         * @param a first instance
         * @param b second instance
         * @returns true if the two instances are equal
         */
        ndMarkerEquality(a, b) {
            return a.altitude === b.altitude
                && b.estimatedTimeOfArrival === b.estimatedTimeOfArrival
                && a.location.equals(b.location);
        }
        /**
         * Refresh the set of ND waypoints
         */
        refreshNdWaypoints() {
            const newData = this.gatherNdWaypoints();
            // remove any fixes no longer existing
            for (let i = this.ndWaypoints.length - 1; i >= 0; i--) {
                const ndData = this.ndWaypoints.get(i);
                if (newData.find((f) => f.fixIcao === ndData.fixIcao) === undefined) {
                    this.ndWaypoints.removeAt(i);
                }
            }
            for (let i = 0; i < newData.length; i++) {
                const newFix = newData[i];
                const oldFixIndex = this.ndWaypoints.getArray().findIndex((f) => f.fixIcao === newFix.fixIcao);
                const oldFix = this.ndWaypoints.tryGet(oldFixIndex);
                // old data is equal to new, so no need to send anything to the ND/mangle the DOM
                if (oldFix && this.ndWaypointEquality(newFix, oldFix)) {
                    continue;
                }
                // remove the stale data if it exists, and insert new data
                if (oldFixIndex >= 0) {
                    this.ndWaypoints.removeAt(oldFixIndex);
                }
                const insertFix = oldFix ? oldFix : Object.assign({}, newFix);
                insertFix.abeamIntersections = [...newFix.abeamIntersections];
                insertFix.intersections = [...newFix.intersections];
                insertFix.bearings = [...newFix.bearings];
                insertFix.circleRadii = [...newFix.circleRadii];
                this.ndWaypoints.insert(insertFix);
            }
        }
        /**
         * Get ND data for all of the fix infos
         * @returns ND waypoint data
         */
        gatherNdWaypoints() {
            // remove any fixes no longer existing, and reset calculated data
            for (let i = this.ndWaypointsCache.length - 1; i >= 0; i--) {
                const ndData = this.ndWaypointsCache[i];
                if (this.fixInfos.find((f) => f.fixIcao === ndData.fixIcao) === undefined) {
                    this.ndWaypointsCache.splice(i, 1);
                }
                else {
                    ndData.abeamIntersections.length = 0;
                    ndData.intersections.length = 0;
                    ndData.bearings.length = 0;
                    ndData.circleRadii.length = 0;
                }
            }
            const _arr_3 = this.fixInfos;
            for (let _i_2 = 0; _i_2 < _arr_3.length; ++_i_2) {
                const fixInfo = _arr_3[_i_2];
                if (fixInfo.fixIdent === null || fixInfo.fixIcao === null) {
                    continue;
                }
                let ndFix = this.ndWaypointsCache.find((f) => f.fixIcao === fixInfo.fixIcao);
                if (!ndFix) {
                    ndFix = {
                        fixIdent: fixInfo.fixIdent,
                        fixIcao: fixInfo.fixIcao,
                        location: fixInfo.fixLocationSpherical,
                        circleRadii: [],
                        bearings: [],
                        abeamIntersections: [],
                        intersections: [],
                        magVar: fixInfo.fixMagVar,
                    };
                    this.ndWaypointsCache.push(ndFix);
                }
                const _arr_4 = fixInfo.bearingDistances;
                for (let _i_3 = 0; _i_3 < _arr_4.length; ++_i_3) {
                    const _arr_5 = _arr_4[_i_3];
                    const bearing = _arr_5[0], distance = _arr_5[1];
                    if (bearing !== null && !ndFix.bearings.includes(Math.round(bearing))) {
                        ndFix.bearings.push(Math.round(bearing));
                    }
                    if (distance !== null && !ndFix.circleRadii.includes(Math.round(distance))) {
                        ndFix.circleRadii.push(Math.round(distance));
                    }
                }
                if (this.calculator.isIntersectionValid(fixInfo.abeamIntersection)) {
                    ndFix.abeamIntersections.push(fixInfo.abeamIntersection.point);
                    ndFix.intersections.push(fixInfo.abeamIntersection.point);
                }
                const _arr_6 = fixInfo.bearingDistanceIntersections;
                for (let _i_4 = 0; _i_4 < _arr_6.length; ++_i_4) {
                    const intersection = _arr_6[_i_4];
                    if (this.calculator.isIntersectionValid(intersection)) {
                        ndFix.intersections.push(intersection.point);
                    }
                }
            }
            return this.ndWaypointsCache;
        }
        /**
         * Check if two {@link WTLineFixInfoWaypoint} instances are equal
         * @param a first instance
         * @param b second instance
         * @returns true if the two instances are equal
         */
        ndWaypointEquality(a, b) {
            return a.fixIcao === b.fixIcao
                && a.circleRadii.length === b.circleRadii.length
                && a.circleRadii.every((r, i) => r === b.circleRadii[i])
                && a.bearings.length === b.bearings.length
                && a.bearings.every((r, i) => r === b.bearings[i])
                && a.abeamIntersections.length === b.abeamIntersections.length
                && a.abeamIntersections.every((p, i) => p.equals(b.abeamIntersections[i]))
                && a.intersections.length === b.intersections.length
                && a.intersections.every((p, i) => p.equals(b.intersections[i]));
        }
        /** Clear all fixes on flight completion */
        clearAllFixes() {
            for (let i = 0; i < this.options.numberOfFixes; i++) {
                this.clearFix(i, true);
            }
            // no sync to user data as we assume other FMS instances also got complete phase
        }
        /**
         * Checks all fix infos for abeam points that could not be calculated and clears the calculate flag.
         */
        checkAbeamIntersectionsValid() {
            let needSync = false;
            // clear the calculate flag if an intersection was not found
            const _arr_7 = this.fixInfos;
            for (let _i_5 = 0; _i_5 < _arr_7.length; ++_i_5) {
                const fixInfo = _arr_7[_i_5];
                if (fixInfo.calculateAbeamPoint && (!this.calculator.isIntersectionValid(fixInfo.abeamIntersection))) {
                    fixInfo.calculateAbeamPoint = false;
                    needSync = true;
                }
            }
            if (needSync) {
                this.writeFixInfoToUserData();
            }
        }
        /**
         * Checks all fix infos for abeam points that are behind the plane and clears them
         */
        checkAbeamPredictionsValid() {
            // clear the calculate flag if an intersection is behind the plane
            for (const _arr_8 of this.calculatedData.entries()) {
                const i = _arr_8[0], calcData = _arr_8[1];
                if (calcData.abeamPredictions.dtg !== null && calcData.abeamPredictions.dtg < 0) {
                    this.deleteAbeamPoint(i);
                }
            }
        }
        /**
         * Set a pilot-entered bearing and/or distance.
         * @param fixIndex Index of the fix info/page (0-based).
         * @param brgDistIndex Index/row of the bearing/dist pair (0-based).
         * @param bearing Bearing in degrees, true or magnetic depending on reference mode,
         * or null to allow FMS intersection computation.
         * @param distance Distance/radius in metres, or null to allow FMS intersection
         * computation.
         * @returns true if the operation succeeded.
         */
        setBearingDistance(fixIndex, brgDistIndex, bearing, distance) {
            if (fixIndex >= this.options.numberOfFixes || brgDistIndex >= this.options.numberOfBearingDistances || this.fixInfos[fixIndex].fix === null) {
                return Promise.resolve(false);
            }
            const fixInfo = this.fixInfos[fixIndex];
            const trueBearing = (this.trueRef.get() || bearing === null) ? bearing : msfsSdk.MagVar.magneticToTrue(bearing, fixInfo.fixMagVar);
            fixInfo.bearingDistances[brgDistIndex][0] = trueBearing;
            fixInfo.bearingDistances[brgDistIndex][1] = distance;
            this.needIntersectionsUpdate = true;
            this.needPredictionsUpdate = true;
            this.writeFixInfoToUserData();
            // await calculation so we can check for an intersection
            return new Promise((resolve) => {
                this.pendingIntersectionCalculateHandlers.push(() => {
                    // this flag is reset by checkAbeamPoints if there is no intersection
                    resolve(this.calculator.isIntersectionValid(fixInfo.bearingDistanceIntersections[brgDistIndex]));
                });
            });
        }
        /**
         * Clear a pilot-entered bearing/distance pair
         * @param fixIndex Index of the fix info/page (0-based).
         * @param brgDistIndex Index/row of the bearing/dist pair (0-based).
         * @returns true if the operation succeeded.
         */
        clearBearingDistance(fixIndex, brgDistIndex) {
            if (fixIndex >= this.options.numberOfFixes || brgDistIndex >= this.options.numberOfBearingDistances || this.fixInfos[fixIndex].fix === null) {
                return false;
            }
            const fixInfo = this.fixInfos[fixIndex];
            fixInfo.bearingDistances[brgDistIndex][0] = null;
            fixInfo.bearingDistances[brgDistIndex][1] = null;
            this.needIntersectionsUpdate = true;
            this.needPredictionsUpdate = true;
            this.writeFixInfoToUserData();
            return true;
        }
        /**
         * Set a pilot-entered latitude and/or longitude.
         * @param fixIndex Index of the fix info/page (0-based).
         * @param latLonIndex Index/row of the bearing/dist pair (0-based).
         * @param latitude Latitude in degrees, or null to allow FMS intersection computation.
         * @param longitude Longitude in degrees, or null to allow FMS intersection computation.
         * @returns true if the operation succeeded.
         */
        setLatitudeLongitude(fixIndex, latLonIndex, latitude, longitude) {
            if (fixIndex >= this.options.numberOfFixes || latLonIndex >= this.options.numberOfLatLonCrossings) {
                return Promise.resolve(false);
            }
            const fixInfo = this.fixInfos[fixIndex];
            fixInfo.latitudeLongitudes[latLonIndex][0] = latitude;
            fixInfo.latitudeLongitudes[latLonIndex][1] = longitude;
            this.needIntersectionsUpdate = true;
            this.needPredictionsUpdate = true;
            this.writeFixInfoToUserData();
            // await calculation so we can check for an intersection
            return new Promise((resolve) => {
                this.pendingIntersectionCalculateHandlers.push(() => {
                    // this flag is reset by checkAbeamPoints if there is no intersection
                    resolve(this.calculator.isIntersectionValid(fixInfo.latitudeLongitudeIntersections[latLonIndex]));
                });
            });
        }
        /**
         * Clear a pilot-entered latitude/longitude pair
         * @param fixIndex Index of the fix info/page (0-based).
         * @param latLonIndex Index/row of the lat/lon pair (0-based).
         * @returns true if the operation succeeded.
         */
        clearLatitudeLongitude(fixIndex, latLonIndex) {
            if (fixIndex >= this.options.numberOfFixes || latLonIndex >= this.options.numberOfLatLonCrossings) {
                return false;
            }
            const fixInfo = this.fixInfos[fixIndex];
            fixInfo.latitudeLongitudes[latLonIndex][0] = null;
            fixInfo.latitudeLongitudes[latLonIndex][1] = null;
            this.needIntersectionsUpdate = true;
            this.needPredictionsUpdate = true;
            this.writeFixInfoToUserData();
            return true;
        }
        /**
         * Set the fix for a fix info page, clearing all other data on the page
         * @param fixIndex Index of the fix info/page (0-based).
         * @param fix The fix facility
         * @returns true if the operation succeeded.
         */
        setFix(fixIndex, fix) {
            var _a;
            if (fixIndex >= this.options.numberOfFixes || !fix) {
                return false;
            }
            // don't clear data if it's the same fix... nothing to do
            if (((_a = this.fixInfos[fixIndex].fix) === null || _a === void 0 ? void 0 : _a.icao) === (fix === null || fix === void 0 ? void 0 : fix.icao)) {
                return true;
            }
            if (this.fixInfos[fixIndex].fix !== null) {
                this.clearFix(fixIndex, true);
            }
            const fixInfo = this.fixInfos[fixIndex];
            fixInfo.fix = fix;
            fixInfo.fixIcao = fix.icao;
            fixInfo.fixIdent = msfsSdk.ICAO.getIdent(fix.icao);
            fixInfo.fixLocationSpherical = new msfsSdk.GeoPoint(fix.lat, fix.lon);
            fixInfo.fixLocationSpherical.toCartesian(fixInfo.fixLocationCartesian);
            fixInfo.fixMagVar = msfsSdk.FacilityUtils.getMagVar(fix);
            this.writeFixInfoToUserData();
            this.needPredictionsUpdate = true;
            return true;
        }
        /**
         * Clear a fix info page
         * @param fixIndex Index of the fix info/page (0-based).
         * @param omitSync true if the flight plan user data sync will be done later
         * @returns true if the operation succeeded.
         */
        clearFix(fixIndex, omitSync = false) {
            if (fixIndex >= this.options.numberOfFixes) {
                return false;
            }
            const fixInfo = this.fixInfos[fixIndex];
            fixInfo.fix = null;
            fixInfo.fixIcao = null;
            fixInfo.fixIdent = null;
            fixInfo.fixMagVar = 0;
            fixInfo.bearingDistances.forEach((v) => { v[0] = null; v[1] = null; });
            fixInfo.calculateAbeamPoint = false;
            this.calculator.clearFixIntersections(fixInfo);
            if (!omitSync) {
                this.writeFixInfoToUserData();
            }
            this.needPredictionsUpdate = true;
            return true;
        }
        /**
         * Set a time to predict the distance/along-track location for.
         * This will clear the altitude to predict if set.
         * @param fixIndex Index of the fix info/page (0-based).
         * @param time Unix timestamp in milliseconds
         * @returns true if the operation succeeded.
         */
        setTimePrediction(fixIndex, time) {
            if (fixIndex >= this.options.numberOfFixes) {
                return false;
            }
            const data = this.fixInfos[fixIndex];
            data.predictedAltitude = null;
            data.predictedTime = time;
            this.writeFixInfoToUserData();
            this.needPredictionsUpdate = true;
            return true;
        }
        /**
         * Set an altitude to predict the distance/along-track location for.
         * This will clear the time to predict if set.
         * @param fixIndex Index of the fix info/page (0-based).
         * @param altitude Altitude in metres.
         * @returns true if the operation succeeded.
         */
        setAltitudePrediction(fixIndex, altitude) {
            if (fixIndex >= this.options.numberOfFixes) {
                return false;
            }
            const data = this.fixInfos[fixIndex];
            data.predictedAltitude = altitude;
            data.predictedTime = null;
            this.writeFixInfoToUserData();
            this.needPredictionsUpdate = true;
            return true;
        }
        /**
         * Clear the time or altitude to predict along-track location for.
         * @param fixIndex Index of the fix info/page (0-based).
         * @returns true if the operation succeeded.
         */
        clearPrediction(fixIndex) {
            if (fixIndex >= this.options.numberOfFixes) {
                return false;
            }
            const data = this.fixInfos[fixIndex];
            data.predictedAltitude = null;
            data.predictedTime = null;
            this.writeFixInfoToUserData();
            this.needPredictionsUpdate = true;
            return true;
        }
        /**
         * Attempts to find the closest abeam intersection and saves it on this fix info
         * @param fixIndex of the fix info/page (0-based).
         * @returns true if an intersection was found, false otherwise
         */
        createAbeamPoint(fixIndex) {
            const fixInfo = this.fixInfos[fixIndex];
            if (!fixInfo) {
                return Promise.resolve(false);
            }
            fixInfo.calculateAbeamPoint = true;
            this.needIntersectionsUpdate = true;
            this.needPredictionsUpdate = true;
            this.writeFixInfoToUserData();
            // await calculation so we can check for success
            return new Promise((resolve) => {
                this.pendingIntersectionCalculateHandlers.push(() => {
                    // this flag is reset by checkAbeamPoints if there is no intersection
                    resolve(fixInfo.calculateAbeamPoint);
                });
            });
        }
        /**
         * Removes the abeam fix calculation.
         * @param fixIndex of the fix info/page (0-based).
         * @returns true on success
         */
        deleteAbeamPoint(fixIndex) {
            const fixInfo = this.fixInfos[fixIndex];
            if (!fixInfo) {
                return false;
            }
            fixInfo.calculateAbeamPoint = false;
            this.needIntersectionsUpdate = true;
            this.needPredictionsUpdate = true;
            this.writeFixInfoToUserData();
            return true;
        }
        /**
         * Get the calculated data for CDU page rendering
         * @param fixIndex Index of the fix info/page (0-based).
         * @returns the calculated data
         */
        getCalculatedData(fixIndex) {
            return this.calculatedData[fixIndex];
        }
        /**
         * Get the entered data for CDU page rendering
         * @param fixIndex Index of the fix info/page (0-based).
         * @returns the entered data
         */
        getEnteredData(fixIndex) {
            return this.fixInfos[fixIndex];
        }
        /**
         * Gets the fix infos of a flight plan
         * @param planIndex the flight plan index
         * @returns the fix infos, or undefined
         */
        getFlightPlanFixInfos(planIndex) {
            const plan = this.flightPlanner.getFlightPlan(planIndex);
            return plan.getUserData(WTLineFmsUtils.USER_DATA_KEY_FIX_INFO);
        }
        /**
         * Sets the fix infos of a flight plan
         * **Note:** This method is not meant to be used by front-end clients. Use `WT21FixInfo` instead
         * @param planIndex the plan index to use
         * @param fixInfos the fix info data
         */
        setFlightPlanFixInfos(planIndex, fixInfos) {
            const plan = this.flightPlanner.getFlightPlan(planIndex);
            plan.setUserData(WTLineFmsUtils.USER_DATA_KEY_FIX_INFO, fixInfos);
        }
        /**
         * Get the number of fixes supported by this manager.
         * @returns The number of fixes.
         */
        getNumberOfFixes() {
            return this.options.numberOfFixes;
        }
    }

    /**
     * Methods for working with WT21 flight plan routes.
     */
    class WTLineFlightPlanRouteUtils {
        /**
         * Creates a flight plan route representing the structure of a flight plan.
         * @param facLoader The facility loader to use to retrieve facilities referenced in the flight plan.
         * @param flightPlan The flight plan from which to create the route.
         * @returns A flight plan route representing the structure of the specified flight plan.
         */
        static async createRouteFromFlightPlan(facLoader, flightPlan) {
            const route = msfsSdk.FlightPlanRouteUtils.emptyRoute();
            const procedureDetails = flightPlan.procedureDetails;
            const originAirport = flightPlan.originAirportIcao && msfsSdk.ICAO.isValueFacility(flightPlan.originAirportIcao, msfsSdk.FacilityType.Airport)
                ? await facLoader.getFacility(msfsSdk.FacilityType.Airport, flightPlan.originAirportIcao, msfsSdk.AirportFacilityDataFlags.Departures).catch(() => undefined)
                : undefined;
            if (originAirport) {
                route.departureAirport = originAirport.icaoStruct;
                if (procedureDetails.originRunway) {
                    msfsSdk.RunwayUtils.getIdentifierFromOneWayRunway(procedureDetails.originRunway, route.departureRunway);
                }
                // The flight plan route only supports departures on the origin airport.
                if (procedureDetails.departureFacilityIcaoStruct
                    && msfsSdk.ICAO.valueEquals(procedureDetails.departureFacilityIcaoStruct, originAirport.icaoStruct)
                    && procedureDetails.departureIndex >= 0) {
                    const departure = originAirport.departures[procedureDetails.departureIndex];
                    if (departure) {
                        route.departure = departure.name;
                        if (procedureDetails.departureTransitionIndex >= 0 && procedureDetails.departureTransitionIndex < departure.enRouteTransitions.length) {
                            route.departureTransition = departure.enRouteTransitions[procedureDetails.departureTransitionIndex].name;
                        }
                    }
                }
            }
            const destinationAirport = flightPlan.destinationAirportIcao && msfsSdk.ICAO.isValueFacility(flightPlan.destinationAirportIcao, msfsSdk.FacilityType.Airport)
                ? await facLoader.getFacility(msfsSdk.FacilityType.Airport, flightPlan.destinationAirportIcao, msfsSdk.AirportFacilityDataFlags.Arrivals | msfsSdk.AirportFacilityDataFlags.Approaches).catch(() => undefined)
                : undefined;
            if (destinationAirport) {
                route.destinationAirport = destinationAirport.icaoStruct;
                if (procedureDetails.destinationRunway) {
                    msfsSdk.RunwayUtils.getIdentifierFromOneWayRunway(procedureDetails.destinationRunway, route.destinationRunway);
                }
                // The flight plan route only supports arrivals on the destination airport.
                if (procedureDetails.arrivalFacilityIcaoStruct
                    && msfsSdk.ICAO.valueEquals(procedureDetails.arrivalFacilityIcaoStruct, destinationAirport.icaoStruct)
                    && procedureDetails.arrivalIndex >= 0) {
                    const arrival = destinationAirport.arrivals[procedureDetails.arrivalIndex];
                    if (arrival) {
                        route.arrival = arrival.name;
                        if (procedureDetails.arrivalTransitionIndex >= 0 && procedureDetails.arrivalTransitionIndex < arrival.enRouteTransitions.length) {
                            route.arrivalTransition = arrival.enRouteTransitions[procedureDetails.arrivalTransitionIndex].name;
                        }
                    }
                }
                // The flight plan route only supports approaches on the destination airport.
                if (procedureDetails.approachFacilityIcaoStruct
                    && msfsSdk.ICAO.valueEquals(procedureDetails.approachFacilityIcaoStruct, destinationAirport.icaoStruct)
                    && procedureDetails.approachIndex >= 0) {
                    const approach = destinationAirport.approaches[procedureDetails.approachIndex];
                    if (approach) {
                        route.approach.type = msfsSdk.ApproachUtils.typeToName(approach.approachType);
                        route.approach.runway.number = msfsSdk.RunwayUtils.getNumberString(approach.runwayNumber);
                        route.approach.runway.designator = msfsSdk.RunwayUtils.getDesignatorLetter(approach.runwayDesignator);
                        route.approach.suffix = approach.approachSuffix;
                        if (procedureDetails.approachTransitionIndex >= 0 && procedureDetails.approachTransitionIndex < approach.transitions.length) {
                            route.approachTransition = approach.transitions[procedureDetails.approachTransitionIndex].name;
                        }
                    }
                }
            }
            for (const segment of flightPlan.segmentsOfType(msfsSdk.FlightPlanSegmentType.Enroute)) {
                if (segment.airway) {
                    const exit = msfsSdk.ArrayUtils.peekLast(segment.legs);
                    if (exit && segment.airway.length < 8) {
                        const enrouteLeg = msfsSdk.FlightPlanRouteUtils.emptyEnrouteLeg();
                        enrouteLeg.fixIcao = exit.leg.fixIcaoStruct;
                        enrouteLeg.via = segment.airway;
                        route.enroute.push(enrouteLeg);
                        continue;
                    }
                    // If we weren't able to get a valid airway name or exit, then we will let the code fall through to below,
                    // which will effectively flatten the airway into a sequence of direct legs.
                }
                const enrouteLegs = await Promise.all(segment.legs
                    .filter(leg => {
                    // Ignore discontinuity legs and any legs in direct-to sequences and displaced legs (all displaced legs
                    // come from procedure segments, and they may contain non-TF leg types).
                    return msfsSdk.FlightPlanUtils.isDiscontinuityLeg(leg.leg.type)
                        || !msfsSdk.BitFlags.isAny(leg.flags, msfsSdk.LegDefinitionFlags.DirectTo | exports.WT21LegDefinitionFlags.DisplacedActiveLeg);
                })
                    .map(leg => WTLineFlightPlanRouteUtils.legToFlightPlanRouteEnrouteLeg(facLoader, leg.leg)));
                for (let _i_1 = 0; _i_1 < enrouteLegs.length; ++_i_1) {
                    const leg = enrouteLegs[_i_1];
                    if (!msfsSdk.FlightPlanRouteUtils.isEnrouteLegEmpty(leg)) {
                        route.enroute.push(leg);
                    }
                }
            }
            return route;
        }
        /**
         * Converts a flight plan leg into a flight plan route enroute leg.
         * @param facLoader The facility loader to use to retrieve facilities referenced in the flight plan leg.
         * @param leg The flight plan leg.
         * @param out The flight plan route enroute leg object to which to write the results. If not defined, then a new
         * object will be created.
         * @returns The converted flight plan route enroute leg. If the specified flight plan leg could not be converted,
         * then the converted enroute leg will be empty.
         */
        static async legToFlightPlanRouteEnrouteLeg(facLoader, leg, out) {
            if (out) {
                msfsSdk.FlightPlanRouteUtils.toEmptyEnrouteLeg(out);
            }
            else {
                out = msfsSdk.FlightPlanRouteUtils.emptyEnrouteLeg();
            }
            // Only IF and TF legs are eligible to be enroute legs.
            switch (leg.type) {
                case msfsSdk.LegType.IF:
                case msfsSdk.LegType.TF:
                    break;
                default:
                    return out;
            }
            // FIXME preserve PBD
            if (leg.lat !== undefined && leg.lon !== undefined) {
                out.hasLatLon = true;
                out.lat = leg.lat;
                out.lon = leg.lon;
            }
            else if (msfsSdk.ICAO.isValueFacility(leg.fixIcaoStruct)) {
                switch (msfsSdk.ICAO.getFacilityTypeFromValue(leg.fixIcaoStruct)) {
                    case msfsSdk.FacilityType.Airport:
                    case msfsSdk.FacilityType.VOR:
                    case msfsSdk.FacilityType.NDB:
                    case msfsSdk.FacilityType.Intersection:
                        out.fixIcao = leg.fixIcaoStruct;
                        break;
                    case msfsSdk.FacilityType.USR: {
                        const facility = await facLoader.getFacility(msfsSdk.FacilityType.USR, leg.fixIcaoStruct).catch(() => undefined);
                        if (facility) {
                            out.hasLatLon = true;
                            out.lat = facility.lat;
                            out.lon = facility.lon;
                        }
                        break;
                    }
                }
            }
            return out;
        }
    }
    /** The default name for flight plan modification batches opened when loading a flight plan route into a flight plan. */
    WTLineFlightPlanRouteUtils.DEFAULT_LOAD_ROUTE_BATCH_NAME = 'flight-plan-route-load';

    /**
     * A utility class for working with WTLine facilities.
     */
    class WTLineFacilityUtils {
    }
    /** The scope of WTLine user facilities. */
    WTLineFacilityUtils.USER_FACILITY_SCOPE = 'WTL';

    const PBD_REGEX = /^(\w+) ?(\d{3}(?:\.\d)?)\/(\d{1,3}(?:\.\d)?)(?:\/(\w+))?$/;
    const PBPB_REGEX = /^(\w+)(\d{3}(?:\.\d)?)\/(\w+)(\d{3}(?:\.\d)?)(?:\/(\w+))?$/;
    const ATO_REGEX = /^(\w+)\/([+-]?\d{1,3}(?:\.\d)?)(?:\/(\w+))?$/;
    // This should technically be only TF, but that doesn't make much sense and seems like a mistake
    const ATO_VALID_PREVIOUS_LEG_TYPES = [msfsSdk.LegType.CF, msfsSdk.LegType.DF, msfsSdk.LegType.IF, msfsSdk.LegType.TF, msfsSdk.LegType.RF];
    const ATO_VALID_NEXT_LEG_TYPES = [msfsSdk.LegType.IF, msfsSdk.LegType.TF];
    /**
     * Error that can occur when creating an ATO waypoint
     */
    exports.AlongTrackOffsetError = void 0;
    (function (AlongTrackOffsetError) {
        /** Along-track offset is not available for the provided leg */
        AlongTrackOffsetError[AlongTrackOffsetError["NotAvailable"] = 0] = "NotAvailable";
        /** The distance given for an along-track offset is too large */
        AlongTrackOffsetError[AlongTrackOffsetError["DistanceTooLarge"] = 1] = "DistanceTooLarge";
        /** The reference fix is in the polar region */
        AlongTrackOffsetError[AlongTrackOffsetError["ReferenceFixInPolarRegion"] = 2] = "ReferenceFixInPolarRegion";
        /** The reference fix does not match the provided leg */
        AlongTrackOffsetError[AlongTrackOffsetError["FixNotMatched"] = 3] = "FixNotMatched";
    })(exports.AlongTrackOffsetError || (exports.AlongTrackOffsetError = {}));
    exports.PilotWaypointType = void 0;
    (function (PilotWaypointType) {
        PilotWaypointType[PilotWaypointType["LatLong"] = 0] = "LatLong";
        PilotWaypointType[PilotWaypointType["PlaceBearingDistance"] = 1] = "PlaceBearingDistance";
        PilotWaypointType[PilotWaypointType["PlaceBearingPlaceBearing"] = 2] = "PlaceBearingPlaceBearing";
        PilotWaypointType[PilotWaypointType["AlongTrackOffset"] = 3] = "AlongTrackOffset";
    })(exports.PilotWaypointType || (exports.PilotWaypointType = {}));
    exports.PilotWaypointError = void 0;
    (function (PilotWaypointError) {
        /** The pilot waypoint list is full (>= 100 entries) */
        PilotWaypointError[PilotWaypointError["PilotWaypointListFull"] = 0] = "PilotWaypointListFull";
        /** The reference fix is in the polar region */
        PilotWaypointError[PilotWaypointError["ReferenceFixInPolarRegion"] = 1] = "ReferenceFixInPolarRegion";
        /** There is no intersection between the provided PB/PB radials */
        PilotWaypointError[PilotWaypointError["NoIntersection"] = 2] = "NoIntersection";
        /** The distance given for an along-track offset is too large */
        PilotWaypointError[PilotWaypointError["AlongTrackOffsetDistanceTooLarge"] = 3] = "AlongTrackOffsetDistanceTooLarge";
        /** Along-track offset is not available for the provided leg */
        PilotWaypointError[PilotWaypointError["AlongTrackOffsetNotAvailable"] = 4] = "AlongTrackOffsetNotAvailable";
        /** The reference fix for an along-track offset does not match the provided leg */
        PilotWaypointError[PilotWaypointError["AlongTrackOffsetFixNotMatched"] = 5] = "AlongTrackOffsetFixNotMatched";
    })(exports.PilotWaypointError || (exports.PilotWaypointError = {}));
    /**
     * Utilities for WT21 pilot defined waypoints
     */
    class WTLinePilotWaypointUtils {
        /**
         * Returns whether the limit number of pilot defined waypoints is reached
         *
         * @param facilities the existing user facilities
         *
         * @returns a boolean
         */
        static isLimitReached(facilities) {
            return facilities.length >= 100;
        }
        /**
         * Returns the next available auto-generated name, given existing pilot-defined waypoints and an ident
         *
         * @param pilotDefinedWaypoints the existing pilot-defined waypoints
         * @param ident the ident of the reference facility to get a name for
         *
         * @returns a string to be used as an ident for a user facility
         */
        static nextAutoGeneratedName(pilotDefinedWaypoints, ident) {
            let suffix = 1;
            for (let _i_1 = 0; _i_1 < pilotDefinedWaypoints.length; ++_i_1) {
                const waypoint = pilotDefinedWaypoints[_i_1];
                const facIdent = ('facility' in waypoint ? waypoint.facility.get() : waypoint).icaoStruct.ident;
                if (facIdent.match(`${ident.substring(0, 3)}\\d\\d`)) {
                    suffix++;
                }
            }
            return `${ident.substring(0, 3)}${suffix.toString().padStart(2, '0')}`;
        }
        /**
         * Converts a textual user waypoint entry to a {@link UserFacility} if applicable
         *
         * @param fms                  the {@link WTLineFms} instance
         * @param selectWptFromIdent   the function called to select a facility
         * @param scratchpadContents   the scratchpad contents
         * @param targetGlobalLegIndex the target global leg index, if applicable
         *
         * @returns an array of possible interpretations of the entry as a pilot waypoint;
         * or an error encountered while parsing the pilot waypoint;
         * or `null``, if no format was matched
         */
        static async parseFromString(fms, selectWptFromIdent, scratchpadContents, targetGlobalLegIndex) {
            var _a, _b, _c, _d, _e;
            const results = [];
            let error = null;
            const pbdMatch = WTLinePilotWaypointUtils.parsePlaceBearingDistance(scratchpadContents);
            if (pbdMatch) {
                const existingUserFacilities = fms.getPilotDefinedWaypointsArray();
                if (WTLinePilotWaypointUtils.isLimitReached(existingUserFacilities)) {
                    error = exports.PilotWaypointError.PilotWaypointListFull;
                }
                else {
                    const facility = await selectWptFromIdent(pbdMatch.placeIdent, fms.ppos);
                    if (facility) {
                        if (Math.abs(facility.lat) > 80) {
                            error = exports.PilotWaypointError.ReferenceFixInPolarRegion;
                        }
                        else {
                            const ident = (_a = pbdMatch.newIdent) !== null && _a !== void 0 ? _a : WTLinePilotWaypointUtils.nextAutoGeneratedName(existingUserFacilities, facility.icaoStruct.ident);
                            const icao = msfsSdk.ICAO.value('U', '', WTLineFacilityUtils.USER_FACILITY_SCOPE, ident);
                            const fac = msfsSdk.UserFacilityUtils.createFromRadialDistance(icao, facility, pbdMatch.bearing, pbdMatch.distance, false, pbdMatch.newIdent);
                            results.push({
                                type: exports.PilotWaypointType.PlaceBearingDistance,
                                facility: fac,
                                input: pbdMatch,
                            });
                        }
                    }
                }
            }
            const pbpbMatch = WTLinePilotWaypointUtils.parsePlaceBearingPlaceBearing(scratchpadContents);
            if (pbpbMatch) {
                const existingUserFacilities = fms.getPilotDefinedWaypointsArray();
                if (WTLinePilotWaypointUtils.isLimitReached(existingUserFacilities)) {
                    error = exports.PilotWaypointError.PilotWaypointListFull;
                }
                else {
                    const facilityA = await selectWptFromIdent(pbpbMatch.placeAIdent, fms.ppos);
                    const facilityB = await selectWptFromIdent(pbpbMatch.placeBIdent, fms.ppos);
                    if (facilityA && facilityB) {
                        if (Math.abs(facilityA.lat) > 80 || Math.abs(facilityB.lat) > 80) {
                            error = exports.PilotWaypointError.ReferenceFixInPolarRegion;
                        }
                        else {
                            const ident = (_b = pbpbMatch.newIdent) !== null && _b !== void 0 ? _b : WTLinePilotWaypointUtils.nextAutoGeneratedName(existingUserFacilities, facilityA.icaoStruct.ident);
                            const icao = msfsSdk.ICAO.value('U', '', WTLineFacilityUtils.USER_FACILITY_SCOPE, ident);
                            const facility = msfsSdk.UserFacilityUtils.createFromRadialRadial(icao, facilityA, pbpbMatch.bearingA, facilityB, pbpbMatch.bearingB, false, ident);
                            if (facility) {
                                results.push({
                                    type: exports.PilotWaypointType.PlaceBearingPlaceBearing,
                                    facility: facility,
                                    input: pbpbMatch,
                                });
                            }
                            else {
                                error = exports.PilotWaypointError.NoIntersection;
                            }
                        }
                    }
                }
            }
            const atoMatch = WTLinePilotWaypointUtils.parseAlongTrackOffset(scratchpadContents);
            if (atoMatch && targetGlobalLegIndex !== undefined) {
                const existingUserFacilities = fms.getPilotDefinedWaypointsArray();
                if (WTLinePilotWaypointUtils.isLimitReached(existingUserFacilities)) {
                    error = exports.PilotWaypointError.PilotWaypointListFull;
                }
                else {
                    const plan = fms.getPlanToDisplay(exports.WTLineLegacyFlightPlans.Active); // FIXME use correct index
                    const lnavActiveLegIndex = fms.lnavTrackedLegIndex.get();
                    const lnavActiveLegDistanceAlong = fms.lnavLegDistanceAlong.get();
                    const result = await WTLinePilotWaypointUtils.createAlongTrackOffset(fms.facLoader, plan, targetGlobalLegIndex, lnavActiveLegIndex, lnavActiveLegDistanceAlong, atoMatch.placeIdent, atoMatch.distance);
                    if (Array.isArray(result)) {
                        const usrPos = result[0], insertAfter = result[1];
                        const leg = plan.getLeg(targetGlobalLegIndex);
                        const ident = (_c = atoMatch.newIdent) !== null && _c !== void 0 ? _c : WTLinePilotWaypointUtils.nextAutoGeneratedName(existingUserFacilities, (_d = leg.name) !== null && _d !== void 0 ? _d : 'USR');
                        const icao = msfsSdk.ICAO.value('U', '', WTLineFacilityUtils.USER_FACILITY_SCOPE, ident);
                        const fac = msfsSdk.UserFacilityUtils.createFromLatLon(icao, usrPos.lat, usrPos.lon, false, ident);
                        results.push({
                            type: exports.PilotWaypointType.AlongTrackOffset,
                            facility: fac,
                            input: atoMatch,
                            insertAfter,
                        });
                    }
                    else {
                        switch (result) {
                            case exports.AlongTrackOffsetError.NotAvailable:
                                error = exports.PilotWaypointError.AlongTrackOffsetNotAvailable;
                                break;
                            case exports.AlongTrackOffsetError.DistanceTooLarge:
                                error = exports.PilotWaypointError.AlongTrackOffsetDistanceTooLarge;
                                break;
                            case exports.AlongTrackOffsetError.ReferenceFixInPolarRegion:
                                error = exports.PilotWaypointError.ReferenceFixInPolarRegion;
                                break;
                            case exports.AlongTrackOffsetError.FixNotMatched:
                                error = exports.PilotWaypointError.AlongTrackOffsetFixNotMatched;
                                break;
                        }
                    }
                }
            }
            const coordinatesMatch = WTLineCoordinatesUtils.parseLatLong(scratchpadContents);
            if (coordinatesMatch) {
                const existingUserFacilities = fms.getPilotDefinedWaypointsArray();
                if (WTLinePilotWaypointUtils.isLimitReached(existingUserFacilities)) {
                    error = exports.PilotWaypointError.PilotWaypointListFull;
                }
                else {
                    const ident = (_e = coordinatesMatch.ident) !== null && _e !== void 0 ? _e : WTLinePilotWaypointUtils.nextAutoGeneratedName(existingUserFacilities, 'LL');
                    const icao = msfsSdk.ICAO.value('U', '', WTLineFacilityUtils.USER_FACILITY_SCOPE, ident);
                    const fac = msfsSdk.UserFacilityUtils.createFromLatLon(icao, coordinatesMatch.lla.lat, coordinatesMatch.lla.long, false, ident);
                    results.push({
                        type: exports.PilotWaypointType.LatLong,
                        facility: fac,
                        input: coordinatesMatch,
                    });
                }
            }
            return results.length > 0 ? results : error;
        }
        /**
         * Converts a scratchpad entry made on a provided CDU page to a {@link UserFacility} if applicable
         *
         * @param fms                  the {@link WTLineFms} instance
         * @param selectWptFromIdent   the function called to select a facility
         * @param scratchpadContents   the scratchpad contents
         * @param targetGlobalLegIndex the target global leg index, if applicable
         *
         * @deprecated Does not return all possible matches - use {@link parseFromString} instead
         *
         * @returns a user facility, or null if none is parsed
         */
        static async createFromScratchpadEntry(fms, selectWptFromIdent, scratchpadContents, targetGlobalLegIndex) {
            const results = await WTLinePilotWaypointUtils.parseFromString(fms, selectWptFromIdent, scratchpadContents, targetGlobalLegIndex);
            if (Array.isArray(results)) {
                return [results[0].facility, 'insertAfter' in results[0] ? results[0].insertAfter : false];
            }
            else if (results !== null && results in exports.PilotWaypointError) {
                switch (results) {
                    case exports.PilotWaypointError.PilotWaypointListFull:
                        return Promise.reject('PILOT WPT LIST FULL');
                    case exports.PilotWaypointError.ReferenceFixInPolarRegion:
                        return Promise.reject('N/A IN POLAR REGION');
                    case exports.PilotWaypointError.NoIntersection:
                        return Promise.reject('NO INTERSECTION');
                    case exports.PilotWaypointError.AlongTrackOffsetDistanceTooLarge:
                        return Promise.reject('DISTANCE TOO LARGE');
                    case exports.PilotWaypointError.AlongTrackOffsetNotAvailable:
                        return Promise.reject('ALONG TRK WPT N/A');
                    case exports.PilotWaypointError.AlongTrackOffsetFixNotMatched:
                        return Promise.reject('WPT NOT MATCHED');
                    default:
                        throw new Error('');
                }
            }
            else {
                return null;
            }
        }
        /**
         * Parses a string according to the PB/D format
         *
         * @param str the string to parse
         *
         * @returns a {@link PlaceBearingDistanceInput} object if a valid PBD definition and `null` otherwise
         */
        static parsePlaceBearingDistance(str) {
            const match = str.match(PBD_REGEX);
            if (!match) {
                return null;
            }
            const bearing = parseFloat(match[2]);
            if (bearing < 0 || bearing > 360) {
                return null;
            }
            const distance = parseFloat(match[3]);
            if (distance < 0.1 || distance > 199.9) {
                return null;
            }
            return {
                placeIdent: match[1],
                bearing,
                distance,
                newIdent: match[4],
            };
        }
        /**
         * Creates a PB/D position with input data
         *
         * @param facility    the facility representing the origin
         * @param bearing     the bearing to use
         * @param bearingTrue whether the bearing is already provided in TRUE form
         * @param distance    the distance to use
         *
         * @returns a {@link GeoPoint}
         *
         * @deprecated use {@link FacilityUtils} methods instead
         */
        static createPlaceBearingDistance(facility, bearing, bearingTrue, distance) {
            const outPoint = new msfsSdk.GeoPoint(0, 0);
            const inPoint = new msfsSdk.GeoPoint(facility.lat, facility.lon);
            let finalBearing;
            if (bearingTrue) {
                finalBearing = bearing;
            }
            else {
                const magvar = Facilities.getMagVar(facility.lat, facility.lon);
                finalBearing = bearing + magvar;
            }
            inPoint.offset(finalBearing, msfsSdk.UnitType.GA_RADIAN.convertFrom(distance, msfsSdk.UnitType.NMILE), outPoint);
            return outPoint;
        }
        /**
         * Parses a string according to the PB/PB format
         *
         * @param str the string to parse
         *
         * @returns a {@link PlaceBearingPlaceBearingInput} object if a valid PBPB definition and `null` otherwise
         */
        static parsePlaceBearingPlaceBearing(str) {
            const match = str.match(PBPB_REGEX);
            if (!match) {
                return null;
            }
            const bearingA = parseFloat(match[2]);
            const bearingB = parseFloat(match[4]);
            if (bearingA < 0 || bearingA > 360 || bearingA < 0 || bearingB > 360) {
                return null;
            }
            return {
                placeAIdent: match[1],
                bearingA,
                placeBIdent: match[3],
                bearingB,
                newIdent: match[5],
            };
        }
        /**
         * Creates a PB/PB position with input data
         *
         * @param facilityA   the facility representing the first origin
         * @param bearingA     the bearing to use from the first origin
         * @param facilityB   the facility representing the second origin
         * @param bearingB    the distance to use from the second origin
         *
         * @returns a {@link GeoPoint}
         *
         * @deprecated use {@link FacilityUtils} methods instead
         */
        static createPlaceBearingPlaceBearing(facilityA, bearingA, facilityB, bearingB) {
            const inPointA = new msfsSdk.GeoPoint(facilityA.lat, facilityA.lon);
            const circleA = msfsSdk.GeoCircle.createGreatCircleFromPointBearing(inPointA, bearingA);
            const inPointB = new msfsSdk.GeoPoint(facilityB.lat, facilityB.lon);
            const circleB = msfsSdk.GeoCircle.createGreatCircleFromPointBearing(inPointB, bearingB);
            const out = [];
            const numIntersections = circleA.intersectionGeoPoint(circleB, out);
            if (numIntersections !== 2) {
                return null;
            }
            const intersection1 = out[0];
            const intersection2 = out[1];
            const distance1 = intersection1.distance(inPointA);
            const distance2 = intersection2.distance(inPointA);
            if (distance1 < distance2) {
                return intersection1;
            }
            else {
                return intersection2;
            }
        }
        /**
         * Parses a string according to the along-track offset format
         *
         * @param str the string to parse
         *
         * @returns a {@link AlongTrackOffsetInput} object if a valid ATO definition and `null` otherwise
         */
        static parseAlongTrackOffset(str) {
            const match = str.match(ATO_REGEX);
            if (!match) {
                return null;
            }
            return {
                placeIdent: match[1],
                distance: parseFloat(match[2]),
                newIdent: match[3],
            };
        }
        /**
         * Creates an along-track offset position with input data
         *
         * @param facLoader the facility loader
         * @param plan the flight plan the ATO is being created from
         * @param globalLegIndex the global leg index in the plan the ATO is being created from (WT21: LSK position)
         * @param lnavActiveLegIndex the active lnav leg index (not nominal)
         * @param lnavDistanceAlongActiveLeg the distance flown along the active lnav leg
         * @param inputPlaceIdent the place ident given as an input
         * @param inputDistance the distance given as an input
         *
         * @returns a {@link GeoPoint}
         */
        static async createAlongTrackOffset(facLoader, plan, globalLegIndex, lnavActiveLegIndex, lnavDistanceAlongActiveLeg, inputPlaceIdent, inputDistance) {
            const planLeg = plan.tryGetLeg(globalLegIndex);
            if (!planLeg) {
                return exports.AlongTrackOffsetError.NotAvailable;
            }
            if (planLeg.leg.fixIcaoStruct.ident !== inputPlaceIdent) {
                return exports.AlongTrackOffsetError.FixNotMatched;
            }
            const distanceNegative = inputDistance < 0;
            // Check for the previous leg type being valid if the distance is negative
            if (distanceNegative) {
                const previousPlanLeg = plan.tryGetLeg(globalLegIndex - 1);
                if (previousPlanLeg) {
                    const previousLegType = previousPlanLeg.leg.type;
                    if (!ATO_VALID_PREVIOUS_LEG_TYPES.includes(previousLegType)) {
                        return exports.AlongTrackOffsetError.NotAvailable;
                    }
                }
                else {
                    return exports.AlongTrackOffsetError.NotAvailable;
                }
            }
            let fixIcao1 = undefined;
            let fixIcao2 = undefined;
            let facility1 = undefined;
            let facility2 = undefined;
            if (distanceNegative) {
                const previousPlanLeg = plan.tryGetLeg(globalLegIndex - 1);
                if (previousPlanLeg) {
                    const previousLegType = previousPlanLeg.leg.type;
                    const legType = planLeg.leg.type;
                    if (ATO_VALID_PREVIOUS_LEG_TYPES.includes(previousLegType) && ATO_VALID_NEXT_LEG_TYPES.includes(legType)) {
                        let maxDistance = planLeg.calculated ? msfsSdk.UnitType.NMILE.convertFrom(planLeg.calculated.distance, msfsSdk.UnitType.METER) : -1;
                        if (lnavActiveLegIndex === globalLegIndex) {
                            maxDistance -= lnavDistanceAlongActiveLeg;
                            maxDistance = Math.max(0, maxDistance);
                        }
                        if (Math.abs(inputDistance) < maxDistance) {
                            fixIcao1 = previousPlanLeg.leg.fixIcaoStruct;
                            fixIcao2 = planLeg.leg.fixIcaoStruct;
                        }
                        else {
                            return exports.AlongTrackOffsetError.DistanceTooLarge;
                        }
                    }
                }
            }
            else {
                const nextPlanLeg = plan.tryGetLeg(globalLegIndex + 1);
                if (nextPlanLeg) {
                    const legType = planLeg.leg.type;
                    const nextLegType = nextPlanLeg.leg.type;
                    if (ATO_VALID_PREVIOUS_LEG_TYPES.includes(legType) && ATO_VALID_NEXT_LEG_TYPES.includes(nextLegType)) {
                        const maxDistance = nextPlanLeg.calculated ? msfsSdk.UnitType.NMILE.convertFrom(nextPlanLeg.calculated.distance, msfsSdk.UnitType.METER) : -1;
                        let minDistance = 0;
                        if (lnavActiveLegIndex === globalLegIndex + 1) {
                            minDistance = lnavDistanceAlongActiveLeg;
                        }
                        if (inputDistance > minDistance && inputDistance < maxDistance) {
                            fixIcao1 = planLeg.leg.fixIcaoStruct;
                            fixIcao2 = nextPlanLeg.leg.fixIcaoStruct;
                        }
                        else {
                            return exports.AlongTrackOffsetError.DistanceTooLarge;
                        }
                    }
                    else {
                        return exports.AlongTrackOffsetError.NotAvailable;
                    }
                }
            }
            if (fixIcao1 && !msfsSdk.ICAO.isValueEmpty(fixIcao1) && fixIcao2 && !msfsSdk.ICAO.isValueEmpty(fixIcao2)) {
                facility1 = await facLoader.getFacility(msfsSdk.ICAO.getFacilityTypeFromIcaoType(fixIcao1.type), fixIcao1);
                facility2 = await facLoader.getFacility(msfsSdk.ICAO.getFacilityTypeFromValue(fixIcao2), fixIcao2);
                if (Math.abs(facility1.lat) > 80 || Math.abs(facility2.lat) > 80) {
                    return exports.AlongTrackOffsetError.ReferenceFixInPolarRegion;
                }
                if (facility1 && facility2) {
                    const circle = msfsSdk.GeoCircle.createGreatCircle(facility1, facility2);
                    const offsetOut = new Float64Array(3);
                    circle.offsetDistanceAlong(distanceNegative ? facility2 : facility1, msfsSdk.UnitType.GA_RADIAN.convertFrom(inputDistance, msfsSdk.UnitType.NMILE), offsetOut);
                    const geoPoint = new msfsSdk.GeoPoint(0, 0);
                    geoPoint.setFromCartesian(offsetOut);
                    return [geoPoint, !distanceNegative];
                }
            }
            return exports.AlongTrackOffsetError.NotAvailable;
        }
    }
    WTLinePilotWaypointUtils.geoPointCache = [new msfsSdk.GeoPoint(0, 0)];

    /**
     * A loader of flight plan routes into an instance of {@link WT21Fms}.
     */
    class WTLineFlightPlanRouteLoader {
        /**
         * Creates a new instance of WT21FlightPlanRouteLoader.
         * @param fms The FMS containing the primary flight plan to which the loader loads flight plan routes.
         * @param mainFlightPlanIndex The index of the main flight plan to load the route into
         */
        constructor(fms, mainFlightPlanIndex) {
            this.fms = fms;
            this.mainFlightPlanIndex = mainFlightPlanIndex;
            this.loadOpId = 0;
        }
        /**
         * Checks whether this loader is currently loading a flight plan route.
         * @returns Whether this loader is currently loading a flight plan route.
         */
        isLoadInProgress() {
            return !!this.activeLoadPromise;
        }
        /**
         * Waits until this loader is finished with any in-progress operation to load a flight plan route. If there is no
         * such operation, then the returned Promise is fulfilled immediately. The returned Promise is guaranteed to never be
         * rejected.
         */
        async awaitLoad() {
            if (this.activeLoadPromise) {
                await this.activeLoadPromise;
            }
        }
        /**
         * Loads a flight plan route. This will preempt any existing in-progress route-loading operation.
         * @param route The flight plan route to load.
         * @param exec Whether to execute the changes to the flight plan after the route is loaded.
         * @returns A Promise which is fulfilled when the loading operation ends. The fulfillment value reports whether the
         * operation completed successfully without being cancelled. The returned Promise is guaranteed to never be rejected.
         */
        loadRoute(route, exec) {
            return this.scheduleLoadFromRoute(route, exec);
        }
        /**
         * Stops any in-progress operation by this loader to load a flight plan route.
         * @returns A Promise which is fulfilled after the in-progress operation to load a flight plan route at the time this
         * method is called has been stopped. If there is no in-progress operation, then the Promise is fulfilled
         * immediately. The returned Promise is guaranteed to never be rejected.
         */
        async cancelLoad() {
            ++this.loadOpId;
            if (this.activeLoadPromise) {
                return this.activeLoadPromise.then();
            }
            else {
                return;
            }
        }
        /**
         * Schedules an operation to load a flight plan route.
         * @param route The flight plan route to load.
         * @param exec Whether to execute the changes to the flight plan after the route is loaded.
         * @returns A Promise which is fulfilled when the scheduled operation ends. The fulfillment value reports whether
         * the operation successfully completed without being cancelled. The returned Promise is guaranteed to never be
         * rejected.
         */
        async scheduleLoadFromRoute(route, exec) {
            const opId = ++this.loadOpId;
            if (this.activeLoadPromise) {
                await this.activeLoadPromise;
            }
            if (opId !== this.loadOpId) {
                return false;
            }
            const promise = this.loadFromRoute(opId, route, exec);
            this.activeLoadPromise = promise;
            const result = await promise;
            if (this.activeLoadPromise === promise) {
                this.activeLoadPromise = undefined;
            }
            return result;
        }
        /**
         * Loads a flight plan route.
         * @param opId The load operation ID.
         * @param route The flight plan route to load.
         * @param exec Whether to execute the changes to the flight plan after the route is loaded.
         * @returns A Promise which is fulfilled when the load operation ends. The fulfillment value reports whether the
         * operation successfully completed without being cancelled. The returned Promise is guaranteed to never be rejected.
         */
        async loadFromRoute(opId, route, exec) {
            var _a;
            let plan;
            let batchUuid;
            try {
                if (!this.fms.hasPrimaryFlightPlan()) {
                    return false;
                }
                plan = this.fms.getPlanToEdit(this.mainFlightPlanIndex);
                // Check if there are any open batches. If there are, then some operation on the flight plan is in-progress. In
                // this case we will immediately abort.
                if (plan.getBatchStack()) {
                    return false;
                }
                batchUuid = plan.openBatch(WTLineFlightPlanRouteUtils.DEFAULT_LOAD_ROUTE_BATCH_NAME);
                this.fms.emptyFlightPlanForEdit(this.mainFlightPlanIndex, true);
                if (msfsSdk.ICAO.isValueFacility(route.departureAirport, msfsSdk.FacilityType.Airport)) {
                    const origin = await this.retrieveOriginDest(route.departureAirport, route.departureRunway);
                    if (opId !== this.loadOpId) {
                        return false;
                    }
                    if (origin) {
                        const departureIndexes = this.retrieveDepartureArrivalIndexes(origin.airport, origin.airport.departures, route.departure, route.departureTransition, origin.runway);
                        if (departureIndexes.procedureIndex >= 0) {
                            await this.fms.loadDeparture(origin.airport, departureIndexes.procedureIndex, departureIndexes.runwayTransitionIndex, departureIndexes.enrouteTransitionIndex, origin.runway);
                            if (opId !== this.loadOpId) {
                                return false;
                            }
                        }
                        else {
                            this.fms.setOrigin(origin.airport, origin.runway);
                        }
                    }
                }
                const directToTargetLeg = await this.loadEnrouteLegs(opId, plan, route);
                if (opId !== this.loadOpId) {
                    return false;
                }
                if (msfsSdk.ICAO.isValueFacility(route.destinationAirport, msfsSdk.FacilityType.Airport)) {
                    const destination = await this.retrieveOriginDest(route.destinationAirport, route.destinationRunway);
                    if (opId !== this.loadOpId) {
                        return false;
                    }
                    if (destination) {
                        const arrivalIndexes = this.retrieveDepartureArrivalIndexes(destination.airport, destination.airport.arrivals, route.arrival, route.arrivalTransition, destination.runway);
                        if (arrivalIndexes.procedureIndex >= 0) {
                            await this.fms.loadArrival(destination.airport, arrivalIndexes.procedureIndex, arrivalIndexes.runwayTransitionIndex, arrivalIndexes.enrouteTransitionIndex, destination.runway);
                            if (opId !== this.loadOpId) {
                                return false;
                            }
                        }
                        const approachIndexes = this.retrieveApproachIndexes(destination.airport, route.approach, route.approachTransition);
                        if (approachIndexes.approachIndex >= 0) {
                            await this.fms.insertApproach(destination.airport, approachIndexes.approachIndex, approachIndexes.transitionIndex);
                            if (opId !== this.loadOpId) {
                                return false;
                            }
                        }
                        if (plan.procedureDetails.arrivalIndex < 0 && plan.procedureDetails.approachIndex < 0) {
                            this.fms.setDestination(destination.airport, destination.runway);
                        }
                    }
                }
                let directToTargetIndexes = msfsSdk.FlightPlanUtils.emptyLegIndexes();
                if (((_a = msfsSdk.ArrayUtils.peekLast(route.enroute)) === null || _a === void 0 ? void 0 : _a.isPpos)
                    || (directToTargetLeg && plan.getLegIndexFromLeg(directToTargetLeg) < 0)) {
                    // If the last enroute leg is PPOS or if a DTO target leg was found in enroute but is no longer in the plan, then
                    // try to create an on-route DTO to the first leg after the last enroute segment.
                    const lastEnrouteSegment = msfsSdk.ArrayUtils.peekLast(Array.from(plan.segmentsOfType(msfsSdk.FlightPlanSegmentType.Approach)));
                    if (lastEnrouteSegment) {
                        // There should always be at least one enroute segment in the plan.
                        const legAfterEnroute = plan.getNextLeg(lastEnrouteSegment.segmentIndex, lastEnrouteSegment.legs.length);
                        if (legAfterEnroute) {
                            directToTargetIndexes = plan.getLegIndexesFromLeg(legAfterEnroute);
                        }
                    }
                }
                else if (directToTargetLeg) {
                    plan.getLegIndexesFromLeg(directToTargetLeg, directToTargetIndexes);
                }
                if (this.fms.canDirectTo(directToTargetIndexes.segmentIndex, directToTargetIndexes.segmentLegIndex)) {
                    this.fms.createDirectTo(directToTargetIndexes.segmentIndex, directToTargetIndexes.segmentLegIndex);
                }
                if (route.cruiseAltitude !== null) {
                    this.setCruiseAltitude(this.mainFlightPlanIndex, route.cruiseAltitude.isFlightLevel
                        ? route.cruiseAltitude.altitude * 100
                        : route.cruiseAltitude.altitude);
                }
                plan.closeBatch(batchUuid);
                if (exec) {
                    this.fms.execModFlightPlan();
                }
                return true;
            }
            catch (e) {
                console.error(e);
                if (e instanceof Error) {
                    console.error(e.stack);
                }
                return false;
            }
            finally {
                if (plan && batchUuid !== undefined) {
                    plan.closeBatch(batchUuid);
                }
            }
        }
        /**
         * Loads the enroute legs of a flight plan route into the primary flight plan. This method should be called when the
         * primary flight plan does not have any loaded destination, arrival, or approach procedures.
         * @param opId The load operation ID.
         * @param plan The primary flight plan.
         * @param route The flight plan route to load.
         * @returns The desired on-route direct-to target leg within the enroute segments specified by the loaded flight plan
         * route, or `null` if there is no such leg.
         */
        async loadEnrouteLegs(opId, plan, route) {
            const firstEnrouteSegment = plan.segmentsOfType(msfsSdk.FlightPlanSegmentType.Enroute).next().value;
            if (!firstEnrouteSegment) {
                // This should never happen.
                return null;
            }
            const userFacilities = this.fms.getPilotDefinedWaypointsArray();
            const departureSegment = plan.segmentsOfType(msfsSdk.FlightPlanSegmentType.Departure).next().value;
            const lastDepartureLeg = departureSegment ? msfsSdk.ArrayUtils.peekLast(departureSegment.legs) : undefined;
            let airwayEntryFacility = null;
            let airwayEntrySegmentIndex = -1;
            let airwayEntrySegmentLegIndex = -1;
            if (lastDepartureLeg) {
                switch (lastDepartureLeg.leg.type) {
                    case msfsSdk.LegType.AF:
                    case msfsSdk.LegType.CF:
                    case msfsSdk.LegType.DF:
                    case msfsSdk.LegType.HF:
                    case msfsSdk.LegType.HA:
                    case msfsSdk.LegType.HM:
                    case msfsSdk.LegType.IF:
                    case msfsSdk.LegType.RF:
                    case msfsSdk.LegType.TF:
                        airwayEntryFacility = await this.retrieveIntersectionFacility(msfsSdk.ICAO.stringV1ToValue(lastDepartureLeg.leg.fixIcao));
                        if (opId !== this.loadOpId) {
                            return null;
                        }
                        if (airwayEntryFacility) {
                            airwayEntrySegmentIndex = departureSegment.segmentIndex;
                            airwayEntrySegmentLegIndex = departureSegment.legs.length - 1;
                        }
                }
            }
            let currentSegment = firstEnrouteSegment;
            // We will interpret PPOS legs as an indication to create an on-route DTO to the next leg.
            let isPrevLegPpos = false;
            let directToTargetLeg = null;
            const _arr_1 = route.enroute;
            for (let _i_1 = 0; _i_1 < _arr_1.length; ++_i_1) {
                const leg = _arr_1[_i_1];
                if (leg.isPpos) {
                    isPrevLegPpos = true;
                    continue;
                }
                if (leg.hasLatLon || leg.hasPointBearingDistance) {
                    if (!WTLinePilotWaypointUtils.isLimitReached(userFacilities)) {
                        let facility;
                        if (leg.hasLatLon) {
                            const ident = WTLinePilotWaypointUtils.nextAutoGeneratedName(userFacilities, 'LL');
                            const icao = msfsSdk.ICAO.value(msfsSdk.IcaoType.User, '', WTLineFacilityUtils.USER_FACILITY_SCOPE, ident);
                            facility = msfsSdk.UserFacilityUtils.createFromLatLon(icao, leg.lat, leg.lon);
                        }
                        else if (msfsSdk.ICAO.isValueFacility(leg.referenceIcao)) {
                            const referenceFacility = await this.retrieveFacility(leg.referenceIcao);
                            if (opId !== this.loadOpId) {
                                return null;
                            }
                            if (referenceFacility) {
                                const ident = WTLinePilotWaypointUtils.nextAutoGeneratedName(userFacilities, leg.referenceIcao.ident);
                                const icao = msfsSdk.ICAO.value(msfsSdk.IcaoType.User, '', WTLineFacilityUtils.USER_FACILITY_SCOPE, ident);
                                facility = msfsSdk.UserFacilityUtils.createFromRadialDistance(icao, referenceFacility, msfsSdk.MagVar.trueToMagnetic(leg.bearing, msfsSdk.FacilityUtils.getMagVar(referenceFacility)), leg.distance);
                            }
                        }
                        if (facility) {
                            this.fms.addUserFacility(facility);
                            const inserted = this.fms.insertWaypoint(facility, currentSegment.segmentIndex);
                            if (inserted) {
                                // User facilities can never be airway entry waypoints.
                                airwayEntryFacility = null;
                                airwayEntrySegmentIndex = -1;
                                airwayEntrySegmentLegIndex = -1;
                                if (isPrevLegPpos) {
                                    directToTargetLeg = currentSegment.legs[currentSegment.legs.length - 1];
                                }
                            }
                        }
                    }
                    else {
                        console.warn('WT21FlightPlanRouteLoader: cannot load lat/lon or PBD enroute leg due to pilot waypoint limit reached');
                    }
                }
                else {
                    if (msfsSdk.ICAO.isValueFacility(leg.fixIcao)) {
                        const facility = await this.retrieveFacility(leg.fixIcao);
                        if (facility) {
                            let airway = null;
                            let airwayExitFacility = null;
                            if (leg.via !== '') {
                                // Handle airway
                                if (airwayEntryFacility) {
                                    if (msfsSdk.FacilityUtils.isFacilityType(facility, msfsSdk.FacilityType.Intersection)) {
                                        airwayExitFacility = facility;
                                    }
                                    else {
                                        airwayExitFacility = await this.retrieveIntersectionFacility(leg.fixIcao);
                                    }
                                    if (airwayExitFacility) {
                                        airway = await this.retrieveAirway(leg.via, airwayEntryFacility, airwayExitFacility);
                                    }
                                    else {
                                        console.warn(`WT21FlightPlanRouteLoader: could not load airway '${leg.via}' to fix ${leg.fixIcao.ident} - the fix is not a valid exit waypoint`);
                                    }
                                }
                                else {
                                    console.warn(`WT21FlightPlanRouteLoader: could not load airway '${leg.via}' to fix ${leg.fixIcao.ident} - no valid entry waypoint`);
                                }
                            }
                            if (opId !== this.loadOpId) {
                                return null;
                            }
                            // There should never be any legs after the segment we are currently inserting into. If there are, then we
                            // will immediately abort and force the current load operation to be cancelled.
                            if (plan.getNextLeg(currentSegment.segmentIndex, currentSegment.legs.length)) {
                                ++this.loadOpId;
                                return null;
                            }
                            if (airway) {
                                // Note: we don't have to worry about duplicate legs because airway segments cannot duplicate the leg
                                // before it (i.e. the entry waypoint) and we are guaranteed to be adding the segment to the end of the
                                // flight plan so there is nothing after the segment to duplicate.
                                const airwaySegmentIndex = this.fms.insertAirwaySegment(airway.airway, airwayEntryFacility, airwayExitFacility, airwayEntrySegmentIndex, airwayEntrySegmentLegIndex);
                                // There is guaranteed to be an enroute segment after the airway segment that was just inserted.
                                currentSegment = plan.getSegment(airwaySegmentIndex + 1);
                                airwayEntryFacility = airwayExitFacility;
                                airwayEntrySegmentIndex = airwaySegmentIndex;
                                airwayEntrySegmentLegIndex = plan.getSegment(airwaySegmentIndex).legs.length - 1;
                                if (isPrevLegPpos) {
                                    directToTargetLeg = plan.getSegment(airwaySegmentIndex).legs[0];
                                }
                            }
                            else {
                                const inserted = this.fms.insertWaypoint(facility, currentSegment.segmentIndex);
                                // Inserting a waypoint might create an enroute segment right after the current one. If that is the
                                // case, use that now.
                                const nextSegment = plan.tryGetSegment(currentSegment.segmentIndex + 1);
                                if (nextSegment && nextSegment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute) {
                                    currentSegment = nextSegment;
                                }
                                if (inserted) {
                                    if (msfsSdk.FacilityUtils.isFacilityType(facility, msfsSdk.FacilityType.Intersection)) {
                                        airwayEntryFacility = facility;
                                    }
                                    else {
                                        airwayEntryFacility = await this.retrieveIntersectionFacility(leg.fixIcao);
                                    }
                                    airwayEntrySegmentIndex = currentSegment.segmentIndex;
                                    airwayEntrySegmentLegIndex = currentSegment.legs.length - 1;
                                    if (isPrevLegPpos) {
                                        directToTargetLeg = currentSegment.legs[currentSegment.legs.length - 1];
                                    }
                                }
                            }
                        }
                        if (opId !== this.loadOpId) {
                            return null;
                        }
                    }
                    else {
                        console.warn(`WT21FlightPlanRouteLoader: enroute fix with ICAO '${msfsSdk.ICAO.valueToStringV1(leg.fixIcao)}' has invalid facility type`);
                    }
                }
                isPrevLegPpos = false;
            }
            return directToTargetLeg;
        }
        /**
         * Retrieves a facility with a given ICAO.
         * @param icao The ICAO of the facility to retrieve.
         * @returns A Promise which is fulfilled with the requested facility, or `null` if such a facility could not be
         * found.
         */
        async retrieveFacility(icao) {
            try {
                return await this.fms.facLoader.getFacility(msfsSdk.ICAO.getFacilityTypeFromValue(icao), msfsSdk.ICAO.valueToStringV1(icao));
            }
            catch (_a) {
                console.warn(`WT21FlightPlanRouteLoader: unable to retrieve facility with ICAO '${msfsSdk.ICAO.valueToStringV1(icao)}'`);
            }
            return null;
        }
        /**
         * Retrieves an origin or destination airport and runway.
         * @param airportIcao The ICAO of the airport.
         * @param runwayIdentifier The runway identifier.
         * @returns The airport and runway defined by the specified ICAO and runway identifier.
         */
        async retrieveOriginDest(airportIcao, runwayIdentifier) {
            if (msfsSdk.ICAO.isValueFacility(airportIcao, msfsSdk.FacilityType.Airport)) {
                const airport = await this.retrieveFacility(airportIcao);
                if (airport) {
                    let runway;
                    if (runwayIdentifier.number !== '') {
                        const designation = `${runwayIdentifier.number}${runwayIdentifier.designator}`;
                        runway = msfsSdk.RunwayUtils.matchOneWayRunwayFromDesignation(airport, designation);
                        if (!runway) {
                            console.warn(`WT21FlightPlanRouteLoader: unable to retrieve find runway with designation '${designation}' in airport ${airportIcao.ident}`);
                        }
                    }
                    return { airport, runway };
                }
            }
            return null;
        }
        /**
         * Retrieves indexes for a departure or arrival procedure.
         * @param airport The airport in which to search for the procedure.
         * @param procArray The procedure array in which to search for the procedure.
         * @param procedureName The name of the procedure to retrieve.
         * @param transitionName The name of the procedure enroute transition to retrieve.
         * @param runway The runway associated with the procedure runway transition to retrieve, or `undefined` if a runway
         * transition should not be retrieved.
         * @returns The indexes for the departure or arrival procedure defined by the specified parameters.
         */
        retrieveDepartureArrivalIndexes(airport, procArray, procedureName, transitionName, runway) {
            const result = msfsSdk.AirportUtils.findDepartureArrivalIndexesFromName(procArray, procedureName, transitionName, runway ? msfsSdk.RunwayUtils.getIdentifierFromOneWayRunway(runway) : msfsSdk.RunwayUtils.emptyIdentifier());
            if (procedureName !== '' && result.procedureIndex < 0) {
                console.warn(`WT21FlightPlanRouteLoader: unable to find procedure with name '${procedureName}' in airport ${msfsSdk.ICAO.getAirportIdentFromStringV1(airport.icao)}`);
            }
            if (result.procedureIndex >= 0 && transitionName !== '' && result.enrouteTransitionIndex < 0) {
                console.warn(`WT21FlightPlanRouteLoader: unable to find enroute transition with name '${transitionName}' in procedure ${msfsSdk.ICAO.getAirportIdentFromStringV1(airport.icao)}.${procArray[result.procedureIndex].name}`);
            }
            return result;
        }
        /**
         * Retrieves indexes for an approach procedure.
         * @param airport The airport in which to search for the approach procedure.
         * @param approachIdentifier The identifier for the approach procedure.
         * @param transitionName The name of the approach transition to retrieve.
         * @returns The indexes for the approach procedure defined by the specified parameters.
         */
        retrieveApproachIndexes(airport, approachIdentifier, transitionName) {
            const result = msfsSdk.AirportUtils.findApproachIndexesFromIdentifier(airport, approachIdentifier, transitionName);
            if (approachIdentifier.type !== '' && result.approachIndex < 0) {
                console.warn(`WT21FlightPlanRouteLoader: unable to find approach ${approachIdentifier.type}${approachIdentifier.suffix === '' ? '' : ` ${approachIdentifier.suffix}`}${approachIdentifier.runway.number === '' ? '' : ` for runway ${approachIdentifier.runway.number}${approachIdentifier.runway.designator}`} in airport ${msfsSdk.ICAO.getAirportIdentFromStringV1(airport.icao)}`);
            }
            if (result.approachIndex >= 0 && transitionName !== '' && result.transitionIndex < 0) {
                console.warn(`WT21FlightPlanRouteLoader: unable to find approach transition with name '${transitionName}' in approach ${msfsSdk.ICAO.getAirportIdentFromStringV1(airport.icao)}.${WTLineFmsUtils.getApproachNameAsString(airport, result.approachIndex, -1)}`);
            }
            return result;
        }
        /**
         * Retrieves an intersection facility with a given ICAO.
         * @param icao The ICAO of the intersection facility to retrieve.
         * @returns A Promise which is fulfilled with the requested intersection facility, or `null` if such a facility could
         * not be found.
         */
        async retrieveIntersectionFacility(icao) {
            if (msfsSdk.ICAO.isValueFacility(icao)) {
                switch (msfsSdk.ICAO.getFacilityTypeFromValue(icao)) {
                    case msfsSdk.FacilityType.VOR:
                    case msfsSdk.FacilityType.NDB:
                    case msfsSdk.FacilityType.Intersection:
                        try {
                            return await this.fms.facLoader.getFacility(msfsSdk.FacilityType.Intersection, msfsSdk.ICAO.valueToStringV1(icao));
                        }
                        catch (_a) {
                            console.warn(`WT21FlightPlanRouteLoader: unable to retrieve waypoint with ICAO '${msfsSdk.ICAO.valueToStringV1(icao)}'`);
                        }
                }
            }
            return null;
        }
        /**
         * Retrieves the type-matched facility corresponding to an intersection facility.
         * @param facility The intersection facility for which to retrieve the type-matched facility.
         * @returns A Promise which is fulfilled with the requested facility, or `null` if such a facility could not be
         * found.
         */
        async retrieveFacilityFromIntersection(facility) {
            if (msfsSdk.ICAO.isStringV1Facility(facility.icao, msfsSdk.FacilityType.Intersection)) {
                return facility;
            }
            return this.retrieveFacility(msfsSdk.ICAO.stringV1ToValue(facility.icao));
        }
        /**
         * Retrieves an airway connecting two waypoints.
         * @param airwayName The name of the airway to retrieve.
         * @param entryFacility The entry waypoint.
         * @param exitFacility The exit waypoint.
         * @returns A Promise which is fulfilled with the requested airway, or `null` if such an airway could not be found.
         */
        async retrieveAirway(airwayName, entryFacility, exitFacility) {
            if (msfsSdk.ICAO.valueEquals(entryFacility.icaoStruct, exitFacility.icaoStruct)) {
                console.warn(`WT21FlightPlanRouteLoader: could not load airway '${airwayName}' to fix ${msfsSdk.ICAO.tryValueToStringV2(exitFacility.icaoStruct)} - the fix is the same as the entry fix`);
                return null;
            }
            try {
                // Note: airway type passed to getAirway() doesn't actually matter, so we will just use an arbitrary value.
                const airway = await this.fms.facLoader.getAirway(airwayName, msfsSdk.AirwayType.None, exitFacility.icao);
                let entryIndex = -1;
                let exitIndex = -1;
                if ((exitIndex = airway.waypoints.findIndex(airwayFix => msfsSdk.ICAO.valueEquals(airwayFix.icaoStruct, exitFacility.icaoStruct))) >= 0) {
                    // Find the entry waypoint in the airway
                    if ((entryIndex = airway.waypoints.findIndex(airwayFix => msfsSdk.ICAO.valueEquals(airwayFix.icaoStruct, entryFacility.icaoStruct))) >= 0) {
                        return { airway, entryIndex, exitIndex };
                    }
                    else {
                        console.warn(`WT21FlightPlanRouteLoader: could not load airway '${airwayName}' to fix ${msfsSdk.ICAO.tryValueToStringV2(exitFacility.icaoStruct)} - the entry fix ${msfsSdk.ICAO.tryValueToStringV2(entryFacility.icaoStruct)} is not part of the specified airway`);
                    }
                }
                else {
                    // Should never happen.
                    console.warn(`WT21FlightPlanRouteLoader: could not load airway '${airwayName}' to fix ${msfsSdk.ICAO.tryValueToStringV2(exitFacility.icaoStruct)} - the fix is not part of the specified airway`);
                }
            }
            catch (_a) {
                console.warn(`WT21FlightPlanRouteLoader: could not load airway '${airwayName}' to fix ${msfsSdk.ICAO.tryValueToStringV2(exitFacility.icaoStruct)} - the fix is not part of the specified airway`);
            }
            return null;
        }
    }

    /**
     * A manager for syncing WT21 flight plan routes to and from the sim. The manager supports automatically replying to
     * avionics route requests and can be used to manually or automatically load synced flight plan routes.
     */
    class WTLineFlightPlanRouteSyncManager {
        /**
         * Creates a new instance of WT21FlightPlanRouteSyncManager. The manager is created in an uninitialized state and
         * must be initialized before it can perform any functions.
         * @param fms The FMS containing the primary flight plan used by the manager.
         */
        constructor(fms) {
            this.fms = fms;
            this.isAlive = true;
            this._isAutoReplying = false;
            this._isAutoSyncing = false;
            this.pendingRequestIds = [];
            this.replyOpId = 0;
            this.initPromise = this.createInitPromise();
        }
        /**
         * Creates a Promise that will be used to await this manager's initialization.
         * @returns A Promise that will be used to await this manager's initialization.
         */
        createInitPromise() {
            return new Promise((resolve, reject) => {
                this.initPromiseResolve = resolve;
                this.initPromiseReject = reject;
            });
        }
        /**
         * Checks whether this manager is initialized.
         * @returns Whether this manager is initialized.
         */
        isInit() {
            return !!this.routeManager;
        }
        /**
         * Waits until this manager is initialized.
         * @returns A Promise which is fulfilled when this manager is initialized, or rejected if this manager is destroyed
         * before it is initialized.
         */
        awaitInit() {
            return this.initPromise;
        }
        /**
         * Initializes this manager. Once initialized, this manager will automatically reply to avionics route requests and
         * can be used to manually or automatically load synced avionics routes.
         * @param manager A flight plan route manager.
         * @param loader A flight plan route loader.
         * @throws Error if this manager has been destroyed.
         */
        init(manager, loader) {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot initialize a dead manager');
            }
            if (this.routeManager) {
                return;
            }
            this.routeManager = manager;
            this.routeLoader = loader;
            this.avionicsRouteRequestSub = manager.avionicsRouteRequested.on(this.onAvionicsRouteRequested.bind(this), true);
            this.avionicsRouteSyncSub = manager.syncedAvionicsRoute.sub(this.onSyncedAvionicsRouteChanged.bind(this), false, true);
            this.initPromiseResolve();
        }
        /**
         * Checks whether this manager is currently set to automatically reply to avionics route requests.
         * @returns Whether this manager is currently set to automatically reply to avionics route requests.
         */
        isAutoReplying() {
            return this._isAutoReplying;
        }
        /**
         * Checks whether this manager is currently set to automatically load synced avionics flight plan routes.
         * @returns Whether this manager is currently set to automatically load synced avionics flight plan routes.
         */
        isAutoSyncing() {
            return this._isAutoSyncing;
        }
        /**
         * Starts automatically replying to avionics route requests. This will not initiate replies to any existing pending
         * requests; only requests received after this method is called will receive an automatic reply. This method has no
         * effect if this manager is not initialized.
         * @throws Error if this manager has been destroyed.
         */
        startAutoReply() {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeManager || this._isAutoReplying) {
                return;
            }
            this._isAutoReplying = true;
            this.avionicsRouteRequestSub.resume();
        }
        /**
         * Stops automatically replying to avionics route requests. This method does not cancel any reply operation that is
         * already in progress. This method has no effect if this manager is not initialized.
         * @throws Error if this manager has been destroyed.
         */
        stopAutoReply() {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeManager || !this._isAutoReplying) {
                return;
            }
            this._isAutoReplying = false;
            this.avionicsRouteRequestSub.pause();
        }
        /**
         * Starts automatically loading any synced avionics flight plan routes. After automatic sync has started, this
         * manager will wait until the next time a new avionics route is synced before loading the synced route. This method
         * has no effect if this manager is not initialized.
         * @throws Error if this manager has been destroyed.
         */
        startAutoSync() {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeManager || this._isAutoSyncing) {
                return;
            }
            this._isAutoSyncing = true;
            this.avionicsRouteSyncSub.resume();
        }
        /**
         * Stops automatically loading any synced avionics flight plan routes. This method does not cancel any route-loading
         * operation that is already in progress. This method has no effect if this manager is not initialized.
         * @throws Error if this manager has been destroyed.
         */
        stopAutoSync() {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeManager || !this._isAutoSyncing) {
                return;
            }
            this._isAutoSyncing = false;
            this.avionicsRouteSyncSub.pause();
        }
        /**
         * Replies to all pending avionics route requests. The reply operations are handled asynchronously and so are not
         * guaranteed to have completed by the time this method returns. This method has no effect if this manager is not
         * initialized.
         * @throws Error if this manager has been destroyed.
         */
        replyToAllPendingRequests() {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeManager) {
                return;
            }
            this.queueReplyToRequests(this.routeManager, ...this.routeManager.pendingAvionicsRouteRequests.get());
        }
        /**
         * Replies to a specific avionics route request. The reply operation is handled asynchronously and so is not
         * guaranteed to have completed by the time this method returns. This method has no effect if this manager is not
         * initialized.
         * @param requestId The ID of the request to which to reply.
         * @throws Error if this manager has been destroyed.
         */
        replyToRequest(requestId) {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeManager) {
                return;
            }
            this.queueReplyToRequests(this.routeManager, requestId);
        }
        /**
         * Stops any in-progress operation to reply to avionics route requests. This method has no effect if this manager is
         * not initialized.
         * @returns A Promise which is fulfilled after the in-progress operation to reply to avionics route requests at the
         * time this method is called has been stopped. If there are no in-progress operations, then the Promise is fulfilled
         * immediately.
         * @throws Error if this manager has been destroyed.
         */
        async cancelReply() {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeManager) {
                return;
            }
            ++this.replyOpId;
            if (this.activeReplyPromise) {
                return this.activeReplyPromise;
            }
            else {
                return;
            }
        }
        /**
         * Loads the most recent synced avionics flight plan route, if one exists. This will preempt any existing in-progress
         * route-loading operation. This method has no effect if this manager is not initialized.
         * @param exec Whether to execute the changes to the flight plan after the route is loaded.
         * @returns A Promise which is fulfilled when the loading operation ends. The fulfillment value reports whether the
         * operation completed successfully without being cancelled.
         * @throws Error if this manager has been destroyed.
         */
        loadFromSyncedRoute(exec) {
            var _a;
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeManager) {
                return Promise.resolve(false);
            }
            const syncedRoute = (_a = this.routeManager) === null || _a === void 0 ? void 0 : _a.syncedAvionicsRoute.get();
            if (!syncedRoute) {
                return Promise.resolve(false);
            }
            return this.routeLoader.loadRoute(syncedRoute, exec);
        }
        /**
         * Loads a flight plan route. This will preempt any existing in-progress route-loading operation. This method has no
         * effect if this manager is not initialized.
         * @param route The flight plan route to load.
         * @param exec Whether to execute the changes to the flight plan after the route is loaded.
         * @returns A Promise which is fulfilled when the loading operation ends. The fulfillment value reports whether the
         * operation completed successfully without being cancelled.
         * @throws Error if this manager has been destroyed.
         */
        loadRoute(route, exec) {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeLoader) {
                return Promise.resolve(false);
            }
            return this.routeLoader.loadRoute(route, exec);
        }
        /**
         * Stops any in-progress operation to load a synced route. This method has no effect if this manager is not
         * initialized.
         * @returns A Promise which is fulfilled after the in-progress operation to load a synced route into the primary
         * flight plan at the time this method is called has been stopped. If there are no in-progress operations, then the
         * Promise is fulfilled immediately.
         * @throws Error if this manager has been destroyed.
         */
        async cancelLoad() {
            if (!this.isAlive) {
                throw new Error('WT21FlightPlanRouteSyncManager: cannot manipulate a dead manager');
            }
            if (!this.routeLoader) {
                return;
            }
            return this.routeLoader.cancelLoad();
        }
        /**
         * Responds to when an avionics route request is received.
         * @param manager The flight plan route manager through which the route request was received.
         * @param requestId The ID of the request.
         */
        onAvionicsRouteRequested(manager, requestId) {
            this.queueReplyToRequests(manager, requestId);
        }
        /**
         * Responds to when the most recent synced avionics route changes.
         * @param route The most recent synced avionics route.
         */
        onSyncedAvionicsRouteChanged(route) {
            if (route === null) {
                return;
            }
            this.routeLoader.loadRoute(route, false);
        }
        /**
         * Queues a reply to one or more avionics route requests and starts the process of dequeuing the reply queue if it is not
         * already being dequeued.
         * @param manager The flight plan route manager through which to reply.
         * @param requestIds The IDs of the requests to which to reply.
         */
        queueReplyToRequests(manager, ...requestIds) {
            if (requestIds.length === 0) {
                return;
            }
            const needScheduleReply = this.pendingRequestIds.length === 0;
            this.pendingRequestIds.push(...requestIds);
            if (needScheduleReply) {
                this.scheduleReplyToAvionicsRouteRequests(manager);
            }
        }
        /**
         * Schedules an avionics route reply operation.
         * @param manager The flight plan route manager through which to reply.
         */
        async scheduleReplyToAvionicsRouteRequests(manager) {
            const opId = ++this.replyOpId;
            if (this.activeReplyPromise) {
                await this.activeReplyPromise;
            }
            if (opId !== this.replyOpId) {
                return;
            }
            const promise = this.replyToAvionicsRouteRequests(opId, manager);
            this.activeReplyPromise = promise;
            await this.activeReplyPromise;
            if (this.activeReplyPromise === promise) {
                this.activeReplyPromise = undefined;
            }
        }
        /**
         * Replies to all currently pending avionics route requests.
         * @param opId The reply operation ID.
         * @param manager The flight plan route manager through which to reply.
         */
        async replyToAvionicsRouteRequests(opId, manager) {
            let route;
            // Wait until we are not loading any synced routes.
            do {
                while (this.routeLoader.isLoadInProgress()) {
                    await this.routeLoader.awaitLoad();
                    if (opId !== this.replyOpId) {
                        return;
                    }
                }
                route = undefined;
                try {
                    if (this.fms.hasPrimaryFlightPlan()) {
                        route = await WTLineFlightPlanRouteUtils.createRouteFromFlightPlan(this.fms.facLoader, this.fms.getPrimaryFlightPlan());
                    }
                }
                catch (e) {
                    console.error(e);
                    if (e instanceof Error) {
                        console.error(e.stack);
                    }
                }
                // If another route load started while we were getting the origin/destination airports, then do the entire thing
                // over again.
            } while (this.routeLoader.isLoadInProgress());
            route !== null && route !== void 0 ? route : (route = msfsSdk.FlightPlanRouteUtils.emptyRoute());
            const _arr_1 = this.pendingRequestIds;
            for (let _i_1 = 0; _i_1 < _arr_1.length; ++_i_1) {
                const id = _arr_1[_i_1];
                manager.replyToAvionicsRouteRequest(id, route);
            }
            this.pendingRequestIds.length = 0;
        }
        /**
         * Destroys this manager.
         */
        destroy() {
            var _a, _b;
            this.isAlive = false;
            this.initPromiseReject('GarminFlightPlanRouteSyncManager: manager was destroyed before initialization');
            (_a = this.avionicsRouteRequestSub) === null || _a === void 0 ? void 0 : _a.destroy();
            (_b = this.avionicsRouteSyncSub) === null || _b === void 0 ? void 0 : _b.destroy();
        }
    }

    exports.DirectToState = void 0;
    (function (DirectToState) {
        DirectToState[DirectToState["NONE"] = 0] = "NONE";
        DirectToState[DirectToState["TOEXISTING"] = 1] = "TOEXISTING";
    })(exports.DirectToState || (exports.DirectToState = {}));
    exports.AirwayLegType = void 0;
    (function (AirwayLegType) {
        AirwayLegType[AirwayLegType["NONE"] = 0] = "NONE";
        AirwayLegType[AirwayLegType["ENTRY"] = 1] = "ENTRY";
        AirwayLegType[AirwayLegType["EXIT"] = 2] = "EXIT";
        AirwayLegType[AirwayLegType["ONROUTE"] = 3] = "ONROUTE";
        AirwayLegType[AirwayLegType["EXIT_ENTRY"] = 4] = "EXIT_ENTRY";
    })(exports.AirwayLegType || (exports.AirwayLegType = {}));
    /**
     * A WT 21 FMS
     */
    class WTLineFms {
        /**
         * Initialize an instance of the FMS for the WT21.
         * @param bus is the event bus
         * @param facLoader The facility loader.
         * @param flightPlanner is the flight planner
         * @param verticalPathCalculator is the VNAV Path Calculator.
         * @param fixInfo The fix info manager.
         * @param flightPlanRepo The flight plan repository.
         */
        constructor(bus, facLoader, flightPlanner, verticalPathCalculator, fixInfo, flightPlanRepo) {
            this.bus = bus;
            this.facLoader = facLoader;
            this.flightPlanner = flightPlanner;
            this.verticalPathCalculator = verticalPathCalculator;
            this.fixInfo = fixInfo;
            this.flightPlanRepo = flightPlanRepo;
            /** Set to true by FMC pages when the plan on this FMS instance is in modification and awaiting a cancel or exec. */
            this.planInMod = this.flightPlanRepo.planInMod;
            /** Set to true when an event is received from the bus indicating that another instrument is in MOD on the plan. */
            this.remotePlanInMod = false;
            this.ppos = new msfsSdk.GeoPoint(0, 0);
            this.facRepo = msfsSdk.FacilityRepository.getRepository(this.bus);
            this.userFacilities = new msfsSdk.ExistingUserWaypointsArray(this.facRepo, this.bus, msfsSdk.DefaultFacilityWaypointCache.getCache(this.bus), { scope: WTLineFacilityUtils.USER_FACILITY_SCOPE });
            /**
             * Information on our origin, arrival and destination facilities to save lookups.
             * When in MOD, this will reflect the current origin and destination in the MOD plan.
             *
             * @deprecated look facilities up using facLoader instead - they are cached anyway, and this does not support the secondary plan
             */
            this.facilityInfo = {
                originFacility: undefined,
                destinationFacility: undefined
            };
            this.approachDetails = {
                approachLoaded: false,
                approachType: ApproachType.APPROACH_TYPE_UNKNOWN,
                approachRnavType: msfsSdk.RnavTypeFlags.None,
                approachIsActive: false,
                approachIsCircling: false,
                referenceFacility: null,
            };
            /** Current true aircraft track */
            this.aircraftTrack = undefined;
            /** Current aircraft indicated altitude */
            this.aircraftAltitude = undefined;
            this.cdiSource = { type: msfsSdk.NavSourceType.Gps, index: 1 };
            this.missedApproachActive = false;
            /** Set to true when a leg is activated,
             * meaning that sequencing should be resumed once EXEC is pressed.
             * Should be reset whenever leaving MOD. */
            this.legWasActivatedInModPlan = false;
            /** Set to true when a new DTO is created,
             * meaning its origin should be regularly updated while in MOD and when hitting EXEC.
             * Should be reset whenever leaving MOD. */
            this.dtoWasCreatedInModPlan = false;
            /** Set to true when a new vertical DTO is created,
             * meaning its origin should be regularly updated while in MOD and when hitting EXEC.
             * Should be reset whenever leaving MOD. */
            this.verticalDtoWasCreatedInModPlan = false;
            /**
             * Set to true when the vertical DTO in the mod flight plan was automatic
             */
            this.verticalDtoWasCreatedInModPlanWasAutomatic = false;
            this.onOriginDestinationChanged = (e) => {
                if (e.planIndex === this.getPlanIndexToDisplay(exports.WTLineLegacyFlightPlans.Active)) {
                    this.setFacilityInfo();
                }
            };
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            this.onPlanCopied = (ev) => {
                this.setFacilityInfo();
                this.ensureActiveHMSuspended();
            };
            this.onPlanCalculated = (e) => {
                if (e.planIndex === WTLineFmsUtils.PRIMARY_ACT_PLAN_INDEX && this.planInMod.get()) {
                    const plan = this.getPlanToEdit(exports.WTLineLegacyFlightPlans.Active);
                    if (this.verticalDtoWasCreatedInModPlan) {
                        this.updateVerticalDtoOrigin(plan);
                    }
                    if (this.getDirectToState(WTLineFmsUtils.PRIMARY_MOD_PLAN_INDEX)) {
                        this.updateDtoOrigin(plan);
                    }
                    this.tryUpdatePposHoldPosition(plan);
                }
            };
            this.onPlanLoaded = () => {
                this.checkApproachState().then();
            };
            this.loadDepartureOpIds = [];
            this.loadArrivalOpIds = [];
            this.insertApproachOpIds = [];
            /**
             * Sets the approach details when an approach_details_set event is received from the bus.
             * @param approachDetails The approachDetails received from the bus.
             */
            this.onApproachDetailsSet = (approachDetails) => {
                if (approachDetails !== this.approachDetails) {
                    this.approachDetails = approachDetails;
                }
                const canApproachActivate = this.canApproachActivate();
                if (canApproachActivate !== this.approachDetails.approachIsActive) {
                    this.setApproachDetails(undefined, undefined, undefined, canApproachActivate);
                }
            };
            this.cdiScaleLabel = msfsSdk.ConsumerSubject.create(this.bus.getSubscriber().on('lnavdata_cdi_scale_label'), 4);
            this.lnavTrackedLegIndex = msfsSdk.ConsumerValue.create(this.bus.getSubscriber().on('lnav_tracked_leg_index'), 0);
            this.lnavLegDistanceAlong = msfsSdk.ConsumerValue.create(this.bus.getSubscriber().on('lnav_leg_distance_along'), 0);
            this.lnavLegDistanceRemaining = msfsSdk.ConsumerValue.create(this.bus.getSubscriber().on('lnav_leg_distance_remaining'), 0);
            this.bus.getSubscriber().on('gps-position').atFrequency(1).handle(pos => this.ppos.set(pos.lat, pos.long));
            this.bus.getSubscriber().on('track_deg_true').handle((track) => this.aircraftTrack = track);
            this.bus.getSubscriber().on('indicated_alt').handle((track) => this.aircraftAltitude = track);
            this.bus.getSubscriber().on('cdi_select').handle(source => this.cdiSource = source);
            const planEvents = this.bus.getSubscriber();
            planEvents.on('fplActiveLegChange').handle(data => this.onActiveLegChanged(data.type, data.planIndex));
            planEvents.on('fplLoaded').handle(this.onPlanLoaded);
            planEvents.on('fplCalculated').handle(this.onPlanCalculated);
            planEvents.on('fplCopied').handle(this.onPlanCopied);
            planEvents.on('fplOriginDestChanged').handle(this.onOriginDestinationChanged);
            this.planInMod.sub((v) => {
                if (v) {
                    SimVar.SetSimVarValue('L:FMC_EXEC_ACTIVE', 'number', 1);
                }
                else {
                    SimVar.SetSimVarValue('L:FMC_EXEC_ACTIVE', 'number', 0);
                }
            }, true);
            this.planInMod.sub((v) => {
                if (!v) {
                    // Need to update facility info on CANCEL MOD
                    this.setFacilityInfo();
                }
            });
            this.bus.getSubscriber().on('fmcExecActive').whenChanged().handle((v) => {
                const state = v === 1;
                this.remotePlanInMod = state;
            });
            this.bus.getSubscriber().on('approach_details_set').handle(this.onApproachDetailsSet);
            this.cdiScaleLabel.sub(v => {
                const canApproachActivate = this.canApproachActivate(v);
                if (canApproachActivate !== this.approachDetails.approachIsActive) {
                    this.setApproachDetails(undefined, undefined, undefined, canApproachActivate);
                }
            });
        }
        /**
         * Initializes and empties the flight plans used by the FMS
         */
        async initFlightPlans() {
            this.flightPlanRepo.initFlightPlans();
        }
        // eslint-disable-next-line jsdoc/require-jsdoc
        getCdiSource() {
            return this.cdiSource;
        }
        /**
         * Checks whether an indexed flight plan exists.
         * @param index A flight plan index.
         * @returns Whether a flight plan at the specified index exists.
         */
        hasFlightPlan(index) {
            return this.flightPlanner.hasFlightPlan(index);
        }
        /**
         * Gets a specified flightplan, or by default the primary flight plan.
         * @param index The index of the flight plan.
         * @returns the requested flight plan
         * @throws Error if no flight plan exists at the specified index.
         */
        getFlightPlan(index = exports.WTLineLegacyFlightPlans.Active) {
            return this.flightPlanner.getFlightPlan(index);
        }
        /**
         * Checks whether the primary flight plan exists.
         * @returns Whether the primary flight plan exists.
         */
        hasPrimaryFlightPlan() {
            return this.flightPlanner.hasFlightPlan(exports.WTLineLegacyFlightPlans.Active);
        }
        /**
         * Gets the primary lateral flight plan.
         * @returns The primary flight plan.
         * @throws Error if the primary flight plan does not exist.
         */
        getPrimaryFlightPlan() {
            return this.flightPlanner.getFlightPlan(exports.WTLineLegacyFlightPlans.Active);
        }
        /**
         * Gets the primary vertical flight plan.
         * @returns the primary vertical flight plan.
         */
        getPrimaryVerticalFlightPlan() {
            return this.verticalPathCalculator.getVerticalFlightPlan(exports.WTLineLegacyFlightPlans.Active);
        }
        /**
         * Checks whether the Primary Mod Flight Plan Exists - when modifications to the plan are being made.
         * @returns Whether the Primary Mod Flight Plan Exists flight plan exists.
         */
        hasPrimaryModFlightPlan() {
            return this.flightPlanner.hasFlightPlan(exports.WTLineLegacyFlightPlans.Mod);
        }
        /**
         * Gets the Primary Mod Flight Plan Exists - when modifications to the plan are being made.
         * @returns The Primary Mod Flight Plan.
         * @throws Error if the Primary Mod flight plan does not exist.
         */
        getPrimaryModFlightPlan() {
            return this.flightPlanner.getFlightPlan(exports.WTLineLegacyFlightPlans.Mod);
        }
        /**
         * Gets the primary mod vertical flight plan.
         * @returns the primary mod vertical flight plan.
         */
        getPrimaryModVerticalFlightPlan() {
            return this.verticalPathCalculator.getVerticalFlightPlan(exports.WTLineLegacyFlightPlans.Mod);
        }
        /**
         * Checks whether the Secondary Flight Plan Exists.
         * @returns Whether the Secondary Flight Plan Exists flight plan exists.
         */
        hasSecondaryFlightPlan() {
            return this.flightPlanner.hasFlightPlan(exports.WTLineLegacyFlightPlans.Secondary);
        }
        /**
         * Gets the secondary lateral flight plan.
         * @returns The secondary flight plan.
         * @throws Error if the secondary flight plan does not exist.
         */
        getSecondaryFlightPlan() {
            return this.flightPlanner.getFlightPlan(exports.WTLineLegacyFlightPlans.Secondary);
        }
        /**
         * Gets the secondary vertical flight plan.
         * @returns the secondary vertical flight plan.
         */
        getSecondaryVerticalFlightPlan() {
            return this.verticalPathCalculator.getVerticalFlightPlan(exports.WTLineLegacyFlightPlans.Secondary);
        }
        /**
         * Executes changes to the mod flight plan.
         */
        execModFlightPlan() {
            // FIXME make work better with multiple plans
            if (this.planInMod.get()) {
                const modPlan = this.getPlanToEdit(exports.WTLineLegacyFlightPlans.Active);
                if (this.getDirectToState(exports.WTLineLegacyFlightPlans.Mod) === exports.DirectToState.TOEXISTING) {
                    this.updateDtoOrigin(modPlan);
                }
                if (this.verticalDtoWasCreatedInModPlan) {
                    this.updateVerticalDtoOrigin(modPlan);
                }
                // Make sure this is only reset after the call to updateDTOOrigin
                this.dtoWasCreatedInModPlan = false;
                this.verticalDtoWasCreatedInModPlan = false;
                this.verticalDtoWasCreatedInModPlanWasAutomatic = false;
                this.flightPlanRepo.copyModPlanIntoActivePlan();
                this.getPrimaryFlightPlan().calculate(0);
                this.flightPlanRepo.emptyModFlightPlans();
                this.planInMod.set(false);
                const actPlan = this.getPrimaryFlightPlan();
                if (this.verticalDtoWasCreatedInModPlan) {
                    this.updateVerticalDtoOrigin(actPlan);
                }
                if (this.legWasActivatedInModPlan) {
                    this.legWasActivatedInModPlan = false;
                    this.resumeSequencing();
                }
            }
        }
        /**
         * Copies the active flight plan into the secondary flight plan.
         */
        copyActivePlanIntoSecondaryPlan() {
            this.flightPlanRepo.copyActivePlanIntoSecondaryPlan();
        }
        /**
         * Activates the secondary flight plan.
         */
        activateSecondaryPlan() {
            this.flightPlanRepo.activateSecondaryPlan();
        }
        /** Resumes flight plan sequencing. */
        resumeSequencing() {
            this.bus.getPublisher().pub('suspend_sequencing', false, true);
        }
        /**
         * Handles when the CANCEL MOD button is pressed.
         *
         * FIXME make work with multiple plans
         */
        cancelMod() {
            if (this.planInMod.get()) {
                this.legWasActivatedInModPlan = false;
                this.dtoWasCreatedInModPlan = false;
                this.emptyFlightPlanForEdit(exports.WTLineLegacyFlightPlans.Active);
                this.planInMod.set(false);
            }
        }
        /**
         * Gets the current lateral flight plan index for the FMC pages based on whether the plan is in MOD or ACT.
         * @param mainPlanIndex the main plan to target
         * @returns A Lateral Flight Plan
         */
        getPlanIndexToDisplay(mainPlanIndex) {
            return this.flightPlanRepo.getPlanIndexToDisplay(mainPlanIndex);
        }
        /**
         * Gets the current lateral flight plan for the FMC pages based on whether the plan is in MOD or ACT.
         * @param mainPlanIndex the main plan to target
         * @returns A Lateral Flight Plan
         */
        getPlanToDisplay(mainPlanIndex) {
            return this.flightPlanRepo.getPlanToDisplay(mainPlanIndex);
        }
        /**
         * Gets the current vertical flight plan for the FMC pages based on whether the plan is in MOD or ACT.
         * @param mainPlanIndex the main plan to target
         * @returns A Vertical Flight Plan
         */
        getVerticalPlanToDisplay(mainPlanIndex) {
            if (mainPlanIndex === exports.WTLineLegacyFlightPlans.Secondary) {
                return this.getSecondaryVerticalFlightPlan();
            }
            if (this.planInMod.get()) {
                return this.getPrimaryModVerticalFlightPlan();
            }
            else {
                return this.getPrimaryVerticalFlightPlan();
            }
        }
        /**
         * Gets the flight plan to edit depending on the desired plan on which to make a modification, taking into account MOD logic
         * @param index the index of the plan
         * @returns a flight plan
         */
        getPlanToEdit(index) {
            return this.flightPlanRepo.getPlanToEdit(index);
        }
        /**
         * Checks whether the plan can go into MOD/be edited on this instance of WT21Fms.
         * @param mainPlanIndex the main plan index to query
         * @returns Whether to allow plan edits or not
         */
        canEditPlan(mainPlanIndex = exports.WTLineLegacyFlightPlans.Active) {
            // We can always edit the secondary plan
            if (this.flightPlanRepo.isPlanIndexSecondaryPlan(mainPlanIndex)) {
                return true;
            }
            return !(this.remotePlanInMod && !this.planInMod.get());
        }
        /**
         * Sets the Facility Info cache in the WT21Fms.
         */
        async setFacilityInfo() {
            var _a, _b;
            const plan = this.getPlanToDisplay(exports.WTLineLegacyFlightPlans.Active);
            if (((_a = this.facilityInfo.originFacility) === null || _a === void 0 ? void 0 : _a.icao) !== plan.originAirport) {
                if (plan.originAirport) {
                    const facility = await this.facLoader.getFacility(msfsSdk.FacilityType.Airport, plan.originAirport);
                    this.facilityInfo.originFacility = facility !== null && facility !== void 0 ? facility : undefined;
                }
                else {
                    this.facilityInfo.originFacility = undefined;
                }
            }
            if (((_b = this.facilityInfo.destinationFacility) === null || _b === void 0 ? void 0 : _b.icao) !== plan.destinationAirport) {
                if (plan.destinationAirport) {
                    const facility = await this.facLoader.getFacility(msfsSdk.FacilityType.Airport, plan.destinationAirport);
                    this.facilityInfo.destinationFacility = facility !== null && facility !== void 0 ? facility : undefined;
                }
                else {
                    this.facilityInfo.destinationFacility = undefined;
                }
            }
        }
        /**
         * After a plan copy, ensure that a now active HM causes a suspend
         */
        ensureActiveHMSuspended() {
            const activeLegIndex = this.getPlanToDisplay(exports.WTLineLegacyFlightPlans.Active).activeLateralLeg;
            const activeLeg = this.getPlanToDisplay(exports.WTLineLegacyFlightPlans.Active).tryGetLeg(activeLegIndex === 0 ? 1 : activeLegIndex);
            // TODO considerations for hold exit
            if ((activeLeg === null || activeLeg === void 0 ? void 0 : activeLeg.leg.type) === msfsSdk.LegType.HM) {
                this.bus.getPublisher().pub('suspend_sequencing', true);
            }
        }
        /**
         * Handles when a flight plan active leg changes.
         * @param legType The type of flight plan active leg change.
         * @param planIndex The index of the plan whose active leg changed.
         */
        onActiveLegChanged(legType, planIndex) {
            if (legType === msfsSdk.ActiveLegType.Lateral && planIndex === 0) {
                const activePlan = this.flightPlanner.getActiveFlightPlan();
                if (activePlan.length < 1 || this.missedApproachActive) {
                    this.setApproachDetails(undefined, undefined, undefined, false);
                }
            }
        }
        /**
         * A method to check the current approach state.
         */
        async checkApproachState() {
            var _a;
            const plan = this.getFlightPlan();
            let approachLoaded = false;
            let approachIsActive = false;
            let approachType;
            let approachRnavType;
            let approachIsCircling = false;
            let referenceFacility = null;
            if (plan.destinationAirport && (plan.procedureDetails.approachIndex > -1 || plan.getUserData('visual_approach') !== undefined)) {
                approachLoaded = true;
                if (plan.length > 0 && plan.activeLateralLeg < plan.length && plan.activeLateralLeg > 0) {
                    const segment = plan.getSegment(plan.getSegmentIndex(plan.activeLateralLeg));
                    approachIsActive = segment.segmentType === msfsSdk.FlightPlanSegmentType.Approach;
                }
                if (plan.procedureDetails.approachIndex > -1) {
                    const facility = await this.facLoader.getFacility(msfsSdk.FacilityType.Airport, plan.destinationAirport);
                    const approach = facility.approaches[plan.procedureDetails.approachIndex];
                    if (approach) {
                        approachType = approach.approachType;
                        approachRnavType = WTLineFmsUtils.getBestRnavType(approach.rnavTypeFlags);
                        approachIsCircling = !approach.runway;
                        if (WTLineFmsUtils.approachHasNavFrequency(approach)) {
                            referenceFacility = (_a = await msfsSdk.ApproachUtils.getReferenceFacility(approach, this.facLoader)) !== null && _a !== void 0 ? _a : null;
                        }
                    }
                }
                else {
                    approachType = msfsSdk.AdditionalApproachType.APPROACH_TYPE_VISUAL;
                    approachRnavType = msfsSdk.RnavTypeFlags.None;
                }
            }
            this.setApproachDetails(approachLoaded, approachType, approachRnavType, approachIsActive, approachIsCircling, referenceFacility);
        }
        /**
         * Removes the direct to existing legs from the primary flight plan. If a direct to existing is currently active,
         * this will effectively cancel it.
         * @param planIndex The flight plan index.
         * @param lateralLegIndex The index of the leg to set as the active lateral leg after the removal operation. Defaults
         * @param calculate Whether to calculate the flight plan
         * to the index of the current active primary flight plan leg.
         */
        removeDirectToExisting(planIndex = WTLineFmsUtils.PRIMARY_MOD_PLAN_INDEX, lateralLegIndex, calculate = true) {
            const plan = this.getFlightPlan(planIndex);
            const directToData = plan.directToData;
            if (directToData && directToData.segmentIndex > -1) {
                plan.removeLeg(directToData.segmentIndex, directToData.segmentLegIndex + 1, true);
                plan.removeLeg(directToData.segmentIndex, directToData.segmentLegIndex + 1, true);
                plan.removeLeg(directToData.segmentIndex, directToData.segmentLegIndex + 1, true);
                const activateIndex = lateralLegIndex !== null && lateralLegIndex !== void 0 ? lateralLegIndex : plan.activeLateralLeg;
                const adjustedActivateIndex = activateIndex - Utils.Clamp(activateIndex - (plan.getSegment(directToData.segmentIndex).offset + directToData.segmentLegIndex), 0, 3);
                plan.setDirectToData(-1, true);
                plan.setCalculatingLeg(adjustedActivateIndex);
                plan.setLateralLeg(adjustedActivateIndex);
                if (calculate) {
                    plan.calculate(0);
                }
            }
        }
        /**
         * Method to cleanup any legs in segments that exist after the Approach/Arrival Segments.
         * @param plan The Mod Flight Plan.
         */
        cleanupLegsAfterApproach(plan) {
            if (plan.procedureDetails.arrivalIndex > -1 || plan.procedureDetails.approachIndex > -1 || plan.getUserData('visual_approach') !== undefined) {
                while (plan.getSegment(plan.segmentCount - 1).segmentType === msfsSdk.FlightPlanSegmentType.Enroute) {
                    this.planRemoveSegment(plan.planIndex, plan.segmentCount - 1);
                }
            }
        }
        /**
         * Checks whether a leg in the primary flight plan can be manually activated.
         * @param segmentIndex The index of the segment in which the leg resides.
         * @param segmentLegIndex The index of the leg in its segment.
         * @returns Whether the leg can be manually activated.
         */
        canActivateLeg(segmentIndex, segmentLegIndex) {
            const plan = this.getPrimaryFlightPlan();
            if (!plan) {
                return false;
            }
            const leg = plan.tryGetLeg(segmentIndex, segmentLegIndex);
            if (!leg || msfsSdk.BitFlags.isAll(leg.flags, exports.WT21LegDefinitionFlags.DirectTo) || leg === plan.getLeg(0)) {
                return false;
            }
            switch (leg.leg.type) {
                case msfsSdk.LegType.CF:
                case msfsSdk.LegType.FC:
                case msfsSdk.LegType.FD:
                    return true;
                case msfsSdk.LegType.CI:
                case msfsSdk.LegType.VI:
                case msfsSdk.LegType.FA:
                case msfsSdk.LegType.CA:
                case msfsSdk.LegType.VA:
                case msfsSdk.LegType.VM:
                    return false;
            }
            const prevLeg = plan.getPrevLeg(segmentIndex, segmentLegIndex);
            switch (prevLeg.leg.type) {
                case msfsSdk.LegType.VA:
                case msfsSdk.LegType.CA:
                case msfsSdk.LegType.VM:
                case msfsSdk.LegType.Discontinuity:
                    return false;
            }
            return true;
        }
        /**
         * Checks whether a leg in the primary flight plan is a valid direct to target.
         * @param segmentIndex The index of the segment in which the leg resides.
         * @param segmentLegIndex The index of the leg in its segment.
         * @returns Whether the leg is a valid direct to target.
         * @throws Error if a leg could not be found at the specified location.
         */
        canDirectTo(segmentIndex, segmentLegIndex) {
            const plan = this.hasPrimaryFlightPlan() && this.getPrimaryFlightPlan();
            if (!plan) {
                return false;
            }
            const leg = plan.tryGetLeg(segmentIndex, segmentLegIndex);
            if (!leg || leg.leg.fixIcao === '' || leg.leg.fixIcao === msfsSdk.ICAO.emptyIcao) {
                return false;
            }
            switch (leg.leg.type) {
                case msfsSdk.LegType.IF:
                case msfsSdk.LegType.TF:
                case msfsSdk.LegType.DF:
                case msfsSdk.LegType.CF:
                case msfsSdk.LegType.AF:
                case msfsSdk.LegType.RF:
                    return true;
            }
            return false;
        }
        /**
         * Gets the current Direct To State.
         * @param planIndex The Plan Index to check.
         * @returns the DirectToState.
         */
        getDirectToState(planIndex = WTLineFmsUtils.PRIMARY_ACT_PLAN_INDEX) {
            if (!this.hasFlightPlan(planIndex)) {
                return exports.DirectToState.NONE;
            }
            const plan = this.getFlightPlan(planIndex);
            const directDataExists = plan.directToData.segmentIndex > -1 && plan.directToData.segmentLegIndex > -1;
            if (!directDataExists) {
                return exports.DirectToState.NONE;
            }
            // Guarding against rare cases where the segment with the dto has been removed and the dt odata hasn't been updated yet.
            const isDtoSegmentInPlan = plan.segmentCount >= plan.directToData.segmentIndex;
            if (!isDtoSegmentInPlan) {
                return exports.DirectToState.NONE;
            }
            const dtoLegGlobalIndex = plan.getLegIndexFromLeg(plan.getSegment(plan.directToData.segmentIndex).legs[plan.directToData.segmentLegIndex]);
            // We subtract 3 to get the index of the original DTO target leg
            const doesDtoLegMatchActiveLeg = dtoLegGlobalIndex === plan.activeLateralLeg - 3;
            // TODO This seems to be returning false positives when in MOD in certain scenarios,
            // TODO like after passing the TO leg of a DTO, then trying to add a new DTO
            if (doesDtoLegMatchActiveLeg) {
                return exports.DirectToState.TOEXISTING;
            }
            else {
                return exports.DirectToState.NONE;
            }
        }
        /**
         * Gets the ICAO string of the current Direct To target.
         * @returns The ICAO string of the current Direct To target, or undefined if Direct To is not active.
         * @deprecated use {@link getDirectToTargetIcaoStruct} instead
         */
        getDirectToTargetIcao() {
            var _a;
            return (_a = this.getDirectToLeg(exports.WTLineLegacyFlightPlans.Active)) === null || _a === void 0 ? void 0 : _a.fixIcao;
        }
        /**
         * Gets the ICAO string of the current Direct To target.
         * @param planIndex the plan index.
         * @returns The ICAO string of the current Direct To target, or undefined if Direct To is not active.
         */
        getDirectToTargetIcaoStruct(planIndex = exports.WTLineLegacyFlightPlans.Active) {
            var _a;
            return (_a = this.getDirectToLeg(planIndex)) === null || _a === void 0 ? void 0 : _a.fixIcaoStruct;
        }
        /**
         * Gets the current DTO Target Flight Plan Leg.
         * @param planIndex the plan index.
         * @returns the FlightPlanLeg.
         */
        getDirectToLeg(planIndex) {
            switch (this.getDirectToState()) {
                case exports.DirectToState.TOEXISTING: {
                    const plan = this.getFlightPlan(planIndex);
                    return plan.getSegment(plan.directToData.segmentIndex).legs[plan.directToData.segmentLegIndex + 3].leg;
                }
            }
            return undefined;
        }
        /**
         * Checks if a segment is the first enroute segment that is not an airway.
         * @param segmentIndex is the segment index of the segment to check
         * @returns whether or not the segment is the first enroute segment that is not an airway.
         */
        isFirstEnrouteSegment(segmentIndex) {
            const plan = this.getFlightPlan();
            for (let i = 0; i < plan.segmentCount; i++) {
                const segment = plan.getSegment(i);
                if (segment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute && !segment.airway) {
                    return i === segmentIndex;
                }
            }
            return false;
        }
        /**
         * Adds a user facility.
         * @param userFacility the facility to add.
         */
        addUserFacility(userFacility) {
            this.facRepo.add(userFacility);
        }
        /**
         * Removes a user facility.
         * @param userFacility the facility to remove.
         */
        removeUserFacility(userFacility) {
            this.facRepo.remove(userFacility);
        }
        /**
         * Returns whether a user facility exists with a given ident
         * @param ident the identifier
         * @returns a boolean
         */
        pilotDefinedWaypointExistsWithIdent(ident) {
            return this.userFacilities.getArray().some(it => it.facility.get().icaoStruct.ident === ident);
        }
        /**
         * Gets all pilot waypoints
         *
         * @returns a subscribable array of user facility waypoints
         */
        getPilotDefinedWaypoints() {
            return this.userFacilities;
        }
        /**
         * Gets all pilot waypoints
         *
         * @returns an array of user facility waypoints
         */
        getPilotDefinedWaypointsArray() {
            return this.userFacilities.getArray();
        }
        /**
         * Adds a visual or runway facility from the FlightPlanLeg.
         * @param leg the leg to build the facility from.
         * @param visualRunwayDesignation is the visual runway this facility belongs to.
         */
        addVisualFacilityFromLeg(leg, visualRunwayDesignation) {
            const fac = {
                icao: leg.fixIcao,
                icaoStruct: msfsSdk.ICAO.copyValue(leg.fixIcaoStruct),
                lat: leg.lat !== undefined ? leg.lat : 0,
                lon: leg.lon !== undefined ? leg.lon : 0,
                approach: `VISUAL ${visualRunwayDesignation}`,
                city: '',
                name: `${visualRunwayDesignation} - ${msfsSdk.ICAO.getIdent(leg.fixIcao)}`,
                region: '',
            };
            this.facRepo.add(fac);
        }
        /**
         * Method to insert a waypoint to the flightplan.
         * @param facility is the new facility to add a leg to.
         * @param segmentIndex is index of the segment to add the waypoint to
         * @param legIndex is the index to insert the waypoint (if none, append)
         * @param mainPlanIndex is the index of the flight plan on which to target the edit
         * @returns whether the waypoint was successfully inserted.
         */
        insertWaypoint(facility, segmentIndex, legIndex, mainPlanIndex = exports.WTLineLegacyFlightPlans.Active) {
            const leg = msfsSdk.FlightPlan.createLeg({
                type: msfsSdk.LegType.TF,
                fixIcaoStruct: facility.icaoStruct,
            });
            let plan = this.getPlanToDisplay(mainPlanIndex);
            // TODO clean this up and only create the mod plan when really necessary
            let createdModPlan = false;
            if (segmentIndex === undefined) {
                const lastSegment = plan.segmentCount > 0 ? plan.getSegment(plan.segmentCount - 1) : undefined;
                if (lastSegment) {
                    if (lastSegment.segmentType !== msfsSdk.FlightPlanSegmentType.Enroute) {
                        segmentIndex = this.planInsertSegmentOfType(mainPlanIndex, msfsSdk.FlightPlanSegmentType.Enroute, lastSegment.segmentIndex + 1);
                        legIndex = 0; // Makes sure we later go to case 1.2
                        if (plan.planIndex !== exports.WTLineLegacyFlightPlans.Mod && plan.planIndex !== exports.WTLineLegacyFlightPlans.Secondary) {
                            createdModPlan = true;
                        }
                    }
                    else {
                        segmentIndex = lastSegment.segmentIndex;
                        legIndex = undefined; // Makes sure we later go to case 3
                    }
                }
                else {
                    return false;
                }
            }
            const segment = plan.getSegment(segmentIndex);
            const prevLeg = plan.getPrevLeg(segmentIndex, legIndex !== null && legIndex !== void 0 ? legIndex : Infinity);
            const nextLeg = plan.getNextLeg(segmentIndex, legIndex === undefined ? Infinity : legIndex - 1);
            // Make sure we are not inserting a duplicate leg
            if ((prevLeg && this.isDuplicateLeg(prevLeg.leg, leg)) || (nextLeg && this.isDuplicateLeg(leg, nextLeg.leg))) {
                if (createdModPlan) {
                    this.cancelMod();
                }
                return false;
            }
            // Make sure we are not inserting a leg into a direct to sequence
            if (prevLeg) {
                const isInDirectTo = msfsSdk.BitFlags.isAll(prevLeg === null || prevLeg === void 0 ? void 0 : prevLeg.flags, exports.WT21LegDefinitionFlags.DirectTo);
                const isDirectToTarget = msfsSdk.BitFlags.isAll(prevLeg === null || prevLeg === void 0 ? void 0 : prevLeg.flags, exports.WT21LegDefinitionFlags.DirectToTarget);
                if (isInDirectTo && !isDirectToTarget) {
                    if (createdModPlan) {
                        this.cancelMod();
                    }
                    return false;
                }
            }
            plan = this.getPlanToEdit(mainPlanIndex);
            if (legIndex === 0) {
                // Case 1 - We are inserting at the start of a segment.
                if (segment.legs.length !== 0) {
                    // Case 1.1 - It has at least one leg. Create a segment before this one and insert there
                    const newSegmentIndex = plan.insertSegment(segmentIndex, msfsSdk.FlightPlanSegmentType.Enroute).segmentIndex;
                    plan.addLeg(newSegmentIndex, leg);
                    if (segment.airway !== undefined) {
                        // If the original segment was an airway segment, we also need to make everything our insertion
                        // a DIRECT, since that's no longer on our airway
                        const airwayReplacementSegmentIndex = plan.insertSegment(segmentIndex + 1, msfsSdk.FlightPlanSegmentType.Enroute).segmentIndex;
                        for (let i = 0; i < segment.legs.length; i++) {
                            this.cloneLegTo(plan.planIndex, segment.legs[i], airwayReplacementSegmentIndex, i);
                        }
                        // Remove the original segment
                        plan.removeSegment(segmentIndex + 2);
                    }
                }
                else {
                    // Case 1.2 - It has no legs, meaning we just created it above. Insert there.
                    plan.addLeg(segmentIndex, leg);
                }
            }
            else if (legIndex === undefined || legIndex === segment.legs.length) {
                // Case 2 - We are inserting at the end of a segment (because legIndex is undefined or one past the last leg). Create a new
                // enroute segment after it and insert there.
                const newSegmentIndex = plan.insertSegment(segmentIndex + 1, msfsSdk.FlightPlanSegmentType.Enroute).segmentIndex;
                plan.addLeg(newSegmentIndex, leg);
            }
            else {
                // Case 3 - We are inserting in the middle of a segment. Split it into three.
                const newSegmentIndex = this.splitSegmentThreeWays(plan.planIndex, segmentIndex, legIndex).segmentIndex;
                // Insert the waypoint into the new segment
                plan.addLeg(newSegmentIndex, leg);
            }
            return true;
        }
        /**
         * Removes a leg to a waypoint from the primary flight plan.
         * @param segmentIndex The index of the segment containing the leg to remove.
         * @param segmentLegIndex The index of the leg to remove in its segment.
         * @param skipVectorsCheck Whether to force deletion regardless of vectors legs being before a discontinuity
         * @param skipFafMapCheck Whether to force deletion regardless of FAF/MAP flags
         * @param skipHoldDelete Whether to skip deleting holds associated with this leg
         * @param planIndex The index of the plan to target the edit to.
         * @returns Whether the waypoint was successfully removed.
         */
        removeWaypoint(segmentIndex, segmentLegIndex, skipVectorsCheck = false, skipFafMapCheck = false, skipHoldDelete = false, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getPlanToDisplay(planIndex);
            const leg = plan.tryGetLeg(segmentIndex, segmentLegIndex);
            if (!leg) {
                return false;
            }
            if (!skipFafMapCheck && (!leg || msfsSdk.BitFlags.isAny(leg.leg.fixTypeFlags, msfsSdk.FixTypeFlags.FAF | msfsSdk.FixTypeFlags.MAP))) {
                return false;
            }
            if (!skipVectorsCheck && msfsSdk.FlightPlanUtils.isDiscontinuityLeg(leg.leg.type) && !this.canDeleteDiscontinuity(planIndex, segmentIndex, segmentLegIndex)) {
                return false;
            }
            const legDeleted = this.planRemoveLeg(plan.planIndex, segmentIndex, segmentLegIndex);
            const nextLeg = plan.tryGetLeg(segmentIndex, segmentLegIndex);
            if (!skipHoldDelete && legDeleted && nextLeg && (nextLeg.leg.type === msfsSdk.LegType.HA || nextLeg.leg.type === msfsSdk.LegType.HM || nextLeg.leg.type === msfsSdk.LegType.HF)) {
                if (plan.tryGetLeg(segmentIndex, segmentLegIndex)) {
                    this.planRemoveLeg(plan.planIndex, segmentIndex, segmentLegIndex, true, true, true);
                }
            }
            return legDeleted;
        }
        /**
         * Determines whether a discontinuity at a given position in the flight plan can be deleted
         * @param planIndex the index of the flight plan to check
         * @param segmentIndex ths segment index
         * @param localLegLindex the local leg index
         * @returns whether the discontinuity can be deleted
         */
        canDeleteDiscontinuity(planIndex, segmentIndex, localLegLindex) {
            const plan = this.flightPlanRepo.getFlightPlan(planIndex);
            const segment = plan.getSegment(segmentIndex);
            const prevLeg = plan.getPrevLeg(segmentIndex, localLegLindex);
            if (!prevLeg) {
                // We should really not have a discontinuity at the start of the plan, but allow deleting it if we do
                return true;
            }
            // Prevent deleting discontinuities that follow XM legs
            if (msfsSdk.FlightPlanUtils.isManualDiscontinuityLeg(prevLeg.leg.type)) {
                return false;
            }
            // FIXME can't delete discontinuities before certain leg types (like AF). Find out which
            // Prevent deleting discontinuities that are the only leg in an airway segment
            if (segment.legs.length === 1) {
                return false;
            }
            return true;
        }
        /**
         * Toggles a leg being marked by fly-over or not
         * @param planIndex the index of the plan to modify
         * @param segmentIndex the segment index
         * @param localLegIndex the local leg index
         * @param value the value to force (toggled otherwise)
         * @returns whether the leg could be set as flyover or not
         */
        toggleLegFlyover(planIndex, segmentIndex, localLegIndex, value) {
            let plan = this.flightPlanRepo.getFlightPlan(planIndex);
            const leg = plan.getLeg(segmentIndex, localLegIndex);
            if (!msfsSdk.FlightPlanUtils.isToFixLeg(leg.leg.type)) {
                return false;
            }
            if (value !== undefined && leg.leg.flyOver === value) {
                return true;
            }
            plan = this.flightPlanRepo.getPlanToEdit(plan.planIndex);
            const newLegData = msfsSdk.FlightPlan.createLeg(Object.assign(Object.assign({}, leg.leg), { flyOver: value !== undefined ? value : !leg.leg.flyOver }));
            this.cloneLegTo(plan.planIndex, leg, segmentIndex, localLegIndex, leg.flags, newLegData);
            plan.removeLeg(segmentIndex, localLegIndex + 1);
            return true;
        }
        /**
         * Sets the speed and altitude constraints for a log.
         * @param globalLegIndex Global leg index of the leg to modify.
         * @param verticalData The vertical data to set on the leg. Will be merged with existing data.
         * @param mainPlanIndex The index of the flight plan to target the edit to.
         * @returns Whether the data was set.
         */
        setUserConstraint(globalLegIndex, verticalData, mainPlanIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getFlightPlan(mainPlanIndex) && this.getPlanToEdit(mainPlanIndex);
            if (!plan) {
                return false;
            }
            const segment = plan.tryGetSegment(plan.getSegmentIndex(globalLegIndex));
            const leg = segment === null || segment === void 0 ? void 0 : segment.legs[globalLegIndex - segment.offset];
            if (segment === null || leg === undefined) {
                return false;
            }
            const isDeparture = segment.segmentType === msfsSdk.FlightPlanSegmentType.Departure || segment.segmentType === msfsSdk.FlightPlanSegmentType.Origin;
            const isMapr = msfsSdk.BitFlags.isAny(leg.flags, msfsSdk.LegDefinitionFlags.MissedApproach);
            plan.setLegVerticalData(globalLegIndex, Object.assign({ phase: isDeparture || isMapr ? msfsSdk.VerticalFlightPhase.Climb : msfsSdk.VerticalFlightPhase.Descent }, verticalData), true);
            plan.calculate(plan.activeLateralLeg - 1);
            return true;
        }
        /**
         * Gets the airway leg type of a flight plan leg.
         * @param plan The flight plan containing the query leg.
         * @param segmentIndex The index of the flight plan segment containing the query leg.
         * @param segmentLegIndex The index of the query leg in its segment.
         * @returns The airway leg type of the query leg.
         */
        getAirwayLegType(plan, segmentIndex, segmentLegIndex) {
            const segment = plan.getSegment(segmentIndex);
            const segmentIsAirway = segment.airway !== undefined;
            const nextSegmentIsAirway = segmentIndex + 1 < plan.segmentCount && plan.getSegment(segmentIndex + 1).airway !== undefined;
            const legIsLast = segmentLegIndex == segment.legs.length - 1;
            if ((segmentIsAirway && legIsLast && nextSegmentIsAirway)) {
                return exports.AirwayLegType.EXIT_ENTRY;
            }
            if ((legIsLast && nextSegmentIsAirway)) {
                return exports.AirwayLegType.ENTRY;
            }
            if (segmentIsAirway) {
                if (legIsLast) {
                    return exports.AirwayLegType.EXIT;
                }
                return exports.AirwayLegType.ONROUTE;
            }
            return exports.AirwayLegType.NONE;
        }
        /**
         * Method to get the distance of an airway segment.
         * @param segmentIndex is the index of the segment of the airway.
         * @returns the cumulative distance for the airway segment.
         */
        getAirwayDistance(segmentIndex) {
            var _a, _b, _c, _d;
            const plan = this.getFlightPlan();
            const segment = plan.getSegment(segmentIndex);
            const entrySegment = plan.getSegment(segmentIndex - 1);
            const entryCumulativeDistance = (_b = (_a = entrySegment.legs[entrySegment.legs.length - 1]) === null || _a === void 0 ? void 0 : _a.calculated) === null || _b === void 0 ? void 0 : _b.cumulativeDistance;
            const exitCumulativeDistance = (_d = (_c = segment.legs[segment.legs.length - 1]) === null || _c === void 0 ? void 0 : _c.calculated) === null || _d === void 0 ? void 0 : _d.cumulativeDistance;
            return exitCumulativeDistance && entryCumulativeDistance ? exitCumulativeDistance - entryCumulativeDistance : -1;
        }
        /**
         * Method to add a new origin airport and runway to the flight plan.
         * @param airport is the facility of the origin airport.
         * @param runway is the new runway
         * @param planIndex is the index of the plan to target the edit to
         */
        setOrigin(airport, runway, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getPlanToEdit(planIndex);
            const segmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Departure);
            if (airport) {
                if (plan.originAirport !== airport.icao) {
                    plan.setOriginAirport(airport.icaoStruct);
                }
                plan.setOriginRunway(runway);
                this.removeDeparture(plan.planIndex);
                this.planAddOriginDestinationLeg(plan.planIndex, true, segmentIndex, airport, runway);
                WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { departureIdent: null, departureEnrouteTransitionIdent: null }));
                const prevLeg = plan.getPrevLeg(segmentIndex, 1);
                const nextLeg = plan.getNextLeg(segmentIndex, 0);
                if (prevLeg && nextLeg && this.isDuplicateLeg(prevLeg.leg, nextLeg.leg)) {
                    this.planRemoveDuplicateLeg(plan.planIndex, prevLeg, nextLeg);
                }
            }
            else {
                plan.removeOriginAirport();
                this.setApproachDetails(false, ApproachType.APPROACH_TYPE_UNKNOWN, msfsSdk.RnavTypeFlags.None, false, false, null);
                this.planClearSegment(plan.planIndex, segmentIndex, msfsSdk.FlightPlanSegmentType.Departure);
            }
            this.facilityInfo.originFacility = airport;
            plan.calculate(0);
        }
        /**
         * Method to add a new destination airport and runway to the flight plan.
         * @param airport is the facility of the destination airport.
         * @param runway is the selected runway at the destination facility.
         * @param mainPlanIndex is the plan index to target the edit to
         */
        setDestination(airport, runway, mainPlanIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getPlanToEdit(mainPlanIndex);
            // This probably isn't correct, but it's better than what we currently do
            // This is the easy way to get the DEP/ARR pages to show the correct info when changing the DEST
            this.removeApproach(plan.planIndex);
            this.removeArrival(plan.planIndex);
            if (airport) {
                plan.setDestinationAirport(airport.icaoStruct);
                plan.setDestinationRunway(runway);
            }
            else {
                plan.removeDestinationAirport();
            }
            this.facilityInfo.destinationFacility = airport;
            plan.calculate(0);
        }
        /**
         * Method to ensure only one segment of a specific type exists in the flight plan and optionally insert it if needed.
         * @param planIndex is the index of the plan to edit.
         * @param segmentType is the segment type we want to evaluate.
         * @param insert is whether to insert the segment if missing
         * @returns segmentIndex of the only segment of this type in the flight plan, -1 if insert is false and and the segment does not exist.
         */
        ensureOnlyOneSegmentOfType(planIndex, segmentType, insert = true) {
            const plan = this.getPlanToEdit(planIndex);
            let segmentIndex;
            const selectedSegments = plan.segmentsOfType(segmentType);
            const segmentIndexArray = [];
            for (const element of selectedSegments) {
                segmentIndexArray.push(element.segmentIndex);
            }
            if (segmentIndexArray.length === 0) {
                if (insert) {
                    segmentIndex = this.planInsertSegmentOfType(plan.planIndex, segmentType);
                }
                else {
                    segmentIndex = -1;
                }
            }
            else if (segmentIndexArray.length > 1) {
                for (let i = 0; i < segmentIndexArray.length; i++) {
                    this.planRemoveSegment(plan.planIndex, segmentIndexArray[i]);
                }
                segmentIndex = this.planInsertSegmentOfType(plan.planIndex, segmentType);
            }
            else {
                segmentIndex = segmentIndexArray[0];
            }
            return segmentIndex;
        }
        /**
         * Gets an array of legs in a flight plan segment ending with the active leg that are to be displaced if the segment
         * is deleted.
         * @param plan The flight plan containing the segment for which to get the array.
         * @param segmentIndex The index of the segment for which to get the array.
         * @returns An array of legs in the specified flight plan segment ending with the active leg that are to be
         * displaced if the segment is deleted, or `undefined` if the segment does not contain the active leg.
         */
        getSegmentActiveLegsToDisplace(plan, segmentIndex) {
            const segment = plan.getSegment(segmentIndex);
            const activeLeg = segment.legs[plan.activeLateralLeg - segment.offset];
            // If active leg is not in the segment to be deleted, then nothing needs to be displaced
            if (!activeLeg) {
                return undefined;
            }
            if (msfsSdk.BitFlags.isAll(activeLeg.flags, msfsSdk.LegDefinitionFlags.DirectTo)) {
                // Active leg is part of a direct-to.
                if (plan.directToData.segmentIndex !== segmentIndex || plan.directToData.segmentLegIndex + WTLineFmsUtils.DTO_LEG_OFFSET >= segment.legs.length) {
                    // If the plan's direct to data does not match what we would expect given the active leg, then something has
                    // gone wrong with the flight plan's state and we will just bail.
                    return undefined;
                }
                return segment.legs.slice(0, plan.directToData.segmentLegIndex + WTLineFmsUtils.DTO_LEG_OFFSET + 1);
            }
            else {
                // Active leg is not part of a direct-to. In this case we return every leg in the active segment prior to and
                // including the active leg.
                return segment.legs.slice(0, plan.activeLateralLeg - segment.offset + 1);
            }
        }
        /**
         * Displaces a sequence of flight plan legs contained in a now-removed segment ending with the active leg into a new
         * flight plan segment. If the displaced active leg was a direct-to leg, then a new direct-to will be created to the
         * displaced target leg. Otherwise, the active leg is set to the displaced active leg.
         * @param plan The flight plan into which to displace the legs.
         * @param segmentIndex The index of the flight plan segment into which to displace the legs.
         * @param activeLegArray The sequence of flight plan legs to displace. The sequence should contain all of the legs
         * contained in the former active segment up to and including the active leg.
         * @param insertAtEnd Whether to insert the displaced legs at the end of the segment instead of the beginning.
         */
        displaceActiveLegsIntoSegment(plan, segmentIndex, activeLegArray, insertAtEnd) {
            WTLineFmsUtils.removeDisplacedActiveLegs(plan);
            const segment = plan.getSegment(segmentIndex);
            const insertAtIndex = insertAtEnd ? segment.legs.length : 0;
            if (insertAtEnd) {
                plan.addLeg(segmentIndex, msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }), insertAtIndex, exports.WT21LegDefinitionFlags.DisplacedActiveLeg);
            }
            else {
                const segmentFirstLeg = segment.legs[0];
                // We don't want to insert duplicate discontinuities if there is already one at the start of the segment
                const discontinuityAlreadyPresent = segmentFirstLeg && WTLineFmsUtils.isDiscontinuityLeg(segmentFirstLeg.leg.type);
                if (!discontinuityAlreadyPresent) {
                    plan.addLeg(segmentIndex, msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }), insertAtIndex, exports.WT21LegDefinitionFlags.DisplacedActiveLeg);
                }
            }
            // The active leg is guaranteed to be the last leg in the array.
            const activeLeg = activeLegArray[activeLegArray.length - 1];
            const isActiveLegDto = msfsSdk.BitFlags.isAll(activeLeg.flags, msfsSdk.LegDefinitionFlags.DirectTo);
            const dtoTargetLegIndex = isActiveLegDto ? activeLegArray.length - 1 - WTLineFmsUtils.DTO_LEG_OFFSET : undefined;
            const dtoTargetLeg = dtoTargetLegIndex !== undefined ? activeLegArray[dtoTargetLegIndex] : undefined;
            let displacedDtoTargetLegIndex = undefined;
            // Add all displaced legs to the segment, skipping any active direct-to legs.
            for (let i = dtoTargetLegIndex !== null && dtoTargetLegIndex !== void 0 ? dtoTargetLegIndex : activeLegArray.length - 1; i >= 0; i--) {
                const leg = activeLegArray[i];
                const newLeg = msfsSdk.FlightPlan.createLeg(leg.leg);
                // Displaced legs aren't a part of a procedure anymore, so we clear the fix type flags
                newLeg.fixTypeFlags = 0;
                plan.addLeg(segmentIndex, newLeg, insertAtIndex, exports.WT21LegDefinitionFlags.DisplacedActiveLeg);
                // Preserve altitude and speed restrictions on the active leg or direct-to target leg only.
                if (leg === activeLeg || leg === dtoTargetLeg) {
                    plan.setLegVerticalData(segmentIndex, insertAtIndex, leg.verticalData);
                }
                // Check if we are displacing an inactive direct-to leg. If so, mark the index of the corresponding displaced
                // direct-to target leg so we can deal with it below.
                if (displacedDtoTargetLegIndex === undefined && msfsSdk.BitFlags.isAll(leg.flags, msfsSdk.LegDefinitionFlags.DirectTo)) {
                    displacedDtoTargetLegIndex = i - WTLineFmsUtils.DTO_LEG_OFFSET + insertAtIndex;
                }
            }
            // If we displaced an inactive direct-to sequence, then we need to update the plan's direct-to data to match the
            // indexes of the now displaced direct-to target leg.
            if (displacedDtoTargetLegIndex !== undefined) {
                plan.setDirectToData(segmentIndex, displacedDtoTargetLegIndex);
            }
            if (dtoTargetLegIndex !== undefined) {
                const course = activeLeg.leg.type === msfsSdk.LegType.CF ? activeLeg.leg.course : undefined;
                this.createDirectTo(segmentIndex, dtoTargetLegIndex + insertAtIndex, undefined, course, undefined);
            }
            else {
                const newActiveLegIndex = segment.offset + insertAtIndex + activeLegArray.length - 1;
                plan.setCalculatingLeg(newActiveLegIndex);
                plan.setLateralLeg(newActiveLegIndex);
            }
        }
        /**
         * Method to add or replace a departure procedure in the flight plan.
         * @param facility is the facility that contains the procedure to add.
         * @param departureIndex is the index of the departure
         * @param departureRunwayIndex is the index of the runway transition
         * @param enrouteTransitionIndex is the index of the enroute transition
         * @param oneWayRunway is the one way runway to set as the origin leg.
         * @param planIndex is the index of the plan to target the edit to
         * @deprecated Please use `loadDeparture()` instead.
         */
        insertDeparture(facility, departureIndex, departureRunwayIndex, enrouteTransitionIndex, oneWayRunway, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            var _a, _b;
            const plan = this.getPlanToEdit(planIndex);
            plan.setDeparture(facility.icaoStruct, departureIndex, enrouteTransitionIndex, departureRunwayIndex);
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { departureIdent: facility.departures[departureIndex].name, departureEnrouteTransitionIdent: (_b = (_a = facility.departures[departureIndex].enRouteTransitions[enrouteTransitionIndex]) === null || _a === void 0 ? void 0 : _a.name) !== null && _b !== void 0 ? _b : null }));
            const segmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Departure);
            // Grabbing the active legs (if there are any) in the existing departure semgent,
            // so that we can put them somewhere after clearing the segment.
            const activeLegArray = !Simplane.getIsGrounded() && plan.activeLateralLeg > 0 ? this.getSegmentActiveLegsToDisplace(plan, segmentIndex) : undefined;
            this.planClearSegment(plan.planIndex, segmentIndex, msfsSdk.FlightPlanSegmentType.Departure);
            const insertProcedureObject = this.buildDepartureLegs(facility, departureIndex, enrouteTransitionIndex, departureRunwayIndex, oneWayRunway, false);
            if (plan.originAirport !== facility.icao) {
                plan.setOriginAirport(facility.icaoStruct);
            }
            plan.setOriginRunway(oneWayRunway);
            const _arr_1 = insertProcedureObject.procedureLegs;
            for (let _i_1 = 0; _i_1 < _arr_1.length; ++_i_1) {
                const procedureLeg = _arr_1[_i_1];
                this.planAddLeg(plan.planIndex, segmentIndex, procedureLeg, undefined, exports.WT21LegDefinitionFlags.ProcedureLeg);
            }
            const nextLeg = plan.getNextLeg(segmentIndex, Infinity);
            const depSegment = plan.getSegment(segmentIndex);
            const lastDepLeg = depSegment.legs[depSegment.legs.length - 1];
            if (nextLeg && lastDepLeg && this.isDuplicateLeg(lastDepLeg.leg, nextLeg.leg)) {
                this.planRemoveDuplicateLeg(plan.planIndex, lastDepLeg, nextLeg);
            }
            this.generateSegmentVerticalData(plan, segmentIndex);
            if (activeLegArray) {
                this.displaceActiveLegsIntoSegment(plan, segmentIndex, activeLegArray, false);
            }
            plan.calculate(0);
        }
        /**
         * Loads a departure procedure into a flight plan.
         * @param facility The procedure's parent airport facility.
         * @param departureIndex The index of the procedure in the parent airport facility's departure array.
         * @param runwayTransitionIndex The index of the procedure's runway transition, or `-1` if the procedure does not
         * include a runway transition.
         * @param enrouteTransitionIndex The index of the procedure's enroute transition, or `-1` if the procedure does not
         * include an enroute transition.
         * @param oneWayRunway The runway associated with the procedure, or `undefined` if there is no associated runway.
         * @param planIndex The index of the plan to target the edit to.
         * @returns A Promise which fulfills with whether the specified departure procedure was successfully loaded.
         */
        async loadDeparture(facility, departureIndex, runwayTransitionIndex, enrouteTransitionIndex, oneWayRunway, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            var _a, _b, _c;
            var _d;
            (_a = (_d = this.loadDepartureOpIds)[planIndex]) !== null && _a !== void 0 ? _a : (_d[planIndex] = 0);
            const opId = ++this.loadDepartureOpIds[planIndex];
            const insertProcedureObject = await this.buildDepartureLegs(facility, departureIndex, enrouteTransitionIndex, runwayTransitionIndex, oneWayRunway, true);
            if (opId !== this.loadDepartureOpIds[planIndex]) {
                return false;
            }
            const plan = this.getPlanToEdit(planIndex);
            plan.setDeparture(facility.icaoStruct, departureIndex, enrouteTransitionIndex, runwayTransitionIndex);
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { departureIdent: facility.departures[departureIndex].name, departureEnrouteTransitionIdent: (_c = (_b = facility.departures[departureIndex].enRouteTransitions[enrouteTransitionIndex]) === null || _b === void 0 ? void 0 : _b.name) !== null && _c !== void 0 ? _c : null }));
            const segmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Departure);
            // Grabbing the active legs (if there are any) in the existing departure semgent,
            // so that we can put them somewhere after clearing the segment.
            const activeLegArray = !Simplane.getIsGrounded() && plan.activeLateralLeg > 0 ? this.getSegmentActiveLegsToDisplace(plan, segmentIndex) : undefined;
            this.planClearSegment(plan.planIndex, segmentIndex, msfsSdk.FlightPlanSegmentType.Departure);
            if (!plan.originAirportIcao || !msfsSdk.ICAO.valueEquals(plan.originAirportIcao, facility.icaoStruct)) {
                plan.setOriginAirport(facility.icaoStruct);
            }
            plan.setOriginRunway(oneWayRunway);
            const _arr_2 = insertProcedureObject.procedureLegs;
            for (let _i_2 = 0; _i_2 < _arr_2.length; ++_i_2) {
                const procedureLeg = _arr_2[_i_2];
                this.planAddLeg(plan.planIndex, segmentIndex, procedureLeg, undefined, exports.WT21LegDefinitionFlags.ProcedureLeg);
            }
            const nextLeg = plan.getNextLeg(segmentIndex, Infinity);
            const depSegment = plan.getSegment(segmentIndex);
            const lastDepLeg = depSegment.legs[depSegment.legs.length - 1];
            if (nextLeg && lastDepLeg && this.isDuplicateLeg(lastDepLeg.leg, nextLeg.leg)) {
                this.planRemoveDuplicateLeg(plan.planIndex, lastDepLeg, nextLeg);
            }
            this.generateSegmentVerticalData(plan, segmentIndex);
            if (activeLegArray) {
                this.displaceActiveLegsIntoSegment(plan, segmentIndex, activeLegArray, false);
            }
            await plan.calculate(0);
            return true;
        }
        // eslint-disable-next-line jsdoc/require-jsdoc
        buildDepartureLegs(facility, procedureIndex, enrouteTransitionIndex, runwayTransitionIndex, departureRunway, performLegRemap) {
            var _a;
            const departure = facility.departures[procedureIndex];
            const enRouteTransition = departure.enRouteTransitions[enrouteTransitionIndex];
            const runwayTransition = departure.runwayTransitions[runwayTransitionIndex];
            const insertProcedureObject = { procedureLegs: [] };
            if (runwayTransition !== undefined && runwayTransition.legs.length > 0) {
                const _arr_3 = runwayTransition.legs;
                for (let _i_3 = 0; _i_3 < _arr_3.length; ++_i_3) {
                    const leg = _arr_3[_i_3];
                    insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(leg)));
                    if (this.shouldDiscontinuityFollowLeg(leg.type)) {
                        insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }));
                    }
                }
            }
            // If the procedure did not start with a runway leg, we must insert an origin leg at the start of the procedure legs.
            if (((_a = insertProcedureObject.procedureLegs[0]) === null || _a === void 0 ? void 0 : _a.fixIcaoStruct.type) !== msfsSdk.IcaoType.Runway) {
                if (departureRunway) {
                    insertProcedureObject.procedureLegs.unshift(WTLineFmsUtils.buildRunwayLeg(facility, departureRunway, true));
                }
                else {
                    insertProcedureObject.procedureLegs.unshift(msfsSdk.FlightPlan.createLeg({
                        lat: facility.lat,
                        lon: facility.lon,
                        type: msfsSdk.LegType.IF,
                        fixIcaoStruct: facility.icaoStruct,
                    }));
                }
            }
            for (let i = 0; i < departure.commonLegs.length; i++) {
                const leg = msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(departure.commonLegs[i]));
                if (i == 0 && insertProcedureObject.procedureLegs.length > 0 &&
                    this.isDuplicateIFLeg(insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1], leg)) {
                    insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1] =
                        this.mergeDuplicateLegData(insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1], leg);
                    continue;
                }
                insertProcedureObject.procedureLegs.push(leg);
                if (this.shouldDiscontinuityFollowLeg(leg.type)) {
                    insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }));
                }
            }
            if (enRouteTransition) {
                for (let i = 0; i < enRouteTransition.legs.length; i++) {
                    const leg = msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(enRouteTransition.legs[i]));
                    if (i == 0 && insertProcedureObject.procedureLegs.length > 0 &&
                        this.isDuplicateIFLeg(insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1], leg)) {
                        insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1] =
                            this.mergeDuplicateLegData(insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1], leg);
                        continue;
                    }
                    insertProcedureObject.procedureLegs.push(enRouteTransition.legs[i]);
                    if (this.shouldDiscontinuityFollowLeg(enRouteTransition.legs[i].type)) {
                        insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }));
                    }
                }
            }
            if (performLegRemap) {
                return this.remapProcedureLegs(insertProcedureObject);
            }
            else {
                return insertProcedureObject;
            }
        }
        /**
         * Method to add or replace an arrival procedure in the flight plan.
         * @param facility is the facility that contains the procedure to add.
         * @param arrivalIndex is the index of the arrival procedure.
         * @param arrivalRunwayTransitionIndex is the index of the arrival runway transition.
         * @param enrouteTransitionIndex is the index of the enroute transition.
         * @param oneWayRunway is the one way runway to set as the destination leg.
         * @param planIndex is the index of the plan to target the edit to
         * @deprecated Please use `loadArrival()` instead.
         */
        insertArrival(facility, arrivalIndex, arrivalRunwayTransitionIndex, enrouteTransitionIndex, oneWayRunway, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            var _a, _b, _c, _d;
            const plan = this.getPlanToEdit(planIndex);
            const activeSegment = WTLineFmsUtils.getActiveSegment(plan);
            if (plan.procedureDetails.approachIndex < 0) {
                if (plan.destinationAirport !== facility.icao) {
                    plan.setDestinationAirport(facility.icaoStruct);
                }
                plan.setDestinationRunway(oneWayRunway);
            }
            let arrivalSegment = plan.getSegment(this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Arrival));
            const activeLegArray = this.getSegmentActiveLegsToDisplace(plan, arrivalSegment.segmentIndex);
            let arrivalActiveLegIcao;
            if (arrivalIndex > -1 && arrivalIndex === plan.procedureDetails.arrivalIndex && activeSegment !== undefined && activeLegArray !== undefined) {
                arrivalActiveLegIcao = (_b = (_a = plan.tryGetLeg(plan.activeLateralLeg)) === null || _a === void 0 ? void 0 : _a.leg) === null || _b === void 0 ? void 0 : _b.fixIcao;
            }
            plan.setArrival(facility.icaoStruct, arrivalIndex, enrouteTransitionIndex, arrivalRunwayTransitionIndex);
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { arrivalIdent: facility.arrivals[arrivalIndex].name, arrivalEnrouteTransitionIdent: (_d = (_c = facility.arrivals[arrivalIndex].enRouteTransitions[enrouteTransitionIndex]) === null || _c === void 0 ? void 0 : _c.name) !== null && _d !== void 0 ? _d : null }));
            if (arrivalSegment.legs.length > 0) {
                arrivalSegment = this.planClearSegment(plan.planIndex, arrivalSegment.segmentIndex, msfsSdk.FlightPlanSegmentType.Arrival);
            }
            const insertProcedureObject = this.buildArrivalLegs(facility, arrivalIndex, enrouteTransitionIndex, arrivalRunwayTransitionIndex, false);
            let directTargetLeg;
            let handleDirectToDestination = false;
            const directToState = this.getDirectToState(planIndex);
            if (directToState === exports.DirectToState.TOEXISTING) {
                directTargetLeg = this.getDirectToLeg(planIndex);
                if ((directTargetLeg === null || directTargetLeg === void 0 ? void 0 : directTargetLeg.fixIcao) === plan.destinationAirport &&
                    (directTargetLeg === null || directTargetLeg === void 0 ? void 0 : directTargetLeg.fixIcao) === insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1].fixIcao) {
                    handleDirectToDestination = true;
                }
            }
            if (!handleDirectToDestination) {
                this.tryMoveDestinationLeg(plan);
            }
            const _arr_4 = insertProcedureObject.procedureLegs;
            for (let _i_4 = 0; _i_4 < _arr_4.length; ++_i_4) {
                const procedureLeg = _arr_4[_i_4];
                this.planAddLeg(plan.planIndex, arrivalSegment.segmentIndex, procedureLeg, undefined, exports.WT21LegDefinitionFlags.ProcedureLeg);
            }
            const prevLeg = plan.getPrevLeg(arrivalSegment.segmentIndex, 0);
            const firstArrLeg = arrivalSegment.legs[0];
            let deduplicatedEnrouteLeg = null;
            if (prevLeg && firstArrLeg && this.isDuplicateLeg(prevLeg.leg, firstArrLeg.leg)) {
                deduplicatedEnrouteLeg = this.planRemoveDuplicateLeg(plan.planIndex, prevLeg, firstArrLeg);
            }
            const nextLeg = plan.getNextLeg(arrivalSegment.segmentIndex, Infinity);
            const lastArrLeg = arrivalSegment.legs[arrivalSegment.legs.length - 1];
            // this can remove flightplan segments, so
            if (nextLeg && lastArrLeg && this.isDuplicateLeg(lastArrLeg.leg, nextLeg.leg)) {
                this.planRemoveDuplicateLeg(plan.planIndex, lastArrLeg, nextLeg);
            }
            if (plan.tryGetSegment(arrivalSegment.segmentIndex) !== arrivalSegment) {
                console.error('Arrival segment got deleted in WT21Fms.insertArrival?!');
                return;
            }
            if (handleDirectToDestination) {
                this.moveDirectToDestinationLeg(plan, msfsSdk.FlightPlanSegmentType.Arrival, arrivalSegment.segmentIndex);
                this.activateLeg(arrivalSegment.segmentIndex, arrivalSegment.legs.length - 1);
            }
            // If we didn't remove a duplicate, insert a discontinuity at the start of the arrival
            if (!deduplicatedEnrouteLeg && (!prevLeg || !WTLineFmsUtils.isVectorsLeg(prevLeg.leg.type))) {
                this.tryInsertDiscontinuity(plan, arrivalSegment.segmentIndex);
            }
            this.generateSegmentVerticalData(plan, arrivalSegment.segmentIndex);
            const matchingActiveProcedureLegIndex = WTLineFmsUtils.findIcaoInSegment(arrivalSegment, arrivalActiveLegIcao);
            if (activeLegArray && matchingActiveProcedureLegIndex === undefined) {
                this.displaceActiveLegsIntoSegment(plan, arrivalSegment.segmentIndex, activeLegArray, false);
            }
            else if (matchingActiveProcedureLegIndex !== undefined) {
                plan.setLateralLeg(arrivalSegment.offset + matchingActiveProcedureLegIndex);
            }
            this.cleanupLegsAfterApproach(plan);
            this.tryConnectProcedures(plan);
            plan.calculate(0);
        }
        /**
         * Loads an arrival procedure into the primary flight plan.
         * @param facility The procedure's parent airport facility.
         * @param arrivalIndex The index of the procedure in the parent airport facility's arrival array.
         * @param runwayTransitionIndex The index of the procedure's runway transition, or `-1` if the procedure does not
         * include a runway transition.
         * @param enrouteTransitionIndex The index of the procedure's enroute transition, or `-1` if the procedure does not
         * include an enroute transition.
         * @param oneWayRunway The runway associated with the procedure, or `undefined` if there is no associated runway.
         * @param planIndex The index of the plan to target the edit to.
         * @returns A Promise which fulfills with whether the specified arrival procedure was successfully loaded.
         */
        async loadArrival(facility, arrivalIndex, runwayTransitionIndex, enrouteTransitionIndex, oneWayRunway, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            var _a, _b, _c, _d, _e;
            var _f;
            (_a = (_f = this.loadArrivalOpIds)[planIndex]) !== null && _a !== void 0 ? _a : (_f[planIndex] = 0);
            const opId = ++this.loadArrivalOpIds[planIndex];
            const insertProcedureObject = await this.buildArrivalLegs(facility, arrivalIndex, enrouteTransitionIndex, runwayTransitionIndex, true);
            if (opId !== this.loadArrivalOpIds[planIndex]) {
                return false;
            }
            const plan = this.getPlanToEdit(planIndex);
            const activeSegment = WTLineFmsUtils.getActiveSegment(plan);
            if (plan.procedureDetails.approachIndex < 0) {
                if (!plan.destinationAirportIcao || !msfsSdk.ICAO.valueEquals(plan.destinationAirportIcao, facility.icaoStruct)) {
                    plan.setDestinationAirport(facility.icaoStruct);
                }
                plan.setDestinationRunway(oneWayRunway);
            }
            let arrivalSegment = plan.getSegment(this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Arrival));
            const activeLegArray = this.getSegmentActiveLegsToDisplace(plan, arrivalSegment.segmentIndex);
            let arrivalActiveLegIcao;
            if (arrivalIndex > -1 && arrivalIndex === plan.procedureDetails.arrivalIndex && activeSegment !== undefined && activeLegArray !== undefined) {
                arrivalActiveLegIcao = (_c = (_b = plan.tryGetLeg(plan.activeLateralLeg)) === null || _b === void 0 ? void 0 : _b.leg) === null || _c === void 0 ? void 0 : _c.fixIcao;
            }
            plan.setArrival(facility.icaoStruct, arrivalIndex, enrouteTransitionIndex, runwayTransitionIndex);
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { arrivalIdent: facility.arrivals[arrivalIndex].name, arrivalEnrouteTransitionIdent: (_e = (_d = facility.arrivals[arrivalIndex].enRouteTransitions[enrouteTransitionIndex]) === null || _d === void 0 ? void 0 : _d.name) !== null && _e !== void 0 ? _e : null }));
            if (arrivalSegment.legs.length > 0) {
                arrivalSegment = this.planClearSegment(plan.planIndex, arrivalSegment.segmentIndex, msfsSdk.FlightPlanSegmentType.Arrival);
            }
            let directTargetLeg;
            let handleDirectToDestination = false;
            const directToState = this.getDirectToState(planIndex);
            if (directToState === exports.DirectToState.TOEXISTING) {
                directTargetLeg = this.getDirectToLeg(planIndex);
                if (directTargetLeg
                    && plan.destinationAirportIcao
                    && msfsSdk.ICAO.valueEquals(directTargetLeg.fixIcaoStruct, plan.destinationAirportIcao)
                    && msfsSdk.ICAO.valueEquals(directTargetLeg.fixIcaoStruct, insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1].fixIcaoStruct)) {
                    handleDirectToDestination = true;
                }
            }
            if (!handleDirectToDestination) {
                this.tryMoveDestinationLeg(plan);
            }
            const _arr_5 = insertProcedureObject.procedureLegs;
            for (let _i_5 = 0; _i_5 < _arr_5.length; ++_i_5) {
                const procedureLeg = _arr_5[_i_5];
                this.planAddLeg(plan.planIndex, arrivalSegment.segmentIndex, procedureLeg, undefined, exports.WT21LegDefinitionFlags.ProcedureLeg);
            }
            const prevLeg = plan.getPrevLeg(arrivalSegment.segmentIndex, 0);
            const firstArrLeg = arrivalSegment.legs[0];
            let deduplicatedEnrouteLeg = null;
            if (prevLeg && firstArrLeg && this.isDuplicateLeg(prevLeg.leg, firstArrLeg.leg)) {
                deduplicatedEnrouteLeg = this.planRemoveDuplicateLeg(plan.planIndex, prevLeg, firstArrLeg);
            }
            const nextLeg = plan.getNextLeg(arrivalSegment.segmentIndex, Infinity);
            const lastArrLeg = arrivalSegment.legs[arrivalSegment.legs.length - 1];
            // this can remove flightplan segments, so
            if (nextLeg && lastArrLeg && this.isDuplicateLeg(lastArrLeg.leg, nextLeg.leg)) {
                this.planRemoveDuplicateLeg(plan.planIndex, lastArrLeg, nextLeg);
            }
            if (plan.tryGetSegment(arrivalSegment.segmentIndex) !== arrivalSegment) {
                console.error('Arrival segment got deleted in WT21Fms.insertArrival?!');
                return false;
            }
            if (handleDirectToDestination) {
                this.moveDirectToDestinationLeg(plan, msfsSdk.FlightPlanSegmentType.Arrival, arrivalSegment.segmentIndex);
                this.activateLeg(arrivalSegment.segmentIndex, arrivalSegment.legs.length - 1);
            }
            // If we didn't remove a duplicate, insert a discontinuity at the start of the arrival
            if (!deduplicatedEnrouteLeg && (!prevLeg || !msfsSdk.FlightPlanUtils.isManualDiscontinuityLeg(prevLeg.leg.type))) {
                this.tryInsertDiscontinuity(plan, arrivalSegment.segmentIndex);
            }
            this.generateSegmentVerticalData(plan, arrivalSegment.segmentIndex);
            const matchingActiveProcedureLegIndex = WTLineFmsUtils.findIcaoInSegment(arrivalSegment, arrivalActiveLegIcao);
            if (activeLegArray && matchingActiveProcedureLegIndex === undefined) {
                this.displaceActiveLegsIntoSegment(plan, arrivalSegment.segmentIndex, activeLegArray, false);
            }
            else if (matchingActiveProcedureLegIndex !== undefined) {
                plan.setLateralLeg(arrivalSegment.offset + matchingActiveProcedureLegIndex);
            }
            this.cleanupLegsAfterApproach(plan);
            this.tryConnectProcedures(plan);
            await plan.calculate(0);
            return true;
        }
        /**
         * Tries to add a discontinuity when needed at the start of a procedure.
         * @param plan The Flight Plan
         * @param segmentIndex The procedure segment index.
         */
        tryInsertDiscontinuity(plan, segmentIndex) {
            const segment = plan.getSegment(segmentIndex);
            if (segment.legs.length > 0) {
                switch (segment.segmentType) {
                    case msfsSdk.FlightPlanSegmentType.Arrival:
                    case msfsSdk.FlightPlanSegmentType.Approach:
                        this.insertDiscontinuity(plan, segmentIndex, 0);
                }
            }
        }
        /**
         * Method to connect an arrival and approach when the approach begins at a leg that exists in the arrival.
         * @param plan The Lateral Flight Plan.
         */
        tryConnectProcedures(plan) {
            if (plan.procedureDetails.approachIndex > -1 && plan.procedureDetails.arrivalIndex > -1) {
                // find the first leg in the approach
                let firstApproachLeg;
                let firstApproachSegmentLegIndex;
                let matchedArrivalLegSegmentLegIndex;
                const approachSegmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Approach, false);
                const arrivalSegmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Arrival, false);
                if (approachSegmentIndex > -1 && arrivalSegmentIndex > -1) {
                    const approachSegment = plan.getSegment(approachSegmentIndex);
                    const arrivalSegment = plan.getSegment(arrivalSegmentIndex);
                    for (let l = 0; l < approachSegment.legs.length; l++) {
                        const approachLeg = approachSegment.legs[l];
                        if (approachLeg.leg.type !== msfsSdk.LegType.Discontinuity && approachLeg.leg.type !== msfsSdk.LegType.ThruDiscontinuity) {
                            firstApproachLeg = approachLeg;
                            firstApproachSegmentLegIndex = l;
                            break;
                        }
                    }
                    for (let i = arrivalSegment.legs.length - 1; i > 0; i--) {
                        const arrivalLeg = arrivalSegment.legs[i];
                        if ((arrivalLeg === null || arrivalLeg === void 0 ? void 0 : arrivalLeg.name) && (firstApproachLeg === null || firstApproachLeg === void 0 ? void 0 : firstApproachLeg.name) && arrivalLeg.name === firstApproachLeg.name) {
                            matchedArrivalLegSegmentLegIndex = i;
                            break;
                        }
                    }
                    if (firstApproachSegmentLegIndex !== undefined && matchedArrivalLegSegmentLegIndex !== undefined) {
                        while (arrivalSegment.legs.length > matchedArrivalLegSegmentLegIndex) {
                            plan.removeLeg(arrivalSegmentIndex, matchedArrivalLegSegmentLegIndex);
                        }
                        for (let j = 0; j < firstApproachSegmentLegIndex; j++) {
                            plan.removeLeg(approachSegmentIndex, j);
                        }
                    }
                }
            }
        }
        // eslint-disable-next-line jsdoc/require-jsdoc
        buildArrivalLegs(facility, procedureIndex, enrouteTransitionIndex, runwayTransitionIndex, performLegRemap) {
            const arrival = facility.arrivals[procedureIndex];
            const enRouteTransition = arrival.enRouteTransitions[enrouteTransitionIndex];
            const runwayTransition = arrival.runwayTransitions[runwayTransitionIndex];
            const insertProcedureObject = { procedureLegs: [] };
            if (enRouteTransition !== undefined && enRouteTransition.legs.length > 0) {
                enRouteTransition.legs.forEach((leg) => {
                    insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(leg)));
                    if (this.shouldDiscontinuityFollowLeg(leg.type)) {
                        insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }));
                    }
                });
            }
            for (let i = 0; i < arrival.commonLegs.length; i++) {
                const leg = msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(arrival.commonLegs[i]));
                if (i == 0 && insertProcedureObject.procedureLegs.length > 0 &&
                    this.isDuplicateIFLeg(insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1], leg)) {
                    insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1] =
                        this.mergeDuplicateLegData(insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1], leg);
                    continue;
                }
                insertProcedureObject.procedureLegs.push(leg);
                if (this.shouldDiscontinuityFollowLeg(leg.type)) {
                    insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }));
                }
            }
            if (runwayTransition) {
                for (let i = 0; i < runwayTransition.legs.length; i++) {
                    const leg = msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(runwayTransition.legs[i]));
                    if (i == 0 && insertProcedureObject.procedureLegs.length > 0 &&
                        this.isDuplicateIFLeg(insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1], leg)) {
                        insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1] =
                            this.mergeDuplicateLegData(insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1], leg);
                        continue;
                    }
                    insertProcedureObject.procedureLegs.push(leg);
                    if (this.shouldDiscontinuityFollowLeg(leg.type)) {
                        insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }));
                    }
                }
            }
            this.tryInsertIFLeg(insertProcedureObject);
            if (performLegRemap) {
                return this.remapProcedureLegs(insertProcedureObject);
            }
            else {
                return insertProcedureObject;
            }
        }
        /**
         * Method to move a direct to destination to a specified target segment.
         * @param plan is the primary flight plan.
         * @param targetSegmentType is the target segment type.
         * @param arrivalSegmentIndex is the arrival segment index
         * @returns whether a direct to destination was moved.
         */
        moveDirectToDestinationLeg(plan, targetSegmentType, arrivalSegmentIndex) {
            const directTargetSegmentIndex = targetSegmentType === msfsSdk.FlightPlanSegmentType.Arrival ? arrivalSegmentIndex : this.findLastEnrouteSegmentIndex(plan);
            if (directTargetSegmentIndex !== undefined && directTargetSegmentIndex > 0 && plan.getLeg(plan.activeLateralLeg).leg.fixIcao === plan.destinationAirport) {
                const destinationLeg = Object.assign({}, plan.getSegment(plan.directToData.segmentIndex).legs[plan.directToData.segmentLegIndex].leg);
                const directTargetLeg = Object.assign({}, plan.getLeg(plan.activeLateralLeg).leg);
                const directOriginLeg = Object.assign({}, plan.getLeg(plan.activeLateralLeg - 1).leg);
                const discoLeg = Object.assign({}, plan.getLeg(plan.activeLateralLeg - 2).leg);
                const newDirectLegIndex = plan.getSegment(directTargetSegmentIndex).legs.length;
                plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex);
                plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex);
                plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex);
                plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex);
                plan.setDirectToData(directTargetSegmentIndex, newDirectLegIndex);
                WTLineFmsUtils.removeFixTypeFlags([destinationLeg, directTargetLeg, directOriginLeg, discoLeg]);
                plan.addLeg(directTargetSegmentIndex, destinationLeg);
                plan.addLeg(directTargetSegmentIndex, discoLeg, undefined, exports.WT21LegDefinitionFlags.DirectTo);
                plan.addLeg(directTargetSegmentIndex, directOriginLeg, undefined, exports.WT21LegDefinitionFlags.DirectTo);
                const newActiveLeg = plan.addLeg(directTargetSegmentIndex, directTargetLeg, undefined, exports.WT21LegDefinitionFlags.DirectTo | exports.WT21LegDefinitionFlags.DirectToTarget);
                const newActiveLegIndex = plan.getLegIndexFromLeg(newActiveLeg);
                plan.setCalculatingLeg(newActiveLegIndex);
                plan.setLateralLeg(newActiveLegIndex);
                plan.planIndex !== WTLineFmsUtils.PRIMARY_ACT_PLAN_INDEX && plan.calculate(newActiveLegIndex);
                return true;
            }
            return false;
        }
        /**
         * Checks if the last leg in the last enroute segment is the destination airport and, if so, moves it into the approach segment.
         * @param plan The lateral flight plan.
         */
        tryMoveDestinationLeg(plan) {
            const lastEnrouteSegmentIndex = this.findLastEnrouteSegmentIndex(plan);
            const lastEnrouteSegment = plan.getSegment(lastEnrouteSegmentIndex);
            if (lastEnrouteSegment !== undefined && lastEnrouteSegment.legs.length > 0 &&
                lastEnrouteSegment.legs[lastEnrouteSegment.legs.length - 1].leg.fixIcao === plan.destinationAirport) {
                const approachSegmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Approach, true);
                const approachSegment = plan.getSegment(approachSegmentIndex);
                if (approachSegment.legs.length < 1) {
                    const destinationLeg = Object.assign({}, lastEnrouteSegment.legs[lastEnrouteSegment.legs.length - 1].leg);
                    plan.removeLeg(lastEnrouteSegmentIndex);
                    plan.addLeg(approachSegmentIndex, destinationLeg);
                }
            }
        }
        /**
         * Method to find the last enroute segment of the supplied flight plan.
         * @param plan is the flight plan to find the last enroute segment in.
         * @returns a segment index.
         */
        findLastEnrouteSegmentIndex(plan) {
            let enrouteSegmentFound = 0;
            for (let i = 1; i < plan.segmentCount; i++) {
                const segment = plan.getSegment(i);
                if (segment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute) {
                    enrouteSegmentFound = i;
                }
            }
            return enrouteSegmentFound;
        }
        /**
         * Method to check whether an approach can load, or only activate.
         * @returns true if the approach can be loaded and not activated, otherwise the approach can only be immediatly activated.
         */
        canApproachLoad() {
            const plan = this.getFlightPlan();
            if (plan.length > 0) {
                const activeSegment = plan.getSegment(plan.getSegmentIndex(plan.activeLateralLeg));
                if (activeSegment.segmentType !== msfsSdk.FlightPlanSegmentType.Approach && plan.length > 1) {
                    return true;
                }
            }
            return false;
        }
        /**
         * Method to add or replace an approach procedure in the flight plan.
         * @param facility is the facility that contains the procedure to add.
         * @param approachIndex is the index of the approach procedure.
         * @param approachTransitionIndex is the index of the approach transition.
         * @param visualRunwayNumber is the visual runway number, if any.
         * @param visualRunwayDesignator is the visual runway designator, if any.
         * @param transStartIndex is the starting leg index for the transition, if any.
         * @param skipCourseReversal Whether to skip the course reversal.
         * @param visualRunwayOffset The visual runway offset.
         * @param planIndex The plan index to target the edit to.
         * @returns A Promise which is fulfilled with whether the approach was inserted.
         */
        async insertApproach(facility, approachIndex, approachTransitionIndex, visualRunwayNumber, visualRunwayDesignator, transStartIndex, skipCourseReversal, visualRunwayOffset, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            var _a, _b, _c, _d, _e;
            var _f;
            (_a = (_f = this.insertApproachOpIds)[planIndex]) !== null && _a !== void 0 ? _a : (_f[planIndex] = 0);
            const opId = ++this.insertApproachOpIds[planIndex];
            const plan = this.getPlanToEdit(planIndex);
            let visualRunway;
            if (visualRunwayNumber !== undefined && visualRunwayDesignator !== undefined) {
                visualRunway = msfsSdk.RunwayUtils.matchOneWayRunway(facility, visualRunwayNumber, visualRunwayDesignator);
                if (!visualRunway) {
                    return false;
                }
            }
            const insertProcedureObject = await this.buildApproachLegs(facility, approachIndex, approachTransitionIndex, visualRunway, transStartIndex, skipCourseReversal, visualRunwayOffset);
            if (opId !== this.insertApproachOpIds[planIndex]) {
                return false;
            }
            if (plan.length > 0 && plan.procedureDetails.approachIndex < 0 && plan.destinationAirportIcao) {
                const lastLeg = plan.tryGetLeg(plan.length - 1);
                if (lastLeg) {
                    const lastLegSegment = plan.getSegmentFromLeg(lastLeg);
                    if (lastLegSegment
                        && lastLegSegment.segmentType !== msfsSdk.FlightPlanSegmentType.Departure
                        && msfsSdk.ICAO.valueEquals(lastLeg.leg.fixIcaoStruct, plan.destinationAirportIcao)) {
                        plan.removeLeg(plan.getSegmentIndex(plan.length - 1));
                    }
                }
            }
            if (visualRunway) {
                plan.setUserData('visual_approach', `${visualRunway.designation}`);
            }
            else if (plan.getUserData('visual_approach')) {
                plan.deleteUserData('visual_approach');
            }
            plan.setApproach(facility.icaoStruct, approachIndex, approachTransitionIndex);
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { approachIdent: visualRunway
                    ? `VISUAL ${msfsSdk.RunwayUtils.getRunwayNameString(visualRunway.direction, visualRunway.runwayDesignator)}`
                    : WTLineFmsUtils.getApproachNameAsString(facility, approachIndex, approachTransitionIndex, false, true), approachTransitionIdent: visualRunway
                    ? null
                    : (_c = (_b = facility.approaches[approachIndex].transitions[approachTransitionIndex]) === null || _b === void 0 ? void 0 : _b.name) !== null && _c !== void 0 ? _c : null }));
            const directToState = this.getDirectToState(WTLineFmsUtils.PRIMARY_MOD_PLAN_INDEX);
            let skipDestinationLegCheck = false;
            if (directToState === exports.DirectToState.TOEXISTING) {
                if (((_d = this.getDirectToLeg(planIndex)) === null || _d === void 0 ? void 0 : _d.fixIcao) === plan.destinationAirport) {
                    skipDestinationLegCheck = true;
                }
            }
            if (directToState === exports.DirectToState.TOEXISTING && plan.procedureDetails.arrivalIndex < 0 && !skipDestinationLegCheck) {
                this.moveDirectToDestinationLeg(plan, msfsSdk.FlightPlanSegmentType.Enroute);
            }
            if (!plan.destinationAirportIcao || !msfsSdk.ICAO.valueEquals(plan.destinationAirportIcao, facility.icaoStruct)) {
                plan.setDestinationAirport(facility.icaoStruct);
            }
            const segmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Approach);
            const activeLegArray = this.getSegmentActiveLegsToDisplace(plan, segmentIndex);
            let apprSegment = plan.getSegment(segmentIndex);
            if (apprSegment.legs.length > 0) {
                apprSegment = this.planClearSegment(plan.planIndex, segmentIndex, msfsSdk.FlightPlanSegmentType.Approach);
            }
            if (insertProcedureObject.runway) {
                plan.setDestinationRunway(insertProcedureObject.runway);
            }
            else {
                plan.setDestinationRunway(undefined);
            }
            let haveAddedMap = false;
            insertProcedureObject.procedureLegs.forEach((l) => {
                var _a;
                let isMissedLeg = false;
                if (visualRunway !== undefined) {
                    this.addVisualFacilityFromLeg(l, visualRunway.designation);
                    if (haveAddedMap) {
                        isMissedLeg = true;
                    }
                    if (l.fixTypeFlags & msfsSdk.FixTypeFlags.MAP) {
                        haveAddedMap = true;
                    }
                }
                let flags = (_a = l.legDefinitionFlags) !== null && _a !== void 0 ? _a : exports.WT21LegDefinitionFlags.None;
                flags |= exports.WT21LegDefinitionFlags.ProcedureLeg;
                if (isMissedLeg) {
                    flags |= exports.WT21LegDefinitionFlags.MissedApproach;
                }
                this.planAddLeg(plan.planIndex, segmentIndex, l, undefined, flags);
            });
            const prevLeg = plan.getPrevLeg(segmentIndex, 0);
            const firstAppLeg = apprSegment.legs[0];
            let deduplicatedArrivalLeg = null;
            if (prevLeg && firstAppLeg && this.isDuplicateLeg(prevLeg.leg, firstAppLeg.leg)) {
                deduplicatedArrivalLeg = this.planRemoveDuplicateLeg(plan.planIndex, prevLeg, firstAppLeg);
            }
            const approach = visualRunway ? undefined : facility.approaches[approachIndex];
            let approachType = msfsSdk.AdditionalApproachType.APPROACH_TYPE_VISUAL;
            let approachRnavTypeFlags = msfsSdk.RnavTypeFlags.None;
            let approachIsCircling = false;
            let approachReferenceFacility = null;
            if (approach) {
                approachType = approach.approachType;
                approachRnavTypeFlags = WTLineFmsUtils.getBestRnavType(approach.rnavTypeFlags);
                approachIsCircling = !approach.runway;
                if (WTLineFmsUtils.approachHasNavFrequency(approach)) {
                    approachReferenceFacility = (_e = await msfsSdk.ApproachUtils.getReferenceFacility(approach, this.facLoader)) !== null && _e !== void 0 ? _e : null;
                }
            }
            this.setApproachDetails(true, approachType, approachRnavTypeFlags, false, approachIsCircling, approachReferenceFacility);
            // If we didn't remove a duplicate, insert a discontinuity at the start of the approach
            if (!deduplicatedArrivalLeg && (!prevLeg || !msfsSdk.FlightPlanUtils.isManualDiscontinuityLeg(prevLeg.leg.type))) {
                this.tryInsertDiscontinuity(plan, segmentIndex);
            }
            this.generateSegmentVerticalData(plan, segmentIndex);
            if (activeLegArray) {
                this.displaceActiveLegsIntoSegment(plan, segmentIndex, activeLegArray, false);
            }
            this.cleanupLegsAfterApproach(plan);
            this.tryConnectProcedures(plan);
            plan.calculate(0);
            return true;
        }
        /**
         * Method to insert the approach legs.
         * @param facility The facility to build legs from.
         * @param approachIndex The approach procedure index to build legs from.
         * @param approachTransitionIndex The transition index to build legs from.
         * @param visualRunway If this is a visual approach, the visual approach one way runway object.
         * @param transStartIndex The starting leg index for the transition, if any.
         * @param skipCourseReversal Whether to skip the course reversal.
         * @param visualRunwayOffset The visual runway offset in NM.
         * @returns A Promise which is fulfilled with an `InsertProcedureObject` containing the flight plan legs to insert
         * into the flight plan.
         */
        async buildApproachLegs(facility, approachIndex, approachTransitionIndex, visualRunway, transStartIndex, skipCourseReversal, visualRunwayOffset) {
            var _a;
            const isVisual = !!visualRunway;
            const approach = isVisual ? WTLineFmsUtils.buildVisualApproach(this.facRepo, facility, visualRunway, visualRunwayOffset !== null && visualRunwayOffset !== void 0 ? visualRunwayOffset : 5) : facility.approaches[approachIndex];
            const transition = approach.transitions[approachTransitionIndex];
            const insertProcedureObject = { procedureLegs: [] };
            if (transition !== undefined && transition.legs.length > 0) {
                const startIndex = transStartIndex !== undefined ? transStartIndex : 0;
                for (let t = startIndex; t < transition.legs.length; t++) {
                    insertProcedureObject.procedureLegs.push(msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(transition.legs[t])));
                }
            }
            const lastTransitionLeg = insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1];
            const finalLegs = approach.finalLegs;
            // The transition is allowed to join to either the FACF (IF flag in MSFS) or FAF, and the FACF can be bypassed.
            let finalStartIndex = 0;
            if (lastTransitionLeg && WTLineFms.isXFLeg(lastTransitionLeg)) {
                for (let i = 0; i < finalLegs.length; i++) {
                    const finalLeg = finalLegs[i];
                    const isFafOrFacf = msfsSdk.BitFlags.isAny(finalLeg.fixTypeFlags, msfsSdk.FixTypeFlags.FAF | msfsSdk.FixTypeFlags.IF);
                    if (isFafOrFacf && WTLineFms.isXFLeg(finalLeg) && msfsSdk.ICAO.valueEquals(lastTransitionLeg.fixIcaoStruct, finalLeg.fixIcaoStruct)) {
                        finalStartIndex = i;
                    }
                    if (msfsSdk.BitFlags.isAny(finalLeg.fixTypeFlags, msfsSdk.FixTypeFlags.FAF)) {
                        break;
                    }
                }
            }
            for (let i = finalStartIndex; i < finalLegs.length; i++) {
                const leg = msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(finalLegs[i]));
                if (i === finalStartIndex && lastTransitionLeg && WTLineFms.isDuplicateXFLeg(lastTransitionLeg, leg)) {
                    // Merge legs, preferring the final approach constraints, but keep the transition constraints if there are none on the FAF/FACF
                    insertProcedureObject.procedureLegs[insertProcedureObject.procedureLegs.length - 1] = this.mergeDuplicateLegData(lastTransitionLeg, leg, true);
                    continue;
                }
                if (!isVisual && leg.fixIcao[0] === 'R') {
                    const approachRunway = msfsSdk.RunwayUtils.matchOneWayRunway(facility, approach.runwayNumber, approach.runwayDesignator);
                    if (approachRunway) {
                        insertProcedureObject.runway = approachRunway;
                        const runwayLeg = WTLineFmsUtils.buildRunwayLeg(facility, approachRunway, false);
                        insertProcedureObject.procedureLegs.push(runwayLeg);
                    }
                }
                else if (isVisual && i === finalLegs.length - 1) {
                    insertProcedureObject.runway = visualRunway;
                    insertProcedureObject.procedureLegs.push(leg);
                    if (approach.missedLegs.length > 0) {
                        insertProcedureObject.procedureLegs.push(approach.missedLegs[0]);
                    }
                }
                else {
                    insertProcedureObject.procedureLegs.push(leg);
                }
            }
            if (!isVisual) {
                this.tryInsertIFLeg(insertProcedureObject);
                this.tryReconcileIAFLeg(insertProcedureObject);
                this.manageFafAltitudeRestriction(insertProcedureObject);
                this.tryCleanupHold(insertProcedureObject);
                if (skipCourseReversal) {
                    this.tryRemoveCourseReversal(insertProcedureObject);
                }
                this.tryInsertMap(insertProcedureObject);
                if (!insertProcedureObject.runway && approach.runway) {
                    insertProcedureObject.runway = msfsSdk.RunwayUtils.matchOneWayRunway(facility, approach.runwayNumber, approach.runwayDesignator);
                }
                // Adds missed approach legs
                if (insertProcedureObject.procedureLegs.length > 0) {
                    const missedLegs = (_a = approach.missedLegs) !== null && _a !== void 0 ? _a : [];
                    if (missedLegs.length > 0) {
                        let maphIndex = -1;
                        for (let m = missedLegs.length - 1; m >= 0; m--) {
                            switch (missedLegs[m].type) {
                                case msfsSdk.LegType.HA:
                                case msfsSdk.LegType.HF:
                                case msfsSdk.LegType.HM:
                                    maphIndex = m - 1;
                                    break;
                            }
                        }
                        for (let n = 0; n < missedLegs.length; n++) {
                            const newLeg = msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(missedLegs[n]));
                            if (maphIndex >= 0 && n === maphIndex) {
                                newLeg.fixTypeFlags |= msfsSdk.FixTypeFlags.MAHP;
                            }
                            newLeg.legDefinitionFlags = exports.WT21LegDefinitionFlags.MissedApproach | exports.WT21LegDefinitionFlags.ProcedureLeg;
                            insertProcedureObject.procedureLegs.push(newLeg);
                        }
                    }
                }
            }
            return this.remapProcedureLegs(insertProcedureObject);
        }
        /**
         * Manages the altitude constraints in a segment when adding a procedure by creating a VerticalData object for each leg.
         * @param plan The Flight Plan.
         * @param segmentIndex The segment index for the inserted procedure.
         */
        generateSegmentVerticalData(plan, segmentIndex) {
            const segment = plan.getSegment(segmentIndex);
            for (let l = 0; l < segment.legs.length; l++) {
                this.generateLegVerticalData(plan, segmentIndex, l);
            }
        }
        /**
         * Remaps unsupported leg patterns in a sequence of procedure flight plan legs into the closest equivalent supported
         * leg patterns.
         * @param insertProcedureObject The object containing the flight plan leg sequence to remap.
         * @returns A Promise which is fulfilled with the object containing the flight plan leg sequence to remap, after the
         * operation has been completed.
         */
        async remapProcedureLegs(insertProcedureObject) {
            var _a, _b;
            for (let i = 0; i < insertProcedureObject.procedureLegs.length; i++) {
                const leg = insertProcedureObject.procedureLegs[i];
                // Find sequences of CI/VI -> IF -> TF legs and remap them to CI/VI -> CF legs.
                if ((leg.type === msfsSdk.LegType.CI || leg.type === msfsSdk.LegType.VI)
                    && ((_a = insertProcedureObject.procedureLegs[i + 1]) === null || _a === void 0 ? void 0 : _a.type) === msfsSdk.LegType.IF
                    && ((_b = insertProcedureObject.procedureLegs[i + 2]) === null || _b === void 0 ? void 0 : _b.type) === msfsSdk.LegType.TF) {
                    const ifLeg = insertProcedureObject.procedureLegs[i + 1];
                    const tfLeg = insertProcedureObject.procedureLegs[i + 2];
                    if (msfsSdk.ICAO.isValueFacility(ifLeg.fixIcaoStruct) && msfsSdk.ICAO.isValueFacility(tfLeg.fixIcaoStruct)) {
                        const _arr_6 = await this.facLoader.getFacilities([ifLeg.fixIcaoStruct, tfLeg.fixIcaoStruct], 0);
                        const origin = _arr_6[0], terminator = _arr_6[1];
                        if (origin && terminator) {
                            const trueCourse = msfsSdk.GeoPoint.finalBearing(origin.lat, origin.lon, terminator.lat, terminator.lon);
                            if (isFinite(trueCourse)) {
                                // Get the magnetic variation to use for the TF leg (to be converted to a CF leg). If the leg's reference
                                // facility is a VOR, then use the reference facility's magvar. Otherwise, get the magvar from the
                                // terminator facility.
                                let magVar;
                                if (msfsSdk.ICAO.isValueFacility(tfLeg.originIcaoStruct, msfsSdk.FacilityType.VOR)) {
                                    const referenceFacility = await this.facLoader.tryGetFacility(msfsSdk.FacilityType.VOR, tfLeg.originIcaoStruct);
                                    if (referenceFacility) {
                                        magVar = msfsSdk.FacilityUtils.getMagVar(referenceFacility);
                                    }
                                }
                                magVar !== null && magVar !== void 0 ? magVar : (magVar = msfsSdk.FacilityUtils.getMagVar(terminator));
                                const magCourse = msfsSdk.MagVar.trueToMagnetic(trueCourse, magVar);
                                // Remove IF leg.
                                insertProcedureObject.procedureLegs.splice(i + 1, 1);
                                // Convert TF leg to CF leg.
                                tfLeg.type = msfsSdk.LegType.CF;
                                tfLeg.course = magCourse === 0 ? 360 : magCourse;
                                tfLeg.trueDegrees = false;
                                tfLeg.distance = msfsSdk.UnitType.GA_RADIAN.convertTo(msfsSdk.GeoPoint.distance(origin.lat, origin.lon, terminator.lat, terminator.lon), msfsSdk.UnitType.METER);
                                tfLeg.distanceMinutes = false;
                                // Increment the index so that when we continue the iteration, we skip the converted CF (formerly TF) leg.
                                ++i;
                                continue;
                            }
                        }
                        else {
                            console.warn(`WTLineFms::remapProcedureLegs(): could not remap xI -> IF -> TF leg sequence because one or both of the origin (${msfsSdk.ICAO.tryValueToStringV2(ifLeg.fixIcaoStruct)}) and terminator (${msfsSdk.ICAO.tryValueToStringV2(tfLeg.fixIcaoStruct)}) facilities could not be found`);
                        }
                    }
                    else {
                        console.warn('WTLineFms::remapProcedureLegs(): could not remap xI -> IF -> TF leg sequence because one or both of the origin and terminator facilities were not defined');
                    }
                    // If we are here, then it means we could not remap the CI/VI -> IF -> TF leg sequence for some reason.
                    // Increment the index so that when we continue the iteration, we skip over all the legs in the sequence.
                    i += 2;
                    continue;
                }
            }
            return insertProcedureObject;
        }
        /**
         * Manages the altitude constraints for a leg when adding a procedure by creating a VerticalData object for the leg.
         * @param plan The Flight Plan.
         * @param segmentIndex The segment index.
         * @param localLegIndex The local leg index.
         * @param forceVerticalFlightPhase The vertical flight phase to force on the vertical data. Otherwise, determined by the leg segment type.
         */
        generateLegVerticalData(plan, segmentIndex, localLegIndex, forceVerticalFlightPhase) {
            const segment = plan.getSegment(segmentIndex);
            const leg = segment.legs[localLegIndex];
            const altitude1 = leg.leg.altitude1;
            const altitude2 = leg.leg.altitude2;
            const altDesc = (msfsSdk.BitFlags.isAll(leg.leg.fixTypeFlags, msfsSdk.FixTypeFlags.MAP) && altitude1 !== 0) ? msfsSdk.AltitudeRestrictionType.At : leg.leg.altDesc;
            const speedRestriction = leg.leg.speedRestriction;
            const verticalData = {
                phase: forceVerticalFlightPhase !== null && forceVerticalFlightPhase !== void 0 ? forceVerticalFlightPhase : (segment.segmentType === msfsSdk.FlightPlanSegmentType.Departure || msfsSdk.BitFlags.isAll(leg.flags, msfsSdk.LegDefinitionFlags.MissedApproach)
                    ? msfsSdk.VerticalFlightPhase.Climb
                    : msfsSdk.VerticalFlightPhase.Descent),
                altDesc: altDesc,
                altitude1: altitude1,
                altitude2: altitude2,
                speed: speedRestriction <= 0 ? 0 : speedRestriction,
                speedDesc: speedRestriction <= 0 ? msfsSdk.SpeedRestrictionType.Unused : msfsSdk.SpeedRestrictionType.AtOrBelow,
                speedUnit: msfsSdk.SpeedUnit.IAS
            };
            plan.setLegVerticalData(segmentIndex, localLegIndex, verticalData);
        }
        /**
         * Manages the altitude constraints for FAF legs where vertical angle info is also provided.
         * @param proc A procedure object.
         * @returns the procedure object, after it has been changed.
         */
        manageFafAltitudeRestriction(proc) {
            proc.procedureLegs.forEach(leg => {
                if (leg.fixTypeFlags === msfsSdk.FixTypeFlags.FAF && leg.altitude2 > 0) {
                    const alt = leg.altitude1 <= leg.altitude2 ? leg.altitude1 : leg.altitude2;
                    leg.altDesc = msfsSdk.AltitudeRestrictionType.At;
                    leg.altitude1 = alt;
                    leg.altitude2 = alt;
                }
                else if (leg.fixTypeFlags === msfsSdk.FixTypeFlags.FAF) {
                    leg.altDesc = msfsSdk.AltitudeRestrictionType.At;
                    leg.altitude2 = leg.altitude1;
                }
            });
            return proc;
        }
        /**
         * Inserts an IF leg at the beginning of a procedure if it begins with a leg type which defines a fixed origin.
         * @param proc A procedure object.
         * @returns the procedure object, after it has been changed.
         */
        tryInsertIFLeg(proc) {
            const firstLeg = proc.procedureLegs[0];
            let icao;
            switch (firstLeg === null || firstLeg === void 0 ? void 0 : firstLeg.type) {
                case msfsSdk.LegType.HA:
                case msfsSdk.LegType.HF:
                case msfsSdk.LegType.HM:
                case msfsSdk.LegType.PI:
                case msfsSdk.LegType.FD:
                case msfsSdk.LegType.FC:
                    icao = firstLeg.fixIcaoStruct;
                    break;
                case msfsSdk.LegType.FM:
                case msfsSdk.LegType.VM:
                    icao = firstLeg.originIcaoStruct;
                    break;
            }
            if (icao && !msfsSdk.ICAO.isValueEmpty(icao)) {
                proc.procedureLegs.unshift(msfsSdk.FlightPlan.createLeg({
                    type: msfsSdk.LegType.IF,
                    fixIcaoStruct: icao,
                    fixTypeFlags: firstLeg.fixTypeFlags & (msfsSdk.FixTypeFlags.IF | msfsSdk.FixTypeFlags.IAF)
                }));
                if ((firstLeg === null || firstLeg === void 0 ? void 0 : firstLeg.type) === msfsSdk.LegType.HF || (firstLeg === null || firstLeg === void 0 ? void 0 : firstLeg.type) === msfsSdk.LegType.PI) {
                    proc.procedureLegs[0].altDesc = firstLeg.altDesc;
                    proc.procedureLegs[0].altitude1 = firstLeg.altitude1;
                    proc.procedureLegs[0].altitude2 = firstLeg.altitude2;
                }
                // need to remove IF/IAF flags from the original first leg (now the second leg)
                const replacementLeg = msfsSdk.FlightPlan.createLeg(proc.procedureLegs[1]);
                replacementLeg.fixTypeFlags = replacementLeg.fixTypeFlags & ~(msfsSdk.FixTypeFlags.IF | msfsSdk.FixTypeFlags.IAF);
                proc.procedureLegs[1] = replacementLeg;
            }
            return proc;
        }
        /**
         * Checks the approach legs for an IAF fix type flag, and if one exists, amend the approach to ensure that
         * the IAF is not on a hold/pt leg and that we do not add legs prior to the IAF except in cases where we needed to add
         * an IF leg type.
         * @param proc A procedure object.
         * @returns the procedure object, after it has been changed.
         */
        tryReconcileIAFLeg(proc) {
            let iafIndex = -1;
            for (let i = 0; i < proc.procedureLegs.length; i++) {
                const leg = proc.procedureLegs[i];
                if (leg.fixTypeFlags === msfsSdk.FixTypeFlags.IAF) {
                    iafIndex = i;
                    switch (leg.type) {
                        case msfsSdk.LegType.HA:
                        case msfsSdk.LegType.HF:
                        case msfsSdk.LegType.HM:
                        case msfsSdk.LegType.PI:
                        case msfsSdk.LegType.FD:
                        case msfsSdk.LegType.FC:
                            if (iafIndex > 0) {
                                leg.fixTypeFlags &= ~msfsSdk.FixTypeFlags.IAF;
                                proc.procedureLegs[iafIndex - 1].fixTypeFlags |= msfsSdk.FixTypeFlags.IAF;
                                iafIndex--;
                            }
                    }
                    break;
                }
            }
            return proc;
        }
        /**
         * Inserts a MAP fix type flag if none exists on the approach.
         * @param proc A procedure object.
         * @returns the procedure object, after it has been changed.
         */
        tryInsertMap(proc) {
            let addMap = true;
            let runwayIndex = -1;
            for (let i = 0; i < proc.procedureLegs.length; i++) {
                const leg = proc.procedureLegs[i];
                if (leg.fixTypeFlags === msfsSdk.FixTypeFlags.MAP) {
                    addMap = false;
                    break;
                }
                if (leg.fixIcao.search('R') === 0) {
                    runwayIndex = i;
                    break;
                }
            }
            if (addMap && runwayIndex > -1) {
                proc.procedureLegs[runwayIndex].fixTypeFlags = msfsSdk.FixTypeFlags.MAP;
            }
            return proc;
        }
        /**
         * Method to remove the duplicate leg after the hold leg.
         * @param proc A procedure object.
         * @returns the procedure object, after it has been changed.
         */
        tryCleanupHold(proc) {
            for (let i = 0; i < proc.procedureLegs.length; i++) {
                const leg = proc.procedureLegs[i];
                if (leg.type === msfsSdk.LegType.HF) {
                    const next = proc.procedureLegs[i + 1];
                    if (leg.fixIcao === next.fixIcao && next.type === msfsSdk.LegType.IF) {
                        proc.procedureLegs.splice(i + 1, 1);
                    }
                }
            }
            return proc;
        }
        /**
         * Method to remove a course reversal in an approach procedure.
         * @param proc A procedure object.
         * @returns the procedure object, after it has been changed.
         */
        tryRemoveCourseReversal(proc) {
            let canRemove = false;
            if (proc.procedureLegs.length > 2) {
                const leg = proc.procedureLegs[1];
                switch (leg.type) {
                    case msfsSdk.LegType.HA:
                    case msfsSdk.LegType.HF:
                    case msfsSdk.LegType.HM:
                    case msfsSdk.LegType.PI:
                        canRemove = true;
                }
            }
            if (canRemove) {
                proc.procedureLegs.splice(1, 1);
            }
            return proc;
        }
        /**
         * Method to remove the departure from the flight plan.
         * @param planIndex the index of the flight plan to target the edit to.
         */
        async removeDeparture(planIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getPlanToEdit(planIndex);
            const segmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Departure);
            plan.setDeparture();
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { departureIdent: null, departureEnrouteTransitionIdent: null }));
            this.planClearSegment(plan.planIndex, segmentIndex, msfsSdk.FlightPlanSegmentType.Departure);
            // Remove constraints from first enroute leg
            this.clearFirstEnrouteLegVerticalData(plan);
            if (plan.originAirportIcao) {
                const airport = await this.facLoader.getFacility(msfsSdk.FacilityType.Airport, plan.originAirportIcao, msfsSdk.AirportFacilityDataFlags.Minimal | msfsSdk.AirportFacilityDataFlags.Runways);
                const updatedSegmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Departure);
                this.planAddOriginDestinationLeg(plan.planIndex, true, updatedSegmentIndex, airport, plan.procedureDetails.originRunway);
                const prevLeg = plan.getPrevLeg(updatedSegmentIndex, 1);
                const nextLeg = plan.getNextLeg(updatedSegmentIndex, 0);
                if (prevLeg && nextLeg && this.isDuplicateLeg(prevLeg.leg, nextLeg.leg)) {
                    this.planRemoveDuplicateLeg(plan.planIndex, prevLeg, nextLeg);
                }
            }
            plan.calculate(0);
        }
        /**
         * Method to remove the arrival from the flight plan.
         * @param planIndex The index of the plan to target for edit.
         */
        async removeArrival(planIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getPlanToEdit(planIndex);
            const segmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Arrival);
            plan.setArrival();
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { arrivalIdent: null, arrivalEnrouteTransitionIdent: null }));
            const activeLegArray = this.getSegmentActiveLegsToDisplace(plan, segmentIndex);
            this.cleanupLegsAfterApproach(plan);
            this.planRemoveSegment(plan.planIndex, segmentIndex);
            // Remove constraints from last enroute leg
            this.clearLastEnrouteLegVerticalData(plan);
            const prevLeg = plan.getPrevLeg(segmentIndex, 0);
            const nextLeg = plan.getNextLeg(segmentIndex, -1);
            if (prevLeg && nextLeg && this.isDuplicateLeg(prevLeg.leg, nextLeg.leg)) {
                this.planRemoveDuplicateLeg(plan.planIndex, prevLeg, nextLeg);
            }
            if (activeLegArray) {
                this.displaceActiveLegsToEnroute(plan, activeLegArray);
            }
            plan.calculate(0);
        }
        /**
         * Method to remove the approach from the flight plan.
         * @param planIndex the index of the plan to target the edit to.
         */
        async removeApproach(planIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getPlanToEdit(planIndex);
            if (plan.getUserData('visual_approach')) {
                plan.deleteUserData('visual_approach');
            }
            this.setApproachDetails(false, ApproachType.APPROACH_TYPE_UNKNOWN, msfsSdk.RnavTypeFlags.None, false, false, null);
            const segmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Approach);
            const activeLegArray = this.getSegmentActiveLegsToDisplace(plan, segmentIndex);
            plan.procedureDetails.arrivalRunwayTransitionIndex = -1;
            plan.setDestinationRunway(undefined, false);
            plan.setApproach();
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, Object.assign(Object.assign({}, WTLineFmsUtils.getFlightPlanProcedureIdents(plan)), { approachIdent: null, approachTransitionIdent: null }));
            this.cleanupLegsAfterApproach(plan);
            this.planRemoveSegment(plan.planIndex, segmentIndex);
            // Remove constraints from last enroute leg if there wasn't an arrival
            if (plan.procedureDetails.arrivalIndex === -1) {
                this.clearLastEnrouteLegVerticalData(plan);
            }
            const prevLeg = plan.getPrevLeg(segmentIndex, 0);
            const nextLeg = plan.getNextLeg(segmentIndex, -1);
            if (prevLeg && nextLeg && this.isDuplicateLeg(prevLeg.leg, nextLeg.leg)) {
                this.planRemoveDuplicateLeg(plan.planIndex, prevLeg, nextLeg);
            }
            if (activeLegArray) {
                this.displaceActiveLegsToEnroute(plan, activeLegArray, true);
            }
            plan.calculate(0);
        }
        /**
         * Clears the vertical data of the last enroute leg, if applicable
         *
         * @param plan the lateral flight plan
         */
        clearFirstEnrouteLegVerticalData(plan) {
            let firstEnrouteSegment;
            for (let i = 0; i < plan.segmentCount; i++) {
                const segment = plan.getSegment(i);
                if (segment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute && segment.legs.length > 0) {
                    firstEnrouteSegment = segment;
                    break;
                }
            }
            if (firstEnrouteSegment) {
                plan.setLegVerticalData(firstEnrouteSegment.offset, { altDesc: msfsSdk.AltitudeRestrictionType.Unused, speedDesc: msfsSdk.SpeedRestrictionType.Unused });
            }
        }
        /**
         * Clears the vertical data of the last enroute leg, if applicable
         * @param plan the lateral flight plan
         */
        clearLastEnrouteLegVerticalData(plan) {
            let lastEnrouteSegment;
            for (let i = plan.segmentCount - 1; i >= 0; i--) {
                const segment = plan.getSegment(i);
                if (segment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute && segment.legs.length > 0) {
                    lastEnrouteSegment = segment;
                    break;
                }
            }
            if (lastEnrouteSegment) {
                plan.setLegVerticalData(lastEnrouteSegment.offset + (lastEnrouteSegment.legs.length - 1), { altDesc: msfsSdk.AltitudeRestrictionType.Unused, speedDesc: msfsSdk.SpeedRestrictionType.Unused });
            }
        }
        /**
         * Displaces a sequence of flight plan legs contained in a now-removed segment ending with the active leg into the
         * end of the last enroute flight plan segment. If the displaced active leg was a direct-to leg, then a new direct-to
         * will be created to the displaced target leg. Otherwise, the active leg is set to the displaced active leg.
         * @param plan The flight plan into which to displace the legs.
         * @param activeLegArray The sequence of flight plan legs to displace. The sequence should contain all of the legs
         * contained in the former active segment up to and including the active leg.
         * @param checkForArrivalSegment Whether to check first for an arrival segment to add the legs to.
         */
        displaceActiveLegsToEnroute(plan, activeLegArray, checkForArrivalSegment = false) {
            let segmentIndex = this.findLastEnrouteSegmentIndex(plan);
            if (checkForArrivalSegment && plan.procedureDetails.arrivalIndex > -1) {
                const arrivalSegmentIndex = this.ensureOnlyOneSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Arrival, false);
                if (arrivalSegmentIndex > -1) {
                    segmentIndex = arrivalSegmentIndex;
                }
            }
            this.displaceActiveLegsIntoSegment(plan, segmentIndex, activeLegArray, true);
        }
        /**
         * Method to activate a leg in the flight plan.
         * @param segmentIndex is the index of the segment containing the leg to activate.
         * @param legIndex is the index of the leg in the selected segment activate.
         * @param removeExistingDTO Whether to check for and remove the existing direct to legs.
         */
        activateLeg(segmentIndex, legIndex, removeExistingDTO = true) {
            const modPlan = this.getPlanToEdit(exports.WTLineLegacyFlightPlans.Active);
            const indexInFlightplan = modPlan.getSegment(segmentIndex).offset + legIndex;
            if (removeExistingDTO && this.getDirectToState(modPlan.planIndex) === exports.DirectToState.TOEXISTING) {
                this.removeDirectToExisting(modPlan.planIndex, indexInFlightplan);
                // The call above handles setting the active leg
            }
            else {
                modPlan.setCalculatingLeg(indexInFlightplan);
                modPlan.setLateralLeg(indexInFlightplan);
                modPlan.calculate(Math.max(0, indexInFlightplan - 1));
            }
            this.legWasActivatedInModPlan = true;
        }
        /**
         * Method to check if there is a currently loaded missed approach to be activated.
         * @returns whether the approach can activate
         */
        canMissedApproachActivate() {
            const plan = this.getFlightPlan();
            if (this.cdiSource.type === msfsSdk.NavSourceType.Gps && plan && plan.activeLateralLeg < plan.length - 1 && plan.segmentCount > 0) {
                const segmentIndex = plan.getSegmentIndex(plan.activeLateralLeg);
                if (segmentIndex > 0) {
                    const segment = plan.getSegment(segmentIndex);
                    if (segment.segmentType === msfsSdk.FlightPlanSegmentType.Approach
                        && msfsSdk.BitFlags.isAll(segment.legs[segment.legs.length - 1].flags, exports.WT21LegDefinitionFlags.MissedApproach)) {
                        for (let i = 0; i < segment.legs.length; i++) {
                            const leg = segment.legs[i];
                            if (leg.leg.fixTypeFlags === msfsSdk.FixTypeFlags.FAF) {
                                if (plan.activeLateralLeg - segment.offset >= i) {
                                    return true;
                                }
                            }
                        }
                    }
                }
            }
            return false;
        }
        /**
         * Method to create a direct to in the plan. This method will also then call activateLeg.
         * A DTO consists of 4 legs:
         * 1. The original leg that was used to create the DTO.
         * a. We preserve this leg so that we will have a vlid FROM leg in case the DTO needs to be removed.
         * 2. A DISCO leg, because a DTO is not connected to any legs that came before it.
         * 3. The FROM leg, initializes to the present position (PPOS).
         * 4. The TO leg.
         * @param segmentIndex is the index of the segment containing the leg to activate as direct to.
         * @param segmentLegIndex is the index of the leg in the specified segment to activate as direct to.
         * @param isNewDTO whether to treat this as a new directo to or not.
         * @param course is the course for this direct to in degrees magnetic, if specified.
         * @param facility is the new facility to add to the plan and then create a direct to for, for the case of a direct to random.
         */
        createDirectTo(segmentIndex, segmentLegIndex, isNewDTO = true, course, facility) {
            var _a, _b;
            let newLeg;
            if (isNewDTO) {
                this.dtoWasCreatedInModPlan = true;
                if (facility !== undefined) {
                    newLeg = msfsSdk.FlightPlan.createLeg({
                        type: msfsSdk.LegType.TF,
                        fixIcaoStruct: facility.icaoStruct,
                    });
                }
            }
            const plan = this.getPlanToEdit(exports.WTLineLegacyFlightPlans.Active);
            if (segmentIndex === undefined) {
                const lastSegment = plan.segmentCount > 0 ? plan.getSegment(plan.segmentCount - 1) : undefined;
                if (lastSegment) {
                    if (lastSegment.segmentType !== msfsSdk.FlightPlanSegmentType.Enroute) {
                        segmentIndex = this.planInsertSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Enroute, lastSegment.segmentIndex + 1);
                    }
                    else {
                        segmentIndex = lastSegment.segmentIndex;
                    }
                }
                else {
                    return;
                }
            }
            const segment = plan.getSegment(segmentIndex);
            if (segmentLegIndex === undefined) {
                segmentLegIndex = Math.max(0, segment.legs.length - 1);
            }
            let modLegVerticalData;
            if (!isNewDTO && this.dtoWasCreatedInModPlan) {
                const existingModDtoTargetLeg = segment.legs[segmentLegIndex + 3];
                if (existingModDtoTargetLeg !== undefined) {
                    modLegVerticalData = existingModDtoTargetLeg.verticalData;
                    if (existingModDtoTargetLeg.leg.type === msfsSdk.LegType.CF) {
                        if (existingModDtoTargetLeg.leg.trueDegrees) {
                            // FIXME we give up if no magvar available from calculations
                            course = msfsSdk.MagVar.trueToMagnetic(existingModDtoTargetLeg.leg.course, (_b = (_a = existingModDtoTargetLeg.calculated) === null || _a === void 0 ? void 0 : _a.courseMagVar) !== null && _b !== void 0 ? _b : 0);
                        }
                        else {
                            course = existingModDtoTargetLeg.leg.course;
                        }
                    }
                }
            }
            let legIndexDelta = 0;
            if (plan.directToData.segmentIndex > -1 && plan.directToData.segmentLegIndex > -1) {
                legIndexDelta -= plan.directToData.segmentIndex === segmentIndex && segmentLegIndex > plan.directToData.segmentLegIndex ? 3 : 0;
                if (this.getDirectToState(WTLineFmsUtils.PRIMARY_MOD_PLAN_INDEX) === exports.DirectToState.TOEXISTING) {
                    this.removeDirectToExisting(WTLineFmsUtils.PRIMARY_MOD_PLAN_INDEX, undefined, false);
                }
                else {
                    plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex + 1);
                    plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex + 1);
                    plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex + 1);
                }
            }
            if (newLeg !== undefined) {
                this.planAddLeg(plan.planIndex, segmentIndex, newLeg, segmentLegIndex + legIndexDelta);
            }
            const leg = segment.legs[segmentLegIndex + legIndexDelta];
            plan.setDirectToData(segmentIndex, segmentLegIndex + legIndexDelta);
            if (segment && leg) {
                let originPos = this.ppos;
                if (course) {
                    originPos = this.ppos.offset(msfsSdk.NavMath.normalizeHeading(course + 180), msfsSdk.UnitType.NMILE.convertTo(50, msfsSdk.UnitType.GA_RADIAN), new msfsSdk.GeoPoint(0, 0));
                }
                const discoLeg = msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity });
                const dtoOriginLeg = this.createDTOOriginLeg(originPos);
                const dtoTargetLeg = this.createDTODirectLeg(leg.leg.fixIcaoStruct, leg.leg, course);
                // We do a +1,2,3 here so that the original TO leg is preserved, in case the DTO gets removed
                plan.addLeg(segmentIndex, discoLeg, segmentLegIndex + legIndexDelta + 1, exports.WT21LegDefinitionFlags.DirectTo);
                plan.addLeg(segmentIndex, dtoOriginLeg, segmentLegIndex + legIndexDelta + 2, exports.WT21LegDefinitionFlags.DirectTo);
                const directToTargetLegDefinition = plan.addLeg(segmentIndex, dtoTargetLeg, segmentLegIndex + legIndexDelta + 3, (leg.flags & exports.WT21LegDefinitionFlags.MissedApproach) | exports.WT21LegDefinitionFlags.DirectTo | exports.WT21LegDefinitionFlags.DirectToTarget);
                const newVerticalData = modLegVerticalData !== null && modLegVerticalData !== void 0 ? modLegVerticalData : leg.verticalData;
                plan.setLegVerticalData(segmentIndex, segmentLegIndex + legIndexDelta + 3, newVerticalData);
                if (isNewDTO) {
                    if (directToTargetLegDefinition.verticalData.altDesc !== msfsSdk.AltitudeRestrictionType.Unused) {
                        const globalLegIndex = segment.offset + segmentLegIndex + legIndexDelta + 3;
                        // We need to calculate the direct to leg before we can find out its length (we are in MOD at this point)
                        plan.calculate(globalLegIndex - 2).then(() => {
                            const finalAltitude = newVerticalData.altitude1;
                            this.createVerticalDirectTo(plan, globalLegIndex, finalAltitude, true);
                        });
                    }
                }
                this.activateLeg(segmentIndex, segmentLegIndex + legIndexDelta + 3, false);
            }
        }
        /**
         * Method to create a direct to in the flight plan to an arbitrary airport.
         *
         * This:
         *
         * - empties out the flight plan;
         * - sets the destination as the provided airport facility;
         * - creates a direct-to sequence to that facility.
         *
         * @param airportFacility the airport facility to go direct to
         */
        createDirectToAirport(airportFacility) {
            const plan = this.getPlanToEdit(exports.WTLineLegacyFlightPlans.Active);
            const segmentCount = plan.segmentCount;
            for (let i = segmentCount - 1; i >= 0; i--) {
                plan.removeSegment(i, true);
            }
            plan.addSegment(0, msfsSdk.FlightPlanSegmentType.Departure, undefined, true);
            plan.addSegment(1, msfsSdk.FlightPlanSegmentType.Enroute, undefined, true);
            WTLineFmsUtils.reconcileDirectToData(plan);
            this.setDestination(airportFacility);
            this.createDirectTo(undefined, undefined, true, undefined, airportFacility);
        }
        /**
         * Method to create a direct to in the flight plan to an arbitrary airport+runway using a visual approach.
         *
         * This:
         *
         * - empties out the flight plan;
         * - sets the destination as the provided airport facility;
         * - inserts a visual approach to the provided runway;
         * - creates a direct-to sequence to the FAF of that approach.
         *
         * @param airportFacility the airport facility to go direct to
         * @param runway the one way runway to insert a visual approach for
         */
        async createDirectToRunwayVisualApproach(airportFacility, runway) {
            const plan = this.getPlanToEdit(exports.WTLineLegacyFlightPlans.Active);
            const segmentCount = plan.segmentCount;
            for (let i = segmentCount - 1; i >= 0; i--) {
                plan.removeSegment(i, true);
            }
            plan.addSegment(0, msfsSdk.FlightPlanSegmentType.Departure, undefined, true);
            plan.addSegment(1, msfsSdk.FlightPlanSegmentType.Enroute, undefined, true);
            WTLineFmsUtils.reconcileDirectToData(plan);
            await this.insertApproach(airportFacility, -1, -1, runway.direction, runway.runwayDesignator);
            const approachSegment = Array.from(plan.segmentsOfType(msfsSdk.FlightPlanSegmentType.Approach))[0];
            if (approachSegment) {
                let activateIndex = -1;
                for (let i = 0; i < approachSegment.legs.length; i++) {
                    activateIndex = i;
                    const leg = approachSegment.legs[i];
                    const isFaf = msfsSdk.BitFlags.isAll(leg.leg.fixTypeFlags, msfsSdk.FixTypeFlags.FAF);
                    if (isFaf) {
                        break;
                    }
                }
                if (activateIndex !== -1) {
                    this.createDirectTo(approachSegment.segmentIndex, activateIndex, true, undefined);
                }
            }
        }
        /**
         * Creates a Direct-To origin IF leg.
         * @param ppos The current plane position.
         * @returns a Direct-To origin IF leg.
         */
        createDTOOriginLeg(ppos) {
            return msfsSdk.FlightPlan.createLeg({
                type: msfsSdk.LegType.IF,
                lat: ppos.lat,
                lon: ppos.lon
            });
        }
        /**
         * Creates a Direct-To target leg.
         * @param icao is the icao.
         * @param leg The FlightPlanLeg.
         * @param course The magnetic course for the Direct To.
         * @returns a Direct-To leg.
         */
        createDTODirectLeg(icao, leg, course) {
            let legType;
            if (course === undefined) {
                legType = msfsSdk.LegType.DF;
                const planeHeading = SimVar.GetSimVarValue('PLANE HEADING DEGREES MAGNETIC', 'degrees');
                course = planeHeading === 0 ? 360 : planeHeading;
            }
            else {
                legType = msfsSdk.LegType.CF;
            }
            if (leg) {
                const directLeg = Object.assign({}, leg);
                directLeg.type = legType;
                directLeg.course = course;
                directLeg.trueDegrees = false;
                directLeg.turnDirection = msfsSdk.LegTurnDirection.None;
                return directLeg;
            }
            else {
                return msfsSdk.FlightPlan.createLeg({
                    type: legType,
                    fixIcaoStruct: icao,
                    course,
                    trueDegrees: false
                });
            }
        }
        /**
         * Updates the DTO Origin Leg Lat/Lon with the PPOS.
         * @param plan The Flight Plan.
         */
        updateDtoOrigin(plan) {
            // We only want to update the DTO origin if the DTO was created in this current MOD plan
            if (!this.dtoWasCreatedInModPlan) {
                return;
            }
            const pposLeg = plan.tryGetLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex + 2);
            // Making sure that we are in a DTO
            if (!pposLeg) {
                return;
            }
            // We need to recreate the DTO so that the proper events get sent and legs get recreated and what not
            // We do not mark it as pending, because that is the decision of whatever created the original DTO
            this.createDirectTo(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex, false);
        }
        /**
         * Creates a vertical direct-to to a leg. This creates a manual constraint with an fpa that reaches
         * the desired altitude using a continuous descent from the present position and altitude.
         *
         * **NOTE:** This will not delete any constraints - it is the responsibility of the caller to do so.
         *
         * @param plan the plan to use
         * @param globalIndex the global leg index to apply the constraint to
         * @param finalAltitude the altitude to target, in metres.
         * @param isAutomatic whether this was an automatic VDTO (created with a lateral DTO)
         *
         * @returns whether the vdto was successfully created
         */
        createVerticalDirectTo(plan, globalIndex, finalAltitude, isAutomatic = false) {
            var _a;
            const distanceToConstraint = isAutomatic
                ? (_a = plan.getLeg(globalIndex).calculated) === null || _a === void 0 ? void 0 : _a.distanceWithTransitions
                : WTLineFmsUtils.getDistanceFromPposToLegEnd(plan, globalIndex, this.lnavLegDistanceRemaining.get());
            if (distanceToConstraint === undefined) {
                return false;
            }
            const currentAltitude = this.aircraftAltitude;
            if (currentAltitude === undefined) {
                return false;
            }
            const currentAltitudeMetres = msfsSdk.UnitType.METER.convertFrom(currentAltitude, msfsSdk.UnitType.FOOT);
            const fpa = msfsSdk.VNavUtils.getFpa(distanceToConstraint, 75 + currentAltitudeMetres - finalAltitude);
            const isFpaValid = fpa > 1 && fpa <= 6;
            if (!isFpaValid) {
                return false;
            }
            plan.setLegVerticalData(globalIndex, {
                phase: msfsSdk.VerticalFlightPhase.Descent,
                altDesc: msfsSdk.AltitudeRestrictionType.At,
                altitude1: finalAltitude,
                altitude2: 0,
                fpa: isAutomatic ? Math.max(3, fpa) : fpa,
            });
            this.verticalPathCalculator.requestPathCompute(WTLineFmsUtils.PRIMARY_MOD_PLAN_INDEX);
            this.verticalDtoWasCreatedInModPlan = true;
            this.verticalDtoWasCreatedInModPlanWasAutomatic = isAutomatic;
            return true;
        }
        /**
         * Updates the vertical DTO origin with the current altitude and distance to constraint.
         * @param plan The Flight Plan.
         * @returns whether the vertical DTO is still valid
         */
        updateVerticalDtoOrigin(plan) {
            const constraintIndex = msfsSdk.VNavUtils.getConstraintIndexFromLegIndex(this.getVerticalPlanToDisplay(exports.WTLineLegacyFlightPlans.Active), plan.activeLateralLeg);
            if (constraintIndex === -1) {
                return false;
            }
            const constraint = this.getVerticalPlanToDisplay(exports.WTLineLegacyFlightPlans.Active).constraints[constraintIndex];
            return this.createVerticalDirectTo(plan, constraint.index, constraint.targetAltitude, this.verticalDtoWasCreatedInModPlanWasAutomatic);
        }
        /**
         * Creates a direct to existing to the next valid leg in the plan after the input global leg index.
         * @param globalLegIndex The global leg index.
         * @returns Whether a direct to existing was created.
         */
        createDirectToExistingNextValidLeg(globalLegIndex) {
            const modPlan = this.getPrimaryModFlightPlan();
            for (let l = globalLegIndex + 1; l < modPlan.length; l++) {
                const leg = modPlan.tryGetLeg(l);
                if ((leg === null || leg === void 0 ? void 0 : leg.leg.type) !== msfsSdk.LegType.Discontinuity && (leg === null || leg === void 0 ? void 0 : leg.leg.type) !== msfsSdk.LegType.ThruDiscontinuity) {
                    const targetSegmentIndex = modPlan.getSegmentIndex(l);
                    const targetSegment = modPlan.getSegment(targetSegmentIndex);
                    const targetSegmentLegIndex = l - targetSegment.offset;
                    this.createDirectTo(targetSegmentIndex, targetSegmentLegIndex, true);
                    return true;
                }
            }
            return false;
        }
        /**
         * Updates an existing PPOS hold if it exists and is in the MOD flight plan
         *
         * @param plan the plan
         */
        tryUpdatePposHoldPosition(plan) {
            const modPlan = this.getPrimaryModFlightPlan();
            const activePlan = this.getPrimaryFlightPlan();
            const modActiveLeg = modPlan.tryGetLeg(modPlan.activeLateralLeg);
            const activeActiveLeg = activePlan.tryGetLeg(activePlan.activeLateralLeg);
            // We don't wanna update any PPOS hold in the mod flight plan if that hold is already confirmed (in the active flight plan)
            const pposHoldInActive = activeActiveLeg && activeActiveLeg.leg.type === msfsSdk.LegType.HM && activeActiveLeg.leg.fixIcao === msfsSdk.ICAO.emptyIcao;
            const notPposHold = modActiveLeg && (modActiveLeg.leg.type !== msfsSdk.LegType.HM || modActiveLeg.leg.fixIcao !== msfsSdk.ICAO.emptyIcao);
            if (plan.planIndex !== WTLineFmsUtils.PRIMARY_MOD_PLAN_INDEX || pposHoldInActive || !modActiveLeg || notPposHold) {
                // Not in MOD or no PPOS hold at FROM leg
                return;
            }
            this.insertPposHold();
        }
        /**
         * Empties a main flight plan as part of an edit that resets the flight plan, creating a MOD plan
         * @param mainPlanIndex the index of the plan to target the edit to
         * @param notify whether to emit sync events
         */
        emptyFlightPlanForEdit(mainPlanIndex, notify = true) {
            const plan = this.getPlanToEdit(mainPlanIndex);
            WTLineFmsUtils.emptyFlightPlan(plan, notify);
            WTLineFmsUtils.setFlightPlanProcedureIdents(plan, {
                departureIdent: null,
                departureEnrouteTransitionIdent: null,
                arrivalIdent: null,
                arrivalEnrouteTransitionIdent: null,
                approachIdent: null,
                approachTransitionIdent: null,
            });
        }
        /**
         * Adds an airway and airway segment to the flight plan.
         * @param planIndex Is the index of the plan to target the edit to.
         * @param airway The airway object.
         * @param exit The exit intersection facility. If `undefined`, the airway segment is created containing only a discontinuity.
         * @param segmentIndex Is the segment index for the entry leg.
         * @returns The index of the airway segment that was added to the flight plan.
         */
        async insertAirwayAtSegment(planIndex, airway, exit, segmentIndex) {
            const plan = this.getPlanToEdit(planIndex);
            const airwaySegmentIndex = plan.insertSegment(segmentIndex !== null && segmentIndex !== void 0 ? segmentIndex : plan.segmentCount, msfsSdk.FlightPlanSegmentType.Enroute, airway.name).segmentIndex;
            // Add legs if exit is specified
            if (exit !== undefined) {
                await this.populateAirwaySegmentToExitFix(plan.planIndex, airwaySegmentIndex, airway, exit);
            }
            else {
                // Add a discontinuity
                this.insertDiscontinuity(plan, airwaySegmentIndex);
            }
            plan.calculate(0, true);
            return airwaySegmentIndex;
        }
        /**
         * Changes the airway present at an already existing segment, replacing its legs with the correct intermediary waypoints.
         * @param planIndex Is the index of the plan to target the edit to.
         * @param segmentIndex Is the segment index for the entry leg.
         * @param airway The airway object.
         * @returns whether the airway could correctly be inserted with the existing entry and exit fixes
         */
        async changeAirwayAtSegment(planIndex, segmentIndex, airway) {
            let plan = this.getFlightPlan(planIndex);
            const segment = plan.getSegment(segmentIndex);
            if (segment.legs.length === 1 && msfsSdk.FlightPlanUtils.isDiscontinuityLeg(segment.legs[0].leg.type)) {
                plan = this.flightPlanRepo.getPlanToEdit(plan.planIndex);
                // This is an empty airway segment, just change the airway if it's valid
                plan.removeSegment(segmentIndex);
                plan.insertSegment(segmentIndex, msfsSdk.FlightPlanSegmentType.Enroute, airway.name);
                this.insertDiscontinuity(plan, segmentIndex);
                return true;
            }
            if (segment.segmentIndex === 0) {
                // Need to have an entry fix beforehand
                return false;
            }
            // This airway segment has fixes in it - only change the airway if the new airway is valid for the existing entry and exit
            const entryFix = plan.tryGetLeg(segment.offset - 1);
            if (!entryFix || !msfsSdk.FlightPlanUtils.isToFixLeg(entryFix.leg.type)) {
                // Need an XF leg
                return false;
            }
            const exitFix = segment.legs[segment.legs.length - 1];
            if (!msfsSdk.FlightPlanUtils.isToFixLeg(exitFix.leg.type)) {
                // Need an XF leg
                return false;
            }
            const entryFixOnAirway = airway.waypoints.some((it) => msfsSdk.ICAO.valueEquals(it.icaoStruct, entryFix.leg.fixIcaoStruct));
            if (!entryFixOnAirway) {
                return false;
            }
            const exitFixOnAirway = airway.waypoints.some((it) => msfsSdk.ICAO.valueEquals(it.icaoStruct, exitFix.leg.fixIcaoStruct));
            if (!exitFixOnAirway) {
                return false;
            }
            const exitFixFacility = await this.facLoader.getFacility(msfsSdk.FacilityType.Intersection, exitFix.leg.fixIcaoStruct);
            await this.populateAirwaySegmentToExitFix(planIndex, segmentIndex, airway, exitFixFacility);
            return true;
        }
        /**
         * Ensures that a newly entered airway is not followed by a duplicated fix
         * @param plan the flight plan to edit
         * @param entrySegmentIndex the segment index for the newly entered airway
         * @private
         */
        ensureNoDuplicatesAfterAirwayEntry(plan, entrySegmentIndex) {
            const airwaySegment = plan.getSegment(entrySegmentIndex);
            const lastLeg = airwaySegment.legs[airwaySegment.legs.length - 1];
            const nextLeg = plan.getNextLeg(entrySegmentIndex + 1, -1);
            if (lastLeg && nextLeg && this.isDuplicateLeg(lastLeg.leg, nextLeg.leg)) {
                const nextLegIndex = plan.getLegIndexFromLeg(nextLeg);
                const nextLegSegmentIndex = plan.getSegmentIndex(nextLegIndex);
                const nextLegSegment = plan.getSegment(nextLegSegmentIndex);
                if (this.getAirwayLegType(plan, nextLegSegmentIndex, nextLegIndex - nextLegSegment.offset) === exports.AirwayLegType.ENTRY) {
                    // the duplicated leg is an airway entry -> remove the segment containing it (the segment is guaranteed to
                    // contain just the one leg)
                    this.planRemoveSegment(plan.planIndex, nextLegSegmentIndex);
                }
                else {
                    this.planRemoveDuplicateLeg(plan.planIndex, lastLeg, nextLeg);
                }
            }
        }
        /**
         * Adds an airway and airway segment to the flight plan.
         * @param airway The airway object.
         * @param entry The entry intersection facility.
         * @param exit The exit intersection facility.
         * @param segmentIndex Is the segment index for the entry leg.
         * @param legIndex Is the leg index of the entry leg in the segment.
         * @param planIndex Is the index of the plan to target the edit to.
         * @returns The index of the airway segment that was added to the flight plan.
         * @deprecated use {@link insertAirwayAtSegment} instead
         */
        insertAirwaySegment(airway, entry, exit, segmentIndex, legIndex, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getPlanToEdit(planIndex);
            const airwaySegmentIndex = this.prepareAirwaySegment(plan.planIndex, `${airway.name}`, segmentIndex, legIndex);
            const airwayLegObject = this.buildAirwayLegs(airway, entry, exit);
            const airwayLegs = airwayLegObject.procedureLegs;
            for (let i = 1; i < airwayLegs.length; i++) {
                this.planAddLeg(plan.planIndex, airwaySegmentIndex, airwayLegs[i]);
            }
            // handle duplicates
            const airwaySegment = plan.getSegment(airwaySegmentIndex);
            const lastLeg = airwaySegment.legs[airwaySegment.legs.length - 1];
            const nextLeg = plan.getNextLeg(airwaySegmentIndex + 1, -1);
            if (lastLeg && nextLeg && this.isDuplicateLeg(lastLeg.leg, nextLeg.leg)) {
                const nextLegIndex = plan.getLegIndexFromLeg(nextLeg);
                const nextLegSegmentIndex = plan.getSegmentIndex(nextLegIndex);
                const nextLegSegment = plan.getSegment(nextLegSegmentIndex);
                if (this.getAirwayLegType(plan, nextLegSegmentIndex, nextLegIndex - nextLegSegment.offset) === exports.AirwayLegType.ENTRY) {
                    // the duplicated leg is an airway entry -> remove the segment containing it (the segment is guaranteed to
                    // contain just the one leg)
                    this.planRemoveSegment(plan.planIndex, nextLegSegmentIndex);
                }
                else {
                    this.planRemoveDuplicateLeg(plan.planIndex, lastLeg, nextLeg);
                }
            }
            plan.calculate(0, true);
            return airwaySegmentIndex;
        }
        /**
         * Prepares a new, empty airway segment in the primary flight plan which is ready to accept airway legs. Also
         * modifies the segment containing the entry leg, if necessary, either splitting it following the entry leg if it is
         * a non-airway enroute segment, or removing all legs following the entry leg if it is an airway segment. If the
         * entry leg is the last leg in its segment, a new non-airway enroute segment will be inserted after the entry leg
         * segment if the entry leg segment is the last segment in the flight plan or if the following segment is not an
         * enroute segment. If the entry leg is the entry for an existing airway segment, the existing airway segment will be
         * removed.
         * @param planIndex The index of the flight plan to edit.
         * @param airwayName The name of the airway.
         * @param entrySegmentIndex The index of the segment containing the airway entry leg.
         * @param entrySegmentLegIndex The index of the airway entry leg in its segment.
         * @returns The index of the new airway segment.
         */
        prepareAirwaySegment(planIndex, airwayName, entrySegmentIndex, entrySegmentLegIndex) {
            const plan = this.getFlightPlan(planIndex);
            if (entrySegmentIndex === undefined) {
                entrySegmentIndex = plan.insertSegment(plan.segmentCount, msfsSdk.FlightPlanSegmentType.Enroute, airwayName).segmentIndex;
            }
            if (entrySegmentIndex < plan.directToData.segmentIndex
                || (entrySegmentIndex === plan.directToData.segmentIndex && entrySegmentLegIndex < plan.directToData.segmentLegIndex)) {
                this.removeDirectToExisting();
            }
            const entrySegment = plan.getSegment(entrySegmentIndex);
            const nextSegment = entrySegmentIndex + 1 < plan.segmentCount ? plan.getSegment(entrySegmentIndex + 1) : undefined;
            let airwaySegmentIndex = entrySegmentIndex + 1;
            let removeLegsSegmentIndex = -1;
            let removeLegsFromIndex = -1;
            if (entrySegment.airway !== undefined) {
                // the entry leg is within an existing airway segment -> remove all legs in the same segment after the entry leg
                removeLegsSegmentIndex = entrySegmentIndex;
                removeLegsFromIndex = entrySegmentLegIndex + 1;
            }
            else if (entrySegmentLegIndex === entrySegment.legs.length - 1 && (nextSegment === null || nextSegment === void 0 ? void 0 : nextSegment.airway) !== undefined) {
                // the entry leg is the entry leg for an existing airway segment -> remove all legs from the existing airway segment
                removeLegsSegmentIndex = entrySegmentIndex + 1;
                removeLegsFromIndex = 0;
            }
            // remove legs as required
            if (removeLegsSegmentIndex >= 0) {
                const removeLegsSegment = plan.getSegment(removeLegsSegmentIndex);
                if (this.getAirwayLegType(plan, removeLegsSegmentIndex, removeLegsSegment.legs.length - 1) === exports.AirwayLegType.EXIT_ENTRY) {
                    // preserve the airway entry leg
                    const lastLeg = removeLegsSegment.legs[removeLegsSegment.legs.length - 1];
                    this.planInsertSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Enroute, removeLegsSegmentIndex + 1);
                    this.planAddLeg(plan.planIndex, removeLegsSegmentIndex + 1, lastLeg.leg, 0);
                }
                if (removeLegsFromIndex > 0) {
                    while (removeLegsSegment.legs.length > removeLegsFromIndex) {
                        this.planRemoveLeg(plan.planIndex, removeLegsSegmentIndex, removeLegsSegment.legs.length - 1, true, true);
                    }
                }
                else {
                    this.planRemoveSegment(plan.planIndex, removeLegsSegmentIndex);
                }
            }
            if (entrySegment.legs.length - 1 > entrySegmentLegIndex) {
                // entry leg is not the last leg in its segment -> split the segment after the entry leg
                airwaySegmentIndex = this.splitSegment(plan, entrySegmentIndex, entrySegmentLegIndex);
            }
            else if (plan.getSegment(entrySegmentIndex).segmentType === msfsSdk.FlightPlanSegmentType.Enroute
                && ((nextSegment === null || nextSegment === void 0 ? void 0 : nextSegment.segmentType) !== msfsSdk.FlightPlanSegmentType.Enroute)) {
                // entry leg is the last leg in its segment and the following segment doesn't exist or is not an enroute segment
                plan.insertSegment(airwaySegmentIndex, msfsSdk.FlightPlanSegmentType.Enroute);
            }
            plan.insertSegment(airwaySegmentIndex, msfsSdk.FlightPlanSegmentType.Enroute, airwayName);
            return airwaySegmentIndex;
        }
        /**
         * Splits a segment into two segments if type is enroute; if departure, remove legs after the legIndex, else do nothing.
         * @param plan is the flight plan to edit.
         * @param segmentIndex Is the segment index for the entry leg.
         * @param legIndex Is the leg index of the entry leg in the segment of the
         * @returns the segment number of the new airway segment if one was created, else the current segment or if no action was taken.
         */
        splitSegment(plan, segmentIndex, legIndex) {
            const segment = plan.getSegment(segmentIndex);
            if (segment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute) {
                const nextSegmentIndex = this.planInsertSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Enroute, segmentIndex + 1);
                // Move legs after leg index to new segment
                // It's funky without the i++, but it works correctly because the length of the segment is changing
                for (let i = legIndex + 1; i < segment.legs.length;) {
                    const leg = segment.legs[i].leg;
                    this.planAddLeg(plan.planIndex, nextSegmentIndex, leg);
                    this.planRemoveLeg(plan.planIndex, segmentIndex, i);
                }
                return nextSegmentIndex;
            }
            else if (segment.segmentType === msfsSdk.FlightPlanSegmentType.Departure) {
                // Remove legs after leg index
                // It's funky without the i++, but it works correctly because the length of the segment is changing
                for (let i = legIndex + 1; i < segment.legs.length;) {
                    this.planRemoveLeg(plan.planIndex, segmentIndex, i);
                }
            }
            return segmentIndex;
        }
        /**
         * Splits a segment into three around a given leg index. The resulting structure is as follows.
         * ```
         * Before:
         *                 v--- localLegIndex
         * | A B C | D E F G H I | J K L |
         *   Seg1       Seg2       Seg3
         *               ^--- segmentIndex
         * After:
         * | A B C | D E F | ... | G H I | J K L |
         *   Seg1    Seg2   Seg3   Seg4    Seg5
         * ```
         * @param planIndex the index of the flight plan to edit
         * @param segmentIndex the index of the segment to split
         * @param localLegIndex the index of the leg in the segment at which
         * to split the segment - this leg will be the first leg included in the newly formed third segment
         * @returns the newly created middle segment
         * @throws if {@link localLegIndex} does not satisfy `0 < localLegIndex < segment.legs.length`
         */
        splitSegmentThreeWays(planIndex, segmentIndex, localLegIndex) {
            // FIXME this method needs to break up procedure/airway segments into one DIRECT segment
            //  per leg to more closely align with the IRL behavior
            let plan = this.flightPlanRepo.getFlightPlan(planIndex);
            let originalSegment = plan.getSegment(segmentIndex);
            if (localLegIndex === 0 || localLegIndex >= originalSegment.legs.length) {
                throw new Error('[WTLineFms](splitSegmentThreeWays) Should only be called with 0 < localLegIndex < segment.legs.length');
            }
            plan = this.flightPlanRepo.getPlanToEdit(planIndex);
            originalSegment = plan.getSegment(segmentIndex);
            const legsBefore = originalSegment.legs.slice(0, localLegIndex);
            const legsAfter = originalSegment.legs.slice(localLegIndex);
            // If we have more than one leg remaining in the last segment, and this was originally an airway,
            // we keep the new segment #3 as an airway
            const keepSegment3AsAirway = legsAfter.length > 1 && originalSegment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute && originalSegment.airway !== undefined;
            // Depending on what kind of segment we are splitting, we want to set the type of the new segments differently,
            // and remove some flags on legs we move
            let segment1Type = msfsSdk.FlightPlanSegmentType.Enroute;
            let segment1FlagsToRemove = 0;
            let segment3Type = msfsSdk.FlightPlanSegmentType.Enroute;
            const segment3FlagsToRemove = 0;
            switch (originalSegment.segmentType) {
                case msfsSdk.FlightPlanSegmentType.Departure:
                    segment1Type = msfsSdk.FlightPlanSegmentType.Departure;
                    segment3Type = msfsSdk.FlightPlanSegmentType.Enroute;
                    break;
                case msfsSdk.FlightPlanSegmentType.Arrival:
                    segment1Type = msfsSdk.FlightPlanSegmentType.Enroute;
                    segment3Type = msfsSdk.FlightPlanSegmentType.Arrival;
                    break;
                case msfsSdk.FlightPlanSegmentType.Approach:
                    segment1Type = msfsSdk.FlightPlanSegmentType.Enroute;
                    segment1FlagsToRemove = msfsSdk.BitFlags.union(msfsSdk.LegDefinitionFlags.MissedApproach, msfsSdk.LegDefinitionFlags.VectorsToFinal, msfsSdk.LegDefinitionFlags.VectorsToFinalFaf);
                    segment3Type = msfsSdk.FlightPlanSegmentType.Approach;
                    break;
            }
            const newSegment3 = plan.insertSegment(segmentIndex, segment3Type, keepSegment3AsAirway ? originalSegment.airway : undefined);
            const newSegment1 = plan.insertSegment(segmentIndex, segment1Type, originalSegment.airway);
            const newSegment2 = plan.insertSegment(segmentIndex + 1, msfsSdk.FlightPlanSegmentType.Enroute);
            // Insert before segment
            for (let i = 0; i < legsBefore.length; i++) {
                const legToInsert = legsBefore[i];
                this.cloneLegTo(plan.planIndex, legToInsert, newSegment1.segmentIndex, i, msfsSdk.BitFlags.set(legToInsert.flags, 0, segment1FlagsToRemove));
            }
            if (keepSegment3AsAirway) {
                // If we keep the segment #3 as an airway, we need to also add a DIRECT segment only for its entry
                const newSegment3Entry = plan.insertSegment(newSegment3.segmentIndex, msfsSdk.FlightPlanSegmentType.Enroute);
                // Add the entry leg to the new DIRECT segment
                this.cloneLegTo(plan.planIndex, legsAfter[0], newSegment3Entry.segmentIndex, 0, msfsSdk.BitFlags.set(legsAfter[0].flags, 0, segment3FlagsToRemove));
                // Add the rest of the legs
                for (let i = 1; i < legsAfter.length; i++) {
                    const legToInsert = legsAfter[i];
                    this.cloneLegTo(plan.planIndex, legToInsert, newSegment3.segmentIndex, i, msfsSdk.BitFlags.set(legToInsert.flags, 0, segment3FlagsToRemove));
                }
            }
            else {
                // Otherwise, we put everything in segment #$
                for (let i = 0; i < legsAfter.length; i++) {
                    const legToInsert = legsAfter[i];
                    this.cloneLegTo(plan.planIndex, legToInsert, newSegment3.segmentIndex, i, msfsSdk.BitFlags.set(legToInsert.flags, 0, segment3FlagsToRemove));
                }
            }
            // Delete original segment
            plan.removeSegment(originalSegment.segmentIndex);
            return newSegment2;
        }
        /**
         * Clones an existing leg definition into a new location in the flight plan, copying its flags, vertical data and user data
         * @param planIndex the index of the flight plan to modify. `getPlanToEdit` is not called.
         * @param legToClone the leg definition to clone
         * @param segmentIndex the segment index in which to insert the cloned leg
         * @param localLedIndex the leg index in the segment at which to insert the cloned leg
         * @param flags the flags to apply to the cloned leg. Defaults to the flags of the original leg.
         * @param legData the leg data to use for creating the new leg. Defaults to the leg data of the original leg.
         */
        cloneLegTo(planIndex, legToClone, segmentIndex, localLedIndex, flags = legToClone.flags, legData = legToClone.leg) {
            const plan = this.flightPlanRepo.getFlightPlan(planIndex);
            const segment = plan.getSegment(segmentIndex);
            plan.addLeg(segment.segmentIndex, legData, localLedIndex, flags);
            plan.setLegVerticalData(segment.offset + localLedIndex, legToClone.verticalData);
            const _arr_7 = Object.entries(legToClone.userData);
            for (let _i_6 = 0; _i_6 < _arr_7.length; ++_i_6) {
                const _arr_8 = _arr_7[_i_6];
                const key = _arr_8[0], value = _arr_8[1];
                plan.setLegUserData(segment.segmentIndex, localLedIndex, key, value);
            }
        }
        /**
         * Builds a legs for an airway.
         * @param airway The airway object.
         * @param entry The entry intersection facility.
         * @param exit The exit intersection facility.
         * @returns the InsertProcedureObject.
         */
        buildAirwayLegs(airway, entry, exit) {
            const insertAirwayObject = { procedureLegs: [] };
            const waypoints = airway.waypoints;
            const entryIndex = waypoints.findIndex((w) => w.icao === entry.icao);
            const exitIndex = waypoints.findIndex((w) => w.icao === exit.icao);
            const ascending = exitIndex > entryIndex;
            if (ascending) {
                for (let i = entryIndex; i <= exitIndex; i++) {
                    const leg = msfsSdk.FlightPlan.createLeg({
                        fixIcaoStruct: waypoints[i].icaoStruct,
                        type: i === entryIndex ? msfsSdk.LegType.IF : msfsSdk.LegType.TF
                    });
                    insertAirwayObject.procedureLegs.push(leg);
                }
            }
            else {
                for (let i = entryIndex; i >= exitIndex; i--) {
                    const leg = msfsSdk.FlightPlan.createLeg({
                        fixIcaoStruct: waypoints[i].icaoStruct,
                        type: i === entryIndex ? msfsSdk.LegType.IF : msfsSdk.LegType.TF
                    });
                    insertAirwayObject.procedureLegs.push(leg);
                }
            }
            return insertAirwayObject;
        }
        /**
         * Populates an airway segment given an airway and an exit fix, using the leg before the segment as the entry fix
         * @param planIndex the index of the plan to modify
         * @param airwaySegmentIndex the index of the airway segment
         * @param segmentAirway the airway object to use
         * @param exitFix the exit fix to set
         */
        async populateAirwaySegmentToExitFix(planIndex, airwaySegmentIndex, segmentAirway, exitFix) {
            let plan = this.flightPlanRepo.getFlightPlan(planIndex);
            let segment = plan.getSegment(airwaySegmentIndex);
            const airwayEntryLeg = plan.tryGetLeg(segment.offset - 1);
            if (!airwayEntryLeg || !msfsSdk.FlightPlanUtils.isToFixLeg(airwayEntryLeg.leg.type)) {
                throw new Error('[WTLineFms](populateAirwaySegmentToExitFix) Leg before airway segment is non-existent or not a TF leg. Invalid flight plan state!');
            }
            const entryFix = await this.facLoader.getFacility(msfsSdk.FacilityType.Intersection, airwayEntryLeg.leg.fixIcaoStruct);
            const legs = this.buildAirwayLegs(segmentAirway, entryFix, exitFix);
            plan = this.flightPlanRepo.getPlanToEdit(plan.planIndex);
            segment = plan.getSegment(segment.segmentIndex);
            while (segment.legs.length !== 0) {
                plan.removeLeg(segment.segmentIndex, 0);
            }
            for (let i = 1; i < legs.procedureLegs.length; i++) {
                plan.addLeg(segment.segmentIndex, legs.procedureLegs[i]);
            }
            this.ensureNoDuplicatesAfterAirwayEntry(plan, airwaySegmentIndex);
        }
        /**
         * Method to remove an airway from the flight plan.
         * @param segmentIndex is the segment index of the airway to remove.
         * @param planIndex is the index of the plan to target the edit to.
         */
        removeAirway(segmentIndex, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            const plan = this.getPlanToEdit(planIndex);
            let combineSegments = false;
            const segment = plan.getSegment(segmentIndex);
            const exitLeg = segment.legs[segment.legs.length - 1].leg;
            // FIXME adjust this to not merge DIRECT segments
            if (segmentIndex > 0) {
                const priorSegmentEnrouteNonAirway = segmentIndex > 1 &&
                    plan.getSegment(segmentIndex - 1).segmentType === msfsSdk.FlightPlanSegmentType.Enroute && plan.getSegment(segmentIndex - 1).airway === undefined;
                const nextSegmentEnrouteNonAirway = plan.segmentCount > segmentIndex + 1 &&
                    plan.getSegment(segmentIndex + 1).segmentType === msfsSdk.FlightPlanSegmentType.Enroute && plan.getSegment(segmentIndex + 1).airway === undefined;
                if (priorSegmentEnrouteNonAirway && nextSegmentEnrouteNonAirway) {
                    combineSegments = true;
                }
                // Add the exit leg as a direct in the prior segment if it is enroute and not an airway.
                if (priorSegmentEnrouteNonAirway) {
                    this.planAddLeg(plan.planIndex, segmentIndex - 1, exitLeg);
                }
                // Remove the airway segment
                this.planRemoveSegment(plan.planIndex, segmentIndex);
                // If we have two adjacent enroute non-airway segments, merge them.
                if (combineSegments) {
                    this.mergeSegments(plan, segmentIndex - 1);
                }
                // If we need to add a non-airway enroute segment
                if (!priorSegmentEnrouteNonAirway) {
                    if (!nextSegmentEnrouteNonAirway) {
                        segmentIndex = this.planInsertSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Enroute, segmentIndex);
                    }
                    this.planAddLeg(plan.planIndex, segmentIndex, exitLeg);
                }
            }
            plan.calculate(0, true);
        }
        /**
         * Merges the legs of two consecutive segments into a single segment. All legs in the second segment are moved to the
         * first, and the second segment is removed from the flight plan.
         * @param plan The flight plan to modify.
         * @param segmentIndex The index of the first segment to merge.
         */
        mergeSegments(plan, segmentIndex) {
            const segmentToGrow = plan.getSegment(segmentIndex);
            const segmentToRemove = plan.getSegment(segmentIndex + 1);
            const segmentToGrowOrigLength = segmentToGrow.legs.length;
            const _arr_9 = segmentToRemove.legs;
            for (let _i_7 = 0; _i_7 < _arr_9.length; ++_i_7) {
                const leg = _arr_9[_i_7];
                plan.addLeg(segmentIndex, leg.leg, undefined, leg.flags);
            }
            if (plan.directToData.segmentIndex === segmentIndex + 1) {
                plan.setDirectToData(segmentIndex, segmentToGrowOrigLength + plan.directToData.segmentLegIndex);
            }
            this.planRemoveSegment(plan.planIndex, segmentIndex + 1);
        }
        /**
         * Inserts a hold-at-waypoint leg to the primary flight plan. The hold leg will be inserted immediately after the
         * specified parent leg. The hold leg must have the same fix as the parent leg.
         * @param segmentIndex The index of the segment that contains the hold's parent leg.
         * @param legIndex The index of the hold's parent leg in its segment.
         * @param holdLeg The hold leg to add.
         * @param planIndex The index of the plan to target the edit to.
         * @returns Whether the hold-at-waypoint leg was successfully inserted.
         */
        insertHold(segmentIndex, legIndex, holdLeg, planIndex = exports.WTLineLegacyFlightPlans.Active) {
            let plan = this.flightPlanRepo.getPlanToDisplay(planIndex);
            if (!plan) {
                return false;
            }
            const existingHoldCount = WTLineFmsUtils.getPlanHolds(plan).length;
            if (existingHoldCount >= 6) {
                return false;
            }
            plan = this.flightPlanRepo.getPlanToEdit(planIndex);
            const prevLeg = plan.getPrevLeg(segmentIndex, legIndex + 1);
            if ((prevLeg === null || prevLeg === void 0 ? void 0 : prevLeg.leg.fixIcao) !== holdLeg.fixIcao) {
                return false;
            }
            const nextLeg = plan.getNextLeg(segmentIndex, legIndex);
            // If we are editing a hold, delete the old leg.
            if (nextLeg && WTLineFmsUtils.isHoldAtLeg(nextLeg.leg.type) && nextLeg.leg.fixIcao === holdLeg.fixIcao) {
                const segment = plan.getSegmentFromLeg(nextLeg);
                segment && this.removeWaypoint(segment.segmentIndex, segment.legs.indexOf(nextLeg), false, false, false, planIndex);
            }
            this.planAddLeg(plan.planIndex, segmentIndex, holdLeg, legIndex + 1);
            return true;
        }
        /**
         * Inserts a PPOS hold as the active leg
         *
         * @param partial an object to modify the PPOS hold leg with, if applicable
         *
         * @returns whether the leg was inserted
         */
        insertPposHold(partial) {
            const activeLegIndex = this.getPlanToDisplay(exports.WTLineLegacyFlightPlans.Active).activeLateralLeg;
            const activeLeg = this.getPlanToDisplay(exports.WTLineLegacyFlightPlans.Active).getLeg(activeLegIndex);
            let activeSegmentIndex = this.getPlanToDisplay(exports.WTLineLegacyFlightPlans.Active).getSegmentIndex(activeLegIndex);
            const plan = this.getPlanToEdit(exports.WTLineLegacyFlightPlans.Active);
            if (activeSegmentIndex === -1) {
                plan.addSegment(0, msfsSdk.FlightPlanSegmentType.Enroute);
                activeSegmentIndex = 0;
            }
            const insertAfterActive = activeLegIndex === 0;
            const activeLegSegment = plan.getSegment(activeSegmentIndex);
            if (activeLeg.leg.type === msfsSdk.LegType.HM && activeLeg.leg.fixIcao === msfsSdk.ICAO.emptyIcao) {
                activeLegSegment && this.removeWaypoint(activeLegSegment.segmentIndex, activeLegIndex - activeLegSegment.offset);
            }
            const { lon, lat } = this.ppos;
            const magVar = Facilities.getMagVar(lat, lon);
            const pposHold = msfsSdk.FlightPlan.createLeg(Object.assign({ type: msfsSdk.LegType.HM, turnDirection: msfsSdk.LegTurnDirection.Right, distanceMinutes: true, distance: 1, course: this.aircraftTrack ? this.aircraftTrack - magVar : 100, lat: lat, lon: lon }, partial !== null && partial !== void 0 ? partial : {}));
            try {
                // If the active leg is 0 (only airport or runway in the flight plan), we want to insert the hold after the active leg
                plan.addLeg(activeSegmentIndex, pposHold, activeLegIndex - activeLegSegment.offset + (insertAfterActive ? 1 : 0));
            }
            catch (e) {
                console.error(e);
                return false;
            }
            return true;
        }
        /**
         * Returns the index of the last element in the array where predicate is true, and -1
         * otherwise.
         * @param array The source array to search in
         * @param predicate find calls predicate once for each element of the array, in descending
         * order, until it finds one where predicate returns true. If such an element is found,
         * findLastIndex immediately returns that element index. Otherwise, findLastIndex returns -1.
         * @param defaultReturn is the default value
         * @returns either the index or the default if the predicate criteria is not met
         */
        findLastSegmentIndex(array, predicate, defaultReturn = -1) {
            let l = array.length;
            while (l--) {
                if (predicate(array[l], l, array)) {
                    return array[l].segmentIndex;
                }
            }
            return defaultReturn;
        }
        /**
         * Method to insert a discontinuity in a provided plan at a specified position.
         * @param plan The FlightPlan to modify.
         * @param segmentIndex The segment index to insert the disco in.
         * @param segmentLegIndex The leg index to insert the disco at.
         */
        insertDiscontinuity(plan, segmentIndex, segmentLegIndex) {
            const segment = plan.getSegment(segmentIndex);
            if (segmentLegIndex === undefined) {
                segmentLegIndex = Math.max(0, segment.legs.length - 1);
            }
            const prevLeg = plan.getPrevLeg(segmentIndex, segmentLegIndex);
            const leg = plan.tryGetLeg(segmentIndex, segmentLegIndex);
            if ((prevLeg && prevLeg.leg.type === msfsSdk.LegType.Discontinuity) || (leg && leg.leg.type === msfsSdk.LegType.Discontinuity)) {
                return;
            }
            this.planAddLeg(plan.planIndex, segmentIndex, msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }), segmentLegIndex);
        }
        /**
         * Adds a leg to the flight plan.
         * @param planIndex The index of the flight plan.
         * @param segmentIndex The segment to add the leg to.
         * @param leg The leg to add to the plan.
         * @param index The index of the leg in the segment to insert. Will add to the end of the segment if ommitted.
         * @param flags Leg definition flags to apply to the new leg. Defaults to `None` (0).
         * @param notify Whether or not to send notifications after the operation.
         */
        planAddLeg(planIndex, segmentIndex, leg, index, flags = 0, notify = true) {
            const plan = this.getPlanToEdit(planIndex);
            const dtoLegIndex = plan.directToData.segmentLegIndex;
            const dtoSegmentIndex = plan.directToData.segmentIndex;
            if (dtoSegmentIndex >= 0
                && (segmentIndex === dtoSegmentIndex && index !== undefined && index <= dtoLegIndex)) {
                this.removeDirectToExisting(plan.planIndex);
            }
            const segment = plan.getSegment(segmentIndex);
            const addIndex = index !== undefined ? index : Math.max(segment.legs.length - 1, 0);
            if (segment.segmentType === msfsSdk.FlightPlanSegmentType.Approach
                && addIndex > 0
                && msfsSdk.BitFlags.isAll(segment.legs[addIndex - 1].flags, exports.WT21LegDefinitionFlags.MissedApproach)) {
                flags |= exports.WT21LegDefinitionFlags.MissedApproach;
            }
            plan.addLeg(segmentIndex, leg, index, flags, notify);
            plan.calculate(plan.activeLateralLeg - 1);
            const activeSegmentIndex = plan.getSegmentIndex(plan.activeLateralLeg);
            if (activeSegmentIndex !== -1) {
                const activeLegIndex = plan.activeLateralLeg - plan.getSegment(activeSegmentIndex).offset;
                if (segmentIndex < activeSegmentIndex || (index && segmentIndex == activeSegmentIndex && index < activeLegIndex)) {
                    const newActiveLegIndex = plan.activeLateralLeg + 1;
                    plan.setCalculatingLeg(newActiveLegIndex);
                    plan.setLateralLeg(newActiveLegIndex);
                }
            }
            else {
                console.error('planAddLeg: activeSegmentIndex was -1');
            }
        }
        /**
         * Removes a leg from the flight plan.
         * @param planIndex The index of the flight plan.
         * @param segmentIndex The segment to add the leg to.
         * @param segmentLegIndex The index of the leg in the segment to remove.
         * @param notify Whether or not to send notifications after the operation. True by default.
         * @param skipDupCheck Whether to skip checking for duplicates. False by default.
         * @param skipCancelDirectTo Whether to skip canceling a direct to existing if the removed leg is equal to or is
         * located before the direct to target. False by default.
         * @returns whether a leg was removed.
         */
        planRemoveLeg(planIndex, segmentIndex, segmentLegIndex, notify = true, skipDupCheck = false, skipCancelDirectTo = false) {
            let plan = this.getPlanToEdit(planIndex);
            if (segmentIndex < 0 || segmentIndex >= plan.segmentCount) {
                return false;
            }
            const toRemoveLeg = plan.getSegment(segmentIndex).legs[segmentLegIndex];
            if (!toRemoveLeg) {
                return false;
            }
            const removeLegGlobalIndex = plan.getSegment(segmentIndex).offset + segmentLegIndex;
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            this.getDirectToState() === exports.DirectToState.TOEXISTING;
            plan = this.getPlanToEdit(exports.WTLineLegacyFlightPlans.Active);
            let removed = false;
            const airwayLegType = this.getAirwayLegType(plan, segmentIndex, segmentLegIndex);
            if (airwayLegType !== exports.AirwayLegType.NONE) {
                removed = this.removeLegAirwayHandler(plan, airwayLegType, segmentIndex, segmentLegIndex);
            }
            else {
                removed = plan.removeLeg(segmentIndex, segmentLegIndex, notify) !== null;
                if (!removed) {
                    return false;
                }
                const dtoLegIndex = plan.directToData.segmentLegIndex;
                const dtoSegmentIndex = plan.directToData.segmentIndex;
                if (!skipCancelDirectTo
                    && dtoSegmentIndex >= 0
                    && (segmentIndex < dtoSegmentIndex
                        || (segmentIndex === dtoSegmentIndex && segmentLegIndex <= dtoLegIndex))) {
                    // Need to adjust direct to data to compensate for removed leg.
                    if (segmentIndex === dtoSegmentIndex) {
                        plan.directToData.segmentLegIndex--;
                    }
                    // if (isDirectToExistingActive && segmentIndex === dtoSegmentIndex && segmentLegIndex === dtoLegIndex) {
                    // Create a DTO random to replace the canceled DTO existing if we are directly removing the target leg of the DTO existing.
                    //   const directIcao = plan.getSegment(plan.directToData.segmentIndex).legs[plan.directToData.segmentLegIndex + 3].leg.fixIcao;
                    //   this.createDirectToRandom(directIcao);
                    // }
                    this.removeDirectToExisting(plan.planIndex, plan.activeLateralLeg - 1);
                }
                else if (removeLegGlobalIndex < plan.activeLateralLeg || plan.activeLateralLeg >= plan.length) {
                    const newActiveLegIndex = plan.activeLateralLeg - 1;
                    plan.setCalculatingLeg(newActiveLegIndex);
                    plan.setLateralLeg(newActiveLegIndex);
                }
            }
            const prevLeg = removeLegGlobalIndex - 1 >= 0 ? plan.getLeg(removeLegGlobalIndex - 1) : null;
            const nextLeg = removeLegGlobalIndex < plan.length ? plan.getLeg(removeLegGlobalIndex) : null;
            // Detect if we have created consecutive duplicate legs. If we have, we need to delete one of them.
            if (!skipDupCheck && prevLeg && nextLeg && this.isDuplicateLeg(prevLeg.leg, nextLeg.leg)) {
                this.planRemoveDuplicateLeg(plan.planIndex, prevLeg, nextLeg);
            }
            if (!skipDupCheck) {
                this.checkAndRemoveEmptySegment(plan, segmentIndex);
            }
            plan.calculate(plan.activeLateralLeg - 1);
            return true;
        }
        /**
         * Method to handle a remove leg request t.
         * @param plan is the flight plan.
         * @param airwayLegType is the airwayLegType returned from the checkIfAirwayLeg method.
         * @param segmentIndex The segment we are removing from.
         * @param segmentLegIndex is the leg index in the segment we are removing.
         * @returns whether this handler processed the remove request.
         */
        removeLegAirwayHandler(plan, airwayLegType, segmentIndex, segmentLegIndex) {
            var _a, _b;
            const removeLegGlobalIndex = plan.getSegment(segmentIndex).offset + segmentLegIndex;
            let removed = false;
            let needReconcileDto = plan.directToData.segmentIndex >= 0;
            if (segmentIndex < plan.directToData.segmentIndex
                || (segmentIndex === plan.directToData.segmentIndex && segmentLegIndex <= plan.directToData.segmentLegIndex)) {
                this.removeDirectToExisting();
                needReconcileDto = false;
            }
            switch (airwayLegType) {
                case exports.AirwayLegType.ONROUTE: {
                    const segment = plan.getSegment(segmentIndex);
                    plan.removeLeg(segmentIndex, segmentLegIndex);
                    if (segmentLegIndex > 0) {
                        // Need to rename the airway segment with the new exit (if we removed the first leg after the entry, the
                        // airway segment will be deleted so no need to bother)
                        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                        plan.setAirway(segmentIndex, segment.airway.replace(/\..*/, `.${segment.legs[segmentLegIndex - 1].name}`));
                    }
                    // We need to move the leg immediately after the removed leg to the next enroute segment
                    // (if the next enroute segment does not exist we will create one)
                    if (plan.segmentCount <= segmentIndex + 1 || plan.getSegment(segmentIndex + 1).segmentType !== msfsSdk.FlightPlanSegmentType.Enroute) {
                        plan.insertSegment(segmentIndex + 1, msfsSdk.FlightPlanSegmentType.Enroute);
                    }
                    const legAfterRemoved = segment.legs[segmentLegIndex].leg;
                    plan.addLeg(segmentIndex + 1, legAfterRemoved, 0);
                    plan.removeLeg(segmentIndex, segmentLegIndex);
                    if (segmentLegIndex < segment.legs.length) {
                        // There is at least one more leg in the original airway segment after the one we moved to the next enroute
                        // segment -> move these remaining legs into a new airway segment
                        const newEntrySegment = plan.getSegment(segmentIndex + 1);
                        let newAirwaySegmentIndex = segmentIndex + 2;
                        if (newEntrySegment.legs.length > 1) {
                            // need to split the segment containing the entry leg of the new airway segment
                            newAirwaySegmentIndex = this.splitSegment(plan, segmentIndex + 1, 0);
                        }
                        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                        const airwayName = segment.airway.replace(/\..*/, `.${segment.legs[segment.legs.length - 1].name}`);
                        plan.insertSegment(newAirwaySegmentIndex, msfsSdk.FlightPlanSegmentType.Enroute, airwayName);
                        while (segment.legs.length > segmentLegIndex) {
                            const leg = segment.legs[segmentLegIndex].leg;
                            plan.removeLeg(segmentIndex, segmentLegIndex);
                            plan.addLeg(newAirwaySegmentIndex, leg);
                        }
                        // If the newly added airway segment is the last enroute segment, we need to insert an empty enroute segment
                        // after it to ensure that the last enroute segment in the plan is not an airway segment
                        if (newAirwaySegmentIndex >= plan.segmentCount - 1 || plan.getSegment(newAirwaySegmentIndex + 1).segmentType !== msfsSdk.FlightPlanSegmentType.Enroute) {
                            plan.insertSegment(newAirwaySegmentIndex + 1, msfsSdk.FlightPlanSegmentType.Enroute);
                        }
                    }
                    removed = true;
                    break;
                }
                case exports.AirwayLegType.ENTRY: {
                    if (plan.getSegment(segmentIndex).segmentType === msfsSdk.FlightPlanSegmentType.Enroute) {
                        // We need to remove the entry leg, then move the first leg in the airway segment out of the airway segment
                        // and into the previous enroute segment to serve as the new entry leg.
                        const segment = plan.getSegment(segmentIndex + 1);
                        const leg = segment.legs[0].leg;
                        plan.removeLeg(segmentIndex + 1, 0);
                        this.checkAndRemoveEmptySegment(plan, segmentIndex + 1);
                        this.planAddLeg(plan.planIndex, segmentIndex, leg);
                    }
                    else if (plan.getSegment(segmentIndex).segmentType === msfsSdk.FlightPlanSegmentType.Departure) {
                        // We need to remove the entry leg, then move the first leg in the airway segment out of the airway segment
                        // and into a newly created enroute segment placed before the airway segment to serve as the new entry leg.
                        this.planInsertSegmentOfType(plan.planIndex, msfsSdk.FlightPlanSegmentType.Enroute, segmentIndex + 1);
                        const segment = plan.getSegment(segmentIndex + 2);
                        const leg = segment.legs[0].leg;
                        plan.removeLeg(segmentIndex + 2, 0);
                        this.checkAndRemoveEmptySegment(plan, segmentIndex + 2);
                        this.planAddLeg(plan.planIndex, segmentIndex + 1, leg, 0);
                    }
                    removed = plan.removeLeg(segmentIndex, segmentLegIndex) !== null;
                    break;
                }
                case exports.AirwayLegType.EXIT: {
                    if (segmentLegIndex < 1) {
                        // We are removing the only leg in the airway segment, so just delete the segment.
                        this.removeAirway(segmentIndex);
                        return true;
                    }
                    else {
                        // Remove the leg, then change the name of the airway segment to reflect the new exit waypoint.
                        const segment = plan.getSegment(segmentIndex);
                        const airway = (_a = segment.airway) === null || _a === void 0 ? void 0 : _a.split('.');
                        segment.airway = airway && airway[0] ? airway[0] + '.' + segment.legs[segmentLegIndex - 1].name : segment.airway;
                        plan.setAirway(segmentIndex, segment.airway);
                        removed = plan.removeLeg(segmentIndex, segmentLegIndex) !== null;
                    }
                    break;
                }
                case exports.AirwayLegType.EXIT_ENTRY: {
                    // We need to move the first leg in the next airway segment out of that segment and into an enroute segment
                    // before the next airway segment.
                    const segment = plan.getSegment(segmentIndex + 1);
                    const leg = segment.legs[0].leg;
                    plan.removeLeg(segmentIndex + 1, 0);
                    if (segmentLegIndex < 1) {
                        // We are removing the only leg in the first airway segment, so just remove the segment.
                        plan.removeSegment(segmentIndex);
                        let prevSegmentIndex = segmentIndex - 1;
                        const prevSegment = plan.getSegment(prevSegmentIndex);
                        if (prevSegment.segmentType !== msfsSdk.FlightPlanSegmentType.Enroute || prevSegment.airway !== undefined) {
                            plan.insertSegment(segmentIndex, msfsSdk.FlightPlanSegmentType.Enroute);
                            prevSegmentIndex = segmentIndex;
                        }
                        plan.addLeg(prevSegmentIndex, leg);
                    }
                    else {
                        // Remove the leg from the first airway segment, then change the name of the airway segment to reflect the
                        // new exit waypoint.
                        plan.removeLeg(segmentIndex, segmentLegIndex);
                        plan.insertSegment(segmentIndex + 1, msfsSdk.FlightPlanSegmentType.Enroute);
                        plan.addLeg(segmentIndex + 1, leg);
                        const firstAirwaySegment = plan.getSegment(segmentIndex);
                        const airway = (_b = firstAirwaySegment.airway) === null || _b === void 0 ? void 0 : _b.split('.');
                        firstAirwaySegment.airway = airway && airway[0] ? airway[0] + '.' + firstAirwaySegment.legs[segmentLegIndex - 1].name : firstAirwaySegment.airway;
                        plan.setAirway(segmentIndex, firstAirwaySegment.airway);
                    }
                    removed = true;
                }
            }
            if (removed) {
                if (needReconcileDto) {
                    WTLineFmsUtils.reconcileDirectToData(plan);
                }
                if (removeLegGlobalIndex <= plan.activeLateralLeg || plan.activeLateralLeg >= plan.length) {
                    const newActiveLegIndex = plan.activeLateralLeg - 1;
                    plan.setCalculatingLeg(newActiveLegIndex);
                    plan.setLateralLeg(newActiveLegIndex);
                }
            }
            return removed;
        }
        /**
         * Checks if a flight plan segment is empty, and removes the segment if it is eligible to be removed. Only Enroute
         * segments that are followed by another Enroute segment are eligible to be removed if empty.
         * @param plan A flight plan.
         * @param segmentIndex The index of the segment to check.
         * @returns Whether the segment was removed.
         */
        checkAndRemoveEmptySegment(plan, segmentIndex) {
            if (this.checkIfRemoveLeftEmptySegmentToDelete(plan, segmentIndex)) {
                this.planRemoveSegment(plan.planIndex, segmentIndex);
                const prevSegmentIndex = segmentIndex - 1;
                const nextSegmentIndex = segmentIndex;
                const prevSegment = prevSegmentIndex >= 0 ? plan.getSegment(prevSegmentIndex) : undefined;
                const nextSegment = nextSegmentIndex < plan.segmentCount ? plan.getSegment(nextSegmentIndex) : undefined;
                if ((prevSegment === null || prevSegment === void 0 ? void 0 : prevSegment.segmentType) === msfsSdk.FlightPlanSegmentType.Enroute
                    && prevSegment.airway === undefined
                    && (nextSegment === null || nextSegment === void 0 ? void 0 : nextSegment.segmentType) === msfsSdk.FlightPlanSegmentType.Enroute
                    && nextSegment.airway === undefined) {
                    // We are left with two consecutive non-airway enroute segments -> merge the two
                    this.mergeSegments(plan, prevSegmentIndex);
                }
                return true;
            }
            else {
                return false;
            }
        }
        /**
         * Checks if a remove left an empty segment that also needs to be removed.
         * @param plan is the flight plan
         * @param segmentIndex The segment to add the leg to.
         * @returns whether to remove the segment.
         */
        checkIfRemoveLeftEmptySegmentToDelete(plan, segmentIndex) {
            const segment = plan.getSegment(segmentIndex);
            let nextSegment;
            if (segmentIndex < plan.segmentCount - 1) {
                nextSegment = plan.getSegment(segmentIndex + 1);
            }
            if (segment.legs.length < 1) {
                switch (segment.segmentType) {
                    case msfsSdk.FlightPlanSegmentType.Enroute:
                        {
                            if (nextSegment && nextSegment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute) {
                                return true;
                            }
                            const priorSegment = plan.getSegment(segmentIndex - 1);
                            if (priorSegment.segmentType === msfsSdk.FlightPlanSegmentType.Approach || priorSegment.segmentType === msfsSdk.FlightPlanSegmentType.Arrival) {
                                return true;
                            }
                        }
                        break;
                    //TODO: Add more cases as appropriate
                }
            }
            return false;
        }
        /**
         * Adds an appropriate origin or destination leg (either an airport or runway fix) to the primary flight plan. Origin
         * legs are added to the beginning of the specified segment. Destination legs are added to the end of the specified
         * segment.
         * @param planIndex The index of the flight plan to edit.
         * @param isOrigin Whether to add an origin leg.
         * @param segmentIndex The index of the segment to which to add the leg.
         * @param airport The origin airport.
         * @param runway The origin runway.
         */
        planAddOriginDestinationLeg(planIndex, isOrigin, segmentIndex, airport, runway) {
            let leg;
            if (runway) {
                leg = WTLineFmsUtils.buildRunwayLeg(airport, runway, isOrigin);
            }
            else {
                leg = msfsSdk.FlightPlan.createLeg({
                    lat: airport.lat,
                    lon: airport.lon,
                    type: isOrigin ? msfsSdk.LegType.IF : msfsSdk.LegType.TF,
                    fixIcaoStruct: airport.icaoStruct,
                    altitude1: airport.runways[0].elevation + msfsSdk.UnitType.FOOT.convertTo(50, msfsSdk.UnitType.METER)
                });
            }
            if (leg) {
                this.planAddLeg(planIndex, segmentIndex, leg, isOrigin ? 0 : undefined);
                if (!isOrigin) {
                    const plan = this.getPlanToEdit(planIndex);
                    const lastEnrouteSegmentIndex = this.findLastEnrouteSegmentIndex(plan);
                    const lastEnrouteSegment = plan.getSegment(lastEnrouteSegmentIndex);
                    for (let i = lastEnrouteSegment.legs.length - 1; i >= 0; i--) {
                        if (lastEnrouteSegment.legs[i].leg.fixIcao === airport.icao) {
                            this.planRemoveLeg(plan.planIndex, lastEnrouteSegmentIndex, i, true, true);
                        }
                    }
                }
            }
        }
        /**
         * Method to add a segment to the flightplan.
         * @param targetMainPlan is the main flight plan to target the edit to.
         * @param segmentType is the FlightPlanSegmentType.
         * @param index is the optional segment index to insert the segment.
         * @returns the segment index of the inserted segment.
         */
        planInsertSegmentOfType(targetMainPlan, segmentType, index) {
            const plan = this.getPlanToEdit(targetMainPlan);
            let segmentIndex = -1;
            if (index) {
                segmentIndex = index - 1;
            }
            else {
                const segments = [];
                for (const segment of plan.segments()) {
                    segments.push(segment);
                }
                switch (segmentType) {
                    case msfsSdk.FlightPlanSegmentType.Origin:
                        break;
                    case msfsSdk.FlightPlanSegmentType.Departure:
                        segmentIndex = 0;
                        break;
                    case msfsSdk.FlightPlanSegmentType.Arrival:
                        segmentIndex = this.findLastSegmentIndex(segments, (v) => {
                            return v.segmentType === msfsSdk.FlightPlanSegmentType.Enroute;
                        }, 2);
                        break;
                    case msfsSdk.FlightPlanSegmentType.Approach:
                        segmentIndex = this.findLastSegmentIndex(segments, (v) => {
                            return v.segmentType === msfsSdk.FlightPlanSegmentType.Enroute || v.segmentType === msfsSdk.FlightPlanSegmentType.Arrival;
                        }, 2);
                        break;
                    case msfsSdk.FlightPlanSegmentType.MissedApproach:
                        segmentIndex = this.findLastSegmentIndex(segments, (v) => {
                            return v.segmentType === msfsSdk.FlightPlanSegmentType.Approach;
                        }, 2);
                        break;
                    case msfsSdk.FlightPlanSegmentType.Destination:
                        segmentIndex = this.findLastSegmentIndex(segments, (v) => {
                            return v.segmentType === msfsSdk.FlightPlanSegmentType.Enroute || v.segmentType === msfsSdk.FlightPlanSegmentType.Arrival
                                || v.segmentType === msfsSdk.FlightPlanSegmentType.Approach;
                        }, 5);
                        break;
                    default:
                        segmentIndex = this.findLastSegmentIndex(segments, (v) => {
                            return v.segmentType === msfsSdk.FlightPlanSegmentType.Enroute || v.segmentType === msfsSdk.FlightPlanSegmentType.Arrival
                                || v.segmentType === msfsSdk.FlightPlanSegmentType.Approach || v.segmentType === msfsSdk.FlightPlanSegmentType.Destination;
                        }, 1);
                        segmentIndex--;
                        break;
                }
            }
            return this.planInsertSegment(plan.planIndex, segmentIndex + 1, segmentType).segmentIndex;
        }
        /**
         * Method to remove all legs from a segment. The original segment is removed
         * and a new one is inserted in its place.
         * @param planIndex is the index of the plan to edit.
         * @param segmentIndex is the index of the segment to delete all legs from.
         * @param segmentType is the type if segment to delete all legs from, if known.
         * @returns The newly inserted empty segment.
         */
        planClearSegment(planIndex, segmentIndex, segmentType) {
            this.planRemoveSegment(planIndex, segmentIndex);
            return this.planInsertSegment(planIndex, segmentIndex, segmentType);
        }
        /**
         * Inserts a segment into the flight plan at the specified index and
         * reflows the subsequent segments.
         * @param planIndex The index of the plan to edit.
         * @param segmentIndex The index to insert the flight plan segment.
         * @param segmentType The type of segment this will be.
         * @param airway The airway this segment is made up of, if any
         * @param notify Whether or not to send notifications after the operation.
         * @returns The new flight plan segment.
         */
        planInsertSegment(planIndex, segmentIndex, segmentType = msfsSdk.FlightPlanSegmentType.Enroute, airway, notify = true) {
            const plan = this.getPlanToEdit(planIndex);
            const segment = plan.insertSegment(segmentIndex, segmentType, airway, notify);
            plan.calculate(plan.activeLateralLeg - 1);
            if (plan.directToData.segmentIndex >= 0 && segmentIndex <= plan.directToData.segmentIndex) {
                plan.setDirectToData(plan.directToData.segmentIndex + 1, plan.directToData.segmentLegIndex);
            }
            return segment;
        }
        /**
         * Removes a segment from the flight plan and reflows the segments following
         * the removed segment, not leaving an empty segment at the specified index.
         * @param planIndex The index of the plan to edit.
         * @param segmentIndex The index of the segment to remove.
         * @param notify Whether or not to send notifications after the operation.
         */
        planRemoveSegment(planIndex, segmentIndex, notify = true) {
            const plan = this.getPlanToEdit(planIndex);
            const segment = plan.getSegment(segmentIndex);
            const activeSegmentIndex = plan.getSegmentIndex(plan.activeLateralLeg);
            if (plan.directToData.segmentIndex >= 0) {
                if (segmentIndex < plan.directToData.segmentIndex) {
                    plan.setDirectToData(plan.directToData.segmentIndex - 1, plan.directToData.segmentLegIndex);
                }
                else if (segmentIndex === plan.directToData.segmentIndex) {
                    plan.setDirectToData(-1);
                }
            }
            // If the segment we are trying to delete is the active one,
            // then we need to do something to preserve the active legs so they aren't deleted.
            // We only need to do this for the Enroute segment, because if other segments are getting deleted,
            // their functions are already handling this.
            if (activeSegmentIndex === segmentIndex && !Simplane.getIsGrounded() && plan.length > 1 && segment.segmentType === msfsSdk.FlightPlanSegmentType.Enroute) {
                // I think this block of code is only supposed to run when called from the cleanupLegsAfterApproach() function
                const currentToLeg = plan.getLeg(plan.activeLateralLeg);
                const currentFromLeg = plan.getLeg(plan.activeLateralLeg - 1);
                const newToLeg = Object.assign({}, currentToLeg.leg);
                const newFromLeg = Object.assign({}, currentFromLeg.leg);
                const lastEnrouteSegmentIndex = this.findLastEnrouteSegmentIndex(plan);
                if (msfsSdk.BitFlags.isAll(currentToLeg.flags, exports.WT21LegDefinitionFlags.DirectTo)) {
                    const discoLeg = Object.assign({}, plan.getLeg(plan.activeLateralLeg - 2).leg);
                    plan.addLeg(lastEnrouteSegmentIndex, discoLeg, undefined, exports.WT21LegDefinitionFlags.DirectTo);
                    plan.addLeg(lastEnrouteSegmentIndex, newFromLeg, undefined, exports.WT21LegDefinitionFlags.DirectTo);
                    plan.addLeg(lastEnrouteSegmentIndex, newToLeg, undefined, exports.WT21LegDefinitionFlags.DirectTo | exports.WT21LegDefinitionFlags.DirectToTarget);
                }
                else {
                    plan.addLeg(lastEnrouteSegmentIndex, newFromLeg, undefined);
                    plan.addLeg(lastEnrouteSegmentIndex, newToLeg, undefined);
                }
                const newSegment = plan.getSegment(lastEnrouteSegmentIndex);
                const newActiveLegIndex = newSegment.offset + newSegment.legs.length - 1;
                plan.setCalculatingLeg(newActiveLegIndex - 2);
                plan.setLateralLeg(newActiveLegIndex);
            }
            else {
                const newActiveLegIndex = plan.activeLateralLeg - Utils.Clamp(plan.activeLateralLeg - segment.offset, 0, segment.legs.length);
                plan.setCalculatingLeg(newActiveLegIndex);
                plan.setLateralLeg(newActiveLegIndex);
            }
            plan.removeSegment(segmentIndex, notify);
            plan.calculate(plan.activeLateralLeg - 1);
        }
        /**
         * Checks if a leg is an XF leg terminating at a fix.
         * @param leg The leg to check.
         * @returns Whether the leg terminates at a fix.
         */
        static isXFLeg(leg) {
            return leg.type === msfsSdk.LegType.TF
                || leg.type === msfsSdk.LegType.DF
                || leg.type === msfsSdk.LegType.RF
                || leg.type === msfsSdk.LegType.CF
                || leg.type === msfsSdk.LegType.AF
                || leg.type === msfsSdk.LegType.HF
                || leg.type === msfsSdk.LegType.IF;
        }
        /**
         * Checks whether of two consecutive flight plan legs, the second is a duplicate of the first. The second leg is
         * considered a duplicate if and only if it is an IF, TF, or DF leg with the same terminator fix as the first leg,
         * which is also an IF, TF, or DF leg.
         * @param leg1 The first leg.
         * @param leg2 The second leg.
         * @returns whether the second leg is a duplicate of the first.
         */
        isDuplicateLeg(leg1, leg2) {
            if (leg1.type === msfsSdk.LegType.Discontinuity && leg2.type === msfsSdk.LegType.Discontinuity) {
                return true;
            }
            if (leg2.type !== msfsSdk.LegType.IF
                && leg2.type !== msfsSdk.LegType.DF
                && leg2.type !== msfsSdk.LegType.TF
                && leg2.type !== msfsSdk.LegType.CF) {
                return false;
            }
            return (leg1.type === msfsSdk.LegType.IF
                || leg1.type === msfsSdk.LegType.TF
                || leg1.type === msfsSdk.LegType.DF
                || leg1.type === msfsSdk.LegType.CF)
                && leg1.fixIcaoStruct.region === leg2.fixIcaoStruct.region
                && leg1.fixIcaoStruct.ident === leg2.fixIcaoStruct.ident
                && leg1.fixIcaoStruct.type === leg2.fixIcaoStruct.type;
        }
        /**
         * Checks whether of two consecutive flight plan legs, the second is an IF leg and is a duplicate of the first. The
         * IF leg is considered a duplicate if and only if its fix is the same as the fix at which the first leg terminates.
         * @param leg1 The first leg.
         * @param leg2 The second leg.
         * @returns whether the second leg is an duplicate IF leg of the first.
         */
        isDuplicateIFLeg(leg1, leg2) {
            if (leg2.type !== msfsSdk.LegType.IF) {
                return false;
            }
            if (leg1.type !== msfsSdk.LegType.TF
                && leg1.type !== msfsSdk.LegType.DF
                && leg1.type !== msfsSdk.LegType.RF
                && leg1.type !== msfsSdk.LegType.CF
                && leg1.type !== msfsSdk.LegType.AF
                && leg1.type !== msfsSdk.LegType.IF) {
                return false;
            }
            return WTLineFms.isDuplicateXFLeg(leg1, leg2);
        }
        /**
         * Checks whether of two consecutive flight plan legs, the second is an XF leg and is a duplicate of the first. The
         * XF leg is considered a duplicate if and only if its fix is the same as the fix at which the first leg terminates.
         * @param leg1 The first leg.
         * @param leg2 The second leg.
         * @returns whether the second leg is an duplicate XF leg of the first.
         */
        static isDuplicateXFLeg(leg1, leg2) {
            if (!WTLineFms.isXFLeg(leg1) || !WTLineFms.isXFLeg(leg2)) {
                return false;
            }
            return leg1.fixIcaoStruct.region === leg2.fixIcaoStruct.region
                && leg1.fixIcaoStruct.ident === leg2.fixIcaoStruct.ident
                && leg1.fixIcaoStruct.type === leg2.fixIcaoStruct.type;
        }
        /**
         * Merges two duplicate legs such that the new merged leg contains the fix type and altitude data from the source leg
         * and all other data is derived from the target leg.
         * @param target The target leg.
         * @param source The source leg.
         * @param fallbackToTarget If true, and the source leg does not define constraints, the target leg constraints can be retained.
         * @returns the merged leg.
         */
        mergeDuplicateLegData(target, source, fallbackToTarget = false) {
            const merged = msfsSdk.FlightPlan.createLeg(target);
            merged.fixTypeFlags |= source.fixTypeFlags;
            if (source.altDesc !== msfsSdk.AltitudeRestrictionType.Unused || !fallbackToTarget) {
                merged.altDesc = source.altDesc;
                merged.altitude1 = source.altitude1;
                merged.altitude2 = source.altitude2;
            }
            if (source.speedRestriction > 0 || !fallbackToTarget) {
                merged.speedRestriction = source.speedRestriction;
            }
            return merged;
        }
        /**
         * Deletes one of two consecutive duplicate legs. If one leg is in a procedure and the other is not, the leg that is
         * not in a procedure will be deleted. If the legs are in different procedures, the earlier leg will be deleted.
         * Otherwise, the later leg will be deleted. If the deleted leg is the target leg of a direct to, the legs in the
         * direct to sequence will be copied and moved to immediately follow the duplicate leg that was not deleted.
         * @param planIndex The index of the flight plan.
         * @param leg1 The first duplicate leg.
         * @param leg2 The second duplicate leg.
         * @returns the leg that was deleted, or null if neither leg was deleted.
         * @throws Error if direct to legs could not be updated.
         */
        planRemoveDuplicateLeg(planIndex, leg1, leg2) {
            const plan = this.getPlanToEdit(planIndex);
            const leg1Segment = plan.getSegmentFromLeg(leg1);
            const leg1Index = plan.getLegIndexFromLeg(leg1);
            const leg2Segment = plan.getSegmentFromLeg(leg2);
            const leg2Index = plan.getLegIndexFromLeg(leg2);
            if (!leg1Segment || !leg2Segment) {
                return null;
            }
            const isLeg1DirectToLeg = msfsSdk.BitFlags.isAll(leg1.flags, exports.WT21LegDefinitionFlags.DirectTo);
            const isLeg2DirectToLeg = msfsSdk.BitFlags.isAll(leg2.flags, exports.WT21LegDefinitionFlags.DirectTo);
            const dupDirectToLeg = isLeg1DirectToLeg ? leg1
                : isLeg2DirectToLeg ? leg2
                    : null;
            if (dupDirectToLeg) {
                if (dupDirectToLeg.leg.type === msfsSdk.LegType.IF) {
                    // Technically this should never happen.
                    return null;
                }
                else {
                    // If one of the duplicates is the second leg in a direct to sequence, then the true duplicated leg is the
                    // target leg of the DTO. In this case, we call this method with the DTO target leg replacing the DTO leg.
                    const dtoTargetLeg = plan.getSegment(plan.directToData.segmentIndex).legs[plan.directToData.segmentLegIndex];
                    return isLeg1DirectToLeg ? this.planRemoveDuplicateLeg(plan.planIndex, dtoTargetLeg, leg2) : this.planRemoveDuplicateLeg(plan.planIndex, leg1, dtoTargetLeg);
                }
            }
            const isLeg1InProc = leg1Segment.segmentType !== msfsSdk.FlightPlanSegmentType.Enroute;
            const isLeg2InProc = leg2Segment.segmentType !== msfsSdk.FlightPlanSegmentType.Enroute;
            let toDeleteSegment;
            let toDeleteIndex;
            let toDeleteLeg;
            // If leg2 doesn't contain an actual path and leg1 does, we want to keep the path.
            if (isLeg1InProc && isLeg2InProc && leg2.leg.type === msfsSdk.LegType.IF && leg1.leg.type !== msfsSdk.LegType.IF) {
                toDeleteSegment = leg2Segment;
                toDeleteIndex = leg2Index - leg2Segment.offset;
                leg1.leg = this.mergeDuplicateLegData(leg1.leg, leg2.leg);
                toDeleteLeg = leg2;
            }
            else if ((!isLeg1InProc && isLeg2InProc)
                || (isLeg1InProc && isLeg2InProc && leg1Segment !== leg2Segment)
                || msfsSdk.BitFlags.isAny(leg2.leg.fixTypeFlags, msfsSdk.FixTypeFlags.FAF | msfsSdk.FixTypeFlags.MAP)) {
                toDeleteSegment = leg1Segment;
                toDeleteIndex = leg1Index - leg1Segment.offset;
                toDeleteLeg = leg1;
            }
            else {
                toDeleteSegment = leg2Segment;
                toDeleteIndex = leg2Index - leg2Segment.offset;
                // TODO Probably shouldn't modify the LegDefinition like this,
                // TODO because events won't fire and things won't know that it changed.
                leg1.leg = this.mergeDuplicateLegData(leg1.leg, leg2.leg);
                toDeleteLeg = leg2;
            }
            if (toDeleteIndex >= 0) {
                const dtoTargetLeg = plan.directToData.segmentIndex < 0 ? null : plan.getSegment(plan.directToData.segmentIndex).legs[plan.directToData.segmentLegIndex];
                const needMoveDtoLegs = toDeleteLeg === dtoTargetLeg;
                if (needMoveDtoLegs) {
                    const isDtoExistingActive = this.getDirectToState() === exports.DirectToState.TOEXISTING;
                    // If the removed leg was the target leg of a DTO existing, we need to shift the DTO legs to target the leg
                    // that was not removed.
                    const oldDiscoLeg = plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex + 1);
                    const oldDtoLeg1 = plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex + 1);
                    const oldDtoLeg2 = plan.removeLeg(plan.directToData.segmentIndex, plan.directToData.segmentLegIndex + 1);
                    if (!oldDtoLeg1 || !oldDtoLeg2 || !oldDiscoLeg) {
                        throw new Error(`Fms: Could not remove direct to legs starting at segment index ${plan.directToData.segmentIndex}, leg index ${plan.directToData.segmentLegIndex} during duplicate leg resolution.`);
                    }
                    const preservedLeg = toDeleteLeg === leg1 ? leg2 : leg1;
                    const preservedLegIndex = plan.getLegIndexFromLeg(preservedLeg);
                    const newTargetSegmentIndex = plan.getSegmentIndex(preservedLegIndex);
                    const newTargetSegmentLegIndex = preservedLegIndex - plan.getSegment(newTargetSegmentIndex).offset;
                    plan.setDirectToData(newTargetSegmentIndex, newTargetSegmentLegIndex);
                    plan.addLeg(newTargetSegmentIndex, msfsSdk.FlightPlan.createLeg(oldDiscoLeg.leg), newTargetSegmentLegIndex + 1, exports.WT21LegDefinitionFlags.DirectTo);
                    plan.addLeg(newTargetSegmentIndex, msfsSdk.FlightPlan.createLeg(oldDtoLeg1.leg), newTargetSegmentLegIndex + 2, exports.WT21LegDefinitionFlags.DirectTo);
                    plan.addLeg(newTargetSegmentIndex, msfsSdk.FlightPlan.createLeg(oldDtoLeg2.leg), newTargetSegmentLegIndex + 3, exports.WT21LegDefinitionFlags.DirectTo | exports.WT21LegDefinitionFlags.DirectToTarget);
                    if (isDtoExistingActive) {
                        plan.setLateralLeg(preservedLegIndex + 3);
                    }
                }
                const success = this.planRemoveLeg(plan.planIndex, toDeleteSegment.segmentIndex, toDeleteIndex, true, false, needMoveDtoLegs);
                if (success) {
                    return toDeleteLeg;
                }
            }
            return null;
        }
        /**
         * Sets the approach details for the loaded approach and sends an event across the bus.
         * @param approachLoaded Whether an approach is loaded.
         * @param approachType The approach type.
         * @param approachRnavType The approach RNAV type.
         * @param approachIsActive Whether the approach is active.
         * @param approachIsCircling Whether the approach is a circling approach.
         * @param referenceFacility The reference navaid for the approach.
         */
        setApproachDetails(approachLoaded, approachType, approachRnavType, approachIsActive, approachIsCircling, referenceFacility) {
            const approachDetails = {
                approachLoaded: approachLoaded !== undefined ? approachLoaded : this.approachDetails.approachLoaded,
                approachType: approachType !== undefined ? approachType : this.approachDetails.approachType,
                approachRnavType: approachRnavType !== undefined ? approachRnavType : this.approachDetails.approachRnavType,
                approachIsActive: approachIsActive !== undefined ? approachIsActive : this.approachDetails.approachIsActive,
                approachIsCircling: approachIsCircling !== undefined ? approachIsCircling : this.approachDetails.approachIsCircling,
                referenceFacility: referenceFacility !== undefined ? referenceFacility : this.approachDetails.referenceFacility,
            };
            if (approachDetails.approachIsActive && !approachDetails.approachLoaded) {
                this.checkApproachState();
                return;
            }
            this.approachDetails = approachDetails;
            this.bus.getPublisher().pub('approach_details_set', this.approachDetails, true);
            this.bus.getPublisher().pub('approach_available', approachDetails.approachIsActive && approachDetails.approachLoaded, true);
            this.bus.getPublisher().pub('approach_supports_gp', this.doesApproachSupportGp(), true);
        }
        /**
         * Clears the approach details
         */
        clearApproachDetails() {
            this.setApproachDetails(false, ApproachType.APPROACH_TYPE_UNKNOWN, msfsSdk.RnavTypeFlags.None, false, false, null);
        }
        /**
         * Checks whether the approach details indicate that vertical guidance (GP) can be supported.
         * @returns whether or not vertical guidance is supported.
         */
        doesApproachSupportGp() {
            if (this.approachDetails.approachLoaded && this.approachDetails.approachIsActive && !this.approachDetails.approachIsCircling) {
                switch (this.approachDetails.approachType) {
                    case ApproachType.APPROACH_TYPE_GPS:
                    case ApproachType.APPROACH_TYPE_RNAV:
                    case msfsSdk.AdditionalApproachType.APPROACH_TYPE_VISUAL:
                        return true;
                }
            }
            return false;
        }
        /**
         * Checks if an RNAV approach can be activated in the AP.
         * @param cdiScaling The current CDI Scaling Label
         * @returns Whether approach can activate.
         */
        canApproachActivate(cdiScaling = this.cdiScaleLabel.get()) {
            const apprModeAvailable = cdiScaling === exports.CDIScaleLabel.Terminal || cdiScaling === exports.CDIScaleLabel.TerminalArrival || cdiScaling === exports.CDIScaleLabel.Approach;
            return this.approachDetails.approachLoaded && apprModeAvailable;
        }
        /**
         * Checks if a given leg type should be follow by a discontinuity when stringing a procedure.
         * @param legType The leg type to check.
         * @returns true if a discontinuity should be inserted after the leg.
         */
        shouldDiscontinuityFollowLeg(legType) {
            return legType === msfsSdk.LegType.FM || legType === msfsSdk.LegType.VM;
        }
    }
    WTLineFms.geoPointCache = [new msfsSdk.GeoPoint(0, 0)];

    /**
     * A (legacy) default implementation of {@link WTLineFlightPlanRepository}
     */
    class WTLineLegacyDefaultFlightPlanRepository {
        /**
         * Ctor
         * @param flightPlanner the flight planner instance
         */
        constructor(flightPlanner) {
            this.flightPlanner = flightPlanner;
            this.planInMod = msfsSdk.Subject.create(false);
        }
        /**
         * Creates a MOD flight plan
         * @param fromIndex the flight plan index to copy the new MOD plan from
         * @param targetIndex the flight plan index to create the new MOD plan at
         * @returns the new MOD plan
         */
        createModFlightPlan(fromIndex, targetIndex) {
            if (!this.planInMod.get()) {
                this.flightPlanner.copyFlightPlan(fromIndex, targetIndex, true);
                this.getFlightPlan(targetIndex).calculate(0);
                this.planInMod.set(true);
            }
            return this.getFlightPlan(targetIndex);
        }
        /** @inheritDoc */
        initFlightPlans() {
            this.flightPlanner.createFlightPlan(exports.WTLineLegacyFlightPlans.Active);
            this.flightPlanner.createFlightPlan(exports.WTLineLegacyFlightPlans.Mod);
            this.flightPlanner.createFlightPlan(exports.WTLineLegacyFlightPlans.Secondary);
            WTLineFmsUtils.emptyFlightPlan(this.getFlightPlan(exports.WTLineLegacyFlightPlans.Active));
            WTLineFmsUtils.emptyFlightPlan(this.getFlightPlan(exports.WTLineLegacyFlightPlans.Secondary));
        }
        /** @inheritDoc */
        copyModPlanIntoActivePlan() {
            this.flightPlanner.copyFlightPlan(exports.WTLineLegacyFlightPlans.Mod, exports.WTLineLegacyFlightPlans.Active);
        }
        /** @inheritDoc */
        emptyModFlightPlans() {
            WTLineFmsUtils.emptyFlightPlan(this.getFlightPlan(exports.WTLineLegacyFlightPlans.Mod));
            WTLineFmsUtils.setFlightPlanProcedureIdents(this.getFlightPlan(exports.WTLineLegacyFlightPlans.Mod), {
                departureIdent: null,
                departureEnrouteTransitionIdent: null,
                arrivalIdent: null,
                arrivalEnrouteTransitionIdent: null,
                approachIdent: null,
                approachTransitionIdent: null,
            });
        }
        /**
         * Copies the active flight plan into the secondary flight plan.
         */
        copyActivePlanIntoSecondaryPlan() {
            this.flightPlanner.copyFlightPlan(exports.WTLineLegacyFlightPlans.Active, exports.WTLineLegacyFlightPlans.Secondary);
        }
        /**
         * Activates the secondary flight plan.
         */
        activateSecondaryPlan() {
            this.flightPlanner.copyFlightPlan(exports.WTLineLegacyFlightPlans.Secondary, exports.WTLineLegacyFlightPlans.Mod);
            this.planInMod.set(true);
        }
        /** @inheritDoc */
        getFlightPlan(index) {
            return this.flightPlanner.getFlightPlan(index);
        }
        /** @inheritDoc */
        getPlanIndexToEdit(index) {
            if (this.isMainPlanIndex(index)) {
                const modPlanIndex = this.getModPlanIndex(index);
                if (modPlanIndex !== null) {
                    return this.createModFlightPlan(index, modPlanIndex).planIndex;
                }
                // Otherwise Don't need a MOD for this plan
            }
            return index;
        }
        /** @inheritDoc */
        getPlanToEdit(index) {
            return this.getFlightPlan(this.getPlanIndexToEdit(index));
        }
        /** @inheritDoc */
        getPlanIndexToDisplay(index) {
            if (this.isMainPlanIndex(index)) {
                const modPlanIndex = this.getModPlanIndex(index);
                if (modPlanIndex !== null && this.planInMod.get()) {
                    return modPlanIndex;
                }
                // Otherwise Don't need a MOD for this plan
            }
            return index;
        }
        /** @inheritDoc */
        getPlanToDisplay(index) {
            return this.getFlightPlan(this.getPlanIndexToDisplay(index));
        }
        /** @inheritDoc */
        getModPlanIndex(index) {
            if (index === exports.WTLineLegacyFlightPlans.Active) {
                return exports.WTLineLegacyFlightPlans.Mod;
            }
            return null;
        }
        /** @inheritDoc */
        isMainPlanIndex(index) {
            return index === exports.WTLineLegacyFlightPlans.Active || index === exports.WTLineLegacyFlightPlans.Secondary;
        }
        /** @inheritDoc */
        isPlanIndexSecondaryPlan(mainIndex) {
            return mainIndex === exports.WTLineLegacyFlightPlans.Secondary;
        }
        /** @inheritDoc */
        isPlanIndexModPlan(index) {
            return index === exports.WTLineLegacyFlightPlans.Mod;
        }
    }

    /**
     * Legacy enum to provide backwards-compatibility with the WT21 FMS_MESSAGE_ID
     *
     * @deprecated this only serves for backward compatibility
     */
    exports.WTLineLegacyMessageIDs = void 0;
    (function (WTLineLegacyMessageIDs) {
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["RESET_INITIAL_POS"] = 0] = "RESET_INITIAL_POS";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["INITIALIZE_POSITION"] = 1] = "INITIALIZE_POSITION";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["NO_FLIGHT_PLAN"] = 2] = "NO_FLIGHT_PLAN";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["FPLN_DISCONTINUITY"] = 3] = "FPLN_DISCONTINUITY";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["DISCONTINUITY"] = 4] = "DISCONTINUITY";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["CHECK_SPEED"] = 5] = "CHECK_SPEED";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["CHK_ALT_SEL"] = 6] = "CHK_ALT_SEL";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["HOLD"] = 7] = "HOLD";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["TOD"] = 8] = "TOD";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["OCEANIC"] = 9] = "OCEANIC";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["TERM"] = 10] = "TERM";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["LV_TERM"] = 11] = "LV_TERM";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["LPV_TERM"] = 12] = "LPV_TERM";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["APPR"] = 13] = "APPR";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["GPS_APPR"] = 14] = "GPS_APPR";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["LV_APPR"] = 15] = "LV_APPR";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["LPV_APPR"] = 16] = "LPV_APPR";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["SEQ_INHB"] = 17] = "SEQ_INHB";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["LOC_WILL_BE_TUNED"] = 18] = "LOC_WILL_BE_TUNED";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["CHECK_LOC_TUNING"] = 19] = "CHECK_LOC_TUNING";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["PATH_BELOW_AC"] = 20] = "PATH_BELOW_AC";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["NO_VPATH_VECTORS"] = 21] = "NO_VPATH_VECTORS";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["NO_VPATH_CONDITION"] = 22] = "NO_VPATH_CONDITION";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["NO_VPATH_PILOT_CMD"] = 23] = "NO_VPATH_PILOT_CMD";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["NO_VPATH_TAE"] = 24] = "NO_VPATH_TAE";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["NO_VPATH_XTK"] = 25] = "NO_VPATH_XTK";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["NO_VPATH_THIS_LEG"] = 26] = "NO_VPATH_THIS_LEG";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["CHECK_FPLN_ALT"] = 27] = "CHECK_FPLN_ALT";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["DECELERATE"] = 28] = "DECELERATE";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["UNABLE_NEXT_ALT"] = 29] = "UNABLE_NEXT_ALT";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["KBINPUTACTIVE"] = 30] = "KBINPUTACTIVE";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["DLFPLNLOADED"] = 31] = "DLFPLNLOADED";
        WTLineLegacyMessageIDs[WTLineLegacyMessageIDs["DLFPLNFAIL"] = 32] = "DLFPLNFAIL";
    })(exports.WTLineLegacyMessageIDs || (exports.WTLineLegacyMessageIDs = {}));

    // TODO Add FMS LVars to field jsdocs
    /** These are the fields that should be exposed by NavSources and NavIndicators.
     * Not all fields will be used by all the different Nav Sources.
     * To add a new field, just add it to NavBaseFields,
     * then add some code to each of the different NavSources to keep that field updated.
     * Don't use this class directly.
     * Every Subject should be able to be set to null, so that when the source is set to null, all the fields cna be nulled.
     * This isn't abstract so that we can instantiate it in one place to help generate setters. */
    class NavBaseFields {
        constructor() {
            /** Always points to the curently tuned station or next waypoint/fix.
             * NAV RADIAL, ADF RADIAL */
            this.bearing = msfsSdk.Subject.create(null);
            /** Either points towards the next waypoint (GPS/FMS),
             * displays the course selected by the course knob (VOR),
             * or displays the fixed course of a localizer (ILS).
             * NAV OBS, L:WTAP_LNav_DTK_Mag */
            this.course = msfsSdk.Subject.create(null);
            /** The fixed course of a localizer when available (ILS).
             * Is null when `hasLocalizer` is false.
             * Only for NAV source types.
             * NAV LOCALIZER */
            this.localizerCourse = msfsSdk.Subject.create(null);
            /** Whether the tuned station is a localizer or not.
             * This can be true even if `hasLocalizer` is false,
             * because this can be based on the frequency alone.
             * Only for NAV source types.
             * NAV LOCALIZER. */
            this.isLocalizer = msfsSdk.Subject.create(null);
            /** Whether the nav source is receiving a valid localizer signal.
             * Only for NAV source types.
             * NAV HAS LOCALIZER */
            this.hasLocalizer = msfsSdk.Subject.create(null);
            /** DME, distance to the station or next waypoint.
             * Is null when source is NAV and `hasDme` is false.
             * NAV DME, ADF DISTANCE, L:WTAP_LNav_DIS */
            this.distance = msfsSdk.Subject.create(null);
            /** Whether the source is receiving a valid DME signal.
             * Only for NAV source types.
             * NAV HAS DME */
            this.hasDme = msfsSdk.Subject.create(null);
            /** The ICAO ident of the station or waypoint.
             * NAV IDENT, or flight plan */
            this.ident = msfsSdk.Subject.create(null);
            /** Whether the source is receiving a nav signal.
             * Only for NAV source types.
             * NAV HAS NAV. */
            this.hasNav = msfsSdk.Subject.create(null);
            /** The active frequency that the nav source is tuned to.
             * Only for NAV and ADF source types.
             * NAV ACTIVE FREQUENCY, ADF ACTIVE FREQUENCY. */
            this.activeFrequency = msfsSdk.Subject.create(null);
            /** Normalized and scaled lateral deviation (-1, 1).
             * NAV CDI, L:WTAP_LNav_XTK */
            this.lateralDeviation = msfsSdk.Subject.create(null);
            /** Normalized and scaled vertical deviation (-1, 1).
             * NAV GLIDE SLOPE ERROR, L:WTAP_VNav_Vertical_Deviation, L:WTAP_LPV_Vertical_Deviation */
            this.verticalDeviation = msfsSdk.Subject.create(null);
            /** Whether the source is receiving glideslope information.
             * Only for NAV source types.
             * NAV HAS GLIDE SLOPE. */
            this.hasGlideSlope = msfsSdk.Subject.create(null);
            /** TTG, estimated time remaining until aircraft reaches next fix. // TODO Implement this */
            this.timeToGo = msfsSdk.Subject.create(null);
            /** Whether course is pointing TO or FROM the station (VOR),
             * or if the aircraft heading is within 90 degress of the desired track (GPS).
             * NAV TOFROM, // TODO FMS VAR? */
            this.toFrom = msfsSdk.Subject.create(null);
            /** The current CDI scale, in nautical miles.
             * Only for GPS source types.
             * L:WTAP_LNav_CDI_Scale */
            this.lateralDeviationScaling = msfsSdk.Subject.create(null);
            /** A readable string/enum that shows the name of current scaling being applied to lateral deviation.
             * Only for GPS source types.
             * L:WTAP_LNav_CDI_Scale_Label */
            this.lateralDeviationScalingLabel = msfsSdk.Subject.create(null);
        }
    }
    /** Base class for NavSourceBase and NavIndicator. */
    class NavBase extends NavBaseFields {
        /** Creates a Map of setters to make unsubbing and subbing easy. */
        constructor() {
            super();
            /** An automatically generated map of setters to make it easy to set, sub, and unsub,
             * getting around having to call .bind(). */
            this.setters = new Map();
            Object.keys(new NavBaseFields()).forEach((key) => {
                this.setters.set(key, { setter: this[key].set.bind(this[key]) });
            });
        }
    }

    /* eslint-disable @typescript-eslint/ban-types */
    /** Represent a navigation indicator, like a course needle or bearing pointer.
     * Can only be pointed to 1 nav source at a time.
     * Gives visual components a single thing to subscribe to, while the actual source can be easily changed. */
    class NavIndicator extends NavBase {
        /** NavIndicator constructor.
         * @param navSources The possible nav sources that could be pointed to.
         * @param sourceName The initial source to use, if any.
         */
        constructor(navSources, sourceName = null) {
            super();
            this.navSources = navSources;
            this._source = msfsSdk.Subject.create(null);
            /** The nav source that is feeding data into the indicator fields.
             * Can only be changed with the {@link setSource} function. */
            this.source = this._source;
            this.setSource(sourceName);
        }
        /** Changes the source of this indicator.
         * All subjects will be republished with the current info from the new source.
         * @param newSourceName Name of new source, if any.
         */
        setSource(newSourceName) {
            const oldSource = this.source.get();
            if (oldSource && oldSource.name === newSourceName) {
                return;
            }
            if (oldSource === null && newSourceName === null) {
                return;
            }
            const newSource = (newSourceName ? this.navSources.get(newSourceName) : null);
            if (oldSource) {
                this.setters.forEach((setter) => {
                    if (setter.sub) {
                        setter.sub.destroy();
                        setter.sub = undefined;
                    }
                });
            }
            this._source.set(newSource);
            if (newSource) {
                this.setters.forEach((setter, key) => {
                    setter.sub = newSource[key].sub(setter.setter, true);
                });
            }
            else {
                this.setters.forEach((setter) => {
                    setter.setter(null);
                });
            }
        }
    }
    /** Holds the nav indicators. */
    class NavIndicators {
        /** NavIndicators constructor.
         * @param indicators The nav indicators to hold. */
        constructor(indicators = new Map()) {
            this.indicators = indicators;
        }
        /** @inheritdoc */
        init() {
            // todo
        }
        /** @inheritdoc */
        onUpdate() {
            // todo
        }
        /** Gets a nav indicator.
         * @param key The name of the indicator to get.
         * @returns The indicator.
         * @throws Error if indicator not found.
         */
        get(key) {
            const indicator = this.indicators.get(key);
            if (!indicator) {
                throw new Error('no nav indicator exists with given key: ' + key);
            }
            else {
                return indicator;
            }
        }
    }

    /** Base class for NavSources that are meant to be used by NavIndicators.
     * A NavSource subscribes to SimVars and updates the NavBaseFields accordingly. */
    class NavSourceBase extends NavBase {
        /** The NavSourceBase constructor.
         * @param bus The event bus.
         * NavSources need to tell the publisher what to subscribe to.
         * @param name The name of the nav source. Ex: NAV1, ADF, FMS2.
         * @param index The index of the nav source. Ex: 1 for NAV1, or 2 for FMS2, or 1 for ADF.
         */
        constructor(bus, name, index) {
            super();
            this.bus = bus;
            this.name = name;
            this.index = index;
        }
    }
    // TODO Does this need to be an instrument?
    /** Holds the available Nav Sources that NavIndicators can use. */
    class NavSources {
        /** NavSources constructor.
         * @param sources The nav sources. */
        constructor(...sources) {
            this.sources = sources;
        }
        /** @inheritdoc */
        init() {
            // TODO
        }
        /** @inheritdoc */
        onUpdate() {
            // TODO
        }
        /** Gets a nav source.
         * @param name Name of source.
         * @returns The source.
         * @throws Error if name not found.
         */
        get(name) {
            const indicator = this.sources.find(x => x.name === name);
            if (!indicator) {
                throw new Error('no nav source exists with given name: ' + name);
            }
            else {
                return indicator;
            }
        }
    }

    /** Represents an ADF radio, subscribes to the ADF SimVars. */
    class AdfRadioSource extends NavSourceBase {
        /** @inheritdoc */
        constructor(bus, name, index) {
            super(bus, name, index);
            this.heading = msfsSdk.Subject.create(0);
            this.adfRadial = msfsSdk.Subject.create(0);
            this.adfSignal = msfsSdk.Subject.create(0);
            this.updateBearing = () => {
                if (this.adfSignal.get() === 0) {
                    this.bearing.set(null);
                }
                else {
                    const newBearing = this.adfRadial.get() + this.heading.get();
                    this.bearing.set(newBearing);
                }
            };
            const adc = this.bus.getSubscriber();
            adc.on('hdg_deg')
                .withPrecision(2)
                .handle(this.heading.set.bind(this.heading));
            const navComSubscriber = this.bus.getSubscriber();
            navComSubscriber.on(`adf_bearing_${index}`).withPrecision(2).handle(this.adfRadial.set.bind(this.adfRadial));
            navComSubscriber.on(`adf_signal_${index}`).withPrecision(0).handle(this.adfSignal.set.bind(this.adfSignal));
            const navComSimVarsSubscriber = this.bus.getSubscriber();
            navComSimVarsSubscriber.on(`adf_active_frequency_${index}`).whenChanged().handle(this.activeFrequency.set.bind(this.activeFrequency));
            this.heading.sub(this.updateBearing);
            this.adfRadial.sub(this.updateBearing);
            this.adfSignal.sub(this.updateBearing);
        }
        /** @inheritdoc */
        getType() {
            return msfsSdk.NavSourceType.Adf;
        }
    }

    const navigationSettings = [
        {
            name: 'lastFmsPos',
            defaultValue: '0,0',
        },
        {
            name: 'advisoryVnavEnabled',
            defaultValue: true
        },
        {
            name: 'bearingPointer1Source',
            defaultValue: false,
        },
        {
            name: 'bearingPointer2Source',
            defaultValue: false,
        },
    ];
    /** Utility class for retrieving the navigation user setting managers. */
    class WTLineNavigationUserSettings {
        /**
         * Retrieves a manager for navigation user settings.
         * @param bus The event bus.
         * @returns a manager for navigation user settings.
         */
        static getManager(bus) {
            var _a;
            return (_a = WTLineNavigationUserSettings.INSTANCE) !== null && _a !== void 0 ? _a : (WTLineNavigationUserSettings.INSTANCE = new msfsSdk.DefaultUserSettingManager(bus, navigationSettings));
        }
    }

    /* eslint-disable @typescript-eslint/no-non-null-assertion */
    /** Represents a GPS/FMS source, subscribes to the custom FMS LVars. */
    class GpsSource extends NavSourceBase {
        /** @inheritdoc */
        constructor(bus, name, index, flightPlanner) {
            super(bus, name, index);
            this.flightPlanner = flightPlanner;
            this.lnavIsTracking = msfsSdk.Subject.create(false);
            this.lnavBrgMag = msfsSdk.Subject.create(0);
            this.lnavDis = msfsSdk.Subject.create(0);
            this.lnavDtkMag = msfsSdk.Subject.create(0);
            this.lnavXtk = msfsSdk.Subject.create(0);
            this.vnavVDev = msfsSdk.Subject.create(0);
            this.vnavLpvVDev = msfsSdk.Subject.create(0);
            this.vnavState = msfsSdk.Subject.create(msfsSdk.VNavState.Disabled);
            this.vnavApproachMode = msfsSdk.Subject.create(msfsSdk.ApproachGuidanceMode.None);
            this.vnavPathAvailable = msfsSdk.Subject.create(false);
            this.advisoryVnavSetting = WTLineNavigationUserSettings.getManager(this.bus).getSetting('advisoryVnavEnabled');
            this.updateBearing = () => {
                if (!this.lnavIsTracking.get()) {
                    this.bearing.set(null);
                }
                else {
                    this.bearing.set(this.lnavBrgMag.get());
                }
            };
            this.updateDistance = () => {
                if (!this.lnavIsTracking.get()) {
                    this.distance.set(null);
                }
                else {
                    this.distance.set(this.lnavDis.get());
                }
            };
            this.updateCourse = () => {
                if (!this.lnavIsTracking.get()) {
                    this.course.set(null);
                }
                else {
                    this.course.set(this.lnavDtkMag.get());
                }
            };
            this.updateLateralDeviation = () => {
                const scaling = this.lateralDeviationScaling.get();
                if (!this.lnavIsTracking.get() || scaling === null) {
                    this.lateralDeviation.set(null);
                }
                else {
                    const xtk = this.lnavXtk.get();
                    const newDeviation = msfsSdk.NavMath.clamp(xtk / scaling, -1, 1);
                    this.lateralDeviation.set(-newDeviation);
                }
            };
            this.updateVerticalDeviation = () => {
                const lpvVDev = this.vnavLpvVDev.get();
                const gpAvailable = lpvVDev >= -1000 && lpvVDev <= 1000;
                const isVNavModeDisabled = this.vnavState.get() <= msfsSdk.VNavState.Enabled_Inactive;
                const showVnavVdev = this.vnavPathAvailable.get() && (!isVNavModeDisabled || this.advisoryVnavSetting.value);
                let vdev = showVnavVdev ? this.vnavVDev.get() : null;
                const isGpActiveApproachMode = this.vnavApproachMode.get() === msfsSdk.ApproachGuidanceMode.GPActive;
                if (isGpActiveApproachMode || (isVNavModeDisabled && gpAvailable)) {
                    vdev = lpvVDev;
                }
                if (vdev === null) {
                    this.verticalDeviation.set(null);
                    return;
                }
                // TODO vertical deviation scaling?
                const newDeviation = msfsSdk.NavMath.clamp(vdev / -750, -1, 1);
                this.verticalDeviation.set(newDeviation);
            };
            this.handleEffectiveLegIndex = (effectiveLegIndex) => {
                if (this.flightPlanner.hasFlightPlan(0) && effectiveLegIndex >= 0) {
                    const plan = this.flightPlanner.getFlightPlan(0);
                    const leg = plan.tryGetLeg(effectiveLegIndex);
                    this.ident.set((leg === null || leg === void 0 ? void 0 : leg.name) || null);
                }
                else {
                    this.ident.set(null);
                }
            };
            const lnav = this.bus.getSubscriber();
            lnav.on('lnav_is_tracking').whenChanged().handle(this.lnavIsTracking.set.bind(this.lnavIsTracking));
            lnav.on('lnavdata_waypoint_bearing_mag').whenChanged().handle(this.lnavBrgMag.set.bind(this.lnavBrgMag));
            lnav.on('lnavdata_waypoint_distance').whenChanged().handle(this.lnavDis.set.bind(this.lnavDis));
            lnav.on('lnavdata_dtk_mag').whenChanged().handle(this.lnavDtkMag.set.bind(this.lnavDtkMag));
            lnav.on('lnavdata_xtk').whenChanged().handle(this.lnavXtk.set.bind(this.lnavXtk));
            lnav.on('lnavdata_cdi_scale').whenChanged().handle(this.setters.get('lateralDeviationScaling').setter);
            lnav.on('lnavdata_cdi_scale_label').whenChanged().handle(this.setters.get('lateralDeviationScalingLabel').setter);
            lnav.on('lnavdata_nominal_leg_index').whenChanged().handle(this.handleEffectiveLegIndex);
            this.lnavIsTracking.sub(this.updateBearing);
            this.lnavBrgMag.sub(this.updateBearing);
            this.lnavIsTracking.sub(this.updateDistance);
            this.lnavDis.sub(this.updateDistance);
            this.lnavIsTracking.sub(this.updateCourse);
            this.lnavDtkMag.sub(this.updateCourse);
            this.lnavIsTracking.sub(this.updateLateralDeviation);
            this.lnavXtk.sub(this.updateLateralDeviation);
            this.lateralDeviationScaling.sub(this.updateLateralDeviation);
            const vnav = this.bus.getSubscriber();
            vnav.on('vnav_vertical_deviation').whenChangedBy(1).handle(this.vnavVDev.set.bind(this.vnavVDev));
            vnav.on('gp_vertical_deviation').whenChangedBy(1).handle(this.vnavLpvVDev.set.bind(this.vnavLpvVDev));
            vnav.on('vnav_state').whenChanged().handle(this.vnavState.set.bind(this.vnavState));
            vnav.on('gp_approach_mode').whenChanged().handle(this.vnavApproachMode.set.bind(this.vnavApproachMode));
            vnav.on('vnav_path_available').whenChanged().handle(this.vnavPathAvailable.set.bind(this.vnavPathAvailable));
            this.vnavVDev.sub(this.updateVerticalDeviation);
            this.vnavLpvVDev.sub(this.updateVerticalDeviation);
            this.vnavState.sub(this.updateVerticalDeviation);
            this.vnavApproachMode.sub(this.updateVerticalDeviation);
            this.vnavPathAvailable.sub(this.updateVerticalDeviation);
        }
        /** @inheritdoc */
        getType() {
            return msfsSdk.NavSourceType.Gps;
        }
    }

    /* eslint-disable @typescript-eslint/no-non-null-assertion */
    /** Represents a NAV radio, subscribes to the NAV SimVars. */
    class NavRadioNavSource extends NavSourceBase {
        /** @inheritdoc */
        constructor(bus, name, index) {
            super(bus, name, index);
            this.glideSlopeErrorDegrees = msfsSdk.Subject.create(0);
            this.navLocalizerCrsRad = msfsSdk.Subject.create(0);
            this.navCdi = msfsSdk.Subject.create(0);
            this.navDme = msfsSdk.Subject.create(0);
            this.navRadial = msfsSdk.Subject.create(0);
            this.updateDistance = () => {
                this.distance.set(this.hasDme.get() ? this.navDme.get() : null);
            };
            this.updateIsLocalizer = () => {
                var _a;
                const navHasLocalizer = this.hasLocalizer.get();
                const _isLocalizerFrequency = msfsSdk.RadioUtils.isLocalizerFrequency((_a = this.activeFrequency.get()) !== null && _a !== void 0 ? _a : 0);
                this.isLocalizer.set(navHasLocalizer || _isLocalizerFrequency);
            };
            this.updateLocalizerCourse = () => {
                this.localizerCourse.set(this.hasLocalizer.get()
                    ? this.navLocalizerCrsRad.get() * Avionics.Utils.RAD2DEG
                    : null);
            };
            /** The user may change the course manually after slewing, this is fine.
             * It won't affect guidance or the deviation indicators. */
            this.trySlewObs = () => {
                const course = this.localizerCourse.get();
                if (this.hasLocalizer.get() && course !== null) {
                    SimVar.SetSimVarValue(`K:VOR${this.index}_SET`, 'number', Math.round(course));
                }
            };
            this.updateVerticalDeviation = () => {
                this.verticalDeviation.set(this.getVerticalDeviation());
            };
            this.updateBearing = () => {
                if (!this.hasNav.get()) {
                    this.bearing.set(null);
                }
                else {
                    const radialDegrees = this.navRadial.get();
                    const bearing = (radialDegrees + 180) % 360;
                    this.bearing.set(bearing);
                }
            };
            this.updateLateralDeviation = () => {
                this.lateralDeviation.set(this.getLateralDeviation());
            };
            const navComSubscriber = this.bus.getSubscriber();
            navComSubscriber.on(`nav_dme_${index}`).whenChanged().handle(this.navDme.set.bind(this.navDme));
            navComSubscriber.on(`nav_has_dme_${index}`).whenChanged().handle(this.setters.get('hasDme').setter);
            navComSubscriber.on(`nav_ident_${index}`).whenChanged().handle(this.setters.get('ident').setter);
            navComSubscriber.on(`nav_localizer_${index}`).whenChanged().handle(this.setters.get('hasLocalizer').setter);
            navComSubscriber.on(`nav_localizer_crs_${index}`).whenChanged().handle(this.navLocalizerCrsRad.set.bind(this.navLocalizerCrsRad));
            navComSubscriber.on(`nav_gs_error_${index}`).whenChanged().handle(this.glideSlopeErrorDegrees.set.bind(this.glideSlopeErrorDegrees));
            navComSubscriber.on(`nav_glideslope_${index}`).whenChanged().handle(this.setters.get('hasGlideSlope').setter);
            navComSubscriber.on(`nav_obs_${index}`).whenChanged().handle(this.setters.get('course').setter);
            navComSubscriber.on(`nav_radial_${index}`).whenChanged().handle(this.navRadial.set.bind(this.navRadial));
            navComSubscriber.on(`nav_cdi_${index}`).whenChanged().handle(this.navCdi.set.bind(this.navCdi));
            navComSubscriber.on(`nav_has_nav_${index}`).whenChanged().handle(this.setters.get('hasNav').setter);
            navComSubscriber.on(`nav_to_from_${index}`).whenChanged().handle(this.setters.get('toFrom').setter);
            const navComSimVarsSubscriber = this.bus.getSubscriber();
            navComSimVarsSubscriber.on(`nav_active_frequency_${index}`).whenChanged().handle(this.setters.get('activeFrequency').setter);
            this.hasDme.sub(this.updateDistance);
            this.navDme.sub(this.updateDistance);
            this.hasLocalizer.sub(this.updateIsLocalizer);
            this.activeFrequency.sub(this.updateIsLocalizer);
            this.hasLocalizer.sub(this.updateLocalizerCourse);
            this.navLocalizerCrsRad.sub(this.updateLocalizerCourse);
            this.localizerCourse.sub(this.trySlewObs);
            this.isLocalizer.sub(this.trySlewObs);
            this.hasGlideSlope.sub(this.updateVerticalDeviation);
            this.glideSlopeErrorDegrees.sub(this.updateVerticalDeviation);
            this.navRadial.sub(this.updateBearing);
            this.hasNav.sub(this.updateBearing);
            this.navCdi.sub(this.updateLateralDeviation);
            this.hasNav.sub(this.updateLateralDeviation);
        }
        /** @inheritdoc */
        getType() {
            return msfsSdk.NavSourceType.Nav;
        }
        /**
         * Calculates the vertical deviation for the glide slope indicator.
         * @returns Deviation is in degrees, and standard glideslope is 1.4 degrees thick,
         * so the vdev indicator will max out when 0.7 degrees off the GS.
         * */
        getVerticalDeviation() {
            if (!this.hasGlideSlope.get()) {
                return null;
            }
            else {
                return this.glideSlopeErrorDegrees.get() / 0.7;
            }
        }
        /**
         * Calculates the lateral deviation for the CDI indicator.
         * @returns Deviation is in degrees, and standard glideslope is 1.4 degrees thick,
         * so the vdev indicator will max out when 0.7 degrees off the GS
         * */
        getLateralDeviation() {
            if (!this.hasNav.get()) {
                return null;
            }
            else {
                // The NAV CDI simvar holds the deviation as a range from -127 to 127
                return this.navCdi.get() / 127;
            }
        }
    }

    /* eslint-disable @typescript-eslint/ban-types */
    /* eslint-disable @typescript-eslint/no-non-null-assertion */
    /** @inheritdoc */
    class WTLineCourseNeedleNavIndicator extends NavIndicator {
        /** NavIndicator constructor.
         * @param navSources The possible nav sources that could be pointed to.
         * @param isPfd Whether the instrument containing this nav indicator is a PFD"
         * @param bus The bus.
         */
        constructor(navSources, isPfd, bus) {
            super(navSources, 'FMS1');
            this.bus = bus;
            this.standbyPresetSourceLabel = msfsSdk.Subject.create('');
            this.standbySources = [];
            this.standbySourceIndex = 0;
            this.setNewSource = (newSourceName) => {
                if (this.source.get().name === newSourceName) {
                    return;
                }
                if (this.standbySources[this.standbySourceIndex].name === newSourceName) {
                    this.navSwap();
                }
                else {
                    this.presetIncrease();
                    this.navSwap();
                }
            };
            this.handleSourceChange = (newSource) => {
                SimVar.SetSimVarValue('GPS DRIVES NAV1', msfsSdk.SimVarValueType.Bool, newSource.getType() === msfsSdk.NavSourceType.Gps);
                if (newSource.getType() === msfsSdk.NavSourceType.Nav) {
                    SimVar.SetSimVarValue('AUTOPILOT NAV SELECTED', msfsSdk.SimVarValueType.Number, newSource.index);
                }
                // Publishing this so AP stuff can use it on the FMC.
                this.navEventsPublisher.pub('cdi_select', {
                    index: newSource.index,
                    type: newSource.getType(),
                }, true);
            };
            this.navSwap = () => {
                const activeSource = this.source.get();
                const newActiveSource = this.getStandbySource();
                this.setSource(newActiveSource.name);
                this.standbySources[this.standbySourceIndex] = activeSource;
                this.updateStandbySource();
            };
            this.presetIncrease = () => {
                this.standbySourceIndex++;
                if (this.standbySourceIndex === this.standbySources.length) {
                    this.standbySourceIndex = 0;
                }
                this.updateStandbySource();
            };
            this.presetDecrease = () => {
                this.standbySourceIndex--;
                if (this.standbySourceIndex < 0) {
                    this.standbySourceIndex = this.standbySources.length - 1;
                }
                this.updateStandbySource();
            };
            this.updateStandbySourceLabel = () => {
                this.standbyPresetSourceLabel.set(this.createStandbySourceLabel());
            };
            this.navEventsPublisher = this.bus.getPublisher();
            this.standbySources = [
                this.navSources.get('NAV1'),
                this.navSources.get('NAV2'),
            ];
            this.standbyPresetSource = msfsSdk.Subject.create(this.getStandbySource());
            this.updateStandbySource();
            if (isPfd) {
                this.source.sub(x => this.handleSourceChange(x), true);
                this.bus.getSubscriber().on('cdi_src_set').handle((src) => {
                    if (src.type === msfsSdk.NavSourceType.Gps) {
                        this.setNewSource('FMS1');
                    }
                    else if (src.type === msfsSdk.NavSourceType.Nav) {
                        this.setNewSource(`NAV${src.index}`);
                    }
                });
            }
        }
        // eslint-disable-next-line jsdoc/require-jsdoc
        getStandbySource() {
            return this.standbySources[this.standbySourceIndex];
        }
        // eslint-disable-next-line jsdoc/require-jsdoc
        updateStandbySource() {
            var _a;
            (_a = this.updateStandbySourceLabelSub) === null || _a === void 0 ? void 0 : _a.destroy();
            this.standbyPresetSource.set(this.getStandbySource());
            this.updateStandbySourceLabelSub = this.standbyPresetSource.get().isLocalizer.sub(this.updateStandbySourceLabel);
            this.updateStandbySourceLabel();
        }
        // eslint-disable-next-line jsdoc/require-jsdoc
        createStandbySourceLabel() {
            const source = this.getStandbySource();
            if (source.getType() === msfsSdk.NavSourceType.Nav) {
                if (source.isLocalizer.get()) {
                    return 'LOC' + source.index;
                }
                else {
                    return 'VOR' + source.index;
                }
            }
            else {
                return 'FMS' + source.index;
            }
        }
    }
    /** @inheritdoc */
    class WTLineGhostNeedleNavIndicator extends NavIndicator {
        /** NavIndicator constructor.
         * @param navSources The possible nav sources that could be pointed to.
         * @param bus The bus.
         */
        constructor(navSources, bus) {
            super(navSources, 'NAV1');
            this.bus = bus;
            /** Nav-to-nav is armed and we are receiving a localizer signal. */
            this.isArmed = msfsSdk.Subject.create(false);
            /** If nav-to-nav is armed and waiting for a localizer signal. */
            this.isVisible = msfsSdk.Subject.create(false);
            this.updateVisibility = () => {
                const shouldBeVisible = this.isArmed.get() && this.hasLocalizer.get();
                this.isVisible.set(!!shouldBeVisible);
            };
            const ghostControl = this.bus.getSubscriber();
            ghostControl.on('nav_ind_ghostNeedle_set_isArmed').handle(this.isArmed.set.bind(this.isArmed));
            ghostControl.on('nav_ind_ghostNeedle_set_isVisible').handle(this.isVisible.set.bind(this.isVisible));
            this.isArmed.sub(this.updateVisibility, true);
            this.hasLocalizer.sub(this.updateVisibility, true);
        }
    }
    /** @inheritdoc */
    class WTLineBearingPointerNavIndicator extends NavIndicator {
        /** @inheritdoc */
        constructor(navSources, bus, index, sourceName = null) {
            super(navSources, sourceName);
            // If the source is tuned to a localizer, then turn the bearing pointer off
            this.isLocalizer.sub(isLocalizer => {
                if (this.source.get() !== null && isLocalizer) {
                    this.setSource(null);
                }
            });
            const bearingControl = bus.getSubscriber();
            // TODO Find a fancy way to have the NavIndicator base class handle this event
            bearingControl.on(`nav_ind_bearingPointer${index}_set_source`).handle(newSource => {
                this.setSource(newSource);
            });
            const navIndicatorSettings = WTLineNavigationUserSettings.getManager(bus);
            const bearingPointerSourceSetting = navIndicatorSettings.getSetting(`bearingPointer${index}Source`);
            const loadedSource = bearingPointerSourceSetting.value === false ? null : bearingPointerSourceSetting.value;
            this.setSource(loadedSource);
            this.source.sub(x => {
                bearingPointerSourceSetting.value = x === null ? false : x.name;
            });
        }
    }

    /**
     * A performance variable
     */
    class ReadonlyPerformanceVariable {
        /**
         * Ctor
         *
         * @param input a subject
         */
        constructor(input) {
            this.input = input;
            this.isSubscribable = true;
            this.data = new msfsSdk.DataInterface(input, () => { });
        }
        /** @inheritDoc */
        get() {
            return this.input.get();
        }
        /** @inheritDoc */
        sub(fn, initialNotify = false, paused = false) {
            return this.input.sub(fn, initialNotify, paused);
        }
        // eslint-disable-next-line jsdoc/require-jsdoc
        map(fn, equalityFunc, mutateFunc, initialVal) {
            return mutateFunc
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                ? this.input.map(fn, equalityFunc, mutateFunc, initialVal)
                : this.input.map(fn, equalityFunc);
        }
        // eslint-disable-next-line jsdoc/require-jsdoc
        pipe(to, arg2, arg3) {
            if (typeof arg2 === 'function') {
                return this.input.pipe(to, arg2, arg3);
            }
            else {
                return this.input.pipe(to, arg2);
            }
        }
    }
    /**
     * A performance variable, modifiable by the pilot
     */
    class PerformanceVariable extends ReadonlyPerformanceVariable {
        /**
         * Ctor
         *
         * @param input a subject
         */
        constructor(input) {
            super(input);
            this.data = msfsSdk.DataInterface.fromMutSubscribable(input);
        }
        /**
         * Creates a new {@link PerformanceVariable} from a `Subject<T>`
         *
         * @param subject the subject to use
         *
         * @returns the performance variable
         */
        static fromSubject(subject) {
            return new PerformanceVariable(subject);
        }
        /**
         * Creates a new {@link PerformanceVariable} with a default value set to `null`
         *
         * @returns the performance variable
         */
        static withDefaultNullValue() {
            return new PerformanceVariable(msfsSdk.Subject.create(null));
        }
        /**
         * Creates a new {@link PerformanceVariable} with a default value
         *
         * @param value the default value
         *
         * @returns the performance variable
         */
        static withDefaultValue(value) {
            return new PerformanceVariable(msfsSdk.Subject.create(value));
        }
        /**
         * Creates a new {@link PerformanceVariable} mapped from other variables
         *
         * @param mapFunc function to map inputs to the output
         * @param inputs  input performance variables
         *
         * @returns computed performance variable
         */
        static computedFrom(mapFunc, ...inputs) {
            const mappedSubject = msfsSdk.MappedSubject.create(mapFunc, ...inputs.map((input) => input.input));
            return new ReadonlyPerformanceVariable(mappedSubject);
        }
    }

    /**
     * Manages basic performance data
     */
    class BasePerformanceDataManager {
        /**
         * Initializes the base performance data manager
         * @param performancePlanProxy the performance plan proxy
         * @param eventBus the event bus
         */
        constructor(performancePlanProxy, eventBus) {
            this.performancePlanProxy = performancePlanProxy;
            /**
             * Basic operating weight
             */
            this.manualBasicOperatingWeight = PerformanceVariable.withDefaultValue(10000);
            /**
             * Cruise altitude
             */
            this.crzAlt = PerformanceVariable.withDefaultNullValue();
            /**
             * Number of passengers
             */
            this.paxNumber = PerformanceVariable.withDefaultValue(0);
            /**
             * Average passenger weight
             */
            this.paxAverageWeight = PerformanceVariable.withDefaultValue(170);
            /**
             * Sensed fuel in lbs
             *
             * @private
             */
            this.sensedFuelWeight = msfsSdk.Subject.create(0);
            /**
             * Calculated ZFW
             */
            this.autoZfw = msfsSdk.MappedSubject.create((_arrArg_1) => {
                let bow = _arrArg_1[0], paxCount = _arrArg_1[1], paxAverageWeight = _arrArg_1[2], cargoWeight = _arrArg_1[3];
                if (bow === null || paxAverageWeight === null) {
                    return null;
                }
                return bow + ((paxCount !== null && paxCount !== void 0 ? paxCount : 0) * paxAverageWeight) + (cargoWeight !== null && cargoWeight !== void 0 ? cargoWeight : 0);
            }, this.performancePlanProxy.basicOperatingWeight, this.performancePlanProxy.paxNumber, this.performancePlanProxy.averagePassengerWeight, this.performancePlanProxy.cargoWeight);
            /**
             * Calculated GW
             */
            this.autoGW = msfsSdk.MappedSubject.create((_arrArg_2) => {
                let zfw = _arrArg_2[0], fuelWeight = _arrArg_2[1];
                if (zfw === null) {
                    return null;
                }
                return zfw + fuelWeight;
            }, this.autoZfw, this.sensedFuelWeight);
            /**
             * Final ZFW value
             */
            this.zfw = msfsSdk.MappedSubject.create((_arrArg_3) => {
                let autoZfw = _arrArg_3[0], manualGW = _arrArg_3[1], manualZfw = _arrArg_3[2], fuel = _arrArg_3[3];
                if (!manualZfw && manualGW) {
                    return manualGW - fuel;
                }
                else if (manualZfw) {
                    return manualZfw;
                }
                else {
                    return autoZfw;
                }
            }, this.autoZfw, this.performancePlanProxy.manualGw, this.performancePlanProxy.manualZfw, this.sensedFuelWeight);
            /**
             * Final GW value
             */
            this.gw = msfsSdk.MappedSubject.create((_arrArg_4) => {
                let autoGW = _arrArg_4[0], manualGW = _arrArg_4[1], manualZfw = _arrArg_4[2], fuel = _arrArg_4[3];
                if (!manualGW && manualZfw) {
                    return manualZfw + fuel;
                }
                else if (manualGW) {
                    return manualGW;
                }
                else {
                    return autoGW;
                }
            }, this.autoGW, this.performancePlanProxy.manualGw, this.performancePlanProxy.manualZfw, this.sensedFuelWeight);
            this.basicOperatingWeight = msfsSdk.MappedSubject.create((_arrArg_5) => {
                let bow = _arrArg_5[0], manualZfw = _arrArg_5[1], manualGw = _arrArg_5[2];
                return (manualZfw || manualGw) ? null : bow;
            }, this.performancePlanProxy.basicOperatingWeight, this.performancePlanProxy.manualZfw, this.performancePlanProxy.manualGw);
            this.cargoWeight = msfsSdk.MappedSubject.create((_arrArg_6) => {
                let cargoWeight = _arrArg_6[0], manualZfw = _arrArg_6[1], manualGw = _arrArg_6[2];
                return (manualZfw || manualGw) ? null : cargoWeight;
            }, this.performancePlanProxy.cargoWeight, this.performancePlanProxy.manualZfw, this.performancePlanProxy.manualGw);
            const engine = eventBus.getSubscriber();
            this.fuelWeightPerGallon =
                msfsSdk.ConsumerSubject.create(engine.on('fuel_weight_per_gallon').whenChanged(), 0);
            engine.on('fuel_total').withPrecision(0).handle((value) => {
                this.sensedFuelWeight.set(Math.trunc(value * this.fuelWeightPerGallon.get()));
            });
        }
    }

    // NOTE: These should not be persistent, they will live from DEFAULTS
    const defaultsSettings = [
        {
            name: 'basicOperatingWeight',
            defaultValue: 9860,
        },
        {
            name: 'averagePassengerWeight',
            defaultValue: 170,
        },
        {
            name: 'reserveFuel',
            defaultValue: 200,
        },
        {
            name: 'maxMapSymbols',
            defaultValue: 40,
        },
        {
            name: 'climbTargetSpeedIas',
            defaultValue: 240,
        },
        {
            name: 'climbTargetSpeedMach',
            defaultValue: 0.64,
        },
        {
            name: 'cruiseTargetSpeedIas',
            defaultValue: 300,
        },
        {
            name: 'cruiseTargetSpeedMach',
            defaultValue: 0.74,
        },
        {
            name: 'descentTargetSpeedIas',
            defaultValue: 240,
        },
        {
            name: 'descentTargetSpeedMach',
            defaultValue: 0.64,
        },
        {
            name: 'descentVPA',
            defaultValue: 3,
        },
        {
            name: 'speedLimitIas',
            defaultValue: 250,
        },
        {
            name: 'altitudeLimit',
            defaultValue: 10000,
        },
        {
            name: 'transitionAltitude',
            defaultValue: 18000,
        },
        {
            name: 'dmeUsage',
            defaultValue: true,
        },
        {
            name: 'vorUsage',
            defaultValue: true,
        },
        {
            name: 'nearestAirportsMinRunway',
            defaultValue: 4000,
        },
        {
            name: 'flightLogOnLanding',
            defaultValue: true,
        },
        {
            name: 'takeoffFlaps',
            defaultValue: 1,
        },
        {
            name: 'takeoffAntiIce',
            defaultValue: false,
        }
    ];
    /** Utility class for retrieving VNAV user setting managers. */
    class DefaultsUserSettings {
        /**
         * Retrieves a manager for DEFAULTS user settings.
         * @param bus The event bus.
         * @returns a manager for DEFAULTS user settings.
         */
        static getManager(bus) {
            var _a;
            return (_a = DefaultsUserSettings.INSTANCE) !== null && _a !== void 0 ? _a : (DefaultsUserSettings.INSTANCE = new msfsSdk.DefaultUserSettingManager(bus, defaultsSettings));
        }
    }

    /**
     * Contains performance data tied to a flight plan
     */
    class PerformancePlan {
        constructor() {
            this.paxNumber = msfsSdk.Subject.create(0);
            this.averagePassengerWeight = msfsSdk.Subject.create(-1);
            this.basicOperatingWeight = msfsSdk.Subject.create(-1);
            this.cargoWeight = msfsSdk.Subject.create(0);
            this.manualZfw = msfsSdk.Subject.create(null);
            this.manualGw = msfsSdk.Subject.create(null);
            this.manualTow = msfsSdk.Subject.create(null);
            this.manualLw = msfsSdk.Subject.create(null);
            this.takeoffAirportIcao = msfsSdk.Subject.create(null);
            this.takeoffRunway = msfsSdk.Subject.create(null);
            this.takeoffWind = msfsSdk.Subject.create(null);
            this.takeoffRunwayCondition = msfsSdk.Subject.create(0);
            this.takeoffRunwaySlope = msfsSdk.Subject.create(null);
            this.takeoffFlaps = msfsSdk.Subject.create(0);
            this.takeoffAntiIceOn = msfsSdk.Subject.create(0);
            this.takeoffOat = msfsSdk.Subject.create(null);
            this.takeoffAutoQnh = msfsSdk.Subject.create(null);
            this.takeoffManualQnh = msfsSdk.Subject.create(null);
            this.approachAirportIcao = msfsSdk.Subject.create(null);
            this.approachRunway = msfsSdk.Subject.create(null);
            this.approachWind = msfsSdk.Subject.create(null);
            this.approachRunwayCondition = msfsSdk.Subject.create(0);
            this.approachRunwaySlope = msfsSdk.Subject.create(null);
            this.approachAntiIceOn = msfsSdk.Subject.create(0);
            this.approachOat = msfsSdk.Subject.create(null);
            this.approachAutoQnh = msfsSdk.Subject.create(null);
            this.approachManualQnh = msfsSdk.Subject.create(null);
            this.approachLandingFactor = msfsSdk.Subject.create(0);
            this.climbTargetSpeedIas = msfsSdk.Subject.create(-1);
            this.climbTargetSpeedMach = msfsSdk.Subject.create(-1);
            this.climbSpeedLimitIas = msfsSdk.Subject.create(-1);
            this.climbSpeedLimitAltitude = msfsSdk.Subject.create(-1);
            this.cruiseTargetSpeedIas = msfsSdk.Subject.create(-1);
            this.cruiseTargetSpeedMach = msfsSdk.Subject.create(-1);
            /** The cruise altitude in feet, or null when not set. */
            this.cruiseAltitude = msfsSdk.Subject.create(null);
            this.descentTargetSpeedIas = msfsSdk.Subject.create(-1);
            this.descentTargetSpeedMach = msfsSdk.Subject.create(-1);
            this.descentSpeedLimitIas = msfsSdk.Subject.create(-1);
            this.descentSpeedLimitAltitude = msfsSdk.Subject.create(-1);
            this.descentVPA = msfsSdk.Subject.create(-1);
            this.transitionAltitude = msfsSdk.Subject.create(-1);
            this.reserveFuel = msfsSdk.Subject.create(-1);
        }
        /**
         * Serializes this plan.
         * @returns the serialized JSOn string
         */
        serialize() {
            const tmpObj = {};
            Object.keys(this).forEach((key) => {
                const value = this[key].get();
                tmpObj[key] = value;
            });
            return JSON.stringify(tmpObj);
        }
        /**
         * Deserializes a serialized performance plan into this plan.
         * @param data the serialized data string
         */
        deserializeInto(data) {
            const customData = JSON.parse(data);
            Object.keys(this).forEach((key) => {
                const value = customData[key];
                if (value !== undefined) {
                    this[key].set(value);
                }
            });
        }
        /**
         * Creates a performance plan from the current default user settings
         * @param bus the event bus
         * @returns the plan filled with default values
         */
        static createFromDefaults(bus) {
            const plan = new PerformancePlan();
            const defaultsSettings = DefaultsUserSettings.getManager(bus);
            // From current data
            plan.takeoffAutoQnh.set(SimVar.GetSimVarValue('KOHLSMAN SETTING HG:1', msfsSdk.SimVarValueType.InHG));
            plan.approachAutoQnh.set(SimVar.GetSimVarValue('KOHLSMAN SETTING HG:1', msfsSdk.SimVarValueType.InHG));
            // From default settings
            plan.averagePassengerWeight.set(defaultsSettings.getSetting('averagePassengerWeight').get());
            plan.basicOperatingWeight.set(defaultsSettings.getSetting('basicOperatingWeight').get());
            plan.takeoffFlaps.set(defaultsSettings.getSetting('takeoffFlaps').get());
            plan.climbTargetSpeedIas.set(defaultsSettings.getSetting('climbTargetSpeedIas').get());
            plan.climbTargetSpeedMach.set(defaultsSettings.getSetting('climbTargetSpeedMach').get());
            plan.climbSpeedLimitIas.set(defaultsSettings.getSetting('speedLimitIas').get());
            plan.climbSpeedLimitAltitude.set(defaultsSettings.getSetting('altitudeLimit').get());
            plan.cruiseTargetSpeedIas.set(defaultsSettings.getSetting('cruiseTargetSpeedIas').get());
            plan.cruiseTargetSpeedMach.set(defaultsSettings.getSetting('cruiseTargetSpeedMach').get());
            plan.descentTargetSpeedIas.set(defaultsSettings.getSetting('descentTargetSpeedIas').get());
            plan.descentTargetSpeedMach.set(defaultsSettings.getSetting('descentTargetSpeedMach').get());
            plan.descentSpeedLimitIas.set(defaultsSettings.getSetting('speedLimitIas').get());
            plan.descentSpeedLimitAltitude.set(defaultsSettings.getSetting('altitudeLimit').get());
            plan.descentVPA.set(defaultsSettings.getSetting('descentVPA').get());
            plan.transitionAltitude.set(defaultsSettings.getSetting('transitionAltitude').get());
            plan.reserveFuel.set(defaultsSettings.getSetting('reserveFuel').get());
            return plan;
        }
    }

    /**
     * Proxied `MutableSubscribable` that mirrors a property desired to be accessed by {@link PerformancePlanProxy}
     */
    class ProxiedPerformancePlanProperty extends msfsSdk.AbstractSubscribable {
        /**
         * Ctor
         *
         * @param key property key
         * @param proxy the proxy this property belongs to
         * @param editInPlace whether the property can be edited without a new flight plan being created
         */
        constructor(key, proxy, editInPlace = false) {
            super();
            this.key = key;
            this.proxy = proxy;
            this.editInPlace = editInPlace;
            this.targetPlan = null;
            this.isSubscribable = true;
            this.isMutableSubscribable = true;
            this.subject = msfsSdk.Subject.create(null);
            this.backSubjectSubscription = undefined;
        }
        /**
         * Switches the target plan
         *
         * @param plan the new target plan
         */
        switchToPlan(plan) {
            var _a;
            this.targetPlan = plan;
            (_a = this.backSubjectSubscription) === null || _a === void 0 ? void 0 : _a.destroy();
            this.backSubjectSubscription = this.backingSubject().sub((it) => {
                this.subject.set(it);
            }, true);
        }
        /**
         * Returns the backing subject in the target plan for the property
         *
         * @returns the subject
         *
         * @throws if no target plan exists
         */
        backingSubject() {
            if (!this.targetPlan) {
                throw new Error('No current target plan');
            }
            return this.targetPlan[this.key];
        }
        /**
         * Resets the property to its default value according to the default values performance plan
         */
        resetToDefault() {
            const defaultValue = this.proxy.defaultValuesPlan[this.key];
            this.proxy.onBeforeEdit(this, defaultValue);
            this.backingSubject().set(defaultValue.get());
            this.proxy.onAfterEdit(this, defaultValue);
        }
        /** @inheritDoc */
        get() {
            if (!this.targetPlan) {
                return null;
            }
            return this.backingSubject().get();
        }
        /** @inheritDoc */
        set(value) {
            if (!this.targetPlan) {
                throw new Error('No current target plan');
            }
            this.proxy.onBeforeEdit(this, value);
            this.backingSubject().set(value);
            this.proxy.onAfterEdit(this, value);
        }
        /** @inheritDoc */
        sub(handler, initialNotify, paused) {
            return this.subject.sub(handler, initialNotify, paused);
        }
    }

    /**
     * Proxy for accessing the performance plan data for the currently used flight plan.
     *
     * This exposes all mutable subscribables defined in {@link PerformancePlanData}, but reflects them on the
     * appropriate flight plan automatically. It handles switching around subscriptions and notifying the FMS before editing a
     * value (so that a MOD plan can be created).
     *
     * This is used to tie FMC pages and FMC components to the relevant mutSubs without having to manually switch them around
     * depending on MOD/ACT.
     */
    class PerformancePlanProxy {
        /**
         * Ctor
         *
         * @param defaultValuesPlan plan containing default values
         * @param onBeforeEdit      callback fired before an edit is performed
         * @param onAfterEdit       callback fired after an edit is performed
         */
        constructor(defaultValuesPlan, onBeforeEdit = () => { }, onAfterEdit = () => { }) {
            this.defaultValuesPlan = defaultValuesPlan;
            this.onBeforeEdit = onBeforeEdit;
            this.onAfterEdit = onAfterEdit;
            this.paxNumber = new ProxiedPerformancePlanProperty('paxNumber', this);
            this.averagePassengerWeight = new ProxiedPerformancePlanProperty('averagePassengerWeight', this);
            this.basicOperatingWeight = new ProxiedPerformancePlanProperty('basicOperatingWeight', this);
            this.cargoWeight = new ProxiedPerformancePlanProperty('cargoWeight', this);
            this.manualZfw = new ProxiedPerformancePlanProperty('manualZfw', this);
            this.manualLw = new ProxiedPerformancePlanProperty('manualLw', this);
            this.manualGw = new ProxiedPerformancePlanProperty('manualGw', this);
            this.climbTargetSpeedIas = new ProxiedPerformancePlanProperty('climbTargetSpeedIas', this);
            this.climbTargetSpeedMach = new ProxiedPerformancePlanProperty('climbTargetSpeedMach', this);
            this.climbSpeedLimitIas = new ProxiedPerformancePlanProperty('climbSpeedLimitIas', this);
            this.climbSpeedLimitAltitude = new ProxiedPerformancePlanProperty('climbSpeedLimitAltitude', this);
            this.cruiseTargetSpeedIas = new ProxiedPerformancePlanProperty('cruiseTargetSpeedIas', this);
            this.cruiseTargetSpeedMach = new ProxiedPerformancePlanProperty('cruiseTargetSpeedMach', this);
            /** The cruise altitude in feet, or null when not set. */
            this.cruiseAltitude = new ProxiedPerformancePlanProperty('cruiseAltitude', this);
            this.descentTargetSpeedIas = new ProxiedPerformancePlanProperty('descentTargetSpeedIas', this);
            this.descentTargetSpeedMach = new ProxiedPerformancePlanProperty('descentTargetSpeedMach', this);
            this.descentSpeedLimitIas = new ProxiedPerformancePlanProperty('descentSpeedLimitIas', this);
            this.descentSpeedLimitAltitude = new ProxiedPerformancePlanProperty('descentSpeedLimitAltitude', this);
            this.descentVPA = new ProxiedPerformancePlanProperty('descentVPA', this);
            this.transitionAltitude = new ProxiedPerformancePlanProperty('transitionAltitude', this);
            this.reserveFuel = new ProxiedPerformancePlanProperty('reserveFuel', this, true);
        }
        /**
         * Switches the proxy to another performance plan
         *
         * @param plan the performance plan to switch to
         * @param initial whether this is the initial setting of the backing performance plan
         */
        switchToPlan(plan, initial = false) {
            // FIXME make this clear
            this.paxNumber.switchToPlan(plan);
            this.averagePassengerWeight.switchToPlan(plan);
            this.basicOperatingWeight.switchToPlan(plan);
            this.cargoWeight.switchToPlan(plan);
            this.manualZfw.switchToPlan(plan);
            this.manualGw.switchToPlan(plan);
            this.manualLw.switchToPlan(plan);
            this.climbTargetSpeedIas.switchToPlan(plan);
            this.climbTargetSpeedMach.switchToPlan(plan);
            this.climbSpeedLimitIas.switchToPlan(plan);
            this.climbSpeedLimitAltitude.switchToPlan(plan);
            this.cruiseTargetSpeedIas.switchToPlan(plan);
            this.cruiseTargetSpeedMach.switchToPlan(plan);
            this.cruiseAltitude.switchToPlan(plan);
            this.descentTargetSpeedIas.switchToPlan(plan);
            this.descentTargetSpeedMach.switchToPlan(plan);
            this.descentSpeedLimitIas.switchToPlan(plan);
            this.descentSpeedLimitAltitude.switchToPlan(plan);
            this.descentVPA.switchToPlan(plan);
            this.transitionAltitude.switchToPlan(plan);
            if (initial) {
                this.reserveFuel.switchToPlan(plan);
            }
        }
    }

    /**
     * Correlates flight plan indices with performance plan objects
     */
    class PerformancePlanRepository {
        /**
         * Ctor
         * @param flightPlanner a flight planner instance
         * @param bus the event bus
         */
        constructor(flightPlanner, bus) {
            this.flightPlanner = flightPlanner;
            this.bus = bus;
            this.repoId = Math.floor(Math.random() * 10000000);
            this.plans = [];
            this.plans[PerformancePlanRepository.DEFAULT_VALUES_PLAN_INDEX] = PerformancePlan.createFromDefaults(bus);
            this.plans[PerformancePlanRepository.SYNC_PLAN_INDEX] = PerformancePlan.createFromDefaults(bus);
            this.plans[0] = PerformancePlan.createFromDefaults(bus);
            const sub = this.bus.getSubscriber();
            sub.on('fplOriginDestChanged').handle((data) => {
                if (data.type === msfsSdk.OriginDestChangeType.OriginAdded || data.type === msfsSdk.OriginDestChangeType.OriginRemoved) {
                    this.copy(PerformancePlanRepository.DEFAULT_VALUES_PLAN_INDEX, data.planIndex);
                }
            });
            sub.on('performancePlanChanged').handle((data) => {
                if (data.repoId !== this.repoId) {
                    this.plans[PerformancePlanRepository.SYNC_PLAN_INDEX].deserializeInto(data.serializedPlan);
                    if (this.has(data.planIndex)) {
                        this.copy(PerformancePlanRepository.SYNC_PLAN_INDEX, data.planIndex, true);
                    }
                }
            });
        }
        /**
         * Whether the repository has a performance plan already stored for a given index
         *
         * @param index the index
         *
         * @returns boolean
         */
        has(index) {
            return this.plans[index] !== undefined;
        }
        /**
         * Returns a performance plan for a given flight plan index, or creates it
         *
         * @param index flight plan index
         *
         * @throws if an invalid flight plan index is specified
         *
         * @returns the performance plan
         */
        forFlightPlanIndex(index) {
            const existing = this.plans[index];
            const planExists = this.flightPlanner.hasFlightPlan(index);
            if (!planExists) {
                if (existing) {
                    delete this.plans[index];
                }
                throw new Error(`Invalid flight plan index=${index}`);
            }
            if (!existing) {
                return this.create(index);
            }
            return existing;
        }
        /**
         * Gets the active plan. This is the plan that always exists even if there is no valid flight plan yet.
         * @returns the active plan
         */
        getActivePlan() {
            return this.plans[0];
        }
        /**
         * Gets the mod plan.
         * @returns the mod plan
         */
        getModPlan() {
            return this.plans[1];
        }
        /**
         * Returns the performance plan containing default values
         *
         * @returns the plan
         */
        defaultValuesPlan() {
            return this.plans[PerformancePlanRepository.DEFAULT_VALUES_PLAN_INDEX];
        }
        /**
         * Returns whether this plan repository has nay valid plans
         *
         * @returns boolean
         */
        hasAnyPlan() {
            return this.plans.some((it, index) => !!it && this.flightPlanner.hasFlightPlan(index));
        }
        /**
         * Creates a performance plan at the given index
         *
         * @param atIndex the index
         *
         * @returns the created plan
         */
        create(atIndex) {
            const newPerformancePlan = PerformancePlan.createFromDefaults(this.bus);
            this.plans[atIndex] = newPerformancePlan;
            return newPerformancePlan;
        }
        /**
         * Copies a performance plan onto another
         *
         * @param from from index
         * @param to to index
         * @param skipChecks whether to skip flight planner checks
         */
        copy(from, to, skipChecks = false) {
            const fromPlan = this.plans[from];
            const toPlan = skipChecks ? this.plans[to] : this.forFlightPlanIndex(to);
            // Copy data
            for (const key in toPlan) {
                const fromValue = fromPlan[key];
                const toValue = toPlan[key];
                if (fromValue instanceof msfsSdk.Subject && toValue instanceof msfsSdk.Subject) {
                    toValue.set(fromValue.get());
                }
            }
        }
        /**
         * Triggers a synchronisation of the active plan performance plan over the EventBus.
         * @param planIndex the plan index
         */
        triggerSync(planIndex) {
            const packet = {
                repoId: this.repoId,
                planIndex,
                serializedPlan: this.plans[planIndex].serialize()
            };
            this.bus.getPublisher().pub('performancePlanChanged', packet, true, true);
        }
    }
    PerformancePlanRepository.DEFAULT_VALUES_PLAN_INDEX = Number.MAX_SAFE_INTEGER;
    PerformancePlanRepository.SYNC_PLAN_INDEX = PerformancePlanRepository.DEFAULT_VALUES_PLAN_INDEX - 1;

    /**
     * FMC Simvar Definitions.
     */
    exports.FmcSimVars = void 0;
    (function (FmcSimVars) {
        /** FMC Exec State. */
        FmcSimVars["FmcExecActive"] = "L:FMC_EXEC_ACTIVE";
    })(exports.FmcSimVars || (exports.FmcSimVars = {}));
    /** A publisher to poll and publish FMC simvars. */
    class FmcSimVarPublisher extends msfsSdk.SimVarPublisher {
        /**
         * Create a FmcSimVarPublisher
         * @param bus The EventBus to publish to
         */
        constructor(bus) {
            super(FmcSimVarPublisher.simvars, bus);
        }
    }
    FmcSimVarPublisher.simvars = new Map([
        ['fmcExecActive', { name: exports.FmcSimVars.FmcExecActive, type: msfsSdk.SimVarValueType.Number }]
    ]);

    /** A control publisher that handles WT21 events too. */
    class WTLineControlPublisher extends msfsSdk.BasePublisher {
        /**
         * Create a ControlPublisher.
         * @param bus The EventBus to publish to.
         */
        constructor(bus) {
            super(bus);
        }
        /**
         * Publish a control event.
         * @param event The event from ControlEvents.
         * @param value The value of the event.
         */
        publishEvent(event, value) {
            this.publish(event, value, true);
        }
    }

    exports.ATO_REGEX = ATO_REGEX;
    exports.AdfRadioSource = AdfRadioSource;
    exports.BasePerformanceDataManager = BasePerformanceDataManager;
    exports.DefaultsUserSettings = DefaultsUserSettings;
    exports.FmcSimVarPublisher = FmcSimVarPublisher;
    exports.GpsSource = GpsSource;
    exports.LONG_LLA_FORMAT_REGEX = LONG_LLA_FORMAT_REGEX;
    exports.NavBase = NavBase;
    exports.NavBaseFields = NavBaseFields;
    exports.NavIndicator = NavIndicator;
    exports.NavIndicators = NavIndicators;
    exports.NavRadioNavSource = NavRadioNavSource;
    exports.NavSourceBase = NavSourceBase;
    exports.NavSources = NavSources;
    exports.PBD_REGEX = PBD_REGEX;
    exports.PBPB_REGEX = PBPB_REGEX;
    exports.PerformancePlan = PerformancePlan;
    exports.PerformancePlanProxy = PerformancePlanProxy;
    exports.PerformancePlanRepository = PerformancePlanRepository;
    exports.PerformanceVariable = PerformanceVariable;
    exports.ProxiedPerformancePlanProperty = ProxiedPerformancePlanProperty;
    exports.ReadonlyPerformanceVariable = ReadonlyPerformanceVariable;
    exports.SHORT_END_LLA_FORMAT_REGEX = SHORT_END_LLA_FORMAT_REGEX;
    exports.SHORT_MID_LLA_FORMAT_REGEX = SHORT_MID_LLA_FORMAT_REGEX;
    exports.WTLineAPConfig = WTLineAPConfig;
    exports.WTLineAPStateManager = WTLineAPStateManager;
    exports.WTLineAPUtils = WTLineAPUtils;
    exports.WTLineAlternatePredictor = WTLineAlternatePredictor;
    exports.WTLineBearingPointerNavIndicator = WTLineBearingPointerNavIndicator;
    exports.WTLineControlPublisher = WTLineControlPublisher;
    exports.WTLineCoordinatesUtils = WTLineCoordinatesUtils;
    exports.WTLineCourseNeedleNavIndicator = WTLineCourseNeedleNavIndicator;
    exports.WTLineFacilityUtils = WTLineFacilityUtils;
    exports.WTLineFixInfoCalculator = WTLineFixInfoCalculator;
    exports.WTLineFixInfoConfig = WTLineFixInfoConfig;
    exports.WTLineFixInfoManager = WTLineFixInfoManager;
    exports.WTLineFlightPlanRouteLoader = WTLineFlightPlanRouteLoader;
    exports.WTLineFlightPlanRouteSyncManager = WTLineFlightPlanRouteSyncManager;
    exports.WTLineFlightPlanRouteUtils = WTLineFlightPlanRouteUtils;
    exports.WTLineFms = WTLineFms;
    exports.WTLineFmsUtils = WTLineFmsUtils;
    exports.WTLineGhostNeedleNavIndicator = WTLineGhostNeedleNavIndicator;
    exports.WTLineLegacyDefaultFlightPlanRepository = WTLineLegacyDefaultFlightPlanRepository;
    exports.WTLineNavigationUserSettings = WTLineNavigationUserSettings;
    exports.WTLinePilotWaypointUtils = WTLinePilotWaypointUtils;

    return exports;

})({}, msfssdk);
//# sourceMappingURL=wtlinesdk-iife.js.map
