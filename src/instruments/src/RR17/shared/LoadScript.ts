export function rr17Include(host, path) {
  const d = host.document;
  if (!d || !d.createElement) return Promise.reject(Error('SDK UNAVAILABLE'));
  const cache = host.rr17Pending || (host.rr17Pending = {});
  if (cache[path]) return cache[path];
  const task = new Promise<void>((ok, fail) => {
    const s = d.createElement('script');
    let done = false;
    const finish = (loaded) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      s.onerror = s.onload = null;
      loaded ? ok() : fail(Error('RESOURCE OFFLINE'));
    };
    const timer = setTimeout(() => finish(false), 8000);
    s.onload = () => finish(true);
    s.onerror = () => finish(false);
    s.async = true;
    s.src = path;
    (d.head || d.body).appendChild(s);
  });
  cache[path] = task;
  task.catch(() => {
    delete cache[path];
  });
  return task;
}
