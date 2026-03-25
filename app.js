// ================================
// Fuel Finder UK - Main JavaScript
// Stage 3 + 4: API Integration & Live Filtering
// ================================

// ---- YOUR API CREDENTIALS ----
const CLIENT_ID = 'JCSjUyOwIgflslaC7oiobHD6Md15Mlev';
const CLIENT_SECRET = 'oMO70KvLLdGIfWTQncaLOLx0hYEExwF1XoqJFpaV0bvYj7ftjFgt0FbPuti3m1x4';

// ---- API ENDPOINTS ----
const TOKEN_URL = 'https://api.fuel-finder.service.gov.uk/oauth/token';
const STATIONS_URL = 'https://api.fuel-finder.service.gov.uk/v1/stations';
const PRICES_URL = 'https://api.fuel-finder.service.gov.uk/v1/prices';

// ---- STATE ----
let accessToken = null;
let tokenExpiry = null;
let currentFuel = 'petrol';
let allStations = [];
let usingDemoData = false;

// ---- FUEL TYPE MAP ----
const fuelTypeMap = { petrol: 'E10', diesel: 'B7', super: 'E5' };

// ---- DEMO DATA ----
const demoData = {
  petrol: [
    { id: 1, name: 'Tesco Extra Omagh', brand: 'TESCO', address: 'Great Northern Retail Park, Omagh, BT78 5EJ', price: 129.9, distance: 0.4, updated: new Date(Date.now() - 12 * 60000).toISOString() },
    { id: 2, name: 'Asda Omagh', brand: 'ASDA', address: 'Gortrush Industrial Estate, Omagh, BT78 5EL', price: 131.7, distance: 1.1, updated: new Date(Date.now() - 5 * 60000).toISOString() },
    { id: 3, name: 'BP Omagh', brand: 'BP', address: 'Old Mountfield Road, Omagh, BT79 7AA', price: 134.9, distance: 1.8, updated: new Date(Date.now() - 28 * 60000).toISOString() },
    { id: 4, name: 'Shell Omagh', brand: 'SHELL', address: 'Drumragh Avenue, Omagh, BT78 1DP', price: 135.9, distance: 2.3, updated: new Date(Date.now() - 60 * 60000).toISOString() },
    { id: 5, name: 'Texaco Sedan Avenue', brand: 'TEXACO', address: 'Sedan Avenue, Omagh, BT78 1PB', price: 136.9, distance: 3.0, updated: new Date(Date.now() - 120 * 60000).toISOString() },
  ],
  diesel: [
    { id: 1, name: 'Tesco Extra Omagh', brand: 'TESCO', address: 'Great Northern Retail Park, Omagh, BT78 5EJ', price: 136.9, distance: 0.4, updated: new Date(Date.now() - 12 * 60000).toISOString() },
    { id: 2, name: 'Asda Omagh', brand: 'ASDA', address: 'Gortrush Industrial Estate, Omagh, BT78 5EL', price: 137.9, distance: 1.1, updated: new Date(Date.now() - 5 * 60000).toISOString() },
    { id: 3, name: 'BP Omagh', brand: 'BP', address: 'Old Mountfield Road, Omagh, BT79 7AA', price: 139.9, distance: 1.8, updated: new Date(Date.now() - 28 * 60000).toISOString() },
    { id: 4, name: 'Shell Omagh', brand: 'SHELL', address: 'Drumragh Avenue, Omagh, BT78 1DP', price: 141.9, distance: 2.3, updated: new Date(Date.now() - 60 * 60000).toISOString() },
    { id: 5, name: 'Texaco Sedan Avenue', brand: 'TEXACO', address: 'Sedan Avenue, Omagh, BT78 1PB', price: 142.9, distance: 3.0, updated: new Date(Date.now() - 120 * 60000).toISOString() },
  ],
  super: [
    { id: 1, name: 'Tesco Extra Omagh', brand: 'TESCO', address: 'Great Northern Retail Park, Omagh, BT78 5EJ', price: 144.9, distance: 0.4, updated: new Date(Date.now() - 12 * 60000).toISOString() },
    { id: 2, name: 'BP Omagh', brand: 'BP', address: 'Old Mountfield Road, Omagh, BT79 7AA', price: 146.9, distance: 1.8, updated: new Date(Date.now() - 28 * 60000).toISOString() },
    { id: 3, name: 'Shell Omagh', brand: 'SHELL', address: 'Drumragh Avenue, Omagh, BT78 1DP', price: 148.9, distance: 2.3, updated: new Date(Date.now() - 60 * 60000).toISOString() },
    { id: 4, name: 'Texaco Sedan Avenue', brand: 'TEXACO', address: 'Sedan Avenue, Omagh, BT78 1PB', price: 149.9, distance: 3.0, updated: new Date(Date.now() - 120 * 60000).toISOString() },
  ]
};

