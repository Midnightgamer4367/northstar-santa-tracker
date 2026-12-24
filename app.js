const map = { width: 900, height: 410, north: 84, south: -60 };
const routeStops = window.CHRISTMAS_STOPS.map((stop) => ({
  ...stop,
  gifts: stop.population * 3.2,
  homes: stop.population / 3,
  cookies: stop.population / 6,
}));
const countries = window.CHRISTMAS_COUNTRIES;
const countryByCode = new Map(countries.map((country) => [country.code, country]));
const routeStartLongitude = ((new Date().getUTCHours() + 6) * -15 + 540) % 360 - 180;
const orderedStops = [
  ...routeStops.filter((stop) => stop.lon <= routeStartLongitude).sort((a, b) => b.lon - a.lon),
  ...routeStops.filter((stop) => stop.lon > routeStartLongitude).sort((a, b) => b.lon - a.lon),
];
const stopOrder = new Map();
orderedStops.forEach((stop, index) => {
  if (!stopOrder.has(stop.code)) stopOrder.set(stop.code, index);
});
const mapMarkerGroup = document.querySelector("#stop-markers");
const marker = document.querySelector("#santa-marker");
const route = document.querySelector("#route-progress");
const routeDash = document.querySelector("#route-dash");
const nightShade = document.querySelector("#night-shade");
const playButton = document.querySelector("#play-button");
const playIcon = document.querySelector("#play-icon");
const nextButton = document.querySelector("#next-stop");
const etaButton = document.querySelector("#locate-me");
const simulationSecondsPerStop = 15;
const simulationStartedAt = Date.now();
let currentStop = 0;
let playing = true;
let progress = 0;
let visitorLocation = null;
let lastEtaUpdate = 0;
let lastClockUpdate = 0;
let simulationElapsed = 0;
let lastTick = Date.now();
lastClockUpdate = lastTick;
let countryCards = new Map();

