// One in-flight request per release, including across StrictMode mounts.
// Failed requests are evicted so a retry only downloads the failed layer.
export function atlasLoader(url, prepare) {
  let pending;
  async function load() {
    // A missing file must not negotiate the SPA's HTML fallback.
    const response = await fetch(url, { headers: { Accept: "application/geo+json, application/json" } });
    if (!response.ok || !/^application\/(geo\+)?json\b/i.test(response.headers.get("content-type"))) {
      throw new Error(`Atlas data unavailable: ${url}`);
    }
    return prepare(await response.json());
  }
  return () => {
    pending ??= load().catch((error) => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}
