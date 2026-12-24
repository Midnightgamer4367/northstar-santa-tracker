const stops = [
  { city: "North Pole", country: "Arctic Circle", flag: "🎄", lat: 83.8, lon: -150, region: "Arctic Circle · 84° N", gifts: 0, homes: 0, cookies: 0 },
  { city: "Anchorage", country: "Alaska", flag: "🇺🇸", lat: 61.2, lon: -149.9, region: "Alaska · 61° 13′ N", gifts: 1200000, homes: 640000, cookies: 32500 },
  { city: "Vancouver", country: "Canada", flag: "🇨🇦", lat: 49.3, lon: -123.1, region: "Canada · 49° 17′ N", gifts: 2830000, homes: 1490000, cookies: 74800 },
  { city: "San Francisco", country: "United States", flag: "🇺🇸", lat: 37.77, lon: -122.42, region: "California · 37° 46′ N", gifts: 4950000, homes: 2590000, cookies: 129500 },
  { city: "New York", country: "United States", flag: "🇺🇸", lat: 40.71, lon: -74.01, region: "New York · 40° 43′ N", gifts: 7640000, homes: 3990000, cookies: 199400 },
  { city: "Mexico City", country: "Mexico", flag: "🇲🇽", lat: 19.43, lon: -99.13, region: "Mexico · 19° 26′ N", gifts: 10450000, homes: 5470000, cookies: 273100 },
  { city: "Rio de Janeiro", country: "Brazil", flag: "🇧🇷", lat: -22.91, lon: -43.2, region: "Brazil · 22° 54′ S", gifts: 14820000, homes: 7750000, cookies: 387500 },
  { city: "London", country: "United Kingdom", flag: "🇬🇧", lat: 51.51, lon: -0.13, region: "United Kingdom · 51° 30′ N", gifts: 19400000, homes: 10150000, cookies: 507500 },
  { city: "Cairo", country: "Egypt", flag: "🇪🇬", lat: 30.04, lon: 31.24, region: "Egypt · 30° 02′ N", gifts: 23100000, homes: 12100000, cookies: 605000 },
  { city: "Mumbai", country: "India", flag: "🇮🇳", lat: 19.08, lon: 72.88, region: "India · 19° 05′ N", gifts: 28500000, homes: 14900000, cookies: 745000 },
  { city: "Tokyo", country: "Japan", flag: "🇯🇵", lat: 35.68, lon: 139.65, region: "Japan · 35° 41′ N", gifts: 35400000, homes: 18500000, cookies: 925000 },
  { city: "Sydney", country: "Australia", flag: "🇦🇺", lat: -33.87, lon: 151.21, region: "Australia · 33° 52′ S", gifts: 42800000, homes: 22400000, cookies: 1120000 },
];

const map = { width: 900, height: 410, north: 84, south: -60 };
const marker = document.querySelector("#santa-marker");
const route = document.querySelector("#route-progress");
const routeDash = document.querySelector("#route-dash");
const playButton = document.querySelector("#play-button");
const playIcon = document.querySelector("#play-icon");
const nextButton = document.querySelector("#next-stop");
const etaButton = document.querySelector("#locate-me");
let currentStop = 0;
let playing = true;
let etaSeconds = 134;
let progress = 0;
let visitorLocation = null;

const formatNumber = (number) => new Intl.NumberFormat("en-US").format(number);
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

function routePath(endIndex, endProgress = 1, inProgress = false) {
  const points = [];
  for (let index = 0; index < endIndex; index++) {
    const start = stops[index];
    const end = stops[index + 1];
    const startAmount = inProgress && index === currentStop ? progress : 0;
    for (let sample = 0; sample <= 12; sample++) {
      const amount = startAmount + (1 - startAmount) * sample / 12;
      points.push(mapPosition(interpolatePoint(start, end, amount)));
    }
  }
  if (endIndex < stops.length - 1) {
    const start = stops[endIndex];
    const end = stops[endIndex + 1];
    const startAmount = inProgress && endIndex === currentStop ? progress : 0;
    for (let sample = 0; sample <= 12; sample++) {
      const amount = startAmount + (endProgress - startAmount) * sample / 12;
      points.push(mapPosition(interpolatePoint(start, end, amount)));
    }
  } else {
    points.push(mapPosition(stops.at(-1)));
  }
  return points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
}