// ================================
// OAUTH TOKEN
// ================================
async function getAccessToken() {
  if (accessToken && tokenExpiry && Date.now() < tokenExpiry) return accessToken;
  try {
    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        scope: 'fuelfinder.read'
      })
    });
    if (!response.ok) throw new Error('Token failed');
    const data = await response.json();
    accessToken = data.access_token;
    tokenExpiry = Date.now() + (data.expires_in * 1000) - 60000;
    return accessToken;
  } catch (error) {
    console.warn('API unavailable, using demo data:', error);
    return null;
  }
}

// ================================
// POSTCODE TO LAT/LNG
// ================================
async function postcodeToLatLng(postcode) {
  try {
    const clean = postcode.replace(/\s/g, '').toUpperCase();

    // Try full postcode first
    const response = await fetch('https://api.postcodes.io/postcodes/' + clean);
    const data = await response.json();

    // If full postcode fails, try outcode (partial) lookup e.g. BT78
    if (data.status !== 200) {
      const response2 = await fetch('https://api.postcodes.io/outcodes/' + clean);
      const data2 = await response2.json();
      if (data2.status !== 200) throw new Error('Invalid postcode');
      return { lat: data2.result.latitude, lng: data2.result.longitude };
    }

    return { lat: data.result.latitude, lng: data.result.longitude };
  } catch (error) {
    showError('Could not find that postcode. Please check and try again.');
    return null;
  }
}

// ================================
// FETCH LIVE OR DEMO DATA
// ================================
async function fetchFuelPrices(postcode) {
  showLoading(true);
  const token = await getAccessToken();
  const coords = await postcodeToLatLng(postcode);
  if (!coords) { showLoading(false); return; }

  if (!token) {
    usingDemoData = true;
    allStations = demoData[currentFuel];
    sortAndDisplay(document.getElementById('sort-select').value || 'price');
    showLoading(false);
    showDemoBanner(true);
    if (coords) {
      lastCoords = coords;
      initMap(coords.lat, coords.lng);
      updateMap(allStations, coords.lat, coords.lng);
    }
    return;
  }

  usingDemoData = false;
  showDemoBanner(false);

  try {
    const fuelType = fuelTypeMap[currentFuel];
    const radius = 8000;
    const stationsRes = await fetch(
      STATIONS_URL + '?lat=' + coords.lat + '&lng=' + coords.lng + '&radius=' + radius,
      { headers: { 'Authorization': 'Bearer ' + token } }
    );
    if (!stationsRes.ok) throw new Error('Stations failed');
    const stationsData = await stationsRes.json();

    const pricesRes = await fetch(
      PRICES_URL + '?lat=' + coords.lat + '&lng=' + coords.lng + '&radius=' + radius + '&fuel_type=' + fuelType,
      { headers: { 'Authorization': 'Bearer ' + token } }
    );
    if (!pricesRes.ok) throw new Error('Prices failed');
    const pricesData = await pricesRes.json();

    allStations = mergeStationsAndPrices(stationsData, pricesData, coords);
    lastCoords = coords;
    sortAndDisplay(document.getElementById('sort-select').value || 'price');
    initMap(coords.lat, coords.lng);
    updateMap(allStations, coords.lat, coords.lng);
  } catch (error) {
    console.error('Fetch error:', error);
    showError('Could not load fuel prices. Please try again.');
  }
  showLoading(false);
}

// ================================
// MERGE STATIONS + PRICES
// ================================
function mergeStationsAndPrices(stations, prices, userCoords) {
  const priceMap = {};
  prices.forEach(function (p) { priceMap[p.station_id] = p.price; });
  return stations
    .filter(function (s) { return priceMap[s.id] !== undefined; })
    .map(function (s) {
      return {
        id: s.id,
        name: s.name || s.brand,
        brand: s.brand,
        address: formatAddress(s.address),
        price: normalisePrice(priceMap[s.id]),
        distance: calcDistance(userCoords.lat, userCoords.lng, s.latitude, s.longitude),
        updated: s.price_last_updated
      };
    });
}

function normalisePrice(price) {
  if (price < 10) return +((price * 100).toFixed(1));
  return +(price.toFixed(1));
}

