(function () {
    'use strict';

    const two = (n) => String(n).padStart(2, '0');
    function clockTime(seconds, elapsed = false) {
        if (!Number.isFinite(seconds) || seconds < 0)
            return '--:--:--';
        const n = Math.floor(seconds);
        return [elapsed ? Math.floor(n / 3600) : Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60]
            .map(two)
            .join(':');
    }
    // Keep elapsed tenths separate from whole-second UTC and local clock fields.
    function elapsedText(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0)
            return '--:--:--.-';
        if (seconds > 0 && seconds < 0.1)
            return '<0.1 s';
        const tenths = Math.floor(seconds * 10);
        return clockTime(tenths / 10, true) + '.' + (tenths % 10);
    }
    function distance(read, rx) {
        if (read('NAV HAS DME:' + rx, 'Bool') !== 1)
            return '---';
        const nm = read('NAV DME:' + rx, 'nautical miles');
        if (!Number.isFinite(nm) || nm < 0)
            return '---';
        return nm.toFixed(nm < 99.95 ? 1 : 0);
    }
    class PanelClock {
        constructor(side) {
            this.side = side;
            this.lastPress = 0;
            this.started = null;
            this.stopped = null;
        }
        sample(read) {
            const prefix = 'L:RR17_CLOCK_' + this.side + '_';
            const mode = read(prefix + 'SEL', 'number');
            const press = read(prefix + 'CTRL', 'number');
            const now = read('E:SIMULATION TIME', 'seconds');
            if (Number.isFinite(now) && Number.isFinite(press)) {
                // A simulation time reset cannot leave an elapsed timer running backwards.
                if (this.started !== null && now < this.started)
                    this.started = this.stopped = null;
                const count = (press - this.lastPress + 65536) % 65536;
                if (Number.isInteger(count) && count > 0 && count < 32) {
                    for (let i = 0; i < count; i++) {
                        if (this.started === null)
                            this.started = now;
                        else if (this.stopped === null)
                            this.stopped = now;
                        else
                            this.started = this.stopped = null;
                    }
                }
                this.lastPress = press;
            }
            const running = this.started !== null && this.stopped === null;
            const elapsed = this.started === null ? 0 : (this.stopped === null ? now : this.stopped) - this.started;
            const timer = elapsedText(elapsed);
            const utc = clockTime(read('E:ZULU TIME', 'seconds'));
            return {
                mode: mode === 2 ? 'ET' : mode === 1 ? 'LOCAL' : 'UTC',
                time: mode === 2 ? timer : mode === 1 ? clockTime(read('E:LOCAL TIME', 'seconds')) : utc,
                bottom: mode === 2 ? 'UTC ' + utc : 'ET ' + timer,
                running,
                held: this.stopped !== null,
            };
        }
    }
    function paint(g, read, clocks) {
        g.fillStyle = '#010404';
        g.fillRect(0, 0, 1024, 1024);
        if (read('CIRCUIT GENERAL PANEL ON', 'Bool') !== 1)
            return;
        const green = '#a9fc99', dim = '#88df9b';
        const text = (s, x, y, size, width, color = green) => {
            g.fillStyle = color;
            g.font = 'bold ' + size + 'px monospace';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            // Some Coherent canvases ignore fillText's optional maximum width.
            // Fit the clock rows to their own chords while retaining the digit height.
            const measured = y < 512 && g.measureText ? g.measureText(s).width : 0;
            if (measured > width) {
                g.save();
                g.translate(x, y);
                g.scale(width / measured, 1);
                g.fillText(s, 0, 0);
                g.restore();
            }
            else
                g.fillText(s, x, y, width);
        };
        for (let i = 0; i < 2; i++) {
            const x = i === 0 ? 256 : 768;
            const clock = clocks[i].sample(read);
            text(clock.mode, x, 114, 60, 254, dim);
            text(clock.time, x, 226, 108, 416);
            text(clock.bottom, x, 327, 58, 398, dim);
            text(clock.running ? 'RUN' : clock.held ? 'HOLD' : 'RESET', x, 399, 54, 214);
            text(distance(read, i === 0 ? 1 : 2), x, 722, 174, 408);
        }
    }

    function read(name, unit) {
        try {
            const v = SimVar.GetSimVarValue(name, unit);
            return typeof v === 'boolean' ? Number(v) : Number.isFinite(v) ? v : NaN;
        }
        catch (_) {
            return NaN;
        }
    }
    class RR17Auxiliary extends BaseInstrument {
        constructor() {
            super(...arguments);
            this.clocks = [new PanelClock('P'), new PanelClock('CP')];
            this.lastDraw = -Infinity;
            this.fallback = null;
            this.visibleFace = null;
        }
        get templateID() {
            return 'RR17_AUX';
        }
        get IsGlassCockpit() {
            return true;
        }
        connectedCallback() {
            super.connectedCallback();
            // Some hosts throttle Update on auxiliary textures. This timer schedules
            // painting only. All displayed times still come from the simulation.
            if (this.fallback === null)
                this.fallback = setInterval(() => this.draw(), 100);
            this.draw();
        }
        disconnectedCallback() {
            if (this.fallback !== null)
                clearInterval(this.fallback);
            this.fallback = null;
            this.lastDraw = -Infinity;
            this.visibleFace = null;
            if (typeof super.disconnectedCallback === 'function')
                super.disconnectedCallback();
        }
        Update() {
            super.Update();
            this.draw();
        }
        draw() {
            const now = Date.now();
            if (now >= this.lastDraw && now - this.lastDraw < 95)
                return;
            const front = this.querySelector('canvas');
            if (!front || !front.parentNode)
                return;
            // Present a complete new texture on each tick. Coherent can retain the
            // previous frame indefinitely when the same canvas stays visible.
            let back = this.querySelector('canvas[data-rr-buffer]');
            if (!back) {
                back = front.cloneNode(false);
                back.setAttribute('data-rr-buffer', '1');
                back.style.visibility = 'hidden';
                front.parentNode.appendChild(back);
            }
            const next = this.visibleFace === front ? back : front;
            const g = next.getContext('2d');
            if (!g)
                return;
            paint(g, read, this.clocks);
            next.style.visibility = 'visible';
            (next === front ? back : front).style.visibility = 'hidden';
            this.visibleFace = next;
            this.lastDraw = now;
        }
    }
    registerInstrument('rr17-aux-element', RR17Auxiliary);

})();