function buildMapMarkers() {
  const namespace = "http://www.w3.org/2000/svg";
  const group = document.querySelector("#stop-markers");
  stops.forEach((stop, index) => {
    const point = mapPosition(stop);
    const markerGroup = document.createElementNS(namespace, "g");
    markerGroup.setAttribute("class", "stop-marker");
    markerGroup.setAttribute("transform", `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);
    const circle = document.createElementNS(namespace, "circle");
    circle.setAttribute("r", "3");
    markerGroup.append(circle);
    if (index > 0) {
      const label = document.createElementNS(namespace, "text");
      label.setAttribute("x", index === 4 || index === 5 ? "-5" : "7");
      label.setAttribute("y", index === 4 || index === 5 ? "-7" : "-6");
      label.textContent = stop.city.toUpperCase();
      markerGroup.append(label);
    }
    group.append(markerGroup);
  });
}

function getLocationEstimate(location) {
  let shortestMinutes = Infinity;
  let accumulatedMiles = 0;
  for (let index = currentStop; index < stops.length - 1; index++) {
    const start = index === currentStop ? interpolatePoint(stops[index], stops[index + 1], progress) : stops[index];
    const end = stops[index + 1];
    const legMiles = distanceMiles(start, end);
    const legStart = index === currentStop ? progress : 0;
    for (let sample = 0; sample <= 100; sample++) {
      const amount = legStart + (1 - legStart) * sample / 100;
      const point = interpolatePoint(stops[index], end, amount);
      const routeMiles = accumulatedMiles + legMiles * (sample / 100);
      const estimate = (routeMiles + distanceMiles(point, location)) / 1800 * 60;
      shortestMinutes = Math.min(shortestMinutes, estimate);
    }
    accumulatedMiles += legMiles;
  }
  if (currentStop === stops.length - 1) {
    shortestMinutes = distanceMiles(stops.at(-1), location) / 1800 * 60;
  }
  return Math.max(1, Math.round(shortestMinutes));
}

function formatDuration(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `~${hours}h ${String(minutes).padStart(2, "0")}m` : `~${minutes} min`;
}

function renderLocationEstimate() {
  if (!visitorLocation) return;
  const minutes = getLocationEstimate(visitorLocation);
  document.querySelector("#local-eta").textContent = formatDuration(minutes);
  document.querySelector("#eta-caption").textContent = `Approx. to your area · ${visitorLocation.lat.toFixed(1)}° ${visitorLocation.lat < 0 ? "S" : "N"}, ${Math.abs(visitorLocation.lon).toFixed(1)}° ${visitorLocation.lon < 0 ? "W" : "E"}`;
}

function buildJourney() {
  const track = document.querySelector("#journey-track");
  stops.forEach((stop, index) => {
    const card = document.createElement("article");
    card.className = "stop-card";
    card.innerHTML = `<span class="stop-status"></span><div class="stop-emoji"></div><h3></h3><p></p><div class="stop-card-bottom"><span></span><span class="stop-check"></span></div>`;
    card.querySelector(".stop-emoji").textContent = stop.flag;
    card.querySelector("h3").textContent = stop.city;
    card.querySelector("p").textContent = stop.country;
    track.append(card);
  });
}

function renderJourney() {
  document.querySelectorAll(".stop-card").forEach((card, index) => {
    card.classList.toggle("current-stop", index === currentStop);
    card.classList.toggle("visited-stop", index < currentStop);
    card.querySelector(".stop-status").textContent = index === currentStop ? "CURRENT" : index < currentStop ? "VISITED" : index === currentStop + 1 ? "UP NEXT" : "ON THE ROUTE";
    card.querySelector(".stop-card-bottom span").textContent = index < currentStop ? "Delivered" : index === currentStop ? "Just now" : index === currentStop + 1 ? "Coming up" : "On the way";
    card.querySelector(".stop-check").textContent = index < currentStop ? "✓" : index === currentStop ? "✦" : "○";
  });
}

function render() {
  const stop = stops[currentStop];
  const next = stops[Math.min(currentStop + 1, stops.length - 1)];
  const position = currentStop < stops.length - 1
    ? interpolatePoint(stop, next, progress)
    : stop;
  const mapPoint = mapPosition(position);
  document.querySelector("#location-name").textContent = stop.city;
  document.querySelector("#location-region").textContent = stop.region;
  document.querySelector("#next-city").textContent = currentStop === stops.length - 1 ? "Homeward bound" : next.city;
  document.querySelector("#next-country").textContent = currentStop === stops.length - 1 ? "Journey complete" : next.country;
  document.querySelector("#destination-flag").textContent = currentStop === stops.length - 1 ? "🎄" : next.flag;
  document.querySelector("#gift-count").textContent = formatNumber(stop.gifts);
  document.querySelector("#home-count").textContent = formatNumber(stop.homes);
  document.querySelector("#cookie-count").textContent = formatNumber(stop.cookies);
  document.querySelector("#stops-count").textContent = `${currentStop + 1} of ${stops.length} stops`;
  document.querySelector("#arrival-status").textContent = currentStop === stops.length - 1 ? "Journey complete!" : "Making his rounds";
  document.querySelector("#flight-state").textContent = currentStop === stops.length - 1 ? "Homeward bound" : (currentStop === 0 ? "Ready for takeoff" : "In the air");
  document.querySelector("#flight-detail").textContent = currentStop === 0 ? "Sleigh bells are ringing" : "Cruising at 1,800 mph";
  document.querySelector("#live-label").textContent = currentStop === stops.length - 1 ? "ROUTE COMPLETE" : "SIMULATED ROUTE";
  nextButton.disabled = currentStop === stops.length - 1;
  nextButton.innerHTML = currentStop === stops.length - 1 ? "All stops visited <span aria-hidden=\"true\">✦</span>" : 'Next stop <span aria-hidden="true">→</span>';
  marker.setAttribute("transform", `translate(${mapPoint.x.toFixed(1)} ${mapPoint.y.toFixed(1)})`);
  routeDash.setAttribute("d", routePath(stops.length - 1));
  route.setAttribute("d", routePath(currentStop, progress, true));
  document.querySelector("#eta").textContent = `${String(Math.floor(etaSeconds / 60)).padStart(2, "0")}:${String(etaSeconds % 60).padStart(2, "0")}`;
  renderJourney();
  renderLocationEstimate();
}

function advanceStop() {
  if (currentStop >= stops.length - 1) return;
  currentStop++;
  progress = 0;
  etaSeconds = 134;
  render();
}

playButton.addEventListener("click", () => {
  playing = !playing;
  playIcon.textContent = playing ? "Ⅱ" : "▶";
  playButton.setAttribute("aria-label", playing ? "Pause flight simulation" : "Resume flight simulation");
});
nextButton.addEventListener("click", advanceStop);
document.querySelector("#map-mode").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const isLive = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", String(isLive));
  document.querySelector("#mode-label").textContent = isLive ? "ROUTE VIEW" : "NIGHT VIEW";
  document.querySelector(".map-wrap").classList.toggle("night-view", !isLive);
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
      renderLocationEstimate();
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

window.setInterval(() => {
  if (!playing || currentStop >= stops.length - 1) return;
  etaSeconds = Math.max(0, etaSeconds - 1);
  progress = Math.min(1, progress + 1 / 134);
  if (progress >= 1) advanceStop();
  else render();
}, 1000);

buildMapMarkers();
buildJourney();
render();
