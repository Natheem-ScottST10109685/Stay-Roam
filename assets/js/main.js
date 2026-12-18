(function () {
  const S = window.SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rand = n => (n == null ? "Contact us for a quote" : "R" + n.toLocaleString("en-ZA"));
  const wa = msg => `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(msg)}`;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- header, footer, WhatsApp button ---------- */
  const links = [["stays.html", "Stays"], ["vehicle-hire.html", "Vehicle hire"], ["airport-transfers.html", "Airport transfers"], ["book.html", "Book"], ["about.html", "About"], ["contact.html", "Contact"]];
  const here = location.pathname.split("/").pop() || "index.html";
  const nav = links.map(([h, l]) => `<li><a href="${h}"${here === h ? ' aria-current="page"' : ""}>${l}</a></li>`).join("");
  const header = $("#site-header");
  if (header) {
    header.className = "site-header";
    header.innerHTML = `<div class="wrap"><a class="brand" href="index.html">${esc(S.name)}</a>
      <button class="menu-btn" aria-expanded="false" aria-controls="nav" aria-label="Open menu">&#9776;</button>
      <ul class="nav" id="nav">${nav}</ul></div>`;
    const btn = $(".menu-btn", header), list = $("#nav", header);
    btn.addEventListener("click", () => {
      const open = list.classList.toggle("open");
      btn.setAttribute("aria-expanded", open);
    });
  }
  const footer = $("#site-footer");
  if (footer) {
    footer.className = "site-footer";
    const soc = Object.entries(S.social).filter(([, u]) => u).map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${n}</a></li>`).join("");
    footer.innerHTML = `<div class="wrap">
      <div><a class="brand" href="index.html">${esc(S.name)}</a><p class="small">Stays, chauffeured vehicle hire and airport transfers in ${esc(S.location)}.</p></div>
      <ul><li><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></li><li><a href="tel:${S.phone.replace(/\s/g, "")}">${esc(S.phone)}</a></li>${soc}</ul>
      <ul><li><a href="faq.html">FAQ</a></li><li><a href="privacy.html">Privacy policy</a></li><li><a href="terms.html">Terms and conditions</a></li></ul></div>`;
  }
  document.body.insertAdjacentHTML("beforeend", `<a class="wa" href="${wa("Hi, I would like to make an enquiry.")}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">&#9993;</a>`);

  /* ---------- prices, WhatsApp links, lists ---------- */
  $$("[data-price]").forEach(el => (el.textContent = rand(S.pricing[el.dataset.price])));
  $$("[data-wa]").forEach(el => (el.href = wa(el.dataset.wa)));
  $$("[data-vehicle]").forEach(el => (el.innerHTML = S.vehicle.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")));
  $$("[data-contact]").forEach(el => (el.innerHTML = `<li>Email: <a href="mailto:${esc(S.email)}">${esc(S.email)}</a></li><li>Phone: <a href="tel:${S.phone.replace(/\s/g, "")}">${esc(S.phone)}</a></li><li>Location: ${esc(S.location)}</li>`));
  $$("[data-properties]").forEach(el => (el.innerHTML = S.properties.map(p => `<article>
      ${p.image ? `<div class="photo card has-img"><img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}"${p.imagePos ? ` style="object-position:${esc(p.imagePos)}"` : ""} loading="lazy"></div>` : `<div class="photo card" role="img" aria-label="${esc(p.name)} photo">Photo placeholder: ${esc(p.name)}</div>`}
      <h3 style="margin-top:1.2rem">${esc(p.name)}</h3><p class="muted small" style="margin:0">${esc(p.area)}</p><p>${esc(p.summary)}</p>
      <div class="actions"><a class="btn btn-primary" href="property.html?p=${p.slug}">View this stay</a>
      <a class="btn btn-ghost" href="${esc(p.airbnb)}" target="_blank" rel="noopener">View on Airbnb</a></div></article>`).join("")));
  $$("[data-transfers]").forEach(el => (el.innerHTML = S.pricing.transfers.map(t => `<tr><td>${t.band}</td><td>${t.examples}</td><td>${t.price == null ? "Quote on request" : "From " + rand(t.price)}</td></tr>`).join("")));
  $$("[data-extras]").forEach(el => (el.innerHTML = S.pricing.extras.map(x => `<li>${x}</li>`).join("")));
  $$("[data-testimonials]").forEach(el => {
    if (!S.testimonials.length) return el.closest("section").remove();
    el.innerHTML = S.testimonials.map(t => `<figure class="panel" style="margin:0"><blockquote style="margin:0;font:500 1.5rem var(--display)">${esc(t.quote)}</blockquote><figcaption class="small muted">${esc(t.name)}, via ${esc(t.source)}</figcaption></figure>`).join("");
  });

  /* ---------- property detail page (property.html?p=slug) ---------- */
  if (document.body.dataset.page === "property") {
    const slug = new URLSearchParams(location.search).get("p");
    const p = S.properties.find(x => x.slug === slug) || S.properties[0];
    document.title = `${p.name} | ${S.name}`;
    $("#p-name").textContent = p.name;
    $("#p-area").textContent = p.area;
    $("#p-summary").textContent = p.summary;
    $("#p-airbnb").href = p.airbnb;
    $("#p-enquire").href = `contact.html?service=accommodation&property=${p.slug}`;
    $("#p-gallery").innerHTML = [1, 2, 3].map(i => i === 1 && p.image ? `<div class="photo has-img"><img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}"${p.imagePos ? ` style="object-position:${esc(p.imagePos)}"` : ""}></div>` : `<div class="photo" role="img" aria-label="Photo ${i}">Photo placeholder ${i}</div>`).join("");
  }

  /* ---------- enquiry form ---------- */
  const form = $("#enquiry");
  if (form) {
    const svc = form.elements.service, groups = $$("[data-group]", form), status = $("#form-status");
    const params = new URLSearchParams(location.search);
    form.elements.property.innerHTML = S.properties.map(p => `<option value="${p.slug}">${esc(p.name)}</option>`).join("");
    const pre = { stay: "accommodation", accommodation: "accommodation", vehicle: "vehicle", transfer: "transfer" }[params.get("service")];
    if (pre) svc.value = pre;
    if (params.get("property")) form.elements.property.value = params.get("property");
    const today = new Date().toISOString().slice(0, 10);
    $$('input[type="date"]', form).forEach(d => (d.min = today));
    const sync = () => groups.forEach(g => {
      const on = g.dataset.group === svc.value;
      g.hidden = !on;
      $$("input,select,textarea", g).forEach(el => (el.disabled = !on));
    });
    svc.addEventListener("change", sync);
    sync();

    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      if (form.elements.website.value) return; // spam trap
      const d = new Date();
      const ref = `ENQ-${d.toISOString().slice(0, 10).replace(/-/g, "")}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
      const lines = [...form.elements].filter(el => el.name && !el.disabled && el.value && el.type !== "checkbox" && el.type !== "submit" && el.name !== "website")
        .map(el => `${(el.labels[0] ? el.labels[0].textContent : el.name).trim()}: ${el.tagName === "SELECT" ? el.selectedOptions[0].text : el.value}`);
      const text = `Reference: ${ref}\n` + lines.join("\n");
      const waBtn = `<a class="btn btn-primary" href="${wa("Hi, I have just sent enquiry " + ref + ".\n" + text)}" target="_blank" rel="noopener">Send this on WhatsApp</a>`;
      status.hidden = false;
      status.innerHTML = "<p>Sending your enquiry&hellip;</p>";
      try {
        if (S.web3formsKey) {
          const r = await fetch("https://api.web3forms.com/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              access_key: S.web3formsKey,
              subject: `Website enquiry ${ref}`,
              from_name: S.name,
              name: form.elements.name.value,
              email: form.elements.email.value,
              phone: form.elements.phone.value,
              reference: ref,
              details: text
            })
          });
          const result = await r.json();
          if (!r.ok || result.success !== true) throw new Error("send failed");
        }
        status.innerHTML = `<h3>Enquiry received</h3><p>Your reference is <strong>${ref}</strong>. Availability is not confirmed until we reply.</p>
          <p>${S.web3formsKey ? "Want a faster reply? " : "Please send it to us on WhatsApp to complete your enquiry. "}</p><div class="actions">${waBtn}</div>
          <p class="note small">Bookings are confirmed only once payment has reached our account. Use ${ref} as your payment reference.</p>`;
        form.hidden = true;
        status.scrollIntoView({ behavior: "smooth" });
      } catch (err) {
        status.innerHTML = `<p class="error" role="alert">We could not send your enquiry. Please try again, or send it on WhatsApp instead.</p><div class="actions">${waBtn}</div>`;
      }
    });
  }
})();
