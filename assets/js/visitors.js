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

  Promise.all([readJSON(snapshot), readJSON("./assets/data/country-points.json")])
    .then(([observed, coordinates]) => globe.setCountries(observed, coordinates))
    .catch(() => {}); // Continue rotating without unverified markers.
})();
