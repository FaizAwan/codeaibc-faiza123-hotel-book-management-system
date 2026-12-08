/* ==========================================================
   CodeAIBC Hotel — Application logic (vanilla JS)
   Contains: data store (localStorage), availability,
   pricing, validation, payment (demo), shared layout,
   WhatsApp contact (demo), and page controllers.
   ========================================================== */
(function () {
  "use strict";

  /* ---------- Config ---------- */
  const STORAGE_KEY = "codeaibc_hotel_v1";
  const TAX_RATE = 0.10;
  const ACTIVE_STATUSES = ["Pending", "Confirmed", "Checked-in"]; // these block dates
  const ALL_STATUSES = ["Pending", "Confirmed", "Checked-in", "Checked-out", "Cancelled"];
  const ROOM_TYPES = ["Standard", "Deluxe", "Suite"];
  // Demo payment methods. Nothing is sent to a real provider.
  const PAYMENT_METHODS = {
    cash: { label: "Cash on Arrival", paymentStatus: "Pay on arrival" },
    jazzcash: { label: "JazzCash", paymentStatus: "Paid (demo)" },
    card: { label: "Debit / Credit Card", paymentStatus: "Paid (demo)" }
  };
  // Hotel name and contact number used in the WhatsApp links and messages.
  // DEMO ONLY: this is a demo number. Replace it with the hotel's real WhatsApp number before publishing.
  // Format: country code + number, digits only, no plus sign, no spaces.
  const HOTEL_NAME = "Azure Crest Hotel";
  const HOTEL_WHATSAPP = "923001234567";
  // Default pre-filled message for the contact button (demo).
  const WHATSAPP_CONTACT_TEXT = "Hello, I would like to ask about a room booking.";
  // Simulated email delivery delay on the confirmation page (demo only).
  const EMAIL_DEMO_DELAY_MS = 1200;

  /* ---------- Seed data ---------- */
  function seedData() {
    const today = new Date();
    const d = (offset) => {
      const x = new Date(today);
      x.setDate(x.getDate() + offset);
      return toISO(x);
    };
    return {
      rooms: [
        {
          id: "R101", name: "Classic Standard Room", type: "Standard", rate: 120, capacity: 2, size: 28,
          status: "active", image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1200&q=80",
          description: "A calm, light-filled room with a queen bed, rainfall shower and a sweeping city view. Ideal for solo travellers and couples.",
          amenities: ["Free Wi-Fi", "Air conditioning", "Smart TV", "Rainfall shower", "Coffee maker", "Safe"]
        },
        {
          id: "R201", name: "Deluxe King Room", type: "Deluxe", rate: 185, capacity: 2, size: 38,
          status: "active", image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
          description: "Spacious deluxe room with a king bed, a reading corner and marble bathroom with a deep soaking tub.",
          amenities: ["Free Wi-Fi", "King bed", "Soaking tub", "Mini bar", "Work desk", "Breakfast included"]
        },
        {
          id: "R202", name: "Deluxe Twin Room", type: "Deluxe", rate: 175, capacity: 2, size: 36,
          status: "active", image: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80",
          description: "Two plush twin beds, warm timber accents and a private balcony overlooking the gardens.",
          amenities: ["Free Wi-Fi", "Twin beds", "Balcony", "Mini bar", "Work desk", "Air conditioning"]
        },
        {
          id: "R301", name: "Premier Ocean Suite", type: "Suite", rate: 340, capacity: 4, size: 64,
          status: "active", image: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
          description: "Our signature suite with a separate lounge, panoramic ocean views, butler service and a private terrace.",
          amenities: ["Living room", "Butler service", "Ocean view", "Private terrace", "Nespresso", "Airport transfer"]
        },
        {
          id: "R302", name: "Royal Garden Suite", type: "Suite", rate: 420, capacity: 4, size: 78,
          status: "active", image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80",
          description: "Two bedrooms, a dining area and garden access. Perfect for families and celebrations.",
          amenities: ["Two bedrooms", "Dining area", "Garden access", "Jacuzzi", "Butler service", "Breakfast included"]
        }
      ],
      bookings: [
        { id: "HB-AB12CD", roomId: "R201", guestName: "Ayesha Khan", email: "ayesha@example.com", phone: "+92 300 1234567",
          checkIn: d(2), checkOut: d(5), guests: 2, nights: 3, rate: 185, subtotal: 555, tax: 55.5, total: 610.5,
          status: "Confirmed", paymentMethod: "jazzcash", paymentStatus: "Paid (demo)",
          requests: "Late check-in please", createdAt: new Date().toISOString() },
        { id: "HB-EF34GH", roomId: "R301", guestName: "Daniel Smith", email: "daniel@example.com", phone: "+1 415 5550199",
          checkIn: d(-1), checkOut: d(3), guests: 3, nights: 4, rate: 340, subtotal: 1360, tax: 136, total: 1496,
          status: "Checked-in", paymentMethod: "card", paymentStatus: "Paid (demo)",
          requests: "Extra pillows", createdAt: new Date().toISOString() },
        { id: "HB-IJ56KL", roomId: "R101", guestName: "Maria Lopez", email: "maria@example.com", phone: "+34 612 345678",
          checkIn: d(7), checkOut: d(9), guests: 1, nights: 2, rate: 120, subtotal: 240, tax: 24, total: 264,
          status: "Pending", paymentMethod: "cash", paymentStatus: "Pay on arrival",
          requests: "", createdAt: new Date().toISOString() },
        { id: "HB-MN78OP", roomId: "R302", guestName: "Hassan Ali", email: "hassan@example.com", phone: "+971 50 1234567",
          checkIn: d(-6), checkOut: d(-3), guests: 4, nights: 3, rate: 420, subtotal: 1260, tax: 126, total: 1386,
          status: "Checked-out", paymentMethod: "cash", paymentStatus: "Paid at hotel",
          requests: "Anniversary setup", createdAt: new Date().toISOString() }
      ]
    };
  }

  /* ---------- Store (localStorage) ---------- */
  const Store = {
    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          const seed = seedData();
          this.save(seed);
          return seed;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.rooms) || !Array.isArray(parsed.bookings)) throw new Error("bad data");
        return parsed;
      } catch (err) {
        console.warn("Store reset due to corrupt data:", err);
        const seed = seedData();
        this.save(seed);
        return seed;
      }
    },
    save(data) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
      catch (err) { console.error("Could not save data", err); }
    },
    reset() {
      const seed = seedData();
      this.save(seed);
      return seed;
    }
  };

  /* ---------- Date & money helpers ---------- */
  function toISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  }
  function parseISO(str) {
    const [y, m, d] = String(str).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  function todayISO() { return toISO(new Date()); }
  function addDaysISO(str, n) {
    const d = parseISO(str);
    d.setDate(d.getDate() + n);
    return toISO(d);
  }
  function nightsBetween(checkIn, checkOut) {
    const ms = parseISO(checkOut) - parseISO(checkIn);
    return Math.round(ms / 86400000);
  }
  function formatDate(str) {
    if (!str) return "—";
    return parseISO(str).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }
  function money(n) {
    return "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function escapeHTML(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  function generateRef(existing) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let ref;
    do {
      ref = "HB-";
      for (let i = 0; i < 6; i++) ref += chars[Math.floor(Math.random() * chars.length)];
    } while (existing.some((b) => b.id === ref));
    return ref;
  }
  function uid(prefix) {
    return prefix + Math.random().toString(36).slice(2, 7).toUpperCase();
  }

  /* ---------- Business logic ---------- */
  const Pricing = {
    calc(rate, nights) {
      const subtotal = Math.round(rate * nights * 100) / 100;
      const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
      return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 };
    }
  };

  function datesOverlap(aIn, aOut, bIn, bOut) {
    // Two stays overlap if they share at least one night.
    return aIn < bOut && bIn < aOut;
  }

  function isRoomAvailable(data, roomId, checkIn, checkOut, ignoreBookingId) {
    return !data.bookings.some((b) =>
      b.roomId === roomId &&
      b.id !== ignoreBookingId &&
      ACTIVE_STATUSES.includes(b.status) &&
      datesOverlap(checkIn, checkOut, b.checkIn, b.checkOut)
    );
  }

  function availableRooms(data, checkIn, checkOut, guests) {
    return data.rooms.filter((r) =>
      r.status === "active" &&
      (!guests || r.capacity >= guests) &&
      isRoomAvailable(data, r.id, checkIn, checkOut)
    );
  }

  function validateEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); }
  function validatePhone(v) {
    const s = v.trim();
    return /^\+?[0-9\s()-]{7,20}$/.test(s) && (s.replace(/\D/g, "").length >= 7);
  }

  /* ---------- Payment helpers (demo only) ---------- */
  // Luhn checksum, so the demo card field behaves like a real one.
  function luhnValid(digits) {
    let sum = 0, alt = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let n = Number(digits[i]);
      if (alt) { n *= 2; if (n > 9) n -= 9; }
      sum += n;
      alt = !alt;
    }
    return sum % 10 === 0;
  }
  function validateCardNumber(v) {
    const digits = v.replace(/\s/g, "");
    if (!/^\d{13,19}$/.test(digits)) return "Enter a card number of 13 to 19 digits.";
    if (!luhnValid(digits)) return "This card number does not look valid. Check and try again.";
    return "";
  }
  function validateExpiry(v) {
    const m = /^(\d{2})\/(\d{2})$/.exec(v.trim());
    if (!m) return "Use the format MM/YY.";
    const month = Number(m[1]), year = 2000 + Number(m[2]);
    if (month < 1 || month > 12) return "Month must be between 01 and 12.";
    const now = new Date();
    const lastDay = new Date(year, month, 0); // last day of the expiry month
    if (lastDay < new Date(now.getFullYear(), now.getMonth(), 1)) return "This card has expired.";
    return "";
  }
  function validateCVV(v) {
    return /^\d{3,4}$/.test(v.trim()) ? "" : "CVV must be 3 or 4 digits.";
  }
  function formatCardNumber(raw) {
    return raw.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
  }
  function formatExpiry(raw) {
    const d = raw.replace(/\D/g, "").slice(0, 4);
    return d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
  }

  /* ---------- WhatsApp (demo) helpers ---------- */
  // Returns only the digits of the configured hotel number, or "" if it is invalid.
  function hotelWhatsAppDigits() {
    const digits = String(HOTEL_WHATSAPP || "").replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15 ? digits : "";
  }
  // Click-to-chat URL with a URL-encoded pre-filled message.
  function hotelWhatsAppContactUrl(text) {
    const digits = hotelWhatsAppDigits();
    if (!digits) return null;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text || WHATSAPP_CONTACT_TEXT)}`;
  }

  /* ---------- Shared layout (header / footer) ---------- */
  const NAV = [
    { href: "index.html", label: "Home", key: "index" },
    { href: "rooms.html", label: "Rooms", key: "rooms" },
    { href: "contact.html", label: "Contact", key: "contact" }
  ];
  const ICONS = {
    menu: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    close: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="6" y1="18" x2="18" y2="6"/></svg>'
  };
  // WhatsApp glyph, reused by the header-free floating button and contact section.
  const WHATSAPP_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11 11 0 0 0 3.2 17L2 22l5.1-1.3A11 11 0 1 0 20.5 3.5zM12 20.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.2.1-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.8 11.8 0 0 0 4.5 4c2.1.9 2.5.7 3 .7a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>';

  function pageKey() {
    const file = (location.pathname.split("/").pop() || "index.html").replace(".html", "");
    return file === "" ? "index" : file;
  }

  function renderHeader() {
    const host = document.getElementById("site-header");
    if (!host) return;
    const current = pageKey();
    const links = NAV.map((n) => {
      const isCurrent = n.key === current || (current === "room" && n.key === "rooms") || (current === "book" && n.key === "rooms");
      return `<li><a href="${n.href}"${isCurrent ? ' aria-current="page"' : ""}>${n.label}</a></li>`;
    }).join("");
    const loginCurrent = current === "dashboard" ? ' aria-current="page"' : "";
    host.innerHTML = `
      <header class="site-header">
        <div class="container nav">
          <a class="brand" href="index.html" aria-label="Azure Crest Hotel — home">
            <span class="brand__mark" aria-hidden="true">A</span>Azure Crest
          </a>
          <button class="nav__toggle" type="button" aria-expanded="false" aria-controls="primary-nav" aria-label="Open menu">${ICONS.menu}</button>
          <nav aria-label="Primary">
            <ul class="nav__links" id="primary-nav">
              ${links}
              <li class="nav__login"><a class="btn btn--outline btn--sm" href="dashboard.html"${loginCurrent}>Login</a></li>
              <li class="nav__cta"><a class="btn btn--primary btn--sm" href="rooms.html">Book Now</a></li>
            </ul>
          </nav>
        </div>
      </header>`;
    const toggle = host.querySelector(".nav__toggle");
    const menu = host.querySelector("#primary-nav");
    const setOpen = (open) => {
      menu.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      toggle.innerHTML = open ? ICONS.close : ICONS.menu;
    };
    toggle.addEventListener("click", () => setOpen(!menu.classList.contains("is-open")));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.classList.contains("is-open")) { setOpen(false); toggle.focus(); }
    });
    menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
  }

  function renderFooter() {
    const host = document.getElementById("site-footer");
    if (!host) return;
    host.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <h3>Azure Crest Hotel</h3>
              <p>Refined rooms, attentive service and unforgettable views in the heart of the city.</p>
            </div>
            <div>
              <h3>Explore</h3>
              <ul>
                <li><a href="index.html">Home</a></li>
                <li><a href="rooms.html">Rooms &amp; Suites</a></li>
                <li><a href="contact.html">Contact</a></li>
              </ul>
            </div>
            <div>
              <h3>Guests</h3>
              <ul>
                <li><a href="confirmation.html">Find a booking</a></li>
                <li><a href="contact.html#policies">Policies</a></li>
              </ul>
            </div>
            <div>
              <h3>Reach us</h3>
              <ul>
                <li><a href="tel:+15550100">+1 (555) 010-0100</a></li>
                <li><a href="mailto:stay@azurecrest.example">stay@azurecrest.example</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>&copy; <span id="year"></span> Azure Crest Hotel. All rights reserved.</span>
            <span><a href="admin.html">Staff login</a></span>
          </div>
        </div>
      </footer>`;
    const y = host.querySelector("#year");
    if (y) y.textContent = new Date().getFullYear();
  }

  /* Floating WhatsApp (demo) button. Shown on public pages only.
     Hidden on admin and dashboard pages, and when the number is invalid. */
  const WHATSAPP_HIDDEN_PAGES = ["admin", "dashboard"];
  function renderFloatingWhatsApp() {
    const page = document.body.dataset.page || pageKey();
    if (WHATSAPP_HIDDEN_PAGES.includes(page)) return;
    const url = hotelWhatsAppContactUrl(WHATSAPP_CONTACT_TEXT);
    if (!url) return; // no valid number: do not show a broken link
    const link = document.createElement("a");
    link.className = "wa-float";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", "Chat with us on WhatsApp (demo number)");
    link.innerHTML = `${WHATSAPP_ICON}<span class="wa-float__label">WhatsApp</span><span class="badge badge--demo" aria-hidden="true">Demo</span>`;
    document.body.appendChild(link);
  }

  /* ---------- Small UI helpers ---------- */
  function toast(message, type) {
    let stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "toast-stack";
      stack.setAttribute("role", "status");
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    const el = document.createElement("div");
    el.className = "toast toast--" + (type || "success");
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }
  function setFieldError(input, message) {
    const err = document.getElementById(input.id + "-error");
    if (message) {
      input.setAttribute("aria-invalid", "true");
      if (err) err.textContent = message;
    } else {
      input.removeAttribute("aria-invalid");
      if (err) err.textContent = "";
    }
    return !message;
  }
  function getQuery(key) { return new URLSearchParams(location.search).get(key); }
  function roomImageAlt(room) { return `${room.name} — ${room.type} room at Azure Crest Hotel`; }
  function roomCard(room, opts = {}) {
    const href = `room.html?id=${encodeURIComponent(room.id)}`;
    const avail = opts.statusBadge || "";
    return `
      <article class="card">
        <a class="card__media" href="${href}" tabindex="-1" aria-hidden="true">
          <img src="${escapeHTML(room.image)}" alt="${escapeHTML(roomImageAlt(room))}" width="1200" height="900" loading="lazy" decoding="async">
          ${avail ? `<span class="card__tag">${avail}</span>` : ""}
        </a>
        <div class="card__body">
          <span class="eyebrow">${escapeHTML(room.type)}</span>
          <h3><a href="${href}" style="color:inherit;text-decoration:none">${escapeHTML(room.name)}</a></h3>
          <p>${escapeHTML(room.description)}</p>
          <div class="card__foot">
            <span class="price">${money(room.rate)} <small>/ night</small></span>
            <a class="btn btn--outline btn--sm" href="${href}">View &amp; book</a>
          </div>
        </div>
      </article>`;
  }
  function statusBadge(status) {
    const cls = "badge badge--" + status.toLowerCase().replace(/\s+/g, "-");
    return `<span class="${cls}">${escapeHTML(status)}</span>`;
  }
  function paymentBadge(status) {
    if (!status) return "";
    const cls = status.indexOf("Paid") === 0 ? "badge--paid" : "badge--pay-later";
    return `<span class="badge ${cls}">${escapeHTML(status)}</span>`;
  }

  /* ---------- Schema.org ---------- */
  function injectJSONLD(obj) {
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(obj);
    document.head.appendChild(s);
  }

  /* ---------- Page: Home ---------- */
  function initHome() {
    const data = Store.load();
    const form = document.getElementById("search-form");
    const checkIn = document.getElementById("search-checkin");
    const checkOut = document.getElementById("search-checkout");
    const guests = document.getElementById("search-guests");
    const min = todayISO();
    checkIn.min = min;
    checkIn.value = addDaysISO(min, 1);
    checkOut.min = addDaysISO(min, 2);
    checkOut.value = addDaysISO(min, 3);

    checkIn.addEventListener("change", () => {
      checkOut.min = addDaysISO(checkIn.value, 1);
      if (checkOut.value <= checkIn.value) checkOut.value = addDaysISO(checkIn.value, 1);
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!checkIn.value || !checkOut.value || checkOut.value <= checkIn.value) {
        setFieldError(checkOut, checkOut.value && checkOut.value <= checkIn.value ? "Check-out must be after check-in." : "");
        toast("Please choose valid dates.", "error");
        return;
      }
      const params = new URLSearchParams({ checkin: checkIn.value, checkout: checkOut.value, guests: guests.value });
      location.href = "rooms.html?" + params.toString();
    });

    const featured = document.getElementById("featured-rooms");
    featured.innerHTML = data.rooms.slice(0, 3).map((r) => roomCard(r)).join("");

    injectJSONLD({
      "@context": "https://schema.org",
      "@type": "Hotel",
      "name": "Azure Crest Hotel",
      "description": "Boutique city hotel offering standard rooms, deluxe rooms and premier suites with online booking.",
      "url": "https://example.com/",
      "telephone": "+1-555-010-0100",
      "email": "stay@azurecrest.example",
      "address": { "@type": "PostalAddress", "streetAddress": "12 Harbour Avenue", "addressLocality": "Metro City", "addressCountry": "US" },
      "starRating": { "@type": "Rating", "ratingValue": "5" },
      "aggregateRating": { "@type": "AggregateRating", "ratingValue": "4.8", "reviewCount": "312" },
      "amenityFeature": ["Free Wi-Fi", "Breakfast included", "Butler service", "Airport transfer"].map((a) => ({ "@type": "LocationFeatureSpecification", "name": a, "value": true }))
    });
  }

  /* ---------- Page: Rooms listing ---------- */
  function initRooms() {
    const data = Store.load();
    const grid = document.getElementById("rooms-grid");
    const count = document.getElementById("result-count");
    const typeChips = document.querySelectorAll("[data-type-chip]");
    const sortSel = document.getElementById("sort");
    const priceMax = document.getElementById("price-max");
    const priceOut = document.getElementById("price-max-out");
    const ciInput = document.getElementById("filter-checkin");
    const coInput = document.getElementById("filter-checkout");
    const guestsInput = document.getElementById("filter-guests");
    const availBtn = document.getElementById("filter-apply");
    const resetBtn = document.getElementById("filter-reset");
    const emptyBox = document.getElementById("rooms-empty");

    const maxRate = Math.max(...data.rooms.map((r) => r.rate));
    priceMax.max = maxRate;
    priceMax.value = maxRate;
    priceOut.textContent = money(maxRate);

    const min = todayISO();
    ciInput.min = min;
    const qIn = getQuery("checkin"), qOut = getQuery("checkout"), qG = getQuery("guests");
    ciInput.value = qIn || addDaysISO(min, 1);
    coInput.value = qOut || addDaysISO(min, 3);
    guestsInput.value = qG || "1";

    const state = { type: "All", maxPrice: maxRate, sort: "featured" };

    function render() {
      const hasDates = ciInput.value && coInput.value && coInput.value > ciInput.value;
      const g = parseInt(guestsInput.value, 10) || 1;
      let list = data.rooms.filter((r) => r.status === "active");
      if (state.type !== "All") list = list.filter((r) => r.type === state.type);
      list = list.filter((r) => r.rate <= state.maxPrice && r.capacity >= g);
      if (hasDates) list = list.filter((r) => isRoomAvailable(data, r.id, ciInput.value, coInput.value));

      if (state.sort === "price-asc") list.sort((a, b) => a.rate - b.rate);
      if (state.sort === "price-desc") list.sort((a, b) => b.rate - a.rate);

      const dateText = hasDates ? ` for ${formatDate(ciInput.value)} – ${formatDate(coInput.value)}` : "";
      count.textContent = `${list.length} room${list.length === 1 ? "" : "s"} found${dateText}`;

      if (!list.length) {
        grid.innerHTML = "";
        emptyBox.hidden = false;
        return;
      }
      emptyBox.hidden = true;
      grid.innerHTML = list.map((r) => {
        const badge = hasDates ? `<span class="badge badge--available">Available</span>` : "";
        return roomCard(r, { statusBadge: badge });
      }).join("");
    }

    typeChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        typeChips.forEach((c) => c.setAttribute("aria-pressed", "false"));
        chip.setAttribute("aria-pressed", "true");
        state.type = chip.dataset.typeChip;
        render();
      });
    });
    priceMax.addEventListener("input", () => {
      state.maxPrice = Number(priceMax.value);
      priceOut.textContent = money(state.maxPrice);
      render();
    });
    sortSel.addEventListener("change", () => { state.sort = sortSel.value; render(); });

    availBtn.addEventListener("click", () => {
      const okIn = ciInput.value && coInput.value && coInput.value > ciInput.value;
      setFieldError(coInput, okIn ? "" : "Check-out must be after check-in.");
      if (!okIn) { toast("Please choose valid dates.", "error"); return; }
      render();
    });
    resetBtn.addEventListener("click", () => {
      typeChips.forEach((c) => c.setAttribute("aria-pressed", c.dataset.typeChip === "All" ? "true" : "false"));
      state.type = "All";
      state.maxPrice = maxRate; priceMax.value = maxRate; priceOut.textContent = money(maxRate);
      state.sort = "featured"; sortSel.value = "featured";
      ciInput.value = addDaysISO(min, 1); coInput.value = addDaysISO(min, 3); guestsInput.value = "1";
      render();
    });

    render();
  }

  /* ---------- Page: Room details ---------- */
  function initRoom() {
    const data = Store.load();
    const id = getQuery("id");
    const room = data.rooms.find((r) => r.id === id && r.status === "active");
    const root = document.getElementById("room-root");
    if (!room) {
      root.innerHTML = `<div class="state-box"><h3>Room not found</h3><p>This room may have been removed.</p><a class="btn btn--dark" href="rooms.html">Back to all rooms</a></div>`;
      return;
    }
    document.title = `${room.name} | Azure Crest Hotel`;
    setMeta("description", `${room.name}: ${room.description.slice(0, 150)}`);
    setMeta("og:title", room.name, "property");
    setMeta("og:image", room.image, "property");
    setCanonical(`room.html?id=${room.id}`);
    document.getElementById("crumb-current").textContent = room.name;
    document.getElementById("room-title").textContent = room.name;
    document.getElementById("room-type").textContent = room.type;
    document.getElementById("room-desc").textContent = room.description;
    document.getElementById("room-rate").textContent = money(room.rate);
    document.getElementById("room-capacity").textContent = room.capacity + " guests";
    document.getElementById("room-size").textContent = room.size + " m²";
    document.getElementById("room-amenities").innerHTML = room.amenities.map((a) =>
      `<li><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>${escapeHTML(a)}</li>`
    ).join("");
    const main = document.getElementById("room-main-img");
    main.src = room.image; main.alt = roomImageAlt(room);
    document.querySelectorAll("[data-gallery-extra]").forEach((img, i) => {
      img.alt = `${room.name} view ${i + 2}`;
    });

    const ci = document.getElementById("widget-checkin");
    const co = document.getElementById("widget-checkout");
    const gs = document.getElementById("widget-guests");
    const min = todayISO();
    ci.min = min;
    ci.value = getQuery("checkin") || addDaysISO(min, 1);
    co.value = getQuery("checkout") || addDaysISO(min, 3);
    gs.max = room.capacity;
    gs.value = Math.min(parseInt(getQuery("guests") || "2", 10), room.capacity);
    ci.addEventListener("change", () => { co.min = addDaysISO(ci.value, 1); if (co.value <= ci.value) co.value = addDaysISO(ci.value, 1); updateWidget(); });
    co.addEventListener("change", updateWidget);
    gs.addEventListener("change", updateWidget);

    const note = document.getElementById("widget-note");
    const bookLink = document.getElementById("widget-book");

    function updateWidget() {
      const nights = nightsBetween(ci.value, co.value);
      if (nights < 1) {
        note.textContent = "Check-out must be after check-in.";
        note.className = "form-alert form-alert--error";
        bookLink.setAttribute("aria-disabled", "true");
        bookLink.removeAttribute("href");
        return;
      }
      const available = isRoomAvailable(Store.load(), room.id, ci.value, co.value);
      const p = Pricing.calc(room.rate, nights);
      document.getElementById("widget-nights").textContent = `${nights} night${nights > 1 ? "s" : ""}`;
      document.getElementById("widget-subtotal").textContent = money(p.subtotal);
      document.getElementById("widget-tax").textContent = money(p.tax);
      document.getElementById("widget-total").textContent = money(p.total);
      if (available) {
        note.textContent = "Great news — this room is available for your dates.";
        note.className = "form-alert form-alert--success";
        bookLink.removeAttribute("aria-disabled");
        bookLink.href = `book.html?room=${encodeURIComponent(room.id)}&checkin=${ci.value}&checkout=${co.value}&guests=${gs.value}`;
      } else {
        note.textContent = "Sorry, this room is booked for these dates. Please try other dates.";
        note.className = "form-alert form-alert--error";
        bookLink.setAttribute("aria-disabled", "true");
        bookLink.removeAttribute("href");
      }
    }
    updateWidget();

    // Related rooms
    const related = data.rooms.filter((r) => r.id !== room.id && r.status === "active").slice(0, 3);
    document.getElementById("related-rooms").innerHTML = related.map((r) => roomCard(r)).join("");

    injectJSONLD({
      "@context": "https://schema.org",
      "@type": "HotelRoom",
      "name": room.name,
      "description": room.description,
      "image": room.image,
      "bed": room.type === "Standard" ? "1 queen bed" : "1 king bed",
      "occupancy": { "@type": "QuantitativeValue", "maxValue": room.capacity },
      "floorSize": { "@type": "QuantitativeValue", "value": room.size, "unitCode": "MTK" },
      "offers": { "@type": "Offer", "price": room.rate, "priceCurrency": "USD", "availability": "https://schema.org/InStock" }
    });
  }

  /* ---------- Page: Booking form ---------- */
  function initBook() {
    const data = Store.load();
    const roomId = getQuery("room");
    const room = data.rooms.find((r) => r.id === roomId && r.status === "active");
    const form = document.getElementById("book-form");
    const summaryBox = document.getElementById("book-summary");
    if (!room) {
      document.getElementById("book-root").innerHTML = `<div class="state-box"><h3>Choose a room first</h3><p>Pick a room and dates to start your booking.</p><a class="btn btn--dark" href="rooms.html">Browse rooms</a></div>`;
      return;
    }
    document.getElementById("book-room-name").textContent = room.name;
    document.getElementById("book-room-type").textContent = room.type;

    const ci = document.getElementById("book-checkin");
    const co = document.getElementById("book-checkout");
    const gs = document.getElementById("book-guests");
    const min = todayISO();
    ci.min = min;
    ci.value = getQuery("checkin") || addDaysISO(min, 1);
    co.value = getQuery("checkout") || addDaysISO(min, 3);

    // Guests drop-down: build options from the room's capacity (1..capacity).
    // Pre-filled values from the URL are clamped to the valid range.
    function fillGuests(selected) {
      const max = Math.max(1, Number(room.capacity) || 1);
      let value = parseInt(selected, 10);
      if (!Number.isFinite(value) || value < 1) value = 1;
      if (value > max) value = max;
      gs.innerHTML = "";
      for (let n = 1; n <= max; n++) {
        const opt = document.createElement("option");
        opt.value = String(n);
        opt.textContent = n === 1 ? "1 guest" : `${n} guests`;
        if (n === value) opt.selected = true;
        gs.appendChild(opt);
      }
      gs.disabled = max === 1; // a single-capacity room has nothing to choose
    }
    fillGuests(getQuery("guests") || "2");
    co.min = addDaysISO(ci.value, 1);

    function selectedPayment() {
      const checked = form.querySelector('input[name="payment"]:checked');
      return checked ? checked.value : "cash";
    }

    function renderSummary() {
      const nights = nightsBetween(ci.value, co.value);
      if (nights < 1) {
        summaryBox.innerHTML = `<p class="muted">Select valid dates to see the price.</p>`;
        return null;
      }
      const p = Pricing.calc(room.rate, nights);
      const method = PAYMENT_METHODS[selectedPayment()];
      summaryBox.innerHTML = `
        <div class="summary__row"><span>${money(room.rate)} × ${nights} night${nights > 1 ? "s" : ""}</span><span>${money(p.subtotal)}</span></div>
        <div class="summary__row"><span>Taxes (${TAX_RATE * 100}%)</span><span>${money(p.tax)}</span></div>
        <div class="summary__row summary__row--total"><span>Total</span><span>${money(p.total)}</span></div>
        <p class="summary__note">${formatDate(ci.value)} → ${formatDate(co.value)} · ${gs.value} guest(s) · ${escapeHTML(method.label)}</p>`;
      return { nights, ...p };
    }

    ci.addEventListener("change", () => { co.min = addDaysISO(ci.value, 1); if (co.value <= ci.value) co.value = addDaysISO(ci.value, 1); renderSummary(); });
    co.addEventListener("change", renderSummary);
    gs.addEventListener("change", renderSummary);

    /* ----- Payment step ----- */
    const cardBox = document.getElementById("card-fields");
    const cardNumber = document.getElementById("card-number");
    const cardExpiry = document.getElementById("card-expiry");
    const cardCvv = document.getElementById("card-cvv");

    function syncCardFields() {
      const isCard = selectedPayment() === "card";
      cardBox.hidden = !isCard;
      [cardNumber, cardExpiry, cardCvv].forEach((el) => { el.disabled = !isCard; });
      if (!isCard) {
        [cardNumber, cardExpiry, cardCvv].forEach((el) => setFieldError(el, ""));
      }
      document.getElementById("payment-error").textContent = "";
      renderSummary();
    }
    form.querySelectorAll('input[name="payment"]').forEach((r) => r.addEventListener("change", syncCardFields));
    syncCardFields();

    // Friendly input formatting for the demo card fields
    cardNumber.addEventListener("input", () => {
      const pos = cardNumber.selectionStart;
      cardNumber.value = formatCardNumber(cardNumber.value);
      if (pos !== null) cardNumber.setSelectionRange(cardNumber.value.length, cardNumber.value.length);
    });
    cardExpiry.addEventListener("input", () => { cardExpiry.value = formatExpiry(cardExpiry.value); });
    cardCvv.addEventListener("input", () => { cardCvv.value = cardCvv.value.replace(/\D/g, "").slice(0, 4); });

    renderSummary();

    const fields = {
      name: { el: document.getElementById("guest-name"), check: (v) => v.trim().length >= 2 ? "" : "Please enter your full name (at least 2 characters)." },
      email: { el: document.getElementById("guest-email"), check: (v) => !v.trim() ? "Email is required." : (validateEmail(v) ? "" : "Please enter a valid email address.") },
      phone: { el: document.getElementById("guest-phone"), check: (v) => !v.trim() ? "Phone number is required." : (validatePhone(v) ? "" : "Please enter a valid phone number (7–20 digits).") }
    };
    Object.values(fields).forEach(({ el, check }) => {
      el.addEventListener("blur", () => setFieldError(el, check(el.value)));
      el.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") setFieldError(el, check(el.value)); });
    });

    const cardChecks = {
      "card-number": { el: cardNumber, check: validateCardNumber },
      "card-expiry": { el: cardExpiry, check: validateExpiry },
      "card-cvv": { el: cardCvv, check: validateCVV }
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const alertBox = document.getElementById("book-alert");
      alertBox.hidden = true;
      let ok = true;
      let firstBad = null;
      Object.values(fields).forEach(({ el, check }) => {
        const valid = setFieldError(el, check(el.value));
        if (!valid && !firstBad) firstBad = el;
        ok = ok && valid;
      });

      // Dates
      const dateErr = (co.value <= ci.value) ? "Check-out must be after check-in." : "";
      setFieldError(co, dateErr);
      if (dateErr) { ok = false; firstBad = firstBad || co; }

      // Guests: must be a whole number between 1 and the room's capacity
      const guestCount = parseInt(gs.value, 10);
      if (!Number.isFinite(guestCount) || guestCount < 1 || guestCount > room.capacity) {
        alertBox.className = "form-alert form-alert--error";
        alertBox.textContent = `Please choose between 1 and ${room.capacity} guest(s) for this room.`;
        alertBox.hidden = false;
        ok = false; firstBad = firstBad || gs;
      }

      // Payment method
      const method = selectedPayment();
      const paymentErr = PAYMENT_METHODS[method] ? "" : "Please choose a payment method.";
      document.getElementById("payment-error").textContent = paymentErr;
      if (paymentErr) { ok = false; firstBad = firstBad || form.querySelector('input[name="payment"]'); }

      // Card details (only when Card is chosen)
      if (method === "card") {
        Object.values(cardChecks).forEach(({ el, check }) => {
          const msg = check(el.value);
          const valid = setFieldError(el, msg);
          if (!valid) { ok = false; firstBad = firstBad || el; }
        });
      }

      // Consent
      const terms = document.getElementById("guest-terms");
      const termsErr = terms.checked ? "" : "Please accept the booking policy.";
      document.getElementById("terms-error").textContent = termsErr;
      if (termsErr) { ok = false; firstBad = firstBad || terms; }

      if (!ok) {
        if (!alertBox.hidden && alertBox.textContent.indexOf("guest") !== -1) {
          firstBad && firstBad.focus();
          return;
        }
        alertBox.className = "form-alert form-alert--error";
        alertBox.textContent = "Please fix the highlighted fields.";
        alertBox.hidden = false;
        firstBad && firstBad.focus();
        return;
      }

      // Fresh availability check before saving (prevents race/double booking)
      const latest = Store.load();
      if (!isRoomAvailable(latest, room.id, ci.value, co.value)) {
        alertBox.className = "form-alert form-alert--error";
        alertBox.textContent = "Sorry, this room was just booked for those dates. Please choose different dates.";
        alertBox.hidden = false;
        return;
      }

      const btn = document.getElementById("book-submit");
      btn.classList.add("is-loading");
      btn.disabled = true;

      setTimeout(() => { // simulate processing
        const nights = nightsBetween(ci.value, co.value);
        const p = Pricing.calc(room.rate, nights);
        const booking = {
          id: generateRef(latest.bookings),
          roomId: room.id,
          guestName: document.getElementById("guest-name").value.trim(),
          email: document.getElementById("guest-email").value.trim(),
          phone: document.getElementById("guest-phone").value.trim(),
          checkIn: ci.value,
          checkOut: co.value,
          guests: guestCount,
          nights: nights,
          rate: room.rate,
          subtotal: p.subtotal,
          tax: p.tax,
          total: p.total,
          status: "Pending",
          paymentMethod: method,
          paymentStatus: PAYMENT_METHODS[method].paymentStatus, // demo: never a real charge
          requests: document.getElementById("guest-requests").value.trim(),
          createdAt: new Date().toISOString()
        };
        latest.bookings.push(booking);
        Store.save(latest);
        location.href = `confirmation.html?ref=${encodeURIComponent(booking.id)}`;
      }, 500);
    });
  }

  /* ---------- Page: Confirmation ---------- */
  /* Builds the WhatsApp message text from the booking. Lines whose value is
     missing are left out, so no "undefined" ever appears in the message. */
  function buildWhatsAppMessage(booking, room) {
    const method = PAYMENT_METHODS[booking.paymentMethod];
    const lines = [
      `Hello ${booking.guestName || "guest"}, your ${HOTEL_NAME} booking is confirmed.`,
      ""
    ];
    if (booking.id) lines.push(`Booking reference: ${booking.id}`);
    if (room || booking.roomId) lines.push(`Room: ${room ? room.name : booking.roomId}`);
    if (booking.checkIn) lines.push(`Check-in: ${formatDate(booking.checkIn)}`);
    if (booking.checkOut) lines.push(`Check-out: ${formatDate(booking.checkOut)}`);
    if (booking.nights || booking.guests) {
      const parts = [];
      if (booking.nights) parts.push(`Nights: ${booking.nights}`);
      if (booking.guests) parts.push(`Guests: ${booking.guests}`);
      lines.push(parts.join(" · "));
    }
    if (booking.total != null) lines.push(`Total (incl. tax): ${money(booking.total)}`);
    if (method) lines.push(`Payment: ${method.label}${booking.paymentStatus ? " (" + booking.paymentStatus + ")" : ""}`);
    lines.push("", "Demo confirmation. No real payment or message was sent by the hotel.");
    return lines.join("\n");
  }

  /* Returns a wa.me URL. Uses the guest's phone when it is valid, otherwise the hotel number.
     Digits only, as wa.me requires. Returns null when no usable number exists. */
  function whatsAppLink(phone, message) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (digits.length < 7) digits = hotelWhatsAppDigits();
    if (digits.length < 7) return null;
    return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  }

  /* Demo-only email notice: a short loading state, then success. Always succeeds. */
  function runEmailDemo(statusEl, email) {
    const who = email ? ` to ${escapeHTML(email)}` : "";
    statusEl.className = "notify__status notify__status--loading";
    statusEl.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Sending confirmation email…</span>`;
    setTimeout(() => {
      statusEl.className = "notify__status notify__status--success";
      statusEl.innerHTML = `
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
        <span>Confirmation email sent${who}.</span>
        <span class="badge badge--demo">Demo</span>`;
    }, EMAIL_DEMO_DELAY_MS);
  }

  function initConfirmation() {
    const root = document.getElementById("confirm-root");
    const ref = getQuery("ref");
    const data = Store.load();
    const booking = ref ? data.bookings.find((b) => b.id === ref) : null;
    if (!booking) {
      root.innerHTML = `
        <div class="state-box">
          <h3>Booking not found</h3>
          <p>Please check your reference ID, or make a new booking.</p>
          <a class="btn btn--dark" href="rooms.html">Browse rooms</a>
        </div>`;
      return;
    }
    const room = data.rooms.find((r) => r.id === booking.roomId);
    const method = PAYMENT_METHODS[booking.paymentMethod];
    const paidNow = booking.paymentStatus && booking.paymentStatus.indexOf("Paid") === 0;
    const headline = paidNow ? "Payment Successful" : "Booking Confirmed";
    const waMessage = buildWhatsAppMessage(booking, room);
    const waUrl = whatsAppLink(booking.phone, waMessage);
    const usingHotelNumber = !String(booking.phone || "").replace(/\D/g, "").length >= 7;
    document.title = `Booking ${booking.id} confirmed | Azure Crest Hotel`;
    setMeta("robots", "noindex,nofollow");
    root.innerHTML = `
      <div class="confirm">
        <div class="confirm__icon" aria-hidden="true">
          <svg class="icon" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <h1>${headline}</h1>
        <p class="lead">Thank you, ${escapeHTML((booking.guestName || "guest").split(" ")[0])}. Your booking details are below.</p>
        <p class="muted">Booking reference</p>
        <div class="ref-box" aria-label="Booking reference ${escapeHTML(booking.id)}">${escapeHTML(booking.id)}</div>
        <div class="panel" style="text-align:left">
          <ul class="spec-list">
            <li><span>Room</span><span>${escapeHTML(room ? room.name : booking.roomId)}</span></li>
            <li><span>Check-in</span><span>${formatDate(booking.checkIn)}</span></li>
            <li><span>Check-out</span><span>${formatDate(booking.checkOut)}</span></li>
            <li><span>Nights &amp; guests</span><span>${booking.nights} night(s) · ${booking.guests} guest(s)</span></li>
            <li><span>Booking status</span><span>${statusBadge(booking.status)}</span></li>
            <li><span>Payment method</span><span>${escapeHTML(method ? method.label : "—")}</span></li>
            <li><span>Payment status</span><span>${paymentBadge(booking.paymentStatus)}</span></li>
            <li><span>Total (incl. tax)</span><span><strong>${money(booking.total)}</strong></span></li>
          </ul>
          ${paidNow ? '<p class="summary__note" style="margin-top:var(--space-4)">Demo payment only. No money was charged.</p>' : '<p class="summary__note" style="margin-top:var(--space-4)">Please pay at the front desk when you arrive.</p>'}

          <div class="notify" aria-labelledby="notify-title">
            <h2 id="notify-title" class="notify__title">Next steps</h2>
            <p class="notify__status" id="email-status" role="status" aria-live="polite"></p>
            <div class="notify__actions">
              ${waUrl
                ? `<a class="btn btn--whatsapp btn--block-sm" id="wa-btn" href="${escapeHTML(waUrl)}" target="_blank" rel="noopener noreferrer">
                     ${WHATSAPP_ICON}
                     Send confirmation on WhatsApp <span class="badge badge--demo">Demo</span>
                   </a>`
                : `<button class="btn btn--whatsapp" type="button" disabled>Send confirmation on WhatsApp <span class="badge badge--demo">Demo</span></button>`}
            </div>
            <p class="notify__hint">${waUrl
              ? (usingHotelNumber
                  ? "Demo only. No valid phone on this booking, so the message opens the hotel's demo WhatsApp number. Nothing is sent automatically."
                  : "Demo only. Opens WhatsApp with your booking details ready to send. Nothing is sent automatically.")
              : "WhatsApp is unavailable for this booking."}</p>
          </div>
        </div>
        <div class="confirm__actions no-print">
          <button class="btn btn--dark" type="button" id="print-btn">Print confirmation</button>
          <a class="btn btn--outline" href="dashboard.html">View in dashboard</a>
          <a class="btn btn--ghost" href="index.html">Back to home</a>
        </div>
      </div>`;

    document.getElementById("print-btn").addEventListener("click", () => window.print());

    // Email notice (demo): loading then success
    runEmailDemo(document.getElementById("email-status"), booking.email);

    // Prevent double-triggering the WhatsApp link
    const wa = document.getElementById("wa-btn");
    if (wa) {
      wa.addEventListener("click", (e) => {
        if (wa.dataset.sent === "1") { e.preventDefault(); return; }
        wa.dataset.sent = "1";
        wa.setAttribute("aria-disabled", "true");
        setTimeout(() => { wa.dataset.sent = "0"; wa.removeAttribute("aria-disabled"); }, 1500);
      });
    }
  }

  /* ---------- Page: Contact ---------- */
  /* Contact section: a WhatsApp (demo) call-to-action under the contact form. */
  function renderContactWhatsApp() {
    const host = document.getElementById("contact-whatsapp");
    if (!host) return;
    const url = hotelWhatsAppContactUrl(WHATSAPP_CONTACT_TEXT);
    if (!url) { host.hidden = true; return; }
    host.innerHTML = `
      <p class="muted" style="margin:0 0 var(--space-2)">Prefer a quick message?</p>
      <a class="btn btn--whatsapp btn--block" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">
        ${WHATSAPP_ICON}
        Chat with us on WhatsApp <span class="badge badge--demo">Demo</span>
      </a>
      <p class="notify__hint">Demo number. Opens WhatsApp in a new tab. Nothing is sent automatically.</p>`;
  }

  function initContact() {
    renderContactWhatsApp();
    const form = document.getElementById("contact-form");
    const fields = {
      name: { el: document.getElementById("c-name"), check: (v) => v.trim().length >= 2 ? "" : "Please enter your name." },
      email: { el: document.getElementById("c-email"), check: (v) => validateEmail(v) ? "" : "Please enter a valid email address." },
      message: { el: document.getElementById("c-message"), check: (v) => v.trim().length >= 10 ? "" : "Message should be at least 10 characters." }
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let ok = true, first = null;
      Object.values(fields).forEach(({ el, check }) => {
        const v = setFieldError(el, check(el.value));
        if (!v && !first) first = el;
        ok = ok && v;
      });
      const alertBox = document.getElementById("contact-alert");
      if (!ok) {
        alertBox.className = "form-alert form-alert--error";
        alertBox.textContent = "Please correct the highlighted fields.";
        alertBox.hidden = false;
        first && first.focus();
        return;
      }
      const btn = document.getElementById("contact-submit");
      btn.classList.add("is-loading"); btn.disabled = true;
      setTimeout(() => {
        form.reset();
        btn.classList.remove("is-loading"); btn.disabled = false;
        alertBox.className = "form-alert form-alert--success";
        alertBox.textContent = "Thank you — our team will reply within one business day.";
        alertBox.hidden = false;
      }, 400);
    });
  }

  /* ---------- Page: Admin ---------- */
  function initAdmin() {
    let data = Store.load();
    const save = () => Store.save(data);

    const stats = {
      total: document.getElementById("stat-total"),
      occ: document.getElementById("stat-occ"),
      occBar: document.getElementById("stat-occ-bar"),
      rev: document.getElementById("stat-rev"),
      pending: document.getElementById("stat-pending")
    };
    const tbody = document.getElementById("bookings-body");
    const search = document.getElementById("booking-search");
    const statusFilter = document.getElementById("booking-status-filter");
    const roomsBody = document.getElementById("rooms-body");

    // Sidebar (mobile)
    const sidebar = document.getElementById("admin-sidebar");
    const backdrop = document.getElementById("admin-backdrop");
    const menuBtn = document.getElementById("admin-menu-btn");
    const setSidebar = (open) => {
      sidebar.classList.toggle("is-open", open);
      backdrop.classList.toggle("is-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
    };
    menuBtn.addEventListener("click", () => setSidebar(!sidebar.classList.contains("is-open")));
    backdrop.addEventListener("click", () => setSidebar(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setSidebar(false); });

    // Stats
    function renderStats() {
      const today = todayISO();
      const activeRooms = data.rooms.filter((r) => r.status === "active").length || 1;
      const occupiedTonight = data.bookings.filter((b) =>
        ["Confirmed", "Checked-in"].includes(b.status) && b.checkIn <= today && b.checkOut > today
      ).length;
      const occPct = Math.min(100, Math.round((occupiedTonight / activeRooms) * 100));
      const revenue = data.bookings
        .filter((b) => b.status !== "Cancelled")
        .reduce((sum, b) => sum + b.total, 0);
      const pending = data.bookings.filter((b) => b.status === "Pending").length;

      stats.total.textContent = data.bookings.length;
      stats.occ.textContent = occPct + "%";
      stats.occBar.style.width = occPct + "%";
      stats.rev.textContent = money(revenue);
      stats.pending.textContent = pending;

      // Room type breakdown
      const breakdown = document.getElementById("type-breakdown");
      breakdown.innerHTML = ROOM_TYPES.map((t) => {
        const count = data.bookings.filter((b) => {
          const r = data.rooms.find((x) => x.id === b.roomId);
          return r && r.type === t && b.status !== "Cancelled";
        }).length;
        const max = Math.max(1, ...ROOM_TYPES.map((tt) => data.bookings.filter((b) => {
          const r = data.rooms.find((x) => x.id === b.roomId);
          return r && r.type === tt && b.status !== "Cancelled";
        }).length));
        return `<div class="bar-row"><span>${t}</span><div class="bar"><span style="width:${(count / max) * 100}%"></span></div><strong>${count}</strong></div>`;
      }).join("");
    }

    // Bookings
    function renderBookings() {
      const q = search.value.trim().toLowerCase();
      const sf = statusFilter.value;
      let list = [...data.bookings].sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1));
      if (sf !== "All") list = list.filter((b) => b.status === sf);
      if (q) list = list.filter((b) => (b.id + b.guestName + b.email).toLowerCase().includes(q));

      if (!list.length) {
        tbody.innerHTML = `<tr class="empty-row"><td colspan="7">No bookings match your filters.</td></tr>`;
        return;
      }
      tbody.innerHTML = list.map((b) => {
        const room = data.rooms.find((r) => r.id === b.roomId);
        const options = ALL_STATUSES.map((s) => `<option value="${s}"${s === b.status ? " selected" : ""}>${s}</option>`).join("");
        const cancelDisabled = b.status === "Cancelled" || b.status === "Checked-out";
        const pm = PAYMENT_METHODS[b.paymentMethod];
        return `
          <tr data-id="${escapeHTML(b.id)}">
            <td data-label="Reference"><strong>${escapeHTML(b.id)}</strong></td>
            <td data-label="Guest"><div>${escapeHTML(b.guestName)}</div><small class="muted">${escapeHTML(b.email)}</small></td>
            <td data-label="Room">${escapeHTML(room ? room.name : b.roomId)}</td>
            <td data-label="Dates">${formatDate(b.checkIn)} → ${formatDate(b.checkOut)}<br><small class="muted">${b.nights} night(s)</small></td>
            <td data-label="Total">${money(b.total)}<br><small class="muted">${escapeHTML(pm ? pm.label : "—")}</small></td>
            <td data-label="Status">
              <label class="visually-hidden" for="st-${escapeHTML(b.id)}">Status for ${escapeHTML(b.id)}</label>
              <select class="select" id="st-${escapeHTML(b.id)}" data-action="status">${options}</select>
            </td>
            <td data-label="Actions" class="row-actions-cell">
              <div class="row-actions">
                <button class="btn btn--ghost btn--sm" type="button" data-action="cancel" ${cancelDisabled ? "disabled" : ""}>Cancel</button>
              </div>
            </td>
          </tr>`;
      }).join("");
    }

    tbody.addEventListener("change", (e) => {
      const sel = e.target.closest('[data-action="status"]');
      if (!sel) return;
      const row = sel.closest("tr");
      const booking = data.bookings.find((b) => b.id === row.dataset.id);
      if (!booking) return;
      const newStatus = sel.value;
      if (ACTIVE_STATUSES.includes(newStatus) && booking.status === "Cancelled") {
        // Re-activating: make sure dates are still free
        if (!isRoomAvailable(data, booking.roomId, booking.checkIn, booking.checkOut, booking.id)) {
          toast("Cannot reactivate: room is now booked for these dates.", "error");
          sel.value = booking.status;
          return;
        }
      }
      booking.status = newStatus;
      save();
      toast(`Booking ${booking.id} set to ${newStatus}.`);
      renderAll();
    });

    tbody.addEventListener("click", (e) => {
      const btn = e.target.closest('[data-action="cancel"]');
      if (!btn) return;
      const row = btn.closest("tr");
      const booking = data.bookings.find((b) => b.id === row.dataset.id);
      confirmDialog({
        title: "Cancel booking?",
        message: `Cancel booking ${booking.id} for ${booking.guestName}? The room will be released.`,
        confirmText: "Yes, cancel booking",
        danger: true
      }).then((ok) => {
        if (!ok) return;
        booking.status = "Cancelled";
        save();
        toast(`Booking ${booking.id} cancelled.`);
        renderAll();
      });
    });

    search.addEventListener("input", renderBookings);
    statusFilter.addEventListener("change", renderBookings);

    // Rooms
    function renderRooms() {
      roomsBody.innerHTML = data.rooms.length ? data.rooms.map((r) => `
        <tr data-id="${escapeHTML(r.id)}">
          <td data-label="Room"><strong>${escapeHTML(r.name)}</strong><br><small class="muted">${escapeHTML(r.id)}</small></td>
          <td data-label="Type">${escapeHTML(r.type)}</td>
          <td data-label="Rate">${money(r.rate)} / night</td>
          <td data-label="Capacity">${r.capacity} guests</td>
          <td data-label="Status">${r.status === "active" ? '<span class="badge badge--available">Active</span>' : '<span class="badge badge--cancelled">Hidden</span>'}</td>
          <td data-label="Actions" class="row-actions-cell">
            <div class="row-actions">
              <button class="btn btn--outline btn--sm" type="button" data-action="edit-room">Edit</button>
              <button class="btn btn--danger btn--sm" type="button" data-action="delete-room">Delete</button>
            </div>
          </td>
        </tr>`).join("") : `<tr class="empty-row"><td colspan="6">No rooms yet. Click "Add room" to create one.</td></tr>`;
    }

    const roomModal = document.getElementById("room-modal");
    const roomForm = document.getElementById("room-form");
    let editingId = null;

    function openRoomModal(room) {
      editingId = room ? room.id : null;
      document.getElementById("room-modal-title").textContent = room ? "Edit room" : "Add room";
      roomForm.reset();
      roomForm.querySelectorAll(".field-error").forEach((el) => (el.textContent = ""));
      roomForm.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
      document.getElementById("r-name").value = room ? room.name : "";
      document.getElementById("r-type").value = room ? room.type : "Standard";
      document.getElementById("r-rate").value = room ? room.rate : "";
      document.getElementById("r-capacity").value = room ? room.capacity : 2;
      document.getElementById("r-size").value = room ? room.size : "";
      document.getElementById("r-image").value = room ? room.image : "";
      document.getElementById("r-desc").value = room ? room.description : "";
      document.getElementById("r-amenities").value = room ? room.amenities.join(", ") : "";
      document.getElementById("r-status").value = room ? room.status : "active";
      roomModal.classList.add("is-open");
      roomModal.setAttribute("aria-hidden", "false");
      document.getElementById("r-name").focus();
    }
    function closeRoomModal() {
      roomModal.classList.remove("is-open");
      roomModal.setAttribute("aria-hidden", "true");
      editingId = null;
    }

    document.getElementById("add-room-btn").addEventListener("click", () => openRoomModal(null));
    document.getElementById("room-modal-close").addEventListener("click", closeRoomModal);
    document.getElementById("room-modal-cancel").addEventListener("click", closeRoomModal);
    roomModal.addEventListener("click", (e) => { if (e.target === roomModal) closeRoomModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && roomModal.classList.contains("is-open")) closeRoomModal(); });

    roomsBody.addEventListener("click", (e) => {
      const row = e.target.closest("tr[data-id]");
      if (!row) return;
      const room = data.rooms.find((r) => r.id === row.dataset.id);
      if (!room) return;
      if (e.target.closest('[data-action="edit-room"]')) openRoomModal(room);
      if (e.target.closest('[data-action="delete-room"]')) {
        const activeCount = data.bookings.filter((b) => b.roomId === room.id && ACTIVE_STATUSES.includes(b.status)).length;
        confirmDialog({
          title: "Delete room?",
          message: activeCount
            ? `"${room.name}" has ${activeCount} active booking(s). Deleting it will not remove those bookings. Continue?`
            : `Permanently delete "${room.name}"? This cannot be undone.`,
          confirmText: "Delete room",
          danger: true
        }).then((ok) => {
          if (!ok) return;
          data.rooms = data.rooms.filter((r) => r.id !== room.id);
          save();
          toast(`Room "${room.name}" deleted.`);
          renderAll();
        });
      }
    });

    const roomFields = {
      name: (v) => v.trim().length >= 3 ? "" : "Name must be at least 3 characters.",
      rate: (v) => Number(v) > 0 ? "" : "Rate must be a positive number.",
      size: (v) => Number(v) > 0 ? "" : "Size must be a positive number.",
      image: (v) => /^https?:\/\/.+/i.test(v.trim()) ? "" : "Please enter a valid image URL (http/https)."
    };
    roomForm.addEventListener("submit", (e) => {
      e.preventDefault();
      let ok = true, first = null;
      Object.keys(roomFields).forEach((key) => {
        const el = document.getElementById("r-" + key);
        const msg = roomFields[key](el.value);
        const err = document.getElementById("r-" + key + "-error");
        err.textContent = msg;
        if (msg) { el.setAttribute("aria-invalid", "true"); ok = false; if (!first) first = el; }
        else el.removeAttribute("aria-invalid");
      });
      if (!ok) { first && first.focus(); return; }

      const payload = {
        name: document.getElementById("r-name").value.trim(),
        type: document.getElementById("r-type").value,
        rate: Number(document.getElementById("r-rate").value),
        capacity: Number(document.getElementById("r-capacity").value),
        size: Number(document.getElementById("r-size").value),
        image: document.getElementById("r-image").value.trim(),
        description: document.getElementById("r-desc").value.trim(),
        amenities: document.getElementById("r-amenities").value.split(",").map((s) => s.trim()).filter(Boolean),
        status: document.getElementById("r-status").value
      };
      if (editingId) {
        Object.assign(data.rooms.find((r) => r.id === editingId), payload);
        toast("Room updated.");
      } else {
        data.rooms.push({ id: uid("R"), ...payload });
        toast("Room added.");
      }
      save();
      closeRoomModal();
      renderAll();
    });

    // Reset demo data
    document.getElementById("reset-btn").addEventListener("click", () => {
      confirmDialog({
        title: "Reset demo data?",
        message: "This replaces all rooms and bookings with the demo seed data. Your current changes will be lost.",
        confirmText: "Reset data",
        danger: true
      }).then((ok) => {
        if (!ok) return;
        data = Store.reset();
        toast("Demo data restored.");
        renderAll();
      });
    });

    function renderAll() {
      renderStats();
      renderBookings();
      renderRooms();
    }
    renderAll();
  }

  /* ---------- Page: Booking dashboard (private) ---------- */
  /* Reached from the header Login button. Reads the same localStorage
     bookings as the rest of the site. No authentication is faked here. */
  function initDashboard() {
    const data = Store.load();
    const bookings = data.bookings;

    const totalEl = document.getElementById("dash-total");
    const tbody = document.getElementById("dash-body");
    const cardsHost = document.getElementById("dash-cards");
    const emptyBox = document.getElementById("dash-empty");
    const listWrap = document.getElementById("dash-list");
    const search = document.getElementById("dash-search");
    const roomSel = document.getElementById("dash-room");
    const countEl = document.getElementById("dash-count");

    // Room lookup so each booking shows a readable name
    const roomName = (id) => {
      const r = data.rooms.find((x) => x.id === id);
      return r ? r.name : (id || "—");
    };

    // Safe date helpers: return null for invalid input instead of throwing
    const validISO = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseISO(s));
    const dateCell = (s) => validISO(s)
      ? `<time datetime="${escapeHTML(s)}">${formatDate(s)}</time>`
      : "—";
    const nightsOf = (b) => (validISO(b.checkIn) && validISO(b.checkOut))
      ? Math.max(0, nightsBetween(b.checkIn, b.checkOut))
      : "—";
    const payCell = (b) => {
      const pm = PAYMENT_METHODS[b.paymentMethod];
      const label = pm ? pm.label : "—";
      return `${escapeHTML(label)}<br>${paymentBadge(b.paymentStatus)}`;
    };

    // Populate the room filter from actual rooms in data
    roomSel.innerHTML = `<option value="All">All rooms</option>` +
      data.rooms.map((r) => `<option value="${escapeHTML(r.id)}">${escapeHTML(r.name)}</option>`).join("");

    totalEl.textContent = bookings.length;

    function render() {
      const q = search.value.trim().toLowerCase();
      const rf = roomSel.value;

      // Sort by check-in ascending; invalid dates sink to the bottom
      let list = [...bookings].sort((a, b) => {
        const av = validISO(a.checkIn) ? a.checkIn : "9999-12-31";
        const bv = validISO(b.checkIn) ? b.checkIn : "9999-12-31";
        return av < bv ? -1 : av > bv ? 1 : 0;
      });
      if (rf !== "All") list = list.filter((b) => b.roomId === rf);
      if (q) list = list.filter((b) => ((b.id || "") + " " + roomName(b.roomId)).toLowerCase().includes(q));

      countEl.textContent = `Showing ${list.length} of ${bookings.length} booking${bookings.length === 1 ? "" : "s"}`;

      if (!bookings.length) {
        listWrap.hidden = true;
        emptyBox.hidden = false;
        return;
      }
      emptyBox.hidden = true;
      listWrap.hidden = false;

      if (!list.length) {
        tbody.innerHTML = `<tr class="empty-row"><td colspan="6">No bookings match this filter.</td></tr>`;
        cardsHost.innerHTML = `<p class="muted" style="text-align:center;padding:var(--space-4)">No bookings match this filter.</p>`;
        return;
      }

      tbody.innerHTML = list.map((b) => `
        <tr>
          <th scope="row"><strong>${escapeHTML(b.id || "—")}</strong></th>
          <td>${escapeHTML(roomName(b.roomId))}</td>
          <td>${dateCell(b.checkIn)}</td>
          <td>${dateCell(b.checkOut)}</td>
          <td>${nightsOf(b)}</td>
          <td>${payCell(b)}</td>
        </tr>`).join("");

      cardsHost.innerHTML = list.map((b) => `
        <article class="dash-card">
          <header class="dash-card__head">
            <strong>${escapeHTML(b.id || "—")}</strong>
            <span class="muted">${nightsOf(b)} night(s)</span>
          </header>
          <dl class="dash-card__grid">
            <div><dt>Room</dt><dd>${escapeHTML(roomName(b.roomId))}</dd></div>
            <div><dt>Check-in</dt><dd>${dateCell(b.checkIn)}</dd></div>
            <div><dt>Check-out</dt><dd>${dateCell(b.checkOut)}</dd></div>
            <div><dt>Payment</dt><dd>${payCell(b)}</dd></div>
          </dl>
        </article>`).join("");
    }

    search.addEventListener("input", render);
    roomSel.addEventListener("change", render);
    render();
  }

  /* ---------- Confirm dialog (reuses modal) ---------- */
  function confirmDialog({ title, message, confirmText, danger }) {
    return new Promise((resolve) => {
      const wrap = document.createElement("div");
      wrap.className = "modal-backdrop is-open";
      wrap.innerHTML = `
        <div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="cd-title" aria-describedby="cd-msg">
          <h2 id="cd-title">${escapeHTML(title)}</h2>
          <p id="cd-msg" class="muted">${escapeHTML(message)}</p>
          <div class="modal__actions">
            <button class="btn btn--outline" type="button" data-cd="no">Keep it</button>
            <button class="btn ${danger ? "btn--danger" : "btn--primary"}" type="button" data-cd="yes">${escapeHTML(confirmText || "Confirm")}</button>
          </div>
        </div>`;
      document.body.appendChild(wrap);
      const yes = wrap.querySelector('[data-cd="yes"]');
      const no = wrap.querySelector('[data-cd="no"]');
      const previouslyFocused = document.activeElement;
      const close = (val) => {
        document.removeEventListener("keydown", onKey);
        wrap.remove();
        previouslyFocused && previouslyFocused.focus && previouslyFocused.focus();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === "Escape") close(false);
        if (e.key === "Tab") { // trap focus
          const focusables = [no, yes];
          const idx = focusables.indexOf(document.activeElement);
          e.preventDefault();
          focusables[(idx + (e.shiftKey ? -1 : 1) + 2) % 2].focus();
        }
      };
      document.addEventListener("keydown", onKey);
      yes.addEventListener("click", () => close(true));
      no.addEventListener("click", () => close(false));
      wrap.addEventListener("click", (e) => { if (e.target === wrap) close(false); });
      yes.focus();
    });
  }

  /* ---------- Meta helpers ---------- */
  function setMeta(name, content, attr) {
    attr = attr || "name";
    let el = document.querySelector(`meta[${attr}="${name}"]`);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, name);
      document.head.appendChild(el);
    }
    el.setAttribute("content", content);
  }
  function setCanonical(path) {
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    // Keep canonical relative to the site root domain when possible
    link.href = "https://example.com/" + path;
  }

  /* ---------- Boot ---------- */
  function boot() {
    renderHeader();
    renderFooter();
    renderFloatingWhatsApp();
    const page = document.body.dataset.page;
    try {
      switch (page) {
        case "home": initHome(); break;
        case "rooms": initRooms(); break;
        case "room": initRoom(); break;
        case "book": initBook(); break;
        case "confirmation": initConfirmation(); break;
        case "contact": initContact(); break;
        case "admin": initAdmin(); break;
        case "dashboard": initDashboard(); break;
      }
    } catch (err) {
      console.error("Page init failed:", err);
      const root = document.querySelector("main") || document.body;
      const box = document.createElement("div");
      box.className = "state-box";
      box.innerHTML = "<h3>Something went wrong</h3><p>Please refresh the page. If the problem continues, clear this site's data and try again.</p>";
      root.prepend(box);
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();