const formatNumber = (number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.max(0, number));
const toRadians = (degrees) => degrees * Math.PI / 180;
const mapPosition = ({ lat, lon }) => ({
  x: (lon + 180) / 360 * map.width,
  y: (map.north - Math.max(map.south, Math.min(map.north, lat))) / (map.north - map.south) * map.height,
});
const distanceMiles = (a, b) => {
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const deltaLat = lat2 - lat1;
  const deltaLon = toRadians(b.lon - a.lon);
  const haversine = Math.sin(deltaLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
};

function interpolatePoint(start, end, amount) {
  const lat1 = toRadians(start.lat);
  const lon1 = toRadians(start.lon);
  const lat2 = toRadians(end.lat);
  const lon2 = toRadians(end.lon);
  const angle = distanceMiles(start, end) / 3958.8;
  if (angle === 0) return { lat: start.lat, lon: start.lon };
  const sinAngle = Math.sin(angle);
  const a = Math.sin((1 - amount) * angle) / sinAngle;
  const b = Math.sin(amount * angle) / sinAngle;
  const x = a * Math.cos(lat1) * Math.cos(lon1) + b * Math.cos(lat2) * Math.cos(lon2);
  const y = a * Math.cos(lat1) * Math.sin(lon1) + b * Math.cos(lat2) * Math.sin(lon2);
  const z = a * Math.sin(lat1) + b * Math.sin(lat2);
  return {
    lat: Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI,
    lon: Math.atan2(y, x) * 180 / Math.PI,
  };
}

function solarDetails(location, date = new Date()) {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - startOfYear) / 86400000);
  const declination = toRadians(23.44) * Math.sin(toRadians((360 / 365) * (dayOfYear - 81)));
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const hourAngle = toRadians((utcMinutes / 4 + location.lon) % 360 - 180);
  const latitude = toRadians(location.lat);
  const sineAltitude = Math.sin(latitude) * Math.sin(declination)
    + Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sineAltitude))) * 180 / Math.PI;
  const solarMinutes = ((utcMinutes + location.lon * 4) % 1440 + 1440) % 1440;
  const hour = Math.floor(solarMinutes / 60);
  const minute = Math.floor(solarMinutes % 60);
  return {
    altitude,
    state: altitude < -6 ? "Night" : altitude < 6 ? "Twilight" : "Daylight",
    solarTime: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} solar time`,
  };
}

function splitRoutePath(points) {
  return points.map((point, index) => {
    const previous = points[index - 1];
    const crossesDateLine = previous && Math.abs(point.x - previous.x) > map.width / 2;
    return `${index === 0 || crossesDateLine ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`;
  }).join(" ");
}

function buildRouteGeometry() {
  const samples = [];
  for (let index = 0; index < orderedStops.length - 1; index++) {
    const leg = [];
    for (let sample = 0; sample <= 12; sample++) {
      leg.push(mapPosition(interpolatePoint(orderedStops[index], orderedStops[index + 1], sample / 12)));
    }
    samples.push(leg);
  }
  routeDash.setAttribute("d", splitRoutePath(samples.flat()));
  return samples;
}

const routeSamples = buildRouteGeometry();

function renderRoute() {
  const destination = orderedStops[Math.min(currentStop + 1, orderedStops.length - 1)];
  const position = currentStop < orderedStops.length - 1
    ? interpolatePoint(orderedStops[currentStop], destination, progress)
    : orderedStops[currentStop];
  const mapPoint = mapPosition(position);
  marker.setAttribute("transform", `translate(${mapPoint.x.toFixed(1)} ${mapPoint.y.toFixed(1)})`);
  const samples = routeSamples.slice(0, currentStop).flat();
  samples.push(...(routeSamples[currentStop] ?? []).slice(0, Math.floor(progress * 12) + 1));
  samples.push(mapPoint);
  route.setAttribute("d", splitRoutePath(samples));
}

function renderNightShade(date) {
  const pieces = [];
  const lonStep = 5;
  const latStep = 5;
  for (let lon = -180; lon < 180; lon += lonStep) {
    for (let lat = map.south; lat < map.north; lat += latStep) {
      const state = solarDetails({ lat: lat + latStep / 2, lon: lon + lonStep / 2 }, date);
      if (state.altitude >= -6) continue;
      const topLeft = mapPosition({ lat: Math.min(map.north, lat + latStep), lon });
      const bottomRight = mapPosition({ lat: Math.max(map.south, lat), lon: lon + lonStep });
      pieces.push(`M${topLeft.x.toFixed(1)},${topLeft.y.toFixed(1)}H${bottomRight.x.toFixed(1)}V${bottomRight.y.toFixed(1)}H${topLeft.x.toFixed(1)}Z`);
    }
  }
  nightShade.setAttribute("d", pieces.join(""));
}

function buildMapMarkers() {
  const namespace = "http://www.w3.org/2000/svg";
  orderedStops.forEach((stop, index) => {
    const point = mapPosition(stop);
    const markerGroup = document.createElementNS(namespace, "g");
    markerGroup.setAttribute("class", "stop-marker");
    markerGroup.dataset.stop = String(index);
    markerGroup.setAttribute("transform", `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);
    const circle = document.createElementNS(namespace, "circle");
    circle.setAttribute("r", "2.5");
    markerGroup.append(circle);
    if (index % 9 === 0) {
      const label = document.createElementNS(namespace, "text");
      label.setAttribute("x", point.x > map.width - 80 ? "-5" : "6");
      label.setAttribute("y", "-5");
      label.textContent = stop.city.toUpperCase();
      markerGroup.append(label);
    }
    mapMarkerGroup.append(markerGroup);
  });
}

function buildJourney() {
  const track = document.querySelector("#journey-track");
  countries.forEach((country) => {
    const card = document.createElement("article");
    card.className = "stop-card";
    card.dataset.country = country.code;
    card.innerHTML = `<span class="stop-meta"><span class="stop-status"></span><span class="day-status"></span></span><div class="stop-emoji"></div><h3></h3><p class="stop-city"></p><div class="stop-card-bottom"><span></span><span class="stop-check"></span></div>`;
    card.querySelector(".stop-emoji").textContent = country.flag;
    card.querySelector("h3").textContent = country.country;
    const city = orderedStops.find((stop) => stop.code === country.code);
    card.querySelector(".stop-city").textContent = city ? city.city : "On Santa's route";
    track.append(card);
  });
}

