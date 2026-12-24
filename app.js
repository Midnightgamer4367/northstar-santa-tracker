const stops = [
  { city: "North Pole", country: "Arctic Circle", flag: "🎄", coords: [421, 61], region: "Arctic Circle · 90° 00′ N", gifts: 0, homes: 0, cookies: 0 },
  { city: "Reykjavík", country: "Iceland", flag: "🇮🇸", coords: [476, 112], region: "Iceland · 64° 08′ N", gifts: 1482093, homes: 782041, cookies: 39210 },
  { city: "Moscow", country: "Russia", flag: "🇷🇺", coords: [551, 142], region: "Russia · 55° 45′ N", gifts: 8243921, homes: 4370128, cookies: 219084 },
  { city: "Tokyo", country: "Japan", flag: "🇯🇵", coords: [620, 176], region: "Japan · 35° 41′ N", gifts: 18420319, homes: 9312051, cookies: 521881 },
  { city: "Sydney", country: "Australia", flag: "🇦🇺", coords: [699, 205], region: "Australia · 33° 52′ S", gifts: 32984102, homes: 17290842, cookies: 931045 },
];
const routePoints = stops.map((stop) => stop.coords);
const marker = document.querySelector("#santa-marker");
const route = document.querySelector("#route-progress");
const playButton = document.querySelector("#play-button");
const playIcon = document.querySelector("#play-icon");
const nextButton = document.querySelector("#next-stop");
let currentStop = 0;
let playing = true;
let etaSeconds = 134;
let progress = 0;

const formatNumber = (number) => new Intl.NumberFormat("en-US").format(number);

function render() {
  const stop = stops[currentStop];
  const next = stops[Math.min(currentStop + 1, stops.length - 1)];
  document.querySelector("#location-name").textContent = stop.city;
  document.querySelector("#location-region").textContent = stop.region;
  document.querySelector("#next-city").textContent = next.city;
  document.querySelector("#next-country").textContent = next.country;
  document.querySelector("#destination-flag").textContent = next.flag;
  document.querySelector("#gift-count").textContent = formatNumber(stop.gifts);
  document.querySelector("#home-count").textContent = formatNumber(stop.homes);
  document.querySelector("#cookie-count").textContent = formatNumber(stop.cookies);
  document.querySelector("#stops-count").textContent = `${currentStop + 1} of ${stops.length} stops`;
  document.querySelector("#arrival-status").textContent = currentStop === stops.length - 1 ? "Journey complete!" : "Making his rounds";
  document.querySelector("#flight-state").textContent = currentStop === stops.length - 1 ? "Homeward bound" : (currentStop === 0 ? "Ready for takeoff" : "In the air");
  document.querySelector("#flight-detail").textContent = currentStop === 0 ? "Sleigh bells are ringing" : "Cruising at 1,800 mph";
  document.querySelector("#live-label").textContent = currentStop === stops.length - 1 ? "JOURNEY COMPLETE" : "LIVE TRACKING";
  nextButton.disabled = currentStop === stops.length - 1;
  nextButton.innerHTML = currentStop === stops.length - 1 ? "All stops visited <span aria-hidden=\"true\">✦</span>" : 'Next stop <span aria-hidden="true">→</span>';
  marker.setAttribute("transform", `translate(${stop.coords[0] + (routePoints[Math.min(currentStop + 1, routePoints.length - 1)][0] - stop.coords[0]) * progress} ${stop.coords[1] + (routePoints[Math.min(currentStop + 1, routePoints.length - 1)][1] - stop.coords[1]) * progress})`);
  const routeLength = 1000 * (currentStop + progress) / (stops.length - 1);
  route.setAttribute("stroke-dasharray", `${routeLength} 1000`);
  document.querySelectorAll(".stop-card").forEach((card, index) => {
    card.classList.toggle("current-stop", index === currentStop);
    card.classList.toggle("visited-stop", index < currentStop);
    const status = card.querySelector(".stop-status");
    const time = card.querySelector(".stop-card-bottom span");
    const check = card.querySelector(".stop-check");
    status.textContent = index === currentStop ? "CURRENT" : index < currentStop ? "VISITED" : index === currentStop + 1 ? "UP NEXT" : "ON THE ROUTE";
    time.textContent = index < currentStop ? "Delivered" : index === currentStop ? "Just now" : index === currentStop + 1 ? "Coming up" : "On the way";
    check.textContent = index < currentStop ? "✓" : index === currentStop ? "✦" : "○";
  });
  document.querySelector("#eta").textContent = `${String(Math.floor(etaSeconds / 60)).padStart(2, "0")}:${String(etaSeconds % 60).padStart(2, "0")}`;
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
  document.querySelector("#mode-label").textContent = isLive ? "LIVE VIEW" : "NIGHT VIEW";
  document.querySelector(".map-wrap").classList.toggle("night-view", !isLive);
});

window.setInterval(() => {
  if (!playing || currentStop >= stops.length - 1) return;
  etaSeconds = Math.max(0, etaSeconds - 1);
  progress = Math.min(1, progress + 1 / 134);
  if (progress >= 1) advanceStop();
  else render();
}, 1000);

render();
