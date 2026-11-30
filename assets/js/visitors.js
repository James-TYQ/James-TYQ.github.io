(() => {
  const globe = document.getElementById("visitor-stats");
  const homepage = new URL("https://james-tyq.github.io/");
  const isHomepage = location.origin === homepage.origin &&
    ["/", "/index.html"].includes(location.pathname);
  const headers = { "x-bsz-referer": homepage.href };
  const storageKey = "bsz-id";

  async function loadVisitorCount() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      if (isHomepage) {
        try {
          const identity = localStorage.getItem(storageKey);
          if (identity) headers.Authorization = "Bearer " + identity;
        } catch {
          // Browsers with restricted storage can still request the counter.
        }
      }

      const response = await fetch("https://bsz.iirose.cn/api", {
        method: isHomepage ? "POST" : "GET",
        headers,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        signal: controller.signal
      });
      if (!response.ok) throw new Error("Counter request failed");
      const result = await response.json();
      const count = result.data?.site_uv;
      if (!result.success || !Number.isSafeInteger(count) || count < 0) {
        throw new Error("Invalid visitor count");
      }
      globe.title = count.toLocaleString("en-US") + (count === 1 ? " unique visitor" : " unique visitors");
      const identity = response.headers.get("Set-Bsz-Identity");
      if (isHomepage && identity) {
        try {
          localStorage.setItem(storageKey, identity);
        } catch {
          // The count remains available when storage is restricted.
        }
      }
    } catch {
      globe.removeAttribute("title");
    } finally {
      clearTimeout(timer);
    }
  }

  if (globe) loadVisitorCount();
})();