function estimateArrival(location) {
  let shortestMiles = Infinity;
  let routeMiles = 0;
  for (let index = currentStop; index < orderedStops.length - 1; index++) {
    const start = index === currentStop
      ? interpolatePoint(orderedStops[index], orderedStops[index + 1], progress)
      : orderedStops[index];
    const end = orderedStops[index + 1];
    const legMiles = distanceMiles(start, end);
    const firstAmount = index === currentStop ? progress : 0;
    for (let sample = 0; sample <= 20; sample++) {
      const amount = firstAmount + (1 - firstAmount) * sample / 20;
      const point = interpolatePoint(orderedStops[index], end, amount);
      shortestMiles = Math.min(shortestMiles, routeMiles + legMiles * sample / 20 + distanceMiles(point, location));
    }
    routeMiles += legMiles;
  }
  if (currentStop === orderedStops.length - 1) {
    shortestMiles = distanceMiles(orderedStops.at(-1), location);
  }
  const totalMinutes = Math.max(1, Math.round(shortestMiles / 1800 * 60));
  const hours = Math.floor(totalMinutes / 60);
  document.querySelector("#local-eta").textContent = hours
    ? `~${hours}h ${String(totalMinutes % 60).padStart(2, "0")}m`
    : `~${totalMinutes} min`;
  document.querySelector("#eta-caption").textContent = `Approximate route estimate · ${location.lat.toFixed(1)}° ${location.lat < 0 ? "S" : "N"}, ${Math.abs(location.lon).toFixed(1)}° ${location.lon < 0 ? "W" : "E"}`;
  lastEtaUpdate = Date.now();
}

function renderJourney(date) {
  for (const [countryCode, card] of countryCards) {
    const country = countryByCode.get(countryCode);
    const stopIndex = stopOrder.get(countryCode);
    const details = solarDetails(country);
    const isVisited = stopIndex < currentStop;
    const isCurrent = stopIndex === currentStop;
    card.classList.toggle("current-stop", isCurrent);
    card.classList.toggle("visited-stop", isVisited);
    card.querySelector(".stop-status").textContent = isVisited ? "VISITED" : isCurrent ? "SANTA HERE" : "ON THE ROUTE";
    const dayStatus = card.querySelector(".day-status");
    dayStatus.textContent = details.state === "Daylight" ? "☼ DAY" : details.state === "Twilight" ? "◐ DUSK" : "☾ NIGHT";
    dayStatus.classList.toggle("is-night", details.state === "Night");
    card.querySelector(".stop-card-bottom span").textContent = `${details.solarTime.replace(" solar time", "")} local`;
    card.querySelector(".stop-check").textContent = isVisited ? "✓" : isCurrent ? "✦" : "○";
  }
  document.querySelector("#stops-count").textContent = `${currentStop + 1} of ${orderedStops.length} stops · ${countries.length} countries & territories`;
}

function renderDaylightCounts(date) {
  let night = 0;
  for (const country of countries) {
    if (solarDetails(country, date).state === "Night") night++;
  }
  document.querySelector("#night-count").textContent = formatNumber(night);
  document.querySelector("#day-count").textContent = formatNumber(countries.length - night);
}

function renderCounters() {
  let gifts = 0;
  let homes = 0;
  let cookies = 0;
  for (let index = 0; index < currentStop; index++) {
    const arrivalTime = new Date(simulationStartedAt + (index + 1) * simulationSecondsPerStop * 1000);
    if (solarDetails(orderedStops[index], arrivalTime).state === "Night") {
      gifts += orderedStops[index].gifts;
      homes += orderedStops[index].homes;
      cookies += orderedStops[index].cookies;
    }
  }
  if (currentStop < orderedStops.length && solarDetails(orderedStops[currentStop]).state === "Night") {
    gifts += orderedStops[currentStop].gifts * progress;
    homes += orderedStops[currentStop].homes * progress;
    cookies += orderedStops[currentStop].cookies * progress;
  }
  document.querySelector("#gift-count").textContent = formatNumber(gifts);
  document.querySelector("#home-count").textContent = formatNumber(homes);
  document.querySelector("#cookie-count").textContent = formatNumber(cookies);
}

