/* Only include observed artifacts. Keep the same identifiers in draft settings,
   in the accessible station selector, and in the renderer. */
function gallerySettings(input) {
  return {
    title: typeof input?.title === "string" ? input.title.slice(0, 70) : "",
    light: ["Dusk", "Glacier", "Solstice"].includes(input?.light) ? input.light : "Dusk",
    duration: [7, 12, 20].includes(input?.duration) ? input.duration : 12,
    first: ["planet", "moon", "transit", "receiver", "terrain", "flight", "outpost"].includes(input?.first)
      ? input.first
      : "planet",
  };
}

function collection(book) {
  const [cover, transit, signal, landing] = book.chapters;
  const { moon, spectrum } = transit;
  const { flight, contact } = signal;
  const { outpost } = landing;
  const exhibits = [];
  function add(id, label, title, caption, facts, photo, list = []) {
    exhibits.push({ id, label, title, caption, facts, photo, list });
  }
  add("planet", "Planet", cover.title, cover.caption, cover.metrics, null, [
    "Planet and moon models are artistic reconstructions. Sizes and orbital speeds are illustrative.",
  ]);
  add(
    "transit",
    "Transit",
    transit.title,
    transit.caption,
    transit.metrics,
    transit.image,
    spectrum
      ? [
          "Atmospheric search · " +
            spectrum.target +
            " at " +
            (spectrum.confidence * 100).toFixed(1) +
            "% confidence",
          "Gases · " + (spectrum.gases.join(", ") || "none"),
        ]
      : [],
  );
  add(
    "receiver",
    "Radio",
    signal.title,
    signal.caption,
    signal.metrics,
    signal.image,
    [
      signal.message,
      contact && "Reply · " + contact.reply + " / Pads " + contact.notes.map((n) => n + 1).join(" · "),
      contact?.answer,
    ].filter(Boolean),
  );
  if (flight)
    add(
      "flight",
      "Flight",
      flight.destination,
      "The approach to " +
        flight.destination +
        " took " +
        flight.time.toFixed(1) +
        " seconds. " +
        (flight.track
          ? "The recorded route runs from launch to docking. Forward distance is compressed to show steering changes."
          : "The arc illustrates the passage between worlds."),
      [
        ["Beacons", flight.beacons + " / 3"],
        ["Fuel left", flight.fuel.toFixed(1) + "%"],
        ["Pilot", flight.assisted ? "Assisted" : "Manual"],
      ],
    );
  if (moon)
    add(
      "moon",
      "Moon",
      moon.name,
      "A companion to " + book.planet + ". The model begins at the phase measured during the observation.",
      [
        ["Orbit", moon.period.toFixed(3) + " d"],
        ["Phase", moon.phase.toFixed(3) + " cycles"],
        ["Radius", moon.radius.toFixed(4)],
        ["Confidence", (moon.confidence * 100).toFixed(1) + "%"],
        ["Window", moon.window.toFixed(2) + " h"],
      ],
    );
  if (outpost)
    add(
      "outpost",
      "Outpost",
      outpost.name,
      "A scale model of the " +
        outpost.modules.length +
        " installations positioned on the surface survey. Select a module to locate it on the table.",
      [
        ["Crew", outpost.crew],
        ["Net power", outpost.power.toFixed(1) + " kW"],
        ["Days", outpost.days],
        ["Status", outpost.stable ? "Stable" : "Unstable"],
      ],
    );
  add(
    "terrain",
    "Terrain",
    landing.title,
    landing.caption,
    landing.metrics,
    landing.image,
    [...landing.samples, ...landing.sites].map(
      (item) => item.name + " · " + (item.detail || item.note || "Survey location"),
    ),
  );
  return exhibits;
}
