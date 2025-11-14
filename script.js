document.addEventListener("DOMContentLoaded", async () => {
  const API_BASE = "http://localhost:5001/api"; // lokal
  const eventId = document.getElementById("eventId").value;
  const totalEl = document.getElementById("total");
  const errorMsg = document.getElementById("error-msg");

  let prices = {}, avail = {}, sleep = {}, discountPercent = 0;
  let selectedTicket = null, selectedSleep = false, selectedPayment = null;

  // --- Eventdaten laden ---
  try {
    const res = await fetch(`${API_BASE}/events/${eventId}`);
    const data = await res.json();

    prices = data.prices;
    avail = data.avail;
    sleep = data.sleep;
    discountPercent = data.discountPercent || 0;

    // Datum & Eventname korrekt anzeigen
    const eventDateEl = document.getElementById("event-date");
    if (data.date) eventDateEl.textContent = new Date(data.date).toLocaleDateString("de-DE");

    const eventTitleEl = document.getElementById("event-title");
    if (data.eventName) eventTitleEl.textContent = data.eventName; // ✅ korrekt

    // Preise & Verfügbarkeit anzeigen
    document.getElementById("p-couple").textContent = `${prices.couple.toFixed(2)} €`;
    document.getElementById("p-lady").textContent = `${prices.lady.toFixed(2)} €`;
    document.getElementById("p-gent").textContent = `${prices.gent.toFixed(2)} €`;

    // Restliche Tickets berechnen
    const remaining = {
      couple: avail.couple - (data.bookedCount?.couple || 0),
      lady: avail.lady - (data.bookedCount?.lady || 0),
      gent: avail.gent - (data.bookedCount?.gent || 0),
    };

    document.getElementById("c-couple").textContent = remaining.couple;
    document.getElementById("c-lady").textContent = remaining.lady;
    document.getElementById("c-gent").textContent = remaining.gent;

    document.getElementById("sleep-count").textContent = sleep.count;
    document.getElementById("sleep-price").textContent = `${sleep.price.toFixed(2)} €`;

    // Buttons deaktivieren, wenn ausverkauft
    if (remaining.couple <= 0) document.getElementById("btn-couple").disabled = true;
    if (remaining.lady <= 0) document.getElementById("btn-lady").disabled = true;
    if (remaining.gent <= 0) document.getElementById("btn-gent").disabled = true;

  } catch (err) {
    console.error(err);
    errorMsg.textContent = "Fehler beim Laden des Events!";
  }

  // --- Ticket Auswahl ---
  document.querySelectorAll(".ticket").forEach(t => {
    t.addEventListener("click", () => {
      selectedTicket = t.dataset.type;
      document.querySelectorAll(".ticket").forEach(tt => tt.classList.remove("selected"));
      t.classList.add("selected");
      updateTotal();
    });
  });

  // --- Schlafplatz ---
  document.getElementById("sleepBtn").addEventListener("click", () => {
    selectedSleep = !selectedSleep;
    document.getElementById("sleepBtn").classList.toggle("selected", selectedSleep);
    updateTotal();
  });

  // --- Zahlungsoptionen ---
  document.querySelectorAll(".pay-btn").forEach(p => {
    p.addEventListener("click", () => {
      selectedPayment = parseInt(p.dataset.percent, 10);
      document.querySelectorAll(".pay-btn").forEach(pp => pp.classList.remove("selected"));
      p.classList.add("selected");
      updateTotal();
    });
  });

  // --- Berechnung Gesamtpreis & ggf. Rabatt ---
  function updateTotal() {
    if (!selectedTicket) return;
    let total = Number(prices[selectedTicket]);
    if (selectedSleep) total += Number(sleep.price);
    if (selectedPayment === 100) total *= (1 - discountPercent / 100);
    totalEl.textContent = `${total.toFixed(2)} €`;
  }

  // --- Buchung & Stripe Checkout ---
  document.getElementById("bookBtn").addEventListener("click", async () => {
    errorMsg.textContent = "";

    const email = document.getElementById("email").value;
    const joy = document.getElementById("joy").value;

    if (!selectedTicket) return errorMsg.textContent = "Bitte wähle ein Ticket aus!";
    if (!selectedPayment) return errorMsg.textContent = "Bitte wähle eine Zahlungsoption!";
    if (!email || !joy) return errorMsg.textContent = "Bitte E-Mail und Joy-Club Benutzername angeben!";

    const total = parseFloat(totalEl.textContent.replace(" €", ""));

    const payload = {
      ticketType: selectedTicket,
      sleep: Boolean(selectedSleep),
      paymentPercent: Number(selectedPayment),
      email: email,
      joyClub: joy,
      total: Number(total),
      eventId
    };

    try {
      const res = await fetch(`${API_BASE}/stripe/create-checkout-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data.error) return errorMsg.textContent = data.error;

      // ⚠️ Weiterleitung zur Stripe-Zahlung
      window.location.href = data.stripeUrl;

    } catch (err) {
      console.error(err);
      errorMsg.textContent = "Fehler beim Starten der Zahlung!";
    }
  });
});
