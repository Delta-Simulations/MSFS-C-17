export async function rr5Libraries() {
  const base = '/Pages/VCockpit/Instruments/C17/';
  async function include(path) {
    await new Promise<void>((ok, no) => {
      const tag = document.createElement('script');
      const timer = setTimeout(() => no(Error('TIMEOUT ' + path)), 15000);
      tag.onload = () => {
        clearTimeout(timer);
        ok();
      };
      tag.onerror = () => {
        clearTimeout(timer);
        no(Error('IMPORT ' + path));
      };
      tag.async = false;
      tag.src = path;
      (document.head || document.body).appendChild(tag);
    });
  }
  if (!window.Avionics) await include('/JS/Avionics.js');
  if (!window.rr17sdk) await include(base + 'RR_CENTER_01/C2SDK.js');
  if (!window.rr17sdk) throw Error(window.rr17sdkError || 'SDK OFFLINE');
  window.msfssdk = window.rr17sdk;
  if (!window.wtlinesdk) await include(base + 'RR17_D5/wtlinesdk-iife.js');
  if (!window.wtlinesdk) throw Error('WTLINE OFFLINE');
}