function render(date = new Date()) {
  const stop = orderedStops[currentStop];
  const next = orderedStops[Math.min(currentStop + 1, orderedStops.length - 1)];
  const daylight = solarDetails(stop, date);
  document.querySelector("#location-name").textContent = stop.city;
  document.querySelector("#location-region").textContent = `${stop.country} · ${stop.capital ? "Capital stop" : "Christmas stop"}`;
  document.querySelector("#local-sun-icon").textContent = daylight.state === "Night" ? "☾" : daylight.state === "Daylight" ? "☼" : "◐";
  document.querySelector("#local-sun-state").textContent = daylight.state;
  document.querySelector("#local-sun-time").textContent = daylight.solarTime;
  document.querySelector("#local-next-stop").textContent = next.city;
  document.querySelector("#next-city").textContent = next.city;
  document.querySelector("#next-country").textContent = next.country;
  document.querySelector("#destination-flag").textContent = next.flag;
  document.querySelector("#arrival-status").textContent = "Christmas route simulation";
  document.querySelector("#flight-state").textContent = daylight.state === "Night" ? "Delivering after dark" : "Flying toward nightfall";
  document.querySelector("#flight-detail").textContent = "Accelerated route simulation · all day";
  document.querySelector("#live-label").textContent = "DAY & NIGHT · LIVE";
  document.querySelector("#stops-count").textContent = `${currentStop + 1} of ${orderedStops.length} stops · ${countries.length} countries & territories`;
  document.querySelector("#utc-time").textContent = `UTC ${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
  document.querySelector("#eta").textContent = `${Math.max(1, Math.ceil((1 - progress) * simulationSecondsPerStop))} sec`;
  nextButton.disabled = currentStop >= orderedStops.length - 1;
  nextButton.innerHTML = nextButton.disabled ? "Route complete <span aria-hidden=\"true\">✦</span>" : 'Next stop <span aria-hidden="true">→</span>';
  renderRoute();
  renderCounters();
  renderDaylightCounts(date);
  renderJourney(date);
  document.querySelectorAll(".stop-marker").forEach((item, index) => {
    item.classList.toggle("current-map-stop", index === currentStop);
    item.classList.toggle("night-marker", solarDetails(orderedStops[index], date).state === "Night");
  });
  if (visitorLocation && Date.now() - lastEtaUpdate > 30000) estimateArrival(visitorLocation);
}

playButton.addEventListener("click", () => {
  playing = !playing;
  playIcon.textContent = playing ? "Ⅱ" : "▶";
  playButton.setAttribute("aria-label", playing ? "Pause flight simulation" : "Resume flight simulation");
  lastTick = Date.now();
});
nextButton.addEventListener("click", () => {
  simulationElapsed = (currentStop + 1) * simulationSecondsPerStop;
  currentStop = Math.min(orderedStops.length - 1, currentStop + 1);
  progress = 0;
  lastTick = Date.now();
  render();
});
document.querySelector("#map-mode").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const isNightOn = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", String(isNightOn));
  document.querySelector("#mode-label").textContent = isNightOn ? "NIGHT LAYER ON" : "NIGHT LAYER OFF";
  document.querySelector(".map-wrap").classList.toggle("night-layer-off", !isNightOn);
});
etaButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    document.querySelector("#eta-caption").textContent = "Location is unavailable in this browser.";
    return;
  }
  etaButton.disabled = true;
  etaButton.innerHTML = '<span aria-hidden="true">⌖</span> Finding your location…';
  document.querySelector("#eta-caption").textContent = "Waiting for location permission…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      visitorLocation = { lat: coords.latitude, lon: coords.longitude };
      etaButton.disabled = false;
      etaButton.innerHTML = '<span aria-hidden="true">⌖</span> Update my location';
      estimateArrival(visitorLocation);
    },
    (error) => {
      etaButton.disabled = false;
      etaButton.innerHTML = '<span aria-hidden="true">⌖</span> Try location again';
      document.querySelector("#eta-caption").textContent = error.code === error.PERMISSION_DENIED
        ? "Location permission was denied. Allow it in your browser to get an estimate."
        : "Couldn't get your location. Check your settings and try again.";
    },
    { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 },
  );
});

buildMapMarkers();
buildJourney();
countryCards = new Map([...document.querySelectorAll(".stop-card")].map((card) => [card.dataset.country, card]));
renderNightShade(new Date());
render();

window.setInterval(() => {
  const now = new Date();
  if (playing) {
    simulationElapsed += Math.max(0, (now.getTime() - lastTick) / 1000);
    const absoluteProgress = simulationElapsed / simulationSecondsPerStop;
    currentStop = Math.min(orderedStops.length - 1, Math.floor(absoluteProgress));
    progress = currentStop === orderedStops.length - 1 ? 1 : absoluteProgress - currentStop;
  }
  lastTick = now.getTime();
  render(now);
  if (now.getTime() - lastClockUpdate >= 60000) {
    renderNightShade(now);
    lastClockUpdate = now.getTime();
  }
}, 1000);
