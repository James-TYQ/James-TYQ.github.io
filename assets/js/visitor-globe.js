/* Orthographic projection of an equirectangular land texture and country markers. */
function createVisitorGlobe(canvas, textureURL) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return {setCountries() {}};

  const tau = 2 * Math.PI;
  const radians = Math.PI / 180;
  // This angle brings every regional anchor, including Antarctica, into view each turn.
  const tilt = -5 * radians;
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);
  const size = 320;
  const radius = size / 2;
  canvas.width = canvas.height = size;
  canvas.setAttribute("role", "img");

  const frame = ctx.createImageData(size, size);
  const pixels = new Uint32Array(frame.data.buffer);
  const columns = new Uint16Array(size * size);
  const rows = new Uint32Array(size * size);
  const spans = [];
  let texture = null;
  let textureWidth = 0;

  // The tilt is fixed. Rotation only shifts each pixel's source longitude.
  function prepareTexture(image) {
    const surface = document.createElement("canvas");
    surface.width = textureWidth = image.naturalWidth;
    surface.height = image.naturalHeight;
    const reader = surface.getContext("2d", {willReadFrequently: true});
    reader.drawImage(image, 0, 0);
    texture = new Uint32Array(reader.getImageData(0, 0, surface.width, surface.height).data.buffer);
    for (let y = 0; y < size; y++) {
      const north = (radius - y - 0.5) / radius;
      const halfWidth = radius * Math.sqrt(1 - north * north);
      const left = Math.ceil(radius - halfWidth - 0.5);
      const right = Math.floor(radius + halfWidth - 0.5);
      spans.push([y * size + left, y * size + right]);
      for (let x = left; x <= right; x++) {
        const east = (x + 0.5 - radius) / radius;
        const depth = Math.sqrt(Math.max(0, 1 - north * north - east * east));
        const longitude = Math.atan2(east, depth * cosTilt - north * sinTilt);
        const latitude = Math.asin(north * cosTilt + depth * sinTilt);
        const p = y * size + x;
        columns[p] = Math.min(textureWidth - 1, Math.floor((0.5 + longitude / tau) * textureWidth));
        const row = Math.min(surface.height - 1, Math.floor((0.5 - latitude / Math.PI) * surface.height));
        rows[p] = row * textureWidth;
      }
    }
  }

  const shading = ctx.createRadialGradient(110, 95, 32, 143, 138, 190);
  shading.addColorStop(0, "rgba(255, 255, 255, 0.12)");
  shading.addColorStop(0.55, "rgba(18, 49, 72, 0)");
  shading.addColorStop(0.86, "rgba(18, 49, 72, 0.10)");
  shading.addColorStop(1, "rgba(18, 49, 72, 0.38)");

  let center = 105 * radians;
  let countries = [];
  let markers = [];
  function draw() {
    if (texture) {
      const shift = Math.floor(((center / tau + 1) % 1) * textureWidth);
      for (const [start, end] of spans) {
        for (let p = start; p <= end; p++) {
          const column = columns[p] + shift;
          pixels[p] = texture[rows[p] + (column < textureWidth ? column : column - textureWidth)];
        }
      }
      ctx.putImageData(frame, 0, 0);
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(radius, radius, radius, 0, tau);
    ctx.clip();
    if (!texture) {
      ctx.fillStyle = "#79a4ba";
      ctx.fillRect(0, 0, size, size);
    }
    ctx.fillStyle = shading;
    ctx.fillRect(0, 0, size, size);
    markers = [];
    for (const country of countries) {
      const delta = country.lon - center;
      const forward = country.cosLat * Math.cos(delta);
      const depth = country.sinLat * sinTilt + forward * cosTilt;
      if (depth <= 0) continue;
      const x = radius * (1 + country.cosLat * Math.sin(delta));
      const y = radius * (1 - country.sinLat * cosTilt + forward * sinTilt);
      markers.push({x, y, name: country.name});
      ctx.beginPath();
      ctx.arc(x, y, 2.3 + 1.15 * depth, 0, tau);
      ctx.fillStyle = "#d95032";
      ctx.fill();
      ctx.strokeStyle = "#fff9ee";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let timer;
  let lastDraw;
  function tick() {
    clearTimeout(timer);
    if (document.hidden || !visible) {
      lastDraw = undefined;
      return;
    }
    const now = performance.now();
    if (!motion.matches && lastDraw !== undefined) {
      center = (center + Math.min(now - lastDraw, 250) * 0.00017) % tau;
    }
    lastDraw = now;
    draw();
    if (!motion.matches) timer = setTimeout(tick, 60);
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    tick();
  });
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", tick);
  motion.addEventListener("change", tick);

  const image = new Image();
  image.onload = () => {
    try {
      prepareTexture(image);
    } catch {
      texture = null; // Keep the sphere and markers if pixels cannot be read.
    }
    tick();
  };
  image.src = textureURL;
  const names = typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["en"], {type: "region"}) : null;
  canvas.addEventListener("pointermove", event => {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * size / bounds.width;
    const y = (event.clientY - bounds.top) * size / bounds.height;
    const hit = markers.find(marker => Math.hypot(marker.x - x, marker.y - y) < 8);
    if (hit) canvas.title = hit.name;
    else canvas.removeAttribute("title");
  });
  canvas.addEventListener("pointerleave", () => canvas.removeAttribute("title"));
  canvas.setAttribute("aria-label", "World globe");

  return {
    setCountries(codes, coordinates) {
      const previous = countries.length;
      countries = [];
      const seen = new Set();
      for (const raw of Array.isArray(codes) ? codes : []) {
        const code = String(raw).trim().toUpperCase();
        const point = coordinates?.[code];
        if (!/^[A-Z]{2}$/.test(code) || seen.has(code) || !Array.isArray(point)) continue;
        const [lat, lon] = point;
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
        seen.add(code);
        countries.push({lon: lon * radians, sinLat: Math.sin(lat * radians),
          cosLat: Math.cos(lat * radians), name: names?.of(code) || code});
      }
      if (!previous && countries.length) center = (countries[0].lon + tau) % tau;
      const label = countries.map(country => country.name).join(", ");
      canvas.setAttribute("aria-label", label ? "Visitor countries: " + label : "World globe");
      tick();
    }
  };
}
