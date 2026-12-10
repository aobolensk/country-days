(function () {
  "use strict";

  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const BREAKDOWN_PAGE_SIZE = 8;
  const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  const DB_NAME = "country-days-db";
  const MAP_DATA_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_map_units.geojson";
  const OSM_TILEJSON_URL = "https://vector.openstreetmap.org/shortbread_v1/tilejson.json";
  const MIN_MAP_ZOOM = 1;
  const MAX_OUTLINE_ZOOM = 36;
  const MAX_BASEMAP_ZOOM = 12;
  const MAP_TILE_SIZE = 512;
  const MAP_ZOOM_STEP = Math.SQRT2;
  const MAP_WORLD_SIZE = 1000;
  const MAP_HOME_Y = 440;
  const MAP_MARKER_RADIUS = 4.5;
  const MAP_MARKER_FADE_START_PX = 7;
  const MAP_MARKER_FADE_END_PX = 16;
  const MAP_WHEEL_ZOOM_RATE = 0.0015;
  const MAP_TRACKPAD_ZOOM_RATE = 0.004;
  const MAP_TRACKPAD_DELTA_LIMIT = 60;
  const MAP_PINCH_ZOOM_GAIN = 2;

  const COUNTRIES = [
    "Afghanistan",
    "Albania",
    "Algeria",
    "Andorra",
    "Angola",
    "Antigua and Barbuda",
    "Argentina",
    "Armenia",
    "Australia",
    "Austria",
    "Azerbaijan",
    "Bahamas",
    "Bahrain",
    "Bangladesh",
    "Barbados",
    "Belarus",
    "Belgium",
    "Belize",
    "Benin",
    "Bhutan",
    "Bolivia",
    "Bosnia and Herzegovina",
    "Botswana",
    "Brazil",
    "Brunei",
    "Bulgaria",
    "Burkina Faso",
    "Burundi",
    "Cabo Verde",
    "Cambodia",
    "Cameroon",
    "Canada",
    "Central African Republic",
    "Chad",
    "Chile",
    "China",
    "Colombia",
    "Comoros",
    "Congo",
    "Costa Rica",
    "Cote d'Ivoire",
    "Croatia",
    "Cuba",
    "Cyprus",
    "Czechia",
    "Democratic Republic of the Congo",
    "Denmark",
    "Djibouti",
    "Dominica",
    "Dominican Republic",
    "Ecuador",
    "Egypt",
    "El Salvador",
    "Equatorial Guinea",
    "Eritrea",
    "Estonia",
    "Eswatini",
    "Ethiopia",
    "Fiji",
    "Finland",
    "France",
    "Gabon",
    "Gambia",
    "Georgia",
    "Germany",
    "Ghana",
    "Greece",
    "Grenada",
    "Guatemala",
    "Guinea",
    "Guinea-Bissau",
    "Guyana",
    "Haiti",
    "Vatican City",
    "Honduras",
    "Hungary",
    "Iceland",
    "India",
    "Indonesia",
    "Iran",
    "Iraq",
    "Ireland",
    "Israel",
    "Italy",
    "Jamaica",
    "Japan",
    "Jordan",
    "Kazakhstan",
    "Kenya",
    "Kiribati",
    "Kosovo",
    "Kuwait",
    "Kyrgyzstan",
    "Laos",
    "Latvia",
    "Lebanon",
    "Lesotho",
    "Liberia",
    "Libya",
    "Liechtenstein",
    "Lithuania",
    "Luxembourg",
    "Madagascar",
    "Malawi",
    "Malaysia",
    "Maldives",
    "Mali",
    "Malta",
    "Marshall Islands",
    "Mauritania",
    "Mauritius",
    "Mexico",
    "Micronesia",
    "Moldova",
    "Monaco",
    "Mongolia",
    "Montenegro",
    "Morocco",
    "Mozambique",
    "Myanmar",
    "Namibia",
    "Nauru",
    "Nepal",
    "Netherlands",
    "New Zealand",
    "Nicaragua",
    "Niger",
    "Nigeria",
    "North Korea",
    "North Macedonia",
    "Norway",
    "Oman",
    "Pakistan",
    "Palau",
    "Palestine",
    "Panama",
    "Papua New Guinea",
    "Paraguay",
    "Peru",
    "Philippines",
    "Poland",
    "Portugal",
    "Qatar",
    "Romania",
    "Russia",
    "Rwanda",
    "Saint Kitts and Nevis",
    "Saint Lucia",
    "Saint Vincent and the Grenadines",
    "Samoa",
    "San Marino",
    "Sao Tome and Principe",
    "Saudi Arabia",
    "Senegal",
    "Serbia",
    "Seychelles",
    "Sierra Leone",
    "Singapore",
    "Slovakia",
    "Slovenia",
    "Solomon Islands",
    "Somalia",
    "South Africa",
    "South Korea",
    "South Sudan",
    "Spain",
    "Sri Lanka",
    "Sudan",
    "Suriname",
    "Sweden",
    "Switzerland",
    "Syria",
    "Taiwan",
    "Tajikistan",
    "Tanzania",
    "Thailand",
    "Timor-Leste",
    "Togo",
    "Tonga",
    "Trinidad and Tobago",
    "Tunisia",
    "Turkey",
    "Turkmenistan",
    "Tuvalu",
    "Uganda",
    "Ukraine",
    "United Arab Emirates",
    "United Kingdom",
    "United States",
    "Uruguay",
    "Uzbekistan",
    "Vanuatu",
    "Venezuela",
    "Vietnam",
    "Yemen",
    "Zambia",
    "Zimbabwe"
  ];

  const TERRITORIES = [
    "Aland Islands",
    "American Samoa",
    "Anguilla",
    "Antarctica",
    "Aruba",
    "Bermuda",
    "Bonaire, Sint Eustatius and Saba",
    "Bouvet Island",
    "British Indian Ocean Territory",
    "British Virgin Islands",
    "Cayman Islands",
    "Christmas Island",
    "Cocos (Keeling) Islands",
    "Cook Islands",
    "Curacao",
    "Falkland Islands",
    "Faroe Islands",
    "French Guiana",
    "French Polynesia",
    "French Southern Territories",
    "Gibraltar",
    "Greenland",
    "Guadeloupe",
    "Guam",
    "Guernsey",
    "Heard Island and McDonald Islands",
    "Hong Kong",
    "Isle of Man",
    "Jersey",
    "Macao",
    "Martinique",
    "Mayotte",
    "Montserrat",
    "New Caledonia",
    "Niue",
    "Norfolk Island",
    "Northern Mariana Islands",
    "Pitcairn",
    "Puerto Rico",
    "Reunion",
    "Saint Barthelemy",
    "Saint Helena",
    "Saint Martin",
    "Saint Pierre and Miquelon",
    "Sint Maarten",
    "South Georgia and the South Sandwich Islands",
    "Svalbard and Jan Mayen",
    "Tokelau",
    "Turks and Caicos Islands",
    "U.S. Outlying Islands",
    "U.S. Virgin Islands",
    "Wallis and Futuna",
    "Western Sahara"
  ];

  const PLACES = [...COUNTRIES, ...TERRITORIES].sort((a, b) => a.localeCompare(b));
  const EU_COUNTRIES = [
    "Austria",
    "Belgium",
    "Bulgaria",
    "Croatia",
    "Cyprus",
    "Czechia",
    "Denmark",
    "Estonia",
    "Finland",
    "France",
    "Germany",
    "Greece",
    "Hungary",
    "Ireland",
    "Italy",
    "Latvia",
    "Lithuania",
    "Luxembourg",
    "Malta",
    "Netherlands",
    "Poland",
    "Portugal",
    "Romania",
    "Slovakia",
    "Slovenia",
    "Spain",
    "Sweden"
  ];
  const TRAVEL_AREAS = [
    makeTravelArea("Schengen Area", [
      "Austria", "Belgium", "Bulgaria", "Croatia", "Czechia", "Denmark", "Estonia", "Finland", "France", "Germany",
      "Greece", "Hungary", "Iceland", "Italy", "Latvia", "Liechtenstein", "Lithuania", "Luxembourg", "Malta",
      "Netherlands", "Norway", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden", "Switzerland"
    ], "🛂"),
    makeTravelArea("European Union", EU_COUNTRIES, "🇪🇺"),
    makeTravelArea("Common Travel Area", ["United Kingdom", "Ireland", "Jersey", "Guernsey", "Isle of Man"], "🇬🇧 🇮🇪")
  ];

  const COUNTRY_CODES = {
    "afghanistan": "AF",
    "albania": "AL",
    "algeria": "DZ",
    "andorra": "AD",
    "angola": "AO",
    "antigua and barbuda": "AG",
    "argentina": "AR",
    "armenia": "AM",
    "australia": "AU",
    "austria": "AT",
    "azerbaijan": "AZ",
    "bahamas": "BS",
    "bahrain": "BH",
    "bangladesh": "BD",
    "barbados": "BB",
    "belarus": "BY",
    "belgium": "BE",
    "belize": "BZ",
    "benin": "BJ",
    "bhutan": "BT",
    "bolivia": "BO",
    "bosnia and herzegovina": "BA",
    "botswana": "BW",
    "brazil": "BR",
    "brunei": "BN",
    "bulgaria": "BG",
    "burkina faso": "BF",
    "burundi": "BI",
    "cabo verde": "CV",
    "cambodia": "KH",
    "cameroon": "CM",
    "canada": "CA",
    "central african republic": "CF",
    "chad": "TD",
    "chile": "CL",
    "china": "CN",
    "colombia": "CO",
    "comoros": "KM",
    "congo": "CG",
    "costa rica": "CR",
    "cote d'ivoire": "CI",
    "croatia": "HR",
    "cuba": "CU",
    "cyprus": "CY",
    "czechia": "CZ",
    "democratic republic of the congo": "CD",
    "denmark": "DK",
    "djibouti": "DJ",
    "dominica": "DM",
    "dominican republic": "DO",
    "ecuador": "EC",
    "egypt": "EG",
    "el salvador": "SV",
    "equatorial guinea": "GQ",
    "eritrea": "ER",
    "estonia": "EE",
    "eswatini": "SZ",
    "ethiopia": "ET",
    "fiji": "FJ",
    "finland": "FI",
    "france": "FR",
    "gabon": "GA",
    "gambia": "GM",
    "georgia": "GE",
    "germany": "DE",
    "ghana": "GH",
    "greece": "GR",
    "grenada": "GD",
    "guatemala": "GT",
    "guinea": "GN",
    "guinea-bissau": "GW",
    "guyana": "GY",
    "haiti": "HT",
    "vatican city": "VA",
    "honduras": "HN",
    "hungary": "HU",
    "iceland": "IS",
    "india": "IN",
    "indonesia": "ID",
    "iran": "IR",
    "iraq": "IQ",
    "ireland": "IE",
    "israel": "IL",
    "italy": "IT",
    "jamaica": "JM",
    "japan": "JP",
    "jordan": "JO",
    "kazakhstan": "KZ",
    "kenya": "KE",
    "kiribati": "KI",
    "kosovo": "XK",
    "kuwait": "KW",
    "kyrgyzstan": "KG",
    "laos": "LA",
    "latvia": "LV",
    "lebanon": "LB",
    "lesotho": "LS",
    "liberia": "LR",
    "libya": "LY",
    "liechtenstein": "LI",
    "lithuania": "LT",
    "luxembourg": "LU",
    "madagascar": "MG",
    "malawi": "MW",
    "malaysia": "MY",
    "maldives": "MV",
    "mali": "ML",
    "malta": "MT",
    "marshall islands": "MH",
    "mauritania": "MR",
    "mauritius": "MU",
    "mexico": "MX",
    "micronesia": "FM",
    "moldova": "MD",
    "monaco": "MC",
    "mongolia": "MN",
    "montenegro": "ME",
    "morocco": "MA",
    "mozambique": "MZ",
    "myanmar": "MM",
    "namibia": "NA",
    "nauru": "NR",
    "nepal": "NP",
    "netherlands": "NL",
    "new zealand": "NZ",
    "nicaragua": "NI",
    "niger": "NE",
    "nigeria": "NG",
    "north korea": "KP",
    "north macedonia": "MK",
    "norway": "NO",
    "oman": "OM",
    "pakistan": "PK",
    "palau": "PW",
    "palestine": "PS",
    "panama": "PA",
    "papua new guinea": "PG",
    "paraguay": "PY",
    "peru": "PE",
    "philippines": "PH",
    "poland": "PL",
    "portugal": "PT",
    "qatar": "QA",
    "romania": "RO",
    "russia": "RU",
    "rwanda": "RW",
    "saint kitts and nevis": "KN",
    "saint lucia": "LC",
    "saint vincent and the grenadines": "VC",
    "samoa": "WS",
    "san marino": "SM",
    "sao tome and principe": "ST",
    "saudi arabia": "SA",
    "senegal": "SN",
    "serbia": "RS",
    "seychelles": "SC",
    "sierra leone": "SL",
    "singapore": "SG",
    "slovakia": "SK",
    "slovenia": "SI",
    "solomon islands": "SB",
    "somalia": "SO",
    "south africa": "ZA",
    "south korea": "KR",
    "south sudan": "SS",
    "spain": "ES",
    "sri lanka": "LK",
    "sudan": "SD",
    "suriname": "SR",
    "sweden": "SE",
    "switzerland": "CH",
    "syria": "SY",
    "taiwan": "TW",
    "tajikistan": "TJ",
    "tanzania": "TZ",
    "thailand": "TH",
    "timor-leste": "TL",
    "togo": "TG",
    "tonga": "TO",
    "trinidad and tobago": "TT",
    "tunisia": "TN",
    "turkey": "TR",
    "turkmenistan": "TM",
    "tuvalu": "TV",
    "uganda": "UG",
    "ukraine": "UA",
    "united arab emirates": "AE",
    "united kingdom": "GB",
    "united states": "US",
    "uruguay": "UY",
    "uzbekistan": "UZ",
    "vanuatu": "VU",
    "venezuela": "VE",
    "vietnam": "VN",
    "yemen": "YE",
    "zambia": "ZM",
    "zimbabwe": "ZW"
  };

  const TERRITORY_CODES = {
    "aland islands": "AX",
    "american samoa": "AS",
    "anguilla": "AI",
    "antarctica": "AQ",
    "aruba": "AW",
    "bermuda": "BM",
    "bonaire, sint eustatius and saba": "BQ",
    "bouvet island": "BV",
    "british indian ocean territory": "IO",
    "british virgin islands": "VG",
    "cayman islands": "KY",
    "christmas island": "CX",
    "cocos (keeling) islands": "CC",
    "cook islands": "CK",
    "curacao": "CW",
    "falkland islands": "FK",
    "faroe islands": "FO",
    "french guiana": "GF",
    "french polynesia": "PF",
    "french southern territories": "TF",
    "gibraltar": "GI",
    "greenland": "GL",
    "guadeloupe": "GP",
    "guam": "GU",
    "guernsey": "GG",
    "heard island and mcdonald islands": "HM",
    "hong kong": "HK",
    "isle of man": "IM",
    "jersey": "JE",
    "macao": "MO",
    "martinique": "MQ",
    "mayotte": "YT",
    "montserrat": "MS",
    "new caledonia": "NC",
    "niue": "NU",
    "norfolk island": "NF",
    "northern mariana islands": "MP",
    "pitcairn": "PN",
    "puerto rico": "PR",
    "reunion": "RE",
    "saint barthelemy": "BL",
    "saint helena": "SH",
    "saint martin": "MF",
    "saint pierre and miquelon": "PM",
    "sint maarten": "SX",
    "south georgia and the south sandwich islands": "GS",
    "svalbard and jan mayen": "SJ",
    "tokelau": "TK",
    "turks and caicos islands": "TC",
    "u.s. outlying islands": "UM",
    "u.s. virgin islands": "VI",
    "wallis and futuna": "WF",
    "western sahara": "EH"
  };

  const PLACE_CODE_ALIASES = {
    "cape verde": "CV",
    "hong kong sar": "HK",
    "holy see": "VA",
    "macao sar": "MO",
    "macau": "MO",
    "saint helena, ascension and tristan da cunha": "SH",
    "united states minor outlying islands": "UM",
    "us outlying islands": "UM",
    "us virgin islands": "VI"
  };

  const PLACE_NAME_ALIASES = {
    "cape verde": "Cabo Verde",
    "hong kong sar": "Hong Kong",
    "holy see": "Vatican City",
    "macao sar": "Macao",
    "macau": "Macao",
    "saint helena, ascension and tristan da cunha": "Saint Helena",
    "united states minor outlying islands": "U.S. Outlying Islands",
    "us outlying islands": "U.S. Outlying Islands",
    "us virgin islands": "U.S. Virgin Islands"
  };

  const PLACE_CODES = {
    ...COUNTRY_CODES,
    ...TERRITORY_CODES,
    ...PLACE_CODE_ALIASES
  };

  const state = {
    stays: [],
    calendarOpen: false,
    selectedYear: "",
    calendarMonth: todayIso().slice(0, 7),
    countryBreakdownLimit: BREAKDOWN_PAGE_SIZE,
    yearBreakdownLimit: BREAKDOWN_PAGE_SIZE,
    areaBreakdownLimit: BREAKDOWN_PAGE_SIZE,
    search: "",
    status: "all",
    sort: "newest",
    mapData: null,
    mapLoading: false,
    mapCountry: "",
    mapZoom: 1,
    mapCenterX: MAP_WORLD_SIZE / 2,
    mapCenterY: MAP_HOME_Y,
    mapPointers: new Map(),
    mapGesture: null,
    mapGestureMoved: false,
    mapTrackpadScale: null,
    mapTotals: new Map(),
    toastTimer: null
  };

  let db;
  let syncEngine;
  let mapBasemap;
  let mapBasemapRequested = false;
  let editingStay = null;
  let syncStatus = {};

  const els = {};

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    cacheElements();
    applyMapZoom();
    bindEvents();
    renderPage();
    registerServiceWorker();

    if (!window.Dexie) {
      setFormMessage("Dexie could not load. Check your network connection and reload.");
      showToast("Dexie could not load. The app cannot open the database yet.");
      return;
    }

    db = new Dexie(DB_NAME);
    db.version(1).stores({
      stays: "++id,country,startDate,endDate,createdAt,updatedAt"
    });
    window.CountryDaysSync.configureDatabase(db, "google");

    try {
      await db.open();
      const clientId = document.querySelector('meta[name="google-client-id"]').content;
      syncEngine = new window.CountryDaysSync(db, {
        providers: [new window.GoogleDriveProvider({
          clientId: clientId === "$GOOGLE_CLIENT_ID" ? "" : clientId
        })],
        onChange: loadStays,
        onStatus: renderSyncStatus
      });
      await syncEngine.initialize();
    } catch (error) {
      setFormMessage("Could not open IndexedDB in this browser.");
      showToast(error.message || "IndexedDB failed to open.");
    }
  }

  function cacheElements() {
    els.form = document.getElementById("stayForm");
    els.entryPanel = document.getElementById("entryPanel");
    els.entryFormToggle = document.getElementById("entryFormToggle");
    els.stayId = document.getElementById("stayId");
    els.countryInput = document.getElementById("countryInput");
    els.startDateInput = document.getElementById("startDateInput");
    els.endDateInput = document.getElementById("endDateInput");
    els.notesInput = document.getElementById("notesInput");
    els.countrySuggestions = document.getElementById("countrySuggestions");
    els.formMessage = document.getElementById("formMessage");
    els.formTitle = document.getElementById("formTitle");
    els.submitButton = document.getElementById("submitButton");
    els.cancelEditButton = document.getElementById("cancelEditButton");
    els.statsGrid = document.getElementById("statsGrid");
    els.yearFilter = document.getElementById("yearFilter");
    els.calendarToggleButton = document.getElementById("calendarToggleButton");
    els.calendarPanel = document.getElementById("calendarPanel");
    els.areaToggleButton = document.getElementById("areaToggleButton");
    els.areaBreakdownPanel = document.getElementById("areaBreakdownPanel");
    els.countryToggleButton = document.getElementById("countryToggleButton");
    els.countryBreakdownPanel = document.getElementById("countryBreakdownPanel");
    els.yearToggleButton = document.getElementById("yearToggleButton");
    els.yearBreakdownPanel = document.getElementById("yearBreakdownPanel");
    els.calendarGrid = document.getElementById("calendarGrid");
    els.calendarMonthLabel = document.getElementById("calendarMonthLabel");
    els.calendarSummary = document.getElementById("calendarSummary");
    els.prevMonthButton = document.getElementById("prevMonthButton");
    els.todayMonthButton = document.getElementById("todayMonthButton");
    els.nextMonthButton = document.getElementById("nextMonthButton");
    els.countryBreakdown = document.getElementById("countryBreakdown");
    els.countryBreakdownMore = document.getElementById("countryBreakdownMore");
    els.yearBreakdown = document.getElementById("yearBreakdown");
    els.yearBreakdownMore = document.getElementById("yearBreakdownMore");
    els.areaBreakdown = document.getElementById("areaBreakdown");
    els.areaBreakdownMore = document.getElementById("areaBreakdownMore");
    els.tableBody = document.getElementById("staysTableBody");
    els.emptyState = document.getElementById("emptyState");
    els.searchInput = document.getElementById("searchInput");
    els.statusFilter = document.getElementById("statusFilter");
    els.sortSelect = document.getElementById("sortSelect");
    els.importButton = document.getElementById("importButton");
    els.exportButton = document.getElementById("exportButton");
    els.csvFileInput = document.getElementById("csvFileInput");
    els.toast = document.getElementById("toast");
    els.dashboardPage = document.getElementById("dashboardPage");
    els.mapPage = document.getElementById("mapPage");
    els.dashboardLink = document.getElementById("dashboardLink");
    els.mapLink = document.getElementById("mapLink");
    els.mapCanvas = document.getElementById("mapCanvas");
    els.mapBasemap = document.getElementById("mapBasemap");
    els.mapBasemapCredit = document.getElementById("mapBasemapCredit");
    els.mapSummary = document.getElementById("mapSummary");
    els.mapMessage = document.getElementById("mapMessage");
    els.mapRetryButton = document.getElementById("mapRetryButton");
    els.mapCountrySelect = document.getElementById("mapCountrySelect");
    els.mapZoomOut = document.getElementById("mapZoomOut");
    els.mapZoomIn = document.getElementById("mapZoomIn");
    els.mapResetView = document.getElementById("mapResetView");
    els.mapCountryTitle = document.getElementById("mapCountryTitle");
    els.mapCountryDetail = document.getElementById("mapCountryDetail");
    els.mapYearBreakdown = document.getElementById("mapYearBreakdown");
    els.mapYearList = document.getElementById("mapYearList");
    els.mapStayList = document.getElementById("mapStayList");
    els.mapLegendLabel = document.getElementById("mapLegendLabel");
    els.syncButton = document.getElementById("syncButton");
    els.signOutButton = document.getElementById("signOutButton");
    els.accountPage = document.getElementById("accountPage");
    els.settingsPage = document.getElementById("settingsPage");
    els.accountLink = document.getElementById("accountLink");
    els.accountLabel = document.getElementById("accountLabel");
    els.accountAttention = document.getElementById("accountAttention");
    els.accountStatus = document.getElementById("accountStatus");
    els.providerOptions = document.getElementById("providerOptions");
    els.settingsEmail = document.getElementById("settingsEmail");
    els.settingsProvider = document.getElementById("settingsProvider");
    els.automaticSyncInput = document.getElementById("automaticSyncInput");
    els.syncStatus = document.getElementById("syncStatus");
    els.syncConflicts = document.getElementById("syncConflicts");
    els.syncConflictList = document.getElementById("syncConflictList");
  }

  function bindEvents() {
    window.addEventListener("hashchange", renderPage);
    window.addEventListener("resize", () => {
      if (!els.mapPage.hidden) {
        applyMapZoom();
      }
    });
    els.mapRetryButton.addEventListener("click", loadMap);
    els.mapZoomOut.addEventListener("click", () => moveMapView(state.mapZoom / MAP_ZOOM_STEP));
    els.mapZoomIn.addEventListener("click", () => moveMapView(state.mapZoom * MAP_ZOOM_STEP));
    els.mapResetView.addEventListener("click", resetMapView);
    els.mapCountrySelect.addEventListener("change", (event) => {
      selectMapCountry(event.target.value);
    });
    els.mapCanvas.addEventListener("click", (event) => {
      if (state.mapGestureMoved && event.detail) {
        return;
      }
      const place = event.target.closest(".map-country");
      if (place) {
        selectMapCountry(place.dataset.place);
      }
    });
    els.mapCanvas.addEventListener("pointerdown", startMapGesture);
    els.mapCanvas.addEventListener("pointermove", moveMapGesture);
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => {
      els.mapCanvas.addEventListener(type, endMapGesture);
    });
    els.mapCanvas.addEventListener("dblclick", (event) => {
      moveMapView(state.mapZoom * 2, { x: event.clientX, y: event.clientY });
    });
    els.mapCanvas.addEventListener("wheel", zoomMapWithWheel, { passive: false });
    ["gesturestart", "gesturechange", "gestureend"].forEach((type) => {
      els.mapCanvas.addEventListener(type, zoomMapWithTrackpadGesture, { passive: false });
    });
    els.mapCanvas.addEventListener("keydown", useMapKeyboard);
    ["pointerover", "focusin"].forEach((type) => {
      els.mapCanvas.addEventListener(type, (event) => {
        const place = event.target.closest(".map-country");
        if (place) {
          renderMapDetails(place.dataset.place);
        }
      });
    });
    ["pointerout", "focusout"].forEach((type) => {
      els.mapCanvas.addEventListener(type, () => renderMapDetails(state.mapCountry));
    });
    els.form.addEventListener("submit", handleSubmit);
    els.entryFormToggle.addEventListener("click", () => {
      const open = !els.entryPanel.classList.contains("is-open");
      setEntryFormOpen(open);
      if (open) {
        els.countryInput.focus();
      }
    });
    els.cancelEditButton.addEventListener("click", resetForm);
    els.countryInput.addEventListener("input", renderCountrySuggestions);
    els.countryInput.addEventListener("focus", renderCountrySuggestions);
    els.countryInput.addEventListener("keydown", handleCountryKeydown);
    els.countrySuggestions.addEventListener("keydown", handleCountryKeydown);
    document.addEventListener("click", (event) => {
      if (!els.countryInput.closest(".country-field").contains(event.target)) {
        hideCountrySuggestions();
      }
    });
    els.importButton.addEventListener("click", () => els.csvFileInput.click());
    els.exportButton.addEventListener("click", exportCsv);
    els.csvFileInput.addEventListener("change", importCsv);
    els.syncButton.addEventListener("click", () => {
      if (syncStatus.connected) {
        syncEngine.sync();
      } else {
        syncEngine.connect();
      }
    });
    els.signOutButton.addEventListener("click", () => {
      syncEngine.disconnect().catch((error) => showToast(error.message));
    });
    els.automaticSyncInput.addEventListener("change", () => {
      syncEngine.setAutomatic(els.automaticSyncInput.checked).catch((error) => showToast(error.message));
    });
    els.calendarToggleButton.addEventListener("click", toggleCalendar);
    els.areaToggleButton.addEventListener("click", () => {
      toggleBreakdownPanel(els.areaBreakdownPanel, els.areaToggleButton, "area totals");
    });
    els.countryToggleButton.addEventListener("click", () => {
      toggleBreakdownPanel(els.countryBreakdownPanel, els.countryToggleButton, "country totals");
    });
    els.yearToggleButton.addEventListener("click", () => {
      toggleBreakdownPanel(els.yearBreakdownPanel, els.yearToggleButton, "yearly days");
    });
    els.yearFilter.addEventListener("change", (event) => {
      state.selectedYear = event.target.value;
      state.calendarMonth = state.selectedYear
        ? `${state.selectedYear}-01`
        : todayIso().slice(0, 7);
      renderCalendar();
      renderBreakdowns();
      renderTable();
    });
    els.countryBreakdownMore.addEventListener("click", () => {
      state.countryBreakdownLimit += BREAKDOWN_PAGE_SIZE;
      renderBreakdowns();
    });
    els.yearBreakdownMore.addEventListener("click", () => {
      state.yearBreakdownLimit += BREAKDOWN_PAGE_SIZE;
      renderBreakdowns();
    });
    els.areaBreakdownMore.addEventListener("click", () => {
      state.areaBreakdownLimit += BREAKDOWN_PAGE_SIZE;
      renderBreakdowns();
    });
    els.prevMonthButton.addEventListener("click", () => moveCalendarMonth(-1));
    els.todayMonthButton.addEventListener("click", () => {
      state.calendarMonth = todayIso().slice(0, 7);
      renderCalendar();
    });
    els.nextMonthButton.addEventListener("click", () => moveCalendarMonth(1));

    els.searchInput.addEventListener("input", (event) => {
      state.search = event.target.value.trim().toLowerCase();
      renderTable();
    });

    els.statusFilter.addEventListener("change", (event) => {
      state.status = event.target.value;
      renderTable();
    });

    els.sortSelect.addEventListener("change", (event) => {
      state.sort = event.target.value;
      renderTable();
    });
  }

  function renderCountrySuggestions() {
    const query = normalizeCountryKey(els.countryInput.value);
    const visitedCountries = new Set(
      state.stays
        .filter((stay) => getStayStatus(stay) !== "upcoming")
        .map((stay) => normalizeCountryKey(stay.country))
    );
    const matches = PLACES
      .map((country) => ({
        country,
        visited: visitedCountries.has(normalizeCountryKey(country)),
        match: matchCountrySuggestion(country, query)
      }))
      .filter((item) => item.match)
      .sort(compareCountrySuggestions);
    const fragment = document.createDocumentFragment();
    matches.forEach((item) => {
      const option = document.createElement("button");
      option.className = "country-suggestion";
      option.type = "button";
      option.setAttribute("role", "option");

      const flag = document.createElement("span");
      flag.className = "country-suggestion-flag";
      flag.textContent = countryFlag(item.country);
      flag.setAttribute("aria-hidden", "true");

      const name = document.createElement("span");
      appendHighlightedText(name, item.country, item.match.start, item.match.end);

      option.append(flag, name);
      option.addEventListener("click", () => {
        els.countryInput.value = item.country;
        els.countryInput.focus();
        hideCountrySuggestions();
      });
      fragment.appendChild(option);
    });

    els.countrySuggestions.replaceChildren(fragment);
    els.countrySuggestions.hidden = matches.length === 0;
    els.countryInput.setAttribute("aria-expanded", String(matches.length > 0));
  }

  function matchCountrySuggestion(country, query) {
    const name = normalizeCountryKey(country);
    if (!query) {
      return { rank: 4, distance: 0, start: -1, end: -1 };
    }

    if (name === query) {
      return { rank: 0, distance: 0, start: 0, end: query.length };
    }

    const start = name.indexOf(query);
    if (start === 0) {
      return { rank: 1, distance: 0, start, end: start + query.length };
    }

    if (start > 0) {
      return { rank: 2, distance: 0, start, end: start + query.length };
    }

    const fuzzy = findFuzzyCountryMatch(name, query);
    if (!fuzzy) {
      return null;
    }

    return {
      rank: 3,
      distance: fuzzy.distance,
      start: fuzzy.start,
      end: fuzzy.end
    };
  }

  function compareCountrySuggestions(a, b) {
    return a.match.rank - b.match.rank
      || Number(b.visited) - Number(a.visited)
      || a.match.distance - b.match.distance
      || a.match.start - b.match.start
      || a.country.localeCompare(b.country);
  }

  function findFuzzyCountryMatch(name, query) {
    if (query.length < 3) {
      return null;
    }

    const minLength = Math.max(1, query.length - 1);
    const maxLength = Math.min(name.length, query.length + 1);
    let best = null;

    for (let start = 0; start <= name.length - minLength; start += 1) {
      for (let length = minLength; length <= maxLength && start + length <= name.length; length += 1) {
        const candidate = name.slice(start, start + length);
        const distance = editDistance(query, candidate);
        const isBetterMatch = !best
          || distance < best.distance
          || (distance === best.distance && start < best.start)
          || (distance === best.distance && start === best.start && start + length > best.end);
        if (isBetterMatch) {
          best = { distance, start, end: start + length };
        }
      }
    }

    const maxDistance = Math.max(1, Math.floor(query.length / 4));
    return best && best.distance <= maxDistance ? best : null;
  }

  function editDistance(a, b) {
    const distances = Array.from({ length: a.length + 1 }, (_, row) => {
      const values = Array.from({ length: b.length + 1 }, (_, column) => column);
      values[0] = row;
      return values;
    });

    for (let row = 1; row <= a.length; row += 1) {
      for (let column = 1; column <= b.length; column += 1) {
        const substitution = distances[row - 1][column - 1] + (a[row - 1] === b[column - 1] ? 0 : 1);
        distances[row][column] = Math.min(
          distances[row - 1][column] + 1,
          distances[row][column - 1] + 1,
          substitution
        );

        if (row > 1 && column > 1 && a[row - 1] === b[column - 2] && a[row - 2] === b[column - 1]) {
          distances[row][column] = Math.min(distances[row][column], distances[row - 2][column - 2] + 1);
        }
      }
    }

    return distances[a.length][b.length];
  }

  function appendHighlightedText(container, text, start, end) {
    if (start < 0 || end <= start) {
      container.textContent = text;
      return;
    }

    const mark = document.createElement("mark");
    mark.textContent = text.slice(start, end);
    container.append(
      document.createTextNode(text.slice(0, start)),
      mark,
      document.createTextNode(text.slice(end))
    );
  }

  function handleCountryKeydown(event) {
    const options = [...els.countrySuggestions.querySelectorAll(".country-suggestion")];
    if (!options.length) {
      return;
    }

    const currentIndex = options.indexOf(document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      options[Math.min(currentIndex + 1, options.length - 1)].focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      options[Math.max(currentIndex - 1, 0)].focus();
    } else if (event.key === "Escape") {
      hideCountrySuggestions();
    }
  }

  function hideCountrySuggestions() {
    els.countrySuggestions.hidden = true;
    els.countryInput.setAttribute("aria-expanded", "false");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormMessage("");

    const record = readFormRecord();
    const validationError = validateRecord(record);
    if (validationError) {
      setFormMessage(validationError);
      return;
    }

    const id = Number(els.stayId.value);
    const overlapWarnings = findOverlapWarnings(record, id);
    if (overlapWarnings.length) {
      const confirmed = window.confirm(buildOverlapWarningMessage(overlapWarnings));
      if (!confirmed) {
        setFormMessage("Stay not saved. Adjust the dates or confirm the warning if the overlap is intentional.");
        return;
      }
    }

    try {
      await syncEngine.saveStay(record, editingStay);
      showToast(id ? "Stay updated." : "Stay added.");
      resetForm(id ? "" : suggestNextStartDate(record));
    } catch (error) {
      setFormMessage(error.message || "Could not save the stay.");
    }
  }

  function readFormRecord() {
    return {
      country: canonicalPlaceName(normalizeText(els.countryInput.value)),
      startDate: els.startDateInput.value,
      endDate: els.endDateInput.value,
      notes: normalizeText(els.notesInput.value)
    };
  }

  function validateRecord(record) {
    if (!record.country) {
      return "Country is required.";
    }

    if (!isIsoDate(record.startDate)) {
      return "Start day is required.";
    }

    if (record.endDate && !isIsoDate(record.endDate)) {
      return "End date must be a valid date.";
    }

    if (record.endDate && compareDates(record.endDate, record.startDate) < 0) {
      return "End date cannot be before the start day.";
    }

    return "";
  }

  function findOverlapWarnings(record, currentId, stays = state.stays) {
    return stays
      .filter((stay) => currentId === null || stay.id !== currentId)
      .map((stay) => ({
        stay,
        days: overlappingDays(record, stay)
      }))
      .filter((overlap) => overlap.days > 1)
      .sort((a, b) => {
        if (a.days !== b.days) {
          return b.days - a.days;
        }

        return compareDates(a.stay.startDate, b.stay.startDate);
      });
  }

  function overlappingDays(record, stay) {
    const overlapStart = Math.max(dateOrdinal(record.startDate), dateOrdinal(stay.startDate));
    const overlapEnd = Math.min(endOrdinal(record), endOrdinal(stay));

    if (overlapEnd < overlapStart) {
      return 0;
    }

    if (!Number.isFinite(overlapEnd)) {
      return Number.POSITIVE_INFINITY;
    }

    return overlapEnd - overlapStart + 1;
  }

  function endOrdinal(record) {
    return record.endDate ? dateOrdinal(record.endDate) : Number.POSITIVE_INFINITY;
  }

  function buildOverlapWarningMessage(
    overlaps,
    introduction = "This stay overlaps an existing stay by more than one day, so totals may double count days.",
    action = "Save"
  ) {
    const shown = overlaps.slice(0, 3).map((overlap) => {
      const duration = Number.isFinite(overlap.days)
        ? `${formatNumber(overlap.days)} day${overlap.days === 1 ? "" : "s"} overlap`
        : "open-ended overlap";
      return `- ${countryLabel(overlap.stay.country)}, ${formatDateRange(overlap.stay)} (${duration})`;
    });
    const extra = overlaps.length > shown.length
      ? `\n- ${formatNumber(overlaps.length - shown.length)} more overlapping stay${overlaps.length - shown.length === 1 ? "" : "s"}`
      : "";

    return [
      introduction,
      "",
      shown.join("\n") + extra,
      "",
      `${action} anyway?`
    ].join("\n");
  }

  function resetForm(suggestedStartDate = "") {
    editingStay = null;
    els.form.reset();
    els.stayId.value = "";
    els.startDateInput.value = suggestedStartDate;
    hideCountrySuggestions();
    els.formTitle.textContent = "Add a stay";
    els.submitButton.textContent = "Add stay";
    els.cancelEditButton.hidden = true;
    setFormMessage("");
    setEntryFormOpen(false);
  }

  function setEntryFormOpen(open) {
    els.entryPanel.classList.toggle("is-open", open);
    els.entryFormToggle.setAttribute("aria-expanded", String(open));
    els.entryFormToggle.textContent = open ? "Hide form" : "Add a stay";
    if (!open && window.matchMedia("(max-width: 860px)").matches) {
      els.entryFormToggle.focus();
    }
  }

  function suggestNextStartDate(record) {
    if (!record.endDate) {
      return "";
    }

    return record.endDate;
  }

  async function loadStays() {
    state.stays = await db.stays.toArray();
    render();
    await renderSyncConflicts();
  }

  function renderSyncStatus(status) {
    syncStatus = status;
    const busy = status.connecting || status.syncing;
    els.syncButton.hidden = !status.configured;
    els.syncButton.disabled = busy || !status.configured || (!status.ready && !status.error);
    let syncMessage;
    if (status.connecting) {
      els.syncButton.textContent = "Connecting...";
      syncMessage = "Signing in...";
    } else if (status.syncing) {
      els.syncButton.textContent = "Syncing...";
      syncMessage = "Syncing with your storage account...";
    } else {
      els.syncButton.textContent = status.connected ? "Sync now" : `Reconnect ${status.providerName}`;
      if (!status.connected) {
        syncMessage = "Reconnect your storage account to sync.";
      } else if (status.lastSyncedAt) {
        syncMessage = `Last synced ${new Date(status.lastSyncedAt).toLocaleString()}.`;
      } else {
        syncMessage = "Ready to sync.";
      }
      if (status.pending) {
        syncMessage += " Changes are waiting to sync.";
      }
    }
    els.syncStatus.textContent = status.error || syncMessage;
    els.signOutButton.disabled = status.connecting;
    els.automaticSyncInput.disabled = !status.signedIn;
    els.automaticSyncInput.checked = status.automatic;
    els.settingsEmail.textContent = status.email;
    els.settingsProvider.textContent = status.providerName;
    let accountMessage = "";
    if (status.connecting) {
      accountMessage = "Signing in...";
    } else if (!status.providers.some((provider) => provider.configured)) {
      accountMessage = "Sign-in is not configured for this site.";
    } else if (!status.providers.some((provider) => provider.ready)) {
      accountMessage = "Loading sign-in...";
    }
    els.accountStatus.textContent = status.error || accountMessage;
    for (const provider of status.providers) {
      let button = document.getElementById(`provider-${provider.id}`);
      if (!button) {
        button = document.createElement("button");
        button.id = `provider-${provider.id}`;
        button.type = "button";
        button.className = "button secondary";
        button.addEventListener("click", async () => {
          if (await syncEngine.connect(provider.id)) {
            window.location.hash = "#settings";
          }
        });
        els.providerOptions.append(button);
      }
      button.hidden = !provider.configured;
      button.disabled = busy || !provider.configured || (!provider.ready && !provider.error);
      button.textContent = !provider.ready && provider.error ? `Retry ${provider.name}` : provider.signInLabel;
    }
    renderAccountNavigation();
    renderPage();
  }

  function renderAccountNavigation() {
    els.accountLink.hidden = !syncStatus.providers?.some((provider) => provider.configured);
    els.accountLabel.textContent = syncStatus.signedIn ? syncStatus.email || "Account" : "Sign in";
    els.accountLink.href = syncStatus.signedIn ? "#settings" : "#account";
    els.accountLink.title = syncStatus.signedIn ? "Account settings" : "Sign in";
    els.accountAttention.hidden = !syncStatus.signedIn || !(syncStatus.error
      || !syncStatus.connected || syncStatus.pending || !els.syncConflicts.hidden);
  }

  async function renderSyncConflicts() {
    const conflicts = await syncEngine.getConflicts();
    els.syncConflicts.hidden = !conflicts.length;
    els.syncConflictList.replaceChildren();
    for (const conflict of conflicts) {
      const group = document.createElement("div");
      group.className = "sync-conflict";
      const title = document.createElement("h3");
      const live = conflict.versions.find((version) => version.record);
      title.textContent = `${live.record.country}, ${formatDateRange(live.record)}`;
      group.append(title);
      for (const version of conflict.versions) {
        const option = document.createElement("div");
        option.className = "sync-version";
        const details = document.createElement("p");
        details.textContent = version.record
          ? `${version.record.country}, ${formatDateRange(version.record)}${version.record.notes ? `\n${version.record.notes}` : ""}`
          : "Deleted on another device";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button secondary compact";
        button.textContent = version.record ? "Keep this version" : "Keep deletion";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            await syncEngine.resolveConflict(conflict, version);
          } catch (error) {
            button.disabled = false;
            showToast(error.message || "Could not resolve this conflict.");
          }
        });
        option.append(details, button);
        group.append(option);
      }
      els.syncConflictList.append(group);
    }
    renderAccountNavigation();
  }

  function render() {
    renderYearFilter();
    renderStats();
    renderCalendarVisibility();
    renderCalendar();
    renderBreakdowns();
    renderTable();
    renderMap();
  }

  function renderPage() {
    const route = window.location.hash;
    const mapOpen = route === "#map";
    const accountRoute = route === "#account" || route === "#settings";
    const settingsOpen = accountRoute && Boolean(syncStatus.signedIn);
    els.dashboardPage.hidden = mapOpen || accountRoute;
    els.mapPage.hidden = !mapOpen;
    els.accountPage.hidden = !accountRoute || settingsOpen;
    els.settingsPage.hidden = !settingsOpen;
    document.title = settingsOpen ? "Settings | Country Days"
      : accountRoute ? "Sign in | Country Days" : mapOpen ? "Map | Country Days" : "Country Days";
    [els.dashboardLink, els.mapLink, els.accountLink].forEach((link) => link.removeAttribute("aria-current"));
    (accountRoute ? els.accountLink : mapOpen ? els.mapLink : els.dashboardLink).setAttribute("aria-current", "page");
    if (mapOpen) {
      renderMap();
      applyMapZoom();
      if (!state.mapData && !state.mapLoading) {
        loadMap();
      }
    }
  }

  async function loadMap() {
    if (state.mapLoading) {
      return;
    }
    state.mapLoading = true;
    els.mapCanvas.setAttribute("aria-busy", "true");
    els.mapMessage.textContent = "Loading world map...";
    els.mapRetryButton.hidden = true;
    try {
      state.mapData = prepareMapData(await fetchMapGeoJson());
      drawWorldMap();
    } catch {
      state.mapData = null;
      els.mapMessage.textContent = "The map could not load. Check your connection and retry.";
      els.mapRetryButton.hidden = false;
    } finally {
      state.mapLoading = false;
      els.mapCanvas.setAttribute("aria-busy", "false");
    }
    if (state.mapData) {
      renderMap();
    }
  }

  async function fetchMapGeoJson() {
    const cache = "caches" in window
      ? await window.caches.open("country-days").catch(() => null)
      : null;
    try {
      const response = await fetch(MAP_DATA_URL);
      if (!response.ok) {
        throw new Error("Map data could not load.");
      }
      const cacheResponse = response.clone();
      const geojson = await response.json();
      if (cache) {
        await cache.put(MAP_DATA_URL, cacheResponse).catch(() => {});
      }
      return geojson;
    } catch (error) {
      const cached = await cache?.match(MAP_DATA_URL).catch(() => null);
      if (cached) {
        return cached.json();
      }
      throw error;
    }
  }

  function prepareMapData(geojson) {
    if (!Array.isArray(geojson.features)) {
      throw new Error("Map data is not a GeoJSON feature collection.");
    }

    const project = ([longitude, latitude]) => {
      const phi = Math.min(85.051129, Math.max(-85.051129, latitude)) * Math.PI / 180;
      const y = Math.asinh(Math.tan(phi)) / Math.PI;
      return [(longitude + 180) * MAP_WORLD_SIZE / 360, (1 - y) * MAP_WORLD_SIZE / 2];
    };

    const formatPoint = ([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`;
    const graticule = [];
    for (let longitude = -180; longitude <= 180; longitude += 30) {
      const [x] = project([longitude, 0]);
      graticule.push(`M${x.toFixed(4)},0V${MAP_WORLD_SIZE}`);
    }
    for (let latitude = -60; latitude <= 60; latitude += 30) {
      const [, y] = project([0, latitude]);
      graticule.push(`M0,${y.toFixed(4)}H${MAP_WORLD_SIZE}`);
    }

    const places = geojson.features.flatMap((feature) => {
      const geometry = feature.geometry;
      if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) {
        return [];
      }
      const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      const path = polygons.flatMap((polygon) => polygon.map((ring) => {
        const projected = ring.map((coordinate) => {
          const point = project(coordinate);
          minX = Math.min(minX, point[0]);
          minY = Math.min(minY, point[1]);
          maxX = Math.max(maxX, point[0]);
          maxY = Math.max(maxY, point[1]);
          return point;
        });
        return `M${projected.map(formatPoint).join("L")}Z`;
      })).join("");
      const properties = feature.properties || {};
      const labelLongitude = Number(properties.LABEL_X);
      const labelLatitude = Number(properties.LABEL_Y);
      const hasLabelPoint = properties.LABEL_X != null && properties.LABEL_Y != null
        && Number.isFinite(labelLongitude) && Number.isFinite(labelLatitude);
      const point = hasLabelPoint
        ? project([labelLongitude, labelLatitude])
        : [(minX + maxX) / 2, (minY + maxY) / 2];
      const minDimension = Math.min(maxX - minX, maxY - minY);

      return [{
        code: properties.ISO_A2_EH && properties.ISO_A2_EH !== "-99" ? properties.ISO_A2_EH : "",
        name: properties.NAME || properties.ADMIN || "Unknown place",
        path,
        point,
        minDimension
      }];
    });

    return { graticule: graticule.join(""), places };
  }

  function drawWorldMap() {
    const svgNamespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNamespace, "svg");
    svg.setAttribute("viewBox", `0 0 ${MAP_WORLD_SIZE} ${MAP_WORLD_SIZE}`);
    svg.setAttribute("class", "world-map");
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "World map of visited, unvisited, and upcoming travel places. Hover on a country for stay details or choose one from the menu.");

    const addPath = (className, data) => {
      const path = document.createElementNS(svgNamespace, "path");
      path.setAttribute("class", className);
      path.setAttribute("d", data);
      svg.appendChild(path);
      return path;
    };
    addPath("map-ocean", `M0,0H${MAP_WORLD_SIZE}V${MAP_WORLD_SIZE}H0Z`);
    addPath("map-graticule", state.mapData.graticule);
    state.mapData.places.forEach((place) => {
      const path = addPath("map-country", place.path);
      path.dataset.place = place.code;
      path.dataset.name = mapPlaceLabel(place);
      const title = document.createElementNS(svgNamespace, "title");
      title.textContent = path.dataset.name;
      path.appendChild(title);
    });
    state.mapData.places.filter((place) => place.minDimension < 5 && place.code).forEach((place) => {
      const marker = document.createElementNS(svgNamespace, "g");
      marker.setAttribute("class", "map-country map-marker");
      marker.dataset.place = place.code;
      const name = mapPlaceLabel(place);
      marker.dataset.name = name;
      marker.dataset.minDimension = place.minDimension;
      for (const className of ["map-marker-hit-area", "map-marker-visual"]) {
        const circle = document.createElementNS(svgNamespace, "circle");
        circle.setAttribute("class", className);
        circle.setAttribute("cx", place.point[0]);
        circle.setAttribute("cy", place.point[1]);
        circle.setAttribute("r", String(MAP_MARKER_RADIUS));
        marker.appendChild(circle);
      }
      const title = document.createElementNS(svgNamespace, "title");
      title.textContent = name;
      marker.appendChild(title);
      svg.appendChild(marker);
    });
    els.mapCanvas.replaceChildren(els.mapBasemap, svg);
    applyMapZoom(svg);
  }

  async function loadMapBasemap(svg) {
    mapBasemapRequested = true;
    try {
      const { Map: Basemap } = await import("https://unpkg.com/maplibre-gl@6.21.0/dist/maplibre-gl.mjs");
      const width = svg.clientWidth;
      if (!width) {
        mapBasemapRequested = false;
        return;
      }
      mapBasemap = new Basemap({
        container: els.mapBasemap,
        interactive: false,
        attributionControl: false,
        renderWorldCopies: false,
        trackResize: false,
        minZoom: -2,
        maxZoom: MAX_BASEMAP_ZOOM,
        ...mapBasemapCamera(width),
        style: {
          version: 8,
          sources: { osm: { type: "vector", url: OSM_TILEJSON_URL } },
          layers: [
            { id: "land", type: "background", paint: { "background-color": "#222c39" } },
            ...["ocean", "water_polygons"].map((layer) => ({
              id: layer, type: "fill", source: "osm", "source-layer": layer,
              paint: { "fill-color": "#101b2a" }
            })),
            {
              id: "streets", type: "line", source: "osm", "source-layer": "streets", minzoom: 5,
              paint: { "line-color": "#8292a3", "line-opacity": 0.65, "line-width": 1 }
            }
          ]
        }
      });
      const showBasemap = ({ coord }) => {
        if (!coord) {
          return;
        }
        els.mapCanvas.classList.add("has-basemap");
        els.mapBasemapCredit.hidden = false;
        mapBasemap.off("sourcedata", showBasemap);
        applyMapZoom(svg);
      };
      mapBasemap.on("sourcedata", showBasemap);
    } catch {
      // The country map is available without the basemap.
    }
  }

  function mapBasemapCamera(width) {
    const longitude = state.mapCenterX * 360 / MAP_WORLD_SIZE - 180;
    const latitude = Math.atan(Math.sinh(Math.PI * (1 - 2 * state.mapCenterY / MAP_WORLD_SIZE))) * 180 / Math.PI;
    return { center: [longitude, latitude], zoom: Math.log2(width * state.mapZoom / MAP_TILE_SIZE) };
  }

  function maxMapZoom(width) {
    return els.mapCanvas.classList.contains("has-basemap")
      ? MAP_TILE_SIZE * 2 ** MAX_BASEMAP_ZOOM / width
      : MAX_OUTLINE_ZOOM;
  }

  function moveMapView(zoom, from = null, to = from) {
    const svg = els.mapCanvas.querySelector(".world-map");
    if (!svg?.clientWidth) {
      return false;
    }
    const nextZoom = Math.min(maxMapZoom(svg.clientWidth), Math.max(MIN_MAP_ZOOM, zoom));
    const zoomChanged = nextZoom !== state.mapZoom;
    if (!zoomChanged && (!from || (from.x === to.x && from.y === to.y))) {
      return false;
    }
    if (from) {
      const bounds = svg.getBoundingClientRect();
      const centerX = bounds.left + bounds.width / 2;
      const centerY = bounds.top + bounds.height / 2;
      const unitsBefore = MAP_WORLD_SIZE / (svg.clientWidth * state.mapZoom);
      const unitsAfter = MAP_WORLD_SIZE / (svg.clientWidth * nextZoom);
      state.mapCenterX += (from.x - centerX) * unitsBefore - (to.x - centerX) * unitsAfter;
      state.mapCenterY += (from.y - centerY) * unitsBefore - (to.y - centerY) * unitsAfter;
    }
    state.mapZoom = nextZoom;
    if (zoomChanged) {
      applyMapZoom(svg);
    } else {
      renderMapView(svg);
    }
    return true;
  }

  function resetMapView() {
    state.mapZoom = MIN_MAP_ZOOM;
    state.mapCenterX = MAP_WORLD_SIZE / 2;
    state.mapCenterY = MAP_HOME_Y;
    applyMapZoom();
  }

  function zoomMapWithWheel(event) {
    let delta = event.deltaY;
    if (event.deltaMode === 1) {
      delta *= 16;
    } else if (event.deltaMode === 2) {
      delta *= window.innerHeight;
    }
    const zoomRate = event.deltaMode === 0 && Math.abs(event.deltaY) < MAP_TRACKPAD_DELTA_LIMIT
      ? MAP_TRACKPAD_ZOOM_RATE
      : MAP_WHEEL_ZOOM_RATE;
    const gain = event.ctrlKey ? MAP_PINCH_ZOOM_GAIN : 1;
    const nextZoom = state.mapZoom * Math.exp(-delta * zoomRate * gain);
    if (moveMapView(nextZoom, { x: event.clientX, y: event.clientY }) || (event.ctrlKey && state.mapData)) {
      event.preventDefault();
    }
  }

  function zoomMapWithTrackpadGesture(event) {
    const { type, scale, clientX, clientY } = event;
    const trackpad = state.mapPointers.size === 0;
    const starting = type === "gesturestart" && trackpad && state.mapData;
    const previousScale = starting ? 1 : state.mapTrackpadScale;
    if (previousScale === null) {
      return;
    }
    event.preventDefault();
    if (type !== "gesturechange" || !trackpad) {
      state.mapTrackpadScale = type === "gestureend" ? null : previousScale;
      return;
    }
    state.mapTrackpadScale = scale;
    const anchor = Number.isFinite(clientX) && Number.isFinite(clientY) ? { x: clientX, y: clientY } : null;
    moveMapView(state.mapZoom * (scale / previousScale) ** MAP_PINCH_ZOOM_GAIN, anchor);
  }

  function useMapKeyboard(event) {
    const place = event.target.closest(".map-country.recorded");
    const pan = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[event.key];
    if (place && (event.key === "Enter" || event.key === " ")) {
      selectMapCountry(place.dataset.place);
    } else if (pan) {
      moveMapView(state.mapZoom, { x: 0, y: 0 }, { x: pan[0], y: pan[1] });
    } else if (event.key === "+" || event.key === "=") {
      moveMapView(state.mapZoom * MAP_ZOOM_STEP);
    } else if (event.key === "-") {
      moveMapView(state.mapZoom / MAP_ZOOM_STEP);
    } else if (event.key === "Home") {
      resetMapView();
    } else {
      return;
    }
    event.preventDefault();
  }

  function applyMapZoom(svg = els.mapCanvas.querySelector(".world-map")) {
    const width = svg?.clientWidth;
    const zoomLimit = svg ? maxMapZoom(width) : 0;
    if (width) {
      state.mapZoom = Math.min(zoomLimit, state.mapZoom);
      renderMapView(svg);
      const pixelsPerMapUnit = width * state.mapZoom / MAP_WORLD_SIZE;
      const radius = String(MAP_MARKER_RADIUS / pixelsPerMapUnit);
      svg.querySelectorAll(".map-marker").forEach((marker) => {
        marker.querySelectorAll("circle").forEach((circle) => circle.setAttribute("r", radius));
        const size = Number(marker.dataset.minDimension) * pixelsPerMapUnit;
        const fade = (size - MAP_MARKER_FADE_START_PX) / (MAP_MARKER_FADE_END_PX - MAP_MARKER_FADE_START_PX);
        const opacity = 1 - Math.max(0, Math.min(1, fade));
        marker.querySelector(".map-marker-visual").style.opacity = String(opacity);
      });
    }
    els.mapCanvas.classList.toggle("zoomed", state.mapZoom > MIN_MAP_ZOOM);
    els.mapZoomOut.disabled = !svg || state.mapZoom <= MIN_MAP_ZOOM;
    els.mapZoomIn.disabled = !svg || state.mapZoom >= zoomLimit;
    els.mapResetView.disabled = !svg;
  }

  function renderMapView(svg) {
    const width = MAP_WORLD_SIZE / state.mapZoom;
    const height = width * svg.clientHeight / svg.clientWidth;
    const halfHeight = Math.min(height, MAP_WORLD_SIZE) / 2;
    state.mapCenterX = Math.min(MAP_WORLD_SIZE - width / 2, Math.max(width / 2, state.mapCenterX));
    state.mapCenterY = Math.min(MAP_WORLD_SIZE - halfHeight, Math.max(halfHeight, state.mapCenterY));
    svg.setAttribute("viewBox", `${state.mapCenterX - width / 2} ${state.mapCenterY - height / 2} ${width} ${height}`);
    if (mapBasemap) {
      const camera = mapBasemapCamera(svg.clientWidth);
      mapBasemap.resize().jumpTo(camera);
      els.mapCanvas.classList.toggle("detailed", camera.zoom >= 8);
    } else if (!mapBasemapRequested) {
      loadMapBasemap(svg);
    }
  }

  function startMapGesture(event) {
    if (!state.mapData || event.button !== 0 || state.mapPointers.size >= 2) {
      return;
    }
    state.mapPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    state.mapGestureMoved = state.mapPointers.size === 2;
    state.mapGesture = mapGesturePosition();
    event.target.setPointerCapture(event.pointerId);
  }

  function moveMapGesture(event) {
    if (!state.mapPointers.has(event.pointerId)) {
      return;
    }
    state.mapPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const from = state.mapGesture;
    const to = mapGesturePosition();
    if (!state.mapGestureMoved && Math.hypot(to.x - from.x, to.y - from.y) < 4) {
      return;
    }
    state.mapGestureMoved = true;
    state.mapGesture = to;
    const scale = from.distance && to.distance ? to.distance / from.distance : 1;
    moveMapView(state.mapZoom * scale, from, to);
  }

  function endMapGesture(event) {
    if (state.mapPointers.delete(event.pointerId)) {
      state.mapGesture = mapGesturePosition();
    }
  }

  function mapGesturePosition() {
    const [first, second] = state.mapPointers.values();
    return second ? {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
      distance: Math.hypot(first.x - second.x, first.y - second.y)
    } : first;
  }

  function renderMap() {
    if (els.mapPage.hidden) {
      return;
    }
    const today = todayIso();
    const totals = new Map();
    state.stays.forEach((stay) => {
      const code = PLACE_CODES[normalizeCountryKey(stay.country)];
      const key = code || normalizeCountryKey(stay.country);
      let item = totals.get(key);
      if (!item) {
        const country = PLACES.find((place) => PLACE_CODES[normalizeCountryKey(place)] === code) || stay.country;
        item = { country, code, days: 0, visits: [], upcoming: [] };
        totals.set(key, item);
      }

      if (compareDates(stay.startDate, today) > 0) {
        item.upcoming.push(stay);
        return;
      }

      const endDate = !stay.endDate || compareDates(stay.endDate, today) > 0 ? today : stay.endDate;
      item.days += daysForStay({ ...stay, endDate });
      item.visits.push(stay);
    });
    state.mapTotals = totals;
    if (!totals.has(state.mapCountry)) {
      state.mapCountry = "";
    }
    const visitedCount = [...totals.values()].filter((item) => item.days > 0).length;
    const upcomingCount = [...totals.values()].filter((item) => item.upcoming.length > 0).length;
    const items = state.mapData
      ? [...new Map(state.mapData.places
        .filter((place) => place.code)
        .map((place) => [place.code, {
          country: mapPlaceLabel(place),
          code: place.code,
          days: totals.get(place.code)?.days || 0,
          upcoming: totals.get(place.code)?.upcoming.length || 0
        }])).entries()]
      : [];
    totals.forEach((item, key) => {
      if (!items.some(([itemKey]) => itemKey === key)) {
        items.push([key, { country: item.country, code: item.code, days: item.days, upcoming: item.upcoming.length }]);
      }
    });
    items.sort((a, b) => a[1].country.localeCompare(b[1].country));
    const maxDays = Math.max(1, ...items.map(([, item]) => item.days));
    const totalDays = items.reduce((sum, [, item]) => sum + item.days, 0);
    els.mapSummary.textContent = `${formatNumber(visitedCount)} place${visitedCount === 1 ? "" : "s"} visited, ${formatNumber(upcomingCount)} with upcoming stays, ${formatNumber(totalDays)} days spent through today.`;
    els.mapCountrySelect.replaceChildren(new Option("Choose a country or territory", ""));
    items.forEach(([key, item]) => {
      const detail = item.days
        ? `${formatNumber(item.days)} d${item.upcoming ? `, ${item.upcoming} planned` : ""}`
        : item.upcoming ? `${item.upcoming} planned` : "No visits recorded";
      els.mapCountrySelect.appendChild(new Option(`${item.country} (${detail})`, key));
    });
    els.mapCountrySelect.value = state.mapCountry;
    els.mapLegendLabel.textContent = items.some(([, item]) => item.days)
      ? `1 to ${formatNumber(maxDays)} days`
      : "No days spent yet";
    if (state.mapData) {
      els.mapCanvas.querySelectorAll(".map-country").forEach((shape) => {
        const item = totals.get(shape.dataset.place);
        shape.classList.toggle("upcoming", Boolean(item?.upcoming.length) && !item.days);
        shape.classList.toggle("recorded", Boolean(item));
        shape.style.removeProperty("--map-color");
        shape.removeAttribute("tabindex");
        shape.removeAttribute("role");
        shape.removeAttribute("aria-label");
        shape.querySelector("title").textContent = shape.dataset.name;
        if (shape.classList.contains("map-marker")) {
          shape.querySelector(".map-marker-visual").style.display = item ? "" : "none";
        }
        if (item?.days) {
          const fraction = maxDays > 1 ? (item.days - 1) / (maxDays - 1) : 1;
          const color = [47, 140, 255].map((value, index) => Math.round(value + ([40, 209, 124][index] - value) * fraction));
          shape.style.setProperty("--map-color", `rgb(${color.join(", ")})`);
        } else if (item?.upcoming.length) {
          shape.style.setProperty("--map-color", "#f0b84b");
        }
        if (item) {
          shape.setAttribute("tabindex", "0");
          shape.setAttribute("role", "button");
          const label = item.days
            ? `${item.country}: ${formatNumber(item.days)} days spent${item.upcoming.length ? `, ${item.upcoming.length} upcoming` : ""}`
            : `${item.country}: ${item.upcoming.length} upcoming stay${item.upcoming.length === 1 ? "" : "s"}`;
          shape.setAttribute("aria-label", label);
          shape.querySelector("title").textContent = label;
        }
      });
      const mapped = new Set(state.mapData.places.map((place) => place.code));
      const missing = [...totals.entries()].filter(([, item]) => !mapped.has(item.code)).map(([, item]) => item.country);
      els.mapMessage.textContent = !totals.size
        ? "No stays yet. Add a stay on the Dashboard to highlight visited or upcoming places."
        : missing.length ? `Places without a map boundary: ${missing.join(", ")}. Choose one above to see its stays.` : "";
    }
    selectMapCountry(state.mapCountry);
  }

  function mapPlaceLabel(place) {
    return PLACES.find((country) => PLACE_CODES[normalizeCountryKey(country)] === place.code) || place.name;
  }

  function selectMapCountry(key) {
    state.mapCountry = key;
    els.mapCountrySelect.value = key;
    els.mapCanvas.querySelectorAll(".map-country").forEach((shape) => {
      shape.classList.toggle("selected", Boolean(key) && shape.dataset.place === key);
    });
    renderMapDetails(key);
  }

  function renderMapDetails(key) {
    const item = state.mapTotals.get(key);
    const place = key ? state.mapData?.places.find((mapPlace) => mapPlace.code === key) : undefined;
    const country = item?.country || (place ? mapPlaceLabel(place) : "");
    els.mapCountryTitle.textContent = country ? countryLabel(country) : "Explore the map";
    els.mapYearBreakdown.hidden = true;
    els.mapYearList.replaceChildren();
    els.mapStayList.replaceChildren();

    if (!country) {
      els.mapCountryDetail.textContent = "Hover over a country or choose one above to see past and upcoming stays.";
      return;
    }

    if (!item) {
      els.mapCountryDetail.textContent = "Not visited yet. No past, current, or upcoming stays are recorded.";
      return;
    }

    const currentCount = item.visits.filter((stay) => getStayStatus(stay) === "current").length;
    const visitCount = item.visits.length;
    const yearTotals = buildMapYearTotals(item.visits);
    if (yearTotals.length) {
      const fragment = document.createDocumentFragment();
      yearTotals.forEach(({ year, days }) => {
        const row = document.createElement("li");
        const yearLabel = document.createElement("span");
        yearLabel.textContent = String(year);
        const daysLabel = document.createElement("span");
        daysLabel.textContent = `${formatNumber(days)} day${days === 1 ? "" : "s"}`;
        row.append(yearLabel, daysLabel);
        fragment.appendChild(row);
      });
      els.mapYearList.appendChild(fragment);
      els.mapYearBreakdown.hidden = false;
    }
    const visitLabel = `${formatNumber(item.days)} day${item.days === 1 ? "" : "s"} across ${formatNumber(visitCount)} visit${visitCount === 1 ? "" : "s"}`;
    const currentLabel = currentCount ? `${currentCount} current stay${currentCount === 1 ? "" : "s"}` : "";
    const upcomingLabel = item.upcoming.length
      ? `${formatNumber(item.upcoming.length)} upcoming stay${item.upcoming.length === 1 ? "" : "s"}`
      : "";
    els.mapCountryDetail.textContent = item.days
      ? [visitLabel, currentLabel, upcomingLabel].filter(Boolean).join(". ") + "."
      : `Not visited yet. ${upcomingLabel} planned.`;

    const stays = [
      ...item.visits.map((stay) => ({ stay, status: getStayStatus(stay) })),
      ...item.upcoming.map((stay) => ({ stay, status: "upcoming" }))
    ].sort((a, b) => {
      const rank = { current: 0, upcoming: 1, past: 2 };
      if (rank[a.status] !== rank[b.status]) {
        return rank[a.status] - rank[b.status];
      }
      return a.status === "upcoming"
        ? compareDates(a.stay.startDate, b.stay.startDate)
        : compareDates(b.stay.startDate, a.stay.startDate);
    });
    stays.forEach(({ stay, status }) => {
      els.mapStayList.appendChild(renderMapStay(stay, status));
    });
  }

  function buildMapYearTotals(stays) {
    const today = todayIso();
    const todayOrdinal = dateOrdinal(today);
    const daysByYear = new Map();

    stays.forEach((stay) => {
      const start = dateOrdinal(stay.startDate);
      const end = Math.min(dateOrdinal(stay.endDate || today), todayOrdinal);
      for (let ordinal = start; ordinal <= end; ordinal += 1) {
        const year = new Date(ordinal * MS_PER_DAY).getUTCFullYear();
        let days = daysByYear.get(year);
        if (!days) {
          days = new Set();
          daysByYear.set(year, days);
        }
        days.add(ordinal);
      }
    });

    return [...daysByYear.entries()]
      .map(([year, days]) => ({ year, days: days.size }))
      .sort((a, b) => b.year - a.year);
  }

  function renderMapStay(stay, status) {
    const article = document.createElement("article");
    article.className = "map-stay";

    const header = document.createElement("div");
    header.className = "map-stay-header";

    const label = document.createElement("span");
    label.className = `status-pill status-${status}`;
    label.textContent = status === "past" ? "Previous visit" : status === "current" ? "Current stay" : "Upcoming";

    const dates = document.createElement("span");
    dates.className = "map-stay-dates";
    const endLabel = stay.endDate ? formatDate(stay.endDate) : status === "upcoming" ? "No end date" : "Ongoing";
    dates.textContent = `${formatDate(stay.startDate)} to ${endLabel}`;
    header.append(label, dates);
    article.appendChild(header);

    const detail = document.createElement("p");
    detail.className = "map-stay-detail";
    const today = todayIso();
    const days = status === "upcoming"
      ? daysForStay(stay)
      : daysForStay({
        ...stay,
        endDate: !stay.endDate || compareDates(stay.endDate, today) > 0 ? today : stay.endDate
      });
    detail.textContent = days ? `${formatNumber(days)} days` : "Dates only";
    article.appendChild(detail);

    if (stay.notes) {
      const notes = document.createElement("p");
      notes.className = "map-stay-notes";
      notes.textContent = stay.notes;
      article.appendChild(notes);
    }

    return article;
  }

  function renderYearFilter() {
    const years = getAvailableYears(state.stays);
    if (state.selectedYear && !years.includes(state.selectedYear)) {
      state.selectedYear = "";
    }

    const options = [new Option("All years", "")];
    years.forEach((year) => options.push(new Option(year, year)));
    els.yearFilter.replaceChildren(...options);
    els.yearFilter.value = state.selectedYear;
  }

  function renderStats() {
    const stats = buildStats(state.stays);
    const cards = [
      {
        label: "Countries logged",
        value: formatNumber(stats.uniqueCountries),
        detail: `${formatNumber(stats.totalStays)} stay${stats.totalStays === 1 ? "" : "s"} recorded`
      },
      {
        label: "Countries this year",
        value: formatNumber(stats.countriesThisYear),
        detail: stats.topCountries.length ? "" : "No country days yet this year",
        topCountries: stats.topCountries
      },
      {
        label: "Current stay",
        value: stats.currentCountries.length ? stats.currentCountries.map(countryLabel).join(", ") : "None",
        detail: stats.upcomingCount ? `${stats.upcomingCount} upcoming` : "No upcoming stays",
        countryValue: stats.currentCountries.length > 0
      },
      {
        label: "Next stay",
        value: stats.nextStay ? countryLabel(stats.nextStay.country) : "None",
        detail: stats.nextStay
          ? `Starts ${formatDate(stats.nextStay.startDate)}, ${formatNumber(stats.daysUntilNextStay)} day${stats.daysUntilNextStay === 1 ? "" : "s"} left${stats.nextStay.endDate ? `, ${formatNumber(daysBetweenInclusive(stats.nextStay.startDate, stats.nextStay.endDate))} days planned` : ""}`
          : "No upcoming stays",
        countryValue: Boolean(stats.nextStay)
      }
    ];

    els.statsGrid.replaceChildren(...cards.map(renderStatCard));
  }

  function renderStatCard(card) {
    const article = document.createElement("article");
    article.className = "stat-card";

    const label = document.createElement("p");
    label.className = "label";
    label.textContent = card.label;

    const value = document.createElement("p");
    value.className = "value";
    value.textContent = card.value;
    if (card.countryValue) {
      value.classList.add("country-value");
    }

    const detail = document.createElement("p");
    detail.className = "detail";
    detail.textContent = card.detail;

    article.append(label, value);
    if (card.topCountries && card.topCountries.length) {
      const list = document.createElement("ul");
      list.className = "stat-card-country-list";
      list.setAttribute("aria-label", "Top countries by days this year");

      card.topCountries.forEach((item) => {
        const row = document.createElement("li");
        const country = document.createElement("span");
        country.textContent = countryLabel(item.country);
        const days = document.createElement("span");
        days.textContent = `${formatNumber(item.days)} d`;
        row.append(country, days);
        list.appendChild(row);
      });

      article.appendChild(list);
    } else if (card.detail) {
      article.appendChild(detail);
    }
    return article;
  }

  function renderBreakdowns() {
    const stays = getDashboardStays();
    renderBarList(
      els.countryBreakdown,
      els.countryBreakdownMore,
      buildCountryTotals(stays),
      "No country totals yet.",
      state.countryBreakdownLimit
    );
    renderBarList(
      els.yearBreakdown,
      els.yearBreakdownMore,
      buildYearTotals(stays),
      "No yearly totals yet.",
      state.yearBreakdownLimit
    );
    renderBarList(
      els.areaBreakdown,
      els.areaBreakdownMore,
      buildAreaTotals(stays),
      "No area totals yet.",
      state.areaBreakdownLimit
    );
  }

  function renderBarList(container, moreButton, items, emptyMessage, displayLimit) {
    container.replaceChildren();
    moreButton.hidden = true;

    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "muted-text";
      empty.textContent = emptyMessage;
      container.appendChild(empty);
      return;
    }

    const max = state.selectedYear
      ? daysInYear(state.selectedYear)
      : Math.max(1, ...items.map((item) => item.days));
    const fragment = document.createDocumentFragment();

    items.slice(0, displayLimit).forEach((item, index) => {
      const isArea = Boolean(item.areaName);
      const tooltipId = isArea ? `area-members-${index}` : "";
      const row = document.createElement("div");
      row.className = "bar-row";
      if (isArea) {
        row.classList.add("bar-row-area");
        row.tabIndex = 0;
        row.setAttribute("role", "group");
        row.setAttribute("aria-describedby", tooltipId);
      }

      const header = document.createElement("div");
      header.className = isArea ? "bar-row-header bar-row-header-area" : "bar-row-header";

      const label = document.createElement("span");
      if (isArea) {
        label.className = "area-label";
      }
      label.textContent = item.country ? countryLabel(item.country) : item.label;

      const value = document.createElement("span");
      value.textContent = `${formatNumber(item.days)} d`;

      const track = document.createElement("div");
      track.className = "bar-track";

      const fill = document.createElement("div");
      fill.className = "bar-fill";
      fill.style.setProperty("--bar-width", item.days ? `${Math.max(4, (item.days / max) * 100)}%` : "0%");

      header.append(label, value);
      track.appendChild(fill);
      row.append(header, track);
      if (isArea) {
        row.appendChild(renderAreaTooltip(item, tooltipId));
      }
      fragment.appendChild(row);
    });

    container.appendChild(fragment);
    moreButton.hidden = items.length <= displayLimit;
  }

  function renderAreaTooltip(item, id) {
    const tooltip = document.createElement("div");
    tooltip.className = "area-tooltip";
    tooltip.id = id;
    tooltip.setAttribute("role", "tooltip");

    const heading = document.createElement("p");
    heading.className = "area-tooltip-heading";
    heading.textContent = `${item.emoji ? `${item.emoji} ` : ""}${item.areaName} members`;
    tooltip.appendChild(heading);

    const note = document.createElement("p");
    note.className = "area-tooltip-note";
    note.textContent = "Visited countries are highlighted.";
    tooltip.appendChild(note);

    const visitedCountries = new Set(item.visitedCountries.map(normalizeCountryKey));
    const list = document.createElement("ul");
    list.className = "area-member-list";
    item.members.forEach((country) => {
      const member = document.createElement("li");
      const visited = visitedCountries.has(normalizeCountryKey(country));
      member.className = visited ? "area-member area-member-visited" : "area-member";
      member.textContent = countryLabel(country);
      list.appendChild(member);
    });
    tooltip.appendChild(list);
    return tooltip;
  }

  function moveCalendarMonth(offset) {
    const nextMonth = addMonths(state.calendarMonth, offset);
    if (state.selectedYear && nextMonth.slice(0, 4) !== state.selectedYear) {
      return;
    }
    state.calendarMonth = nextMonth;
    renderCalendar();
  }

  function toggleCalendar() {
    state.calendarOpen = !state.calendarOpen;
    renderCalendarVisibility();
    renderCalendar();
  }

  function renderCalendarVisibility() {
    els.calendarPanel.hidden = !state.calendarOpen;
    const label = state.calendarOpen ? "Hide calendar" : "Show calendar";
    els.calendarToggleButton.setAttribute("aria-label", label);
    els.calendarToggleButton.dataset.tooltip = label;
    els.calendarToggleButton.setAttribute("aria-expanded", String(state.calendarOpen));
  }

  function toggleBreakdownPanel(panel, button, name) {
    const open = panel.hidden;
    panel.hidden = !open;
    const label = `${open ? "Hide" : "Show"} ${name}`;
    button.setAttribute("aria-label", label);
    button.dataset.tooltip = label;
    button.setAttribute("aria-expanded", String(open));
  }

  function renderCalendar() {
    const month = Number(state.calendarMonth.slice(5, 7));
    els.prevMonthButton.disabled = Boolean(state.selectedYear && month === 1);
    els.nextMonthButton.disabled = Boolean(state.selectedYear && month === 12);

    if (!state.calendarOpen) {
      els.calendarGrid.replaceChildren();
      els.calendarMonthLabel.textContent = "";
      els.calendarSummary.textContent = "";
      return;
    }

    const days = buildCalendarDays(state.calendarMonth, state.stays, state.selectedYear);
    const fragment = document.createDocumentFragment();
    let flaggedDays = 0;
    const flaggedCountries = new Set();

    els.calendarMonthLabel.textContent = formatMonthLabel(state.calendarMonth);

    days.forEach((day) => {
      if (day.inCurrentMonth && day.countries.length) {
        flaggedDays += 1;
        day.countries.forEach((country) => flaggedCountries.add(country));
      }
      fragment.appendChild(renderCalendarDay(day));
    });

    els.calendarGrid.replaceChildren(fragment);

    if (!flaggedDays) {
      els.calendarSummary.textContent = `No flags in ${els.calendarMonthLabel.textContent}.`;
      return;
    }

    els.calendarSummary.textContent = `${formatNumber(flaggedDays)} flagged day${flaggedDays === 1 ? "" : "s"} from ${formatNumber(flaggedCountries.size)} place${flaggedCountries.size === 1 ? "" : "s"}.`;
  }

  function renderCalendarDay(day) {
    const cell = document.createElement("article");
    cell.className = "calendar-day";
    if (!day.inCurrentMonth) {
      cell.classList.add("outside-month");
    }
    if (day.iso === todayIso()) {
      cell.classList.add("today");
    }
    if (day.countries.length) {
      cell.classList.add("has-stay");
    }

    const number = document.createElement("span");
    number.className = "calendar-day-number";
    number.textContent = String(Number(day.iso.slice(8, 10)));

    const flags = document.createElement("div");
    flags.className = "calendar-flags";

    day.countries.slice(0, 3).forEach((country) => {
      const flag = document.createElement("span");
      flag.className = "calendar-flag";
      flag.textContent = countryFlag(country) || countryInitials(country);
      flag.title = country;
      flag.setAttribute("aria-label", country);
      flags.appendChild(flag);
    });

    if (day.countries.length > 3) {
      const more = document.createElement("span");
      more.className = "calendar-more";
      more.textContent = `+${day.countries.length - 3}`;
      flags.appendChild(more);
    }

    const label = day.countries.length
      ? `${formatDate(day.iso)}: ${day.countries.map(countryLabel).join(", ")}`
      : `${formatDate(day.iso)}: no country logged`;
    cell.setAttribute("aria-label", label);
    cell.title = label;
    cell.append(number, flags);
    return cell;
  }

  function buildCalendarDays(month, stays, selectedYear = "") {
    const monthStart = `${month}-01`;
    const monthStartOrdinal = dateOrdinal(monthStart);
    const firstWeekday = new Date(monthStartOrdinal * MS_PER_DAY).getUTCDay();
    const leadingDays = (firstWeekday + 6) % 7;
    const gridStart = monthStartOrdinal - leadingDays;

    return Array.from({ length: 42 }, (_, index) => {
      const ordinal = gridStart + index;
      const iso = isoFromOrdinal(ordinal);
      return {
        iso,
        inCurrentMonth: iso.slice(0, 7) === month,
        countries: !selectedYear || iso.slice(0, 4) === selectedYear
          ? countriesForDate(stays, ordinal)
          : []
      };
    });
  }

  function countriesForDate(stays, ordinal) {
    const countries = new Set();
    stays.forEach((stay) => {
      const start = dateOrdinal(stay.startDate);
      const end = stay.endDate ? dateOrdinal(stay.endDate) : Number.POSITIVE_INFINITY;
      if (ordinal >= start && ordinal <= end) {
        countries.add(stay.country);
      }
    });
    return [...countries].sort((a, b) => a.localeCompare(b));
  }

  function renderTable() {
    const rows = getFilteredStays();
    const dateGaps = findDateGaps(getStaysInSelectedYear());
    els.tableBody.replaceChildren();
    els.emptyState.hidden = state.stays.length > 0;

    if (!rows.length && state.stays.length > 0) {
      const empty = document.createElement("p");
      empty.className = "muted-text list-empty";
      empty.textContent = "No stays match the current filters.";
      els.tableBody.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    rows.forEach((stay, index) => {
      fragment.appendChild(renderStayRow(stay));

      const nextStay = rows[index + 1];
      if (!nextStay) {
        return;
      }

      const gap = findGapBetweenVisibleStays(stay, nextStay, dateGaps);
      if (gap) {
        fragment.appendChild(renderDateGap(gap));
      }
    });
    els.tableBody.appendChild(fragment);
  }

  function findGapBetweenVisibleStays(stay, nextStay, dateGaps) {
    if (state.sort === "newest") {
      return dateGaps.find((gap) =>
        compareDates(stay.startDate, gap.next.startDate) >= 0
        && compareDates(nextStay.startDate, gap.next.startDate) < 0
      );
    }

    if (state.sort === "oldest") {
      return dateGaps.find((gap) =>
        compareDates(stay.startDate, gap.next.startDate) < 0
        && compareDates(nextStay.startDate, gap.next.startDate) >= 0
      );
    }

    return dateGaps.find((gap) =>
      (gap.previous.id === stay.id && gap.next.id === nextStay.id)
      || (gap.previous.id === nextStay.id && gap.next.id === stay.id)
    );
  }

  function findDateGaps(stays) {
    const ordered = [...stays].sort((a, b) =>
      compareDates(a.startDate, b.startDate)
      || compareDates(effectiveStayEndDate(a), effectiveStayEndDate(b))
      || compareCountries(a, b)
    );
    const gaps = [];
    let coveredThrough = null;
    let coveringStay = null;

    ordered.forEach((stay) => {
      const start = dateOrdinal(stay.startDate);
      const end = endOrdinal(stay);

      if (coveredThrough !== null && start > coveredThrough + 1) {
        gaps.push({
          previous: coveringStay,
          next: stay,
          startDate: isoFromOrdinal(coveredThrough + 1),
          endDate: isoFromOrdinal(start - 1),
          days: start - coveredThrough - 1
        });
      }

      if (coveredThrough === null || end > coveredThrough) {
        coveredThrough = end;
        coveringStay = stay;
      }
    });

    return gaps;
  }

  function renderDateGap(gap) {
    const warning = document.createElement("div");
    warning.className = "date-gap-warning";
    warning.setAttribute("role", "note");

    const label = document.createElement("strong");
    label.textContent = "Date gap";

    const detail = document.createElement("span");
    const dayLabel = gap.days === 1 ? "day" : "days";
    detail.textContent = `${formatNumber(gap.days)} ${dayLabel} without a recorded stay, ${formatDate(gap.startDate)} to ${formatDate(gap.endDate)}`;

    warning.append(label, detail);
    return warning;
  }

  function renderStayRow(stay) {
    const row = document.createElement("article");
    row.className = "stay-card";
    const status = getStayStatus(stay);

    const marker = document.createElement("div");
    marker.className = `stay-marker status-${status}`;
    const flag = countryFlag(stay.country);
    marker.textContent = flag || countryInitials(stay.country);
    marker.setAttribute("aria-label", flag ? `${stay.country} flag` : `${stay.country} initials`);
    if (flag) {
      marker.classList.add("has-flag");
    }

    const main = document.createElement("div");
    main.className = "stay-main";

    const heading = document.createElement("div");
    heading.className = "stay-heading";

    const country = document.createElement("h3");
    const placeName = canonicalPlaceName(stay.country);
    country.textContent = placeName;

    const pill = document.createElement("span");
    pill.className = `status-pill status-${status}`;
    pill.textContent = titleCase(status);

    const route = document.createElement("div");
    route.className = "stay-route";

    const start = document.createElement("span");
    start.className = "route-start";
    start.textContent = formatDate(stay.startDate);

    const line = document.createElement("span");
    line.className = "route-line";

    const days = document.createElement("span");
    days.className = "route-days";
    const progress = getStayProgress(stay, status);
    days.textContent = progress
      ? `${formatNumber(progress.elapsedDays)} of ${formatNumber(progress.totalDays)} days (${progress.percent}%)`
      : `${formatNumber(daysForStay(stay))} days`;
    if (progress || status === "upcoming") {
      line.classList.add("route-line-progress");
      line.style.setProperty("--stay-progress", `${progress?.percent ?? 0}%`);
    }
    if (progress) {
      line.setAttribute("role", "progressbar");
      line.setAttribute("aria-label", `${canonicalPlaceName(stay.country)} stay progress`);
      line.setAttribute("aria-valuemin", "0");
      line.setAttribute("aria-valuemax", "100");
      line.setAttribute("aria-valuenow", String(progress.percent));
      line.setAttribute("aria-valuetext", `${progress.elapsedDays} of ${progress.totalDays} days elapsed`);
    }
    line.appendChild(days);

    const end = document.createElement("span");
    end.className = "route-end";
    end.textContent = stay.endDate ? formatDate(stay.endDate) : "Ongoing";

    const meta = document.createElement("div");
    meta.className = "stay-meta";

    const notes = document.createElement("span");
    notes.textContent = stay.notes || "";

    const actions = document.createElement("div");
    actions.className = "stay-actions";

    const edit = document.createElement("button");
    edit.className = "button ghost compact stay-action-button";
    edit.type = "button";
    const editLabel = `Edit ${placeName} stay`;
    edit.setAttribute("aria-label", editLabel);
    edit.title = editLabel;
    edit.appendChild(createActionIcon("m4 20 4.5-1L19 8.5 15.5 5 5 15.5 4 20zm11.5-15 3.5 3.5"));
    edit.addEventListener("click", () => editStay(stay));

    const remove = document.createElement("button");
    remove.className = "button danger compact stay-action-button";
    remove.type = "button";
    const deleteLabel = `Delete ${placeName} stay`;
    remove.setAttribute("aria-label", deleteLabel);
    remove.title = deleteLabel;
    remove.appendChild(createActionIcon("M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"));
    remove.addEventListener("click", () => deleteStay(stay));

    actions.append(edit, remove);
    heading.append(country, actions);
    route.append(start, line, end);
    main.append(heading, pill, route);
    if (stay.notes) {
      meta.appendChild(notes);
      main.appendChild(meta);
    }
    row.append(marker, main);
    return row;
  }

  function createActionIcon(pathData) {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("class", "stay-action-icon");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", pathData);
    icon.appendChild(path);
    return icon;
  }

  function getStayProgress(stay, status) {
    if (status !== "current" || !stay.endDate) {
      return null;
    }

    const totalDays = daysForStay(stay);
    const elapsedDays = Math.min(daysBetweenInclusive(stay.startDate, todayIso()), totalDays);
    return {
      elapsedDays,
      totalDays,
      percent: Math.round((elapsedDays / totalDays) * 100)
    };
  }

  function getFilteredStays() {
    return state.stays
      .filter((stay) => {
        const matchesYear = !state.selectedYear || stayOverlapsYear(stay, state.selectedYear);
        const matchesSearch = !state.search
          || stay.country.toLowerCase().includes(state.search)
          || (stay.notes || "").toLowerCase().includes(state.search);
        const matchesStatus = state.status === "all" || getStayStatus(stay) === state.status;
        return matchesYear && matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        if (state.sort === "oldest") {
          return compareDates(a.startDate, b.startDate)
            || compareDates(effectiveStayEndDate(a), effectiveStayEndDate(b))
            || compareCountries(a, b);
        }

        if (state.sort === "country") {
          return compareCountries(a, b)
            || compareNewestDates(a, b);
        }

        if (state.sort === "days") {
          return stayDaysForSelectedYear(b) - stayDaysForSelectedYear(a)
            || compareNewestDates(a, b);
        }

        return compareNewestDates(a, b)
          || compareCountries(a, b);
      });
  }

  function getAvailableYears(stays) {
    const years = new Set();
    const today = todayIso();
    stays.forEach((stay) => {
      const endDate = effectiveStayEndDate(stay, today);
      const firstYear = Number(stay.startDate.slice(0, 4));
      const lastYear = Number(endDate.slice(0, 4));
      for (let year = firstYear; year <= lastYear; year += 1) {
        years.add(String(year));
      }
    });
    return [...years].sort((a, b) => Number(b) - Number(a));
  }

  function daysInYear(year) {
    return dateOrdinal(`${year}-12-31`) - dateOrdinal(`${year}-01-01`) + 1;
  }

  function getStaysInSelectedYear() {
    return state.selectedYear
      ? state.stays.filter((stay) => stayOverlapsYear(stay, state.selectedYear))
      : state.stays;
  }

  function getDashboardStays() {
    if (!state.selectedYear) {
      return state.stays;
    }
    return state.stays
      .map((stay) => clipStayToYear(stay, state.selectedYear))
      .filter(Boolean);
  }

  function stayOverlapsYear(stay, year) {
    const yearStart = dateOrdinal(`${year}-01-01`);
    const yearEnd = dateOrdinal(`${year}-12-31`);
    const stayStart = dateOrdinal(stay.startDate);
    const stayEnd = dateOrdinal(effectiveStayEndDate(stay));
    return stayStart <= yearEnd && stayEnd >= yearStart;
  }

  function clipStayToYear(stay, year) {
    const yearStart = dateOrdinal(`${year}-01-01`);
    const yearEnd = dateOrdinal(`${year}-12-31`);
    const stayStart = dateOrdinal(stay.startDate);
    const today = todayIso();
    const futureOpenStay = !stay.endDate && compareDates(stay.startDate, today) > 0;
    const stayEnd = dateOrdinal(effectiveStayEndDate(stay, today));
    const start = Math.max(stayStart, yearStart);
    const end = Math.min(stayEnd, yearEnd);
    if (start > end) {
      return null;
    }

    return {
      ...stay,
      startDate: isoFromOrdinal(start),
      endDate: futureOpenStay ? "" : isoFromOrdinal(end)
    };
  }

  function stayDaysForSelectedYear(stay) {
    if (!state.selectedYear) {
      return daysForStay(stay);
    }
    const clippedStay = clipStayToYear(stay, state.selectedYear);
    return clippedStay ? daysForStay(clippedStay) : 0;
  }

  function editStay(stay) {
    editingStay = stay;
    els.stayId.value = stay.id;
    els.countryInput.value = stay.country;
    els.startDateInput.value = stay.startDate;
    els.endDateInput.value = stay.endDate || "";
    els.notesInput.value = stay.notes || "";
    els.formTitle.textContent = "Edit stay";
    els.submitButton.textContent = "Save changes";
    els.cancelEditButton.hidden = false;
    setEntryFormOpen(true);
    els.countryInput.focus();
  }

  async function deleteStay(stay) {
    const confirmed = window.confirm(`Delete ${stay.country} from ${formatDate(stay.startDate)}?`);
    if (!confirmed) {
      return;
    }

    await syncEngine.deleteStay(stay);
    if (Number(els.stayId.value) === stay.id) {
      resetForm();
    }
    showToast("Stay deleted.");
  }

  async function exportCsv() {
    const stays = await db.stays.orderBy("startDate").toArray();
    const rows = stays.map((stay) => [
      stay.country,
      stay.startDate,
      stay.endDate || "",
      stay.notes || ""
    ]);
    const csv = toCsv([["country", "start_date", "end_date", "notes"], ...rows]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `days-${todayIso()}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${stays.length} stay${stays.length === 1 ? "" : "s"}.`);
  }

  async function importCsv(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const result = parseImportRows(text);
      if (!result.records.length) {
        showToast(result.errors.length ? `No rows imported. ${result.errors[0]}` : "No valid rows found.");
        return;
      }

      const existingKeys = new Set(state.stays.map(recordKey));
      const now = new Date().toISOString();
      const records = [];
      const overlapCandidates = [...state.stays];
      const overlaps = [];
      let duplicates = 0;

      result.records.forEach((record) => {
        const key = recordKey(record);
        if (existingKeys.has(key)) {
          duplicates += 1;
          return;
        }
        existingKeys.add(key);
        overlaps.push(...findOverlapWarnings(record, null, overlapCandidates));
        overlapCandidates.push(record);
        records.push({
          ...record,
          createdAt: now,
          updatedAt: now
        });
      });

      if (overlaps.length && !window.confirm(buildOverlapWarningMessage(
        overlaps,
        "Imported stays overlap a stay by more than one day, so totals may double count days.",
        "Import"
      ))) {
        showToast("Import canceled.");
        return;
      }

      if (records.length) {
        await syncEngine.importStays(records);
      }

      await loadStays();
      const skipped = result.errors.length + duplicates;
      showToast(`Imported ${records.length} row${records.length === 1 ? "" : "s"}${skipped ? `, skipped ${skipped}` : ""}.`);
    } catch (error) {
      showToast(error.message || "Could not import the CSV file.");
    }
  }

  function parseImportRows(text) {
    const rows = parseCsv(text.replace(/^\uFEFF/, ""));
    const result = {
      records: [],
      errors: []
    };

    if (!rows.length) {
      return result;
    }

    const firstRow = rows[0].map((cell) => normalizeHeader(cell));
    const hasHeader = firstRow.some((cell) => ["country", "startdate", "startday", "start", "enddate", "end", "notes", "note"].includes(cell));
    const indexes = hasHeader
      ? {
          country: findHeaderIndex(firstRow, ["country", "name"]),
          startDate: findHeaderIndex(firstRow, ["startdate", "startday", "start"]),
          endDate: findHeaderIndex(firstRow, ["enddate", "end"]),
          notes: findHeaderIndex(firstRow, ["notes", "note"])
        }
      : {
          country: 0,
          startDate: 1,
          endDate: 2,
          notes: 3
        };

    if (indexes.country < 0 || indexes.startDate < 0) {
      result.errors.push("CSV needs country and start_date columns.");
      return result;
    }

    const dataRows = hasHeader ? rows.slice(1) : rows;

    dataRows.forEach((row, index) => {
      if (row.every((cell) => !normalizeText(cell))) {
        return;
      }

      const rowNumber = index + (hasHeader ? 2 : 1);
      const country = canonicalPlaceName(normalizeText(row[indexes.country] || ""));
      const startDate = normalizeImportedDate(row[indexes.startDate] || "");
      const endDate = normalizeImportedDate(row[indexes.endDate] || "");
      const notes = indexes.notes >= 0 ? normalizeText(row[indexes.notes] || "") : "";

      const record = { country, startDate, endDate, notes };
      const error = validateRecord(record);
      if (error) {
        result.errors.push(`Row ${rowNumber}: ${error}`);
        return;
      }

      result.records.push(record);
    });

    return result;
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      const next = text[i + 1];

      if (char === "\"") {
        if (inQuotes && next === "\"") {
          field += "\"";
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        row.push(field);
        field = "";
      } else if ((char === "\n" || char === "\r") && !inQuotes) {
        if (char === "\r" && next === "\n") {
          i += 1;
        }
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += char;
      }
    }

    if (field || row.length) {
      row.push(field);
      rows.push(row);
    }

    return rows;
  }

  function toCsv(rows) {
    return rows
      .map((row) => row.map(escapeCsvField).join(","))
      .join("\r\n");
  }

  function escapeCsvField(value) {
    const text = String(value ?? "");
    if (/[",\r\n]/.test(text)) {
      return `"${text.replace(/"/g, "\"\"")}"`;
    }
    return text;
  }

  function findHeaderIndex(headers, names) {
    return headers.findIndex((header) => names.includes(header));
  }

  function normalizeHeader(value) {
    return normalizeText(value).toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function normalizeText(value) {
    return String(value ?? "").trim().replace(/\s+/g, " ");
  }

  function normalizeImportedDate(value) {
    const text = normalizeText(value);
    if (!text) {
      return "";
    }

    if (isIsoDate(text)) {
      return text;
    }

    const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (slash) {
      return buildIsoDate(Number(slash[3]), Number(slash[1]), Number(slash[2]));
    }

    const dot = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (dot) {
      return buildIsoDate(Number(dot[3]), Number(dot[2]), Number(dot[1]));
    }

    return "";
  }

  function buildIsoDate(year, month, day) {
    const date = new Date(Date.UTC(year, month - 1, day));
    const valid = date.getUTCFullYear() === year
      && date.getUTCMonth() + 1 === month
      && date.getUTCDate() === day;

    if (!valid) {
      return "";
    }

    return [
      String(year).padStart(4, "0"),
      String(month).padStart(2, "0"),
      String(day).padStart(2, "0")
    ].join("-");
  }

  function buildStats(stays) {
    const today = todayIso();
    const uniqueCountries = new Set(stays.map((stay) => stay.country)).size;
    const todayOrdinal = dateOrdinal(today);
    const yearStart = dateOrdinal(`${today.slice(0, 4)}-01-01`);
    const yearCountryDays = new Map();
    let upcomingCount = 0;
    const currentCountries = [];
    let nextStay = null;

    stays.forEach((stay) => {
      const status = getStayStatus(stay);

      if (status === "current") {
        currentCountries.push(stay.country);
      } else if (status === "upcoming") {
        upcomingCount += 1;
        if (!nextStay || compareDates(stay.startDate, nextStay.startDate) < 0) {
          nextStay = stay;
        }
      }

      const start = Math.max(dateOrdinal(stay.startDate), yearStart);
      const end = Math.min(dateOrdinal(stay.endDate || today), todayOrdinal);
      if (start > end) {
        return;
      }

      let countryDays = yearCountryDays.get(stay.country);
      if (!countryDays) {
        countryDays = new Set();
        yearCountryDays.set(stay.country, countryDays);
      }
      for (let ordinal = start; ordinal <= end; ordinal += 1) {
        countryDays.add(ordinal);
      }
    });

    const topCountries = [...yearCountryDays.entries()]
      .map(([country, days]) => ({ country, days: days.size }))
      .sort((a, b) => b.days - a.days || a.country.localeCompare(b.country))
      .slice(0, 3);

    return {
      countriesThisYear: yearCountryDays.size,
      topCountries,
      uniqueCountries,
      totalStays: stays.length,
      nextStay,
      daysUntilNextStay: nextStay ? dateOrdinal(nextStay.startDate) - todayOrdinal : null,
      upcomingCount,
      currentCountries
    };
  }

  function buildCountryTotals(stays) {
    const totals = new Map();
    stays.forEach((stay) => {
      totals.set(stay.country, (totals.get(stay.country) || 0) + daysForStay(stay));
    });

    return [...totals.entries()]
      .map(([country, days]) => ({ label: country, country, days }))
      .filter((item) => item.days > 0)
      .sort((a, b) => b.days - a.days || a.label.localeCompare(b.label));
  }

  function buildYearTotals(stays) {
    const coveredDays = new Set();
    const totals = new Map();

    stays.forEach((stay) => {
      const start = dateOrdinal(stay.startDate);
      const effectiveEnd = stay.endDate || todayIso();
      const end = dateOrdinal(effectiveEnd);

      if (end < start) {
        return;
      }

      for (let ordinal = start; ordinal <= end; ordinal += 1) {
        coveredDays.add(ordinal);
      }
    });

    coveredDays.forEach((ordinal) => {
      const year = new Date(ordinal * MS_PER_DAY).getUTCFullYear();
      totals.set(year, (totals.get(year) || 0) + 1);
    });

    return [...totals.entries()]
      .map(([label, days]) => ({ label: String(label), days }))
      .sort((a, b) => Number(b.label) - Number(a.label));
  }

  function buildAreaTotals(stays) {
    const today = todayIso();
    const todayOrdinal = dateOrdinal(today);
    return TRAVEL_AREAS.map((area) => {
      const areaDays = new Set();
      const visitedCountries = new Map();
      stays.forEach((stay) => {
        if (!area.members.has(normalizeCountryKey(stay.country))) {
          return;
        }

        const start = dateOrdinal(stay.startDate);
        const end = dateOrdinal(stay.endDate || today);
        if (end < start) {
          return;
        }

        for (let ordinal = start; ordinal <= end; ordinal += 1) {
          areaDays.add(ordinal);
        }

        if (start <= todayOrdinal) {
          const country = canonicalPlaceName(stay.country);
          visitedCountries.set(normalizeCountryKey(country), country);
        }
      });
      const countryList = [...visitedCountries.values()].sort((a, b) => a.localeCompare(b));
      const countryFlags = countryList.map(countryFlag).filter(Boolean).join(" ");
      const countries = countryFlags ? ` (${countryFlags})` : "";
      return {
        areaName: area.name,
        emoji: area.emoji,
        members: area.memberNames,
        visitedCountries: countryList,
        label: `${area.emoji ? `${area.emoji} ` : ""}${area.name}${countries}`,
        days: areaDays.size
      };
    }).sort((a, b) => b.days - a.days || a.label.localeCompare(b.label));
  }

  function daysForStay(stay) {
    if (!stay.startDate) {
      return 0;
    }

    if (!stay.endDate && compareDates(stay.startDate, todayIso()) > 0) {
      return 0;
    }

    return daysBetweenInclusive(stay.startDate, stay.endDate || todayIso());
  }

  function daysBetweenInclusive(startDate, endDate) {
    const start = dateOrdinal(startDate);
    const end = dateOrdinal(endDate);
    return Math.max(0, end - start + 1);
  }

  function getStayStatus(stay) {
    const today = todayIso();
    if (compareDates(stay.startDate, today) > 0) {
      return "upcoming";
    }

    if (stay.endDate && compareDates(stay.endDate, today) < 0) {
      return "past";
    }

    return "current";
  }

  function isIsoDate(value) {
    if (!DATE_RE.test(value)) {
      return false;
    }

    const [, year, month, day] = value.match(DATE_RE);
    return buildIsoDate(Number(year), Number(month), Number(day)) === value;
  }

  function compareDates(a, b) {
    return dateOrdinal(a) - dateOrdinal(b);
  }

  function compareCountries(a, b) {
    return a.country.localeCompare(b.country);
  }

  function compareNewestDates(a, b) {
    return compareDates(b.startDate, a.startDate)
      || compareDates(effectiveStayEndDate(b), effectiveStayEndDate(a));
  }

  function effectiveStayEndDate(stay, today = todayIso()) {
    if (stay.endDate) {
      return stay.endDate;
    }

    return compareDates(stay.startDate, today) > 0 ? stay.startDate : today;
  }

  function addMonths(month, offset) {
    const [year, monthNumber] = month.split("-").map(Number);
    const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
    const nextYear = date.getUTCFullYear();
    const nextMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
    return `${nextYear}-${nextMonth}`;
  }

  function dateOrdinal(value) {
    const [, year, month, day] = value.match(DATE_RE);
    return Date.UTC(Number(year), Number(month) - 1, Number(day)) / MS_PER_DAY;
  }

  function isoFromOrdinal(ordinal) {
    const date = new Date(ordinal * MS_PER_DAY);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function todayIso() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function formatDate(value) {
    if (!value) {
      return "";
    }

    const [, year, month, day] = value.match(DATE_RE);
    return `${year}-${month}-${day}`;
  }

  function formatDateRange(record) {
    return `${formatDate(record.startDate)} to ${record.endDate ? formatDate(record.endDate) : "Ongoing"}`;
  }

  function formatMonthLabel(month) {
    const [year, monthNumber] = month.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, {
      month: "long",
      timeZone: "UTC",
      year: "numeric"
    }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);
  }

  function titleCase(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function recordKey(record) {
    return [
      record.country.toLowerCase(),
      record.startDate,
      record.endDate || "",
      (record.notes || "").toLowerCase()
    ].join("|");
  }

  function countryLabel(country) {
    const canonical = canonicalPlaceName(country);
    const flag = countryFlag(canonical);
    return flag ? `${flag} ${canonical}` : canonical;
  }

  function countryFlag(country) {
    const code = PLACE_CODES[normalizeCountryKey(country)];
    if (!code || code.length !== 2) {
      return "";
    }

    const base = 127397;
    return code
      .toUpperCase()
      .split("")
      .map((letter) => String.fromCodePoint(base + letter.charCodeAt(0)))
      .join("");
  }

  function normalizeCountryKey(country) {
    return normalizeText(country).toLowerCase();
  }

  function makeTravelArea(name, countries, emoji = "") {
    const memberNames = [...new Set(countries)];
    return {
      name,
      emoji,
      members: new Set(memberNames.map(normalizeCountryKey)),
      memberNames
    };
  }

  function canonicalPlaceName(country) {
    return PLACE_NAME_ALIASES[normalizeCountryKey(country)] || country;
  }

  function countryInitials(country) {
    return canonicalPlaceName(country)
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "??";
  }

  function setFormMessage(message) {
    els.formMessage.textContent = message;
  }

  function showToast(message) {
    window.clearTimeout(state.toastTimer);
    els.toast.textContent = message;
    els.toast.hidden = false;
    state.toastTimer = window.setTimeout(() => {
      els.toast.hidden = true;
    }, 4200);
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator) || !window.location.protocol.startsWith("http")) {
      return;
    }

    navigator.serviceWorker.register("service-worker.js").catch(() => {
      // The app still works without the service worker.
    });
  }
})();
