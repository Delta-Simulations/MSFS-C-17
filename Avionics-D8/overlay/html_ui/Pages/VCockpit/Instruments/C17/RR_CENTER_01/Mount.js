(function () {
    'use strict';

    class DeltaMount extends BaseInstrument {
        get templateID() {
            return 'RR17_MOUNT';
        }
        get isInteractive() {
            return true;
        }
        connectedCallback() {
            super.connectedCallback();
            this.count = 0;
            this.draw();
        }
        Init() {
            super.Init();
            this.draw();
        }
        onInteractionEvent(args) {
            if (args && args[0] === 'B747_8_FMC_1_BTN_L1') {
                this.count = (this.count || 0) + 1;
                this.draw();
            }
        }
        Update() {
            super.Update();
            if (Date.now() - (this.last || 0) > 300)
                this.draw();
        }
        draw() {
            this.last = Date.now();
            var mount = this.querySelector('.check');
            if (!mount)
                return;
            var get = function (n, u) {
                try {
                    var v = SimVar.GetSimVarValue(n, u);
                    return Number.isFinite(v) ? v : '?';
                }
                catch (e) {
                    return '?';
                }
            };
            var c = get('CIRCUIT ON:70', 'Bool'), p = get('L:C17_Cpit_Pacs', 'Bool'), b = get('L:C17_DU_LWR_P_BRT', 'enum');
            mount.style.visibility = c === 0 || p === 0 || b === 0 ? 'hidden' : 'visible';
            mount.textContent =
                'P LOWER    A1\n\n< L1   ' +
                    (this.count || 0) +
                    '\n\nCIR 70    ' +
                    c +
                    '\nPACS      ' +
                    p +
                    '\nBRT       ' +
                    b +
                    '\n\nJS RUN';
        }
    }
    registerInstrument('rr17-mount-element', DeltaMount);

})();
