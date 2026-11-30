(() => {
  const homepage = new URL("https://james-tyq.github.io/");
  if (location.origin === homepage.origin && ["/", "/index.html"].includes(location.pathname)) {
    const count = new URL("https://librecounter.org/count");
    count.searchParams.set("url", homepage.href);
    // Send the canonical homepage only, without cookies, query strings, or a referrer.
    fetch(count, {
      mode: "no-cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store"
    }).catch(() => {});
  }

  const canvas = document.getElementById("country-globe");
  if (!canvas) return;
  const globe = createVisitorGlobe(canvas, "./assets/img/globe-land.png");
  const snapshot = "https://raw.githubusercontent.com/James-TYQ/James-TYQ.github.io/visitor-locations/countries.json";

  async function readJSON(url) {
    const response = await fetch(url, {credentials: "omit", referrerPolicy: "no-referrer"});
    if (!response.ok) throw new Error("Visitor map data unavailable");
    return response.json();
  }

  let coordinates;
  let loading = false;
  let lastRefresh = 0;
  const refreshInterval = 5 * 60 * 1000;

  async function refreshCountries() {
    if (document.hidden || loading || Date.now() - lastRefresh < refreshInterval) return;
    loading = true;
    try {
      coordinates ??= await readJSON("./assets/data/country-points.json");
      const url = new URL(snapshot);
      url.searchParams.set("v", Math.floor(Date.now() / refreshInterval));
      const observed = await readJSON(url);
      if (Array.isArray(observed)) globe.setCountries(observed, coordinates);
      lastRefresh = Date.now();
    } catch {
      // Retain the last verified dots if the data source is temporarily unavailable.
    } finally {
      loading = false;
    }
  }

  refreshCountries();
  setInterval(refreshCountries, refreshInterval);
  document.addEventListener("visibilitychange", refreshCountries);
})();
