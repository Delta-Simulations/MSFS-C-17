var RR17Radio = (function () {
    'use strict';

    function numeric(raw) {
        return typeof raw === 'boolean' ? +raw : typeof raw === 'number' && Number.isFinite(raw) ? raw : NaN;
    }
    function frequency(hz, minMHz, maxMHz) {
        return hz >= minMHz * 1e6 && hz <= maxMHz * 1e6 ? (hz / 1e6).toFixed(3) : '';
    }
    function channel(number, band) {
        return Number.isInteger(number) && number >= 1 && number <= 127 && (band === 0 || band === 1)
            ? number + (band === 1 ? 'Y' : 'X') : '';
    }
    function adf(kHz) {
        return kHz >= 100 && kHz < 2000 ? kHz.toFixed(1) : '';
    }
    function renderRadio(useSimVar, jsxRuntime) {
        // Every render subscribes to the same hooks in the same order, including
        // when a receiver has no signal, the selector changes, or lamp test is on.
        const read = (name, unit = 'number') => numeric(useSimVar(name, unit, 100)[0]);
        const mode = read('L:C17_Nav_System_Active', 'enum');
        const selected = mode === 0 ? 1 : mode;
        const reverse = read('L:C17_REV_THRUST', 'bool') === 1;
        const rate = read('E:SIMULATION RATE');
        const lamp = read('L:C17_WACAP_Test', 'bool') === 1;
        const overlay = read('L:C17_HUDDEBUG', 'bool') === 1;
        const secure = read('L:C17_Nav_System_Secured', 'enum');
        const ident = read('A:TRANSPONDER IDENT:1', 'bool') === 1;
        const code = read('A:TRANSPONDER CODE:1', 'enum');
        const squawk = /^[0-7]{1,4}$/.test(String(code)) ? String(code).padStart(4, '0') : '';
        const radios = {};
        for (const n of [1, 2]) {
            const spacing = read('A:COM SPACING MODE:' + n, 'enum');
            const status = read('A:COM STATUS:' + n, 'enum');
            const active = frequency(read('A:COM ACTIVE FREQUENCY:' + n, 'Hz'), 118, 136.99);
            const standby = frequency(read('A:COM STANDBY FREQUENCY:' + n, 'Hz'), 118, 136.99);
            // MSFS COM STATUS is 0 OK, 1 absent, 2 unpowered, 3 failed.
            // A dark receiver can retain a standby setting while its panel stays lit.
            const present = status === 0 || status === 2;
            radios[n] = {
                mode: 'COM' + n,
                active: status === 2 ? 'OFF' : status === 3 ? 'FAIL' : status === 0 ? active : '',
                standby: present ? standby : '',
                spacing: !present ? '' : spacing === 1 ? '8.33' : spacing === 0 ? '25' : '',
                detail: status === 1 ? 'NOT BUILT' : present ? 'MHz' : 'CHECK COM',
            };
            const raw = useSimVar('A:NAV IDENT:' + n, 'string', 300)[0];
            const hasNav = read('A:NAV HAS NAV:' + n, 'Bool') === 1;
            const hasDme = read('A:NAV HAS DME:' + n, 'Bool') === 1;
            const nm = read('A:NAV DME:' + n, 'nautical miles');
            const station = hasNav && typeof raw === 'string' && /^[A-Z0-9-]{1,5}$/.test(raw.trim()) ? raw.trim() : '';
            const distance = hasDme && nm >= 0 && nm < 1000 ? nm.toFixed(nm < 100 ? 1 : 0) + ' NM' : '';
            radios[6 + n] = {
                mode: 'NAV' + n,
                active: frequency(read('A:NAV ACTIVE FREQUENCY:' + n, 'Hz'), 108, 117.95),
                standby: frequency(read('A:NAV STANDBY FREQUENCY:' + n, 'Hz'), 108, 117.95),
                detail: [station, distance].filter(Boolean).join('  ') || 'MHz',
            };
        }
        radios[9] = {
            mode: 'TAC', detail: 'CH',
            active: channel(read('A:TACAN ACTIVE CHANNEL:1'), read('A:TACAN ACTIVE MODE:1', 'Bool')),
            standby: channel(read('A:TACAN STANDBY CHANNEL:1'), read('A:TACAN STANDBY MODE:1', 'Bool')),
        };
        radios[10] = {
            mode: 'ADF', detail: 'kHz',
            active: adf(read('A:ADF ACTIVE FREQUENCY:1', 'kilohertz')),
            standby: adf(read('A:ADF STANDBY FREQUENCY:1', 'kilohertz')),
        };
        radios[11] = { mode: 'IFF', detail: ident ? 'IDENT' : 'XPDR', active: squawk, standby: '' };
        const radio = radios[selected];
        const nodes = [];
        const add = (tag, props) => nodes.push(jsxRuntime.jsx(tag, props, nodes.length));
        const green = '#8eff69', white = '#f7fff9', dim = '#70d45b';
        const text = (children, x, y, size, fill = green, anchor = 'middle') => add('text', { children, x, y, fill, textAnchor: anchor, fontSize: size, className: 'Radio' });
        const frame = (x, y, width, height, stroke = green) => add('rect', { x, y, width, height, stroke, fill: 'none', strokeWidth: 1.5 });
        // Only x=12..325, y=763..1020 of the 1024 px atlas is sampled by the radio.
        if (overlay)
            add('image', { x: 3, y: 754, xlinkHref: '/Images/RadioStack.png', height: 276, opacity: 0.7 });
        if (reverse) {
            frame(23, 767, 128, 20, '#ff5555');
            text('REVERSE THR', 87, 783, 17, '#ff5555');
        }
        if (rate > 0 && rate !== 1)
            text('SIM RATE ' + rate, 244, 783, 16);
        // Key captions line up with the two vertical rows of physical selectors.
        const labels = ['COM', 'UHF', 'VHF', 'HF', 'NAV', 'TAC', 'ADF', 'IFF'];
        labels.forEach((label, i) => {
            text(label, i < 4 ? 31 : 306, 814 + (i % 4) * 41, 15, i >= 1 && i <= 3 ? dim : green);
        });
        const unsupported = ['', '', '', 'UHF', 'VHF', 'HF1', 'HF2'][selected];
        text(radio ? radio.mode : unsupported || 'RADIO', 106, 828, 31, white);
        const security = ['', 'SC-', 'SC-P', 'SC-R', 'SC-T'][secure];
        if (security)
            text(security, 219, 825, 17);
        if (radio || lamp) {
            const iff = selected === 11 && !lamp;
            const x = iff ? 168 : 219;
            if (!iff) {
                text('STBY', 97, 899, 15);
                text(lamp ? '888.888' : radio.standby || 'N/A', 97, 925, 20, white);
            }
            // Keep the ACT caption and value together inside the white active box.
            // Full channel names need room for all three fractional digits.
            frame(x - 68, 854, 136, 82, white);
            text(iff ? 'CODE' : 'ACT', x, 896, 15);
            const value = lamp ? '888.888' : radio.active || 'N/A';
            text(value, x, 925, value.length > 6 ? 26 : 29, white);
            if (!lamp)
                text(radio.detail, 168, 955, 16);
            if (radio && radio.spacing) {
                // MSK 3 changes the selected receiver's native channel spacing.
                frame(119, 994, 46, 22);
                text(radio.spacing, 142, 1011, 16);
            }
        }
        else {
            text(unsupported ? 'NOT BUILT' : 'SELECT RADIO', 168, 897, 21, white);
        }
        if (selected !== 11 && squawk)
            text('XPDR ' + squawk + (ident ? '  IDENT' : ''), 168, 977, 16);
        return jsxRuntime.jsxs('g', { children: nodes });
    }

    return renderRadio;

})();