function calcDistance(lat1, lng1, lat2, lng2) {
  var dLat = (lat2 - lat1) * Math.PI / 180;
  var dLng = (lng2 - lng1) * Math.PI / 180;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return +((3958.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

function formatAddress(addr) {
  if (!addr) return '';
  if (typeof addr === 'string') return addr;
  return [addr.street, addr.town, addr.postcode].filter(Boolean).join(', ');
}

// ================================
// SORT & DISPLAY
// ================================
function sortAndDisplay(sortBy) {
  var sorted = allStations.slice().sort(function (a, b) {
    return sortBy === 'price' ? a.price - b.price : a.distance - b.distance;
  });
  renderCards(sorted);
  updateResultsCount(sorted.length);
  updateSavingsBar(sorted);
}

// ================================
// RENDER CARDS
// ================================
function renderCards(stations) {
  var container = document.getElementById('cards-container');
  if (stations.length === 0) {
    container.innerHTML = '<div class="no-results">No stations found nearby. Try a different postcode.</div>';
    return;
  }
  var cheapestPrice = stations[0].price;
  container.innerHTML = stations.map(function (s) {
    var isCheapest = s.price === cheapestPrice;
    var priceClass = currentFuel + '-price';
    var brandInitials = getBrandInitials(s.brand);
    var brandClass = getBrandClass(s.brand);
    var updatedText = formatUpdated(s.updated);
    return '<div class="card ' + (isCheapest ? 'cheapest' : '') + '" style="animation: fadeSlideIn 0.3s ease forwards;">' +
      '<div class="card-header">' +
      '<div class="brand-info">' +
      '<span class="brand-logo ' + brandClass + '">' + brandInitials + '</span>' +
      '<div>' +
      '<h2>' + s.name + '</h2>' +
      '<p class="address">' + s.address + '</p>' +
      '</div>' +
      '</div>' +
      (isCheapest ? '<span class="badge best">Cheapest</span>' : '') +
      '</div>' +
      '<div class="card-body">' +
      '<div class="price-block ' + priceClass + '">' +
      '<span class="pence">' + s.price + '</span>' +
      '<span class="unit">p/litre</span>' +
      '</div>' +
      '<div class="card-meta">' +
      '<span class="distance">' + s.distance + ' mi away</span>' +
      '<span class="updated">' + updatedText + '</span>' +
      '</div>' +
      '</div>' +
      '</div>';
  }).join('');
}

// ================================
// SAVINGS BAR
// ================================
function updateSavingsBar(stations) {
  var bar = document.getElementById('savings-bar');
  if (!bar || stations.length < 2) { if (bar) bar.style.display = 'none'; return; }
  var cheapest = stations[0].price;
  var mostExp = Math.max.apply(null, stations.map(function (s) { return s.price; }));
  var saving = (mostExp - cheapest).toFixed(1);
  var per40L = ((mostExp - cheapest) * 40 / 100).toFixed(2);
  bar.style.display = 'flex';
  bar.innerHTML = '<span class="savings-text">Save up to <strong>' + saving + 'p/litre</strong> — that\'s <strong>£' + per40L + '</strong> on a 40L tank vs the most expensive nearby</span>';
}

// ================================
// UI HELPERS
// ================================
function updateResultsCount(count) {
  var el = document.querySelector('.results-count');
  var postcode = document.getElementById('postcode-input').value.toUpperCase();
  if (el) el.innerHTML = 'Showing <strong>' + count + '</strong> stations near <strong>' + postcode + '</strong>';
}

function showLoading(isLoading) {
  var btn = document.getElementById('search-btn');
  if (isLoading) {
    btn.textContent = 'Loading...';
    document.getElementById('cards-container').innerHTML = '<div class="loading">Fetching live prices...</div>';
  } else {
    btn.innerHTML = 'Search <svg class="search-icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="22" y2="22"/></svg>';
  }
}

function showError(message) {
  document.getElementById('cards-container').innerHTML = '<div class="no-results">' + message + '</div>';
}

function showDemoBanner(show) {
  var banner = document.getElementById('demo-banner');
  if (banner) banner.style.display = show ? 'block' : 'none';
}

// ================================
// BRAND HELPERS
// ================================
function getBrandInitials(brand) {
  if (!brand) return '?';
  var b = brand.toUpperCase();
  if (b.indexOf('TESCO') !== -1) return 'T';
  if (b.indexOf('ASDA') !== -1) return 'A';
  if (b.indexOf('MORRISONS') !== -1) return 'M';
  if (b.indexOf('SAINSBURY') !== -1) return 'SB';
  if (b.indexOf('BP') !== -1) return 'BP';
  if (b.indexOf('SHELL') !== -1) return 'SH';
  if (b.indexOf('TEXACO') !== -1) return 'TX';
  if (b.indexOf('ESSO') !== -1) return 'ES';
  if (b.indexOf('JET') !== -1) return 'JT';
  return brand.substring(0, 2).toUpperCase();
}

function getBrandClass(brand) {
  if (!brand) return 'generic';
  var b = brand.toUpperCase();
  if (b.indexOf('TESCO') !== -1) return 'tesco';
  if (b.indexOf('ASDA') !== -1) return 'asda';
  if (b.indexOf('BP') !== -1) return 'bp';
  if (b.indexOf('SHELL') !== -1) return 'shell';
  if (b.indexOf('TEXACO') !== -1) return 'texaco';
  return 'generic';
}

function formatUpdated(timestamp) {
  if (!timestamp) return 'Recently updated';
  var diff = Math.floor((Date.now() - new Date(timestamp)) / 60000);
  if (diff < 1) return 'Just updated';
  if (diff < 60) return 'Updated ' + diff + ' min' + (diff > 1 ? 's' : '') + ' ago';
  var hrs = Math.floor(diff / 60);
  if (hrs < 24) return 'Updated ' + hrs + ' hr' + (hrs > 1 ? 's' : '') + ' ago';
  return 'Updated ' + Math.floor(hrs / 24) + ' day(s) ago';
}

// ================================
// EVENT LISTENERS
// ================================
document.getElementById('search-btn').addEventListener('click', function () {
  var postcode = document.getElementById('postcode-input').value.trim();
  if (!postcode) { showError('Please enter a postcode.'); return; }
  fetchFuelPrices(postcode);
});

document.getElementById('postcode-input').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') document.getElementById('search-btn').click();
});

document.querySelectorAll('.tab').forEach(function (tab) {
  tab.addEventListener('click', function () {
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.remove('active'); });
    tab.classList.add('active');
    currentFuel = tab.dataset.fuel;
    if (usingDemoData) {
      allStations = demoData[currentFuel];
      sortAndDisplay(document.getElementById('sort-select').value || 'price');
    } else {
      var postcode = document.getElementById('postcode-input').value.trim();
      if (postcode) fetchFuelPrices(postcode);
    }
  });
});

document.getElementById('sort-select').addEventListener('change', function (e) {
  sortAndDisplay(e.target.value);
});

// ================================
// STYLES
// ================================
var style = document.createElement('style');
style.textContent = [
  '@keyframes fadeSlideIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }',
  '.loading, .no-results { text-align: center; padding: 40px 20px; color: #666; font-size: 0.95rem; }',
  '.loading { color: #4ade80; }',
  '.brand-logo.generic    { background-color: #333; }',
  '.brand-logo.morrisons  { background-color: #FFDC00; color: #000; }',
  '.brand-logo.sainsburys { background-color: #FF7B00; }',
  '.brand-logo.esso       { background-color: #FF0000; }',
  '.brand-logo.jet        { background-color: #FF6600; }',
  '.search-icon { width: 16px; height: 16px; stroke: #0d0d0d; fill: none; stroke-width: 2.2; stroke-linecap: round; display: inline-block; vertical-align: middle; }',
  '#savings-bar { background: #0f1f14; border: 1px solid #4ade80; border-radius: 10px; padding: 10px 16px; margin-bottom: 14px; display: none; }',
  '.savings-text { font-size: 0.82rem; color: #4ade80; }',
  '.savings-text strong { color: #fff; }',
  '#demo-banner { background: #1a1200; border: 1px solid #facc15; border-radius: 10px; padding: 10px 16px; margin-bottom: 14px; font-size: 0.8rem; color: #facc15; display: none; }'
].join(' ');
document.head.appendChild(style);

console.log('Fuel Finder UK - Stage 4 loaded');

// ================================
// STAGE 5: MAP
// ================================
var map = null;
var mapMarkers = [];

function initMap(lat, lng) {
  if (map) {
    map.setView([lat, lng], 13);
    return;
  }
  map = L.map('map').setView([lat, lng], 13);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: 'Map data (c) OpenStreetMap contributors, (c) CARTO',
    maxZoom: 18
  }).addTo(map);
}

function updateMap(stations, userLat, userLng) {
  if (!map) initMap(userLat, userLng);

  // Clear old markers
  mapMarkers.forEach(function (m) { map.removeLayer(m); });
  mapMarkers = [];

  // Add user location marker
  var userIcon = L.divIcon({
    className: '',
    html: '<div style="width:14px;height:14px;background:#4ade80;border:2px solid #fff;border-radius:50%;box-shadow:0 0 6px rgba(74,222,128,0.8);"></div>',
    iconSize: [14, 14],
    iconAnchor: [7, 7]
  });
  var userMarker = L.marker([userLat, userLng], { icon: userIcon })
    .addTo(map)
    .bindPopup('<strong>Your location</strong>');
  mapMarkers.push(userMarker);

  if (stations.length === 0) return;

  var cheapest = stations[0].price;
  var mostExp = Math.max.apply(null, stations.map(function (s) { return s.price; }));
  var range = mostExp - cheapest || 1;

  stations.forEach(function (s) {
    // Colour from green (cheapest) to red (most expensive)
    var ratio = (s.price - cheapest) / range;
    var r = Math.round(255 * ratio);
    var g = Math.round(200 * (1 - ratio));
    var color = 'rgb(' + r + ',' + g + ',60)';
    var size = s.price === cheapest ? 18 : 14;

    var icon = L.divIcon({
      className: '',
      html: '<div style="width:' + size + 'px;height:' + size + 'px;background:' + color + ';border:2px solid #fff;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:700;color:#fff;">' + (s.price === cheapest ? '★' : '') + '</div>',
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2]
    });

    var marker = L.marker([
      userLat + (Math.random() - 0.5) * 0.04,
      userLng + (Math.random() - 0.5) * 0.04
    ], { icon: icon })
      .addTo(map)
      .bindPopup(
        '<div style="font-family:sans-serif;min-width:140px;">' +
        '<strong>' + s.name + '</strong><br>' +
        '<span style="font-size:1.2rem;font-weight:700;color:' + color + ';">' + s.price + 'p</span>/litre<br>' +
        '<small>' + s.distance + ' mi away</small>' +
        '</div>'
      );
    mapMarkers.push(marker);
  });

  map.setView([userLat, userLng], 13);
}

// ---- View Toggle ----
var lastCoords = null;

document.getElementById('list-btn').addEventListener('click', function () {
  document.getElementById('list-btn').classList.add('active');
  document.getElementById('map-btn').classList.remove('active');
  document.getElementById('map-container').style.display = 'none';
  document.getElementById('cards-container').style.display = 'flex';
});

document.getElementById('map-btn').addEventListener('click', function () {
  document.getElementById('map-btn').classList.add('active');
  document.getElementById('list-btn').classList.remove('active');
  document.getElementById('map-container').style.display = 'block';
  document.getElementById('cards-container').style.display = 'none';
  if (lastCoords && map) {
    setTimeout(function () { map.invalidateSize(); }, 100);
  }
});

// ---- Use My Location Button ----
document.getElementById('location-btn').addEventListener('click', function () {
  if (!navigator.geolocation) {
    alert('Geolocation is not supported by your browser');
    return;
  }
  document.getElementById('location-btn').textContent = '⏳';
  navigator.geolocation.getCurrentPosition(
    function (position) {
      var lat = position.coords.latitude;
      var lng = position.coords.longitude;
      lastCoords = { lat: lat, lng: lng };
      // Reverse geocode to get postcode
      fetch('https://api.postcodes.io/postcodes?lon=' + lng + '&lat=' + lat)
        .then(function (r) { return r.json(); })
        .then(function (data) {
          document.getElementById('location-btn').textContent = '📍';
          if (data.result && data.result[0]) {
            var postcode = data.result[0].postcode;
            document.getElementById('postcode-input').value = postcode;
            fetchFuelPrices(postcode);
          }
        })
        .catch(function () {
          document.getElementById('location-btn').textContent = '📍';
          alert('Could not determine your postcode. Please enter it manually.');
        });
    },
    function () {
      document.getElementById('location-btn').textContent = '📍';
      alert('Could not get your location. Please enter your postcode manually.');
    }
  );
});

console.log('Fuel Finder UK - Stage 5 Map loaded');

// ================================
// STAGE 6: REGISTER SERVICE WORKER
// ================================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/service-worker.js')
      .then(function (reg) {
        console.log('Service Worker registered successfully');
      })
      .catch(function (err) {
        console.log('Service Worker registration failed:', err);
      });
  });
}
