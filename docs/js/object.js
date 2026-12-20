// An adjustable iris, two-tone aluminium housing and a machined lens barrel.
// The aperture follows the same horizontal gesture as globe rotation.
function drawCamera(canvas, angle, size, color) {
  if (canvas.width !== 2 * size) canvas.width = canvas.height = size * 2;
  const ctx = canvas.getContext("2d");
  const tau = 2 * Math.PI;
  ctx.clearRect(0, 0, size * 2, size * 2);
  ctx.save();
  ctx.translate(size, size);
  ctx.scale(size / 1000, size / 1000);
  ctx.rotate(-.14);
  function gradient(x1, y1, x2, y2, colors) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  }
  function box(x, y, w, h, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function disk(x, y, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fill();
  }
  const metal = ["#808077", "#f1eee3", "#c8c7bd", "#9b9993", "#77736b", "#3a3936"];
  const dark = ["#161617", "#383739", "#101013", "#323134", "#0c0d0e"];
  const edge = gradient(-490, -220, 500, 310, metal);
  ctx.shadowColor = "#0c070755";
  ctx.shadowBlur = size * .07;
  ctx.shadowOffsetY = size * .08;
  box(-490, -275, 980, 590, 68, "#171719");
  ctx.shadowColor = "transparent";
  for (const [x, w] of [[-390, 114], [122, 118], [285, 118]]) {
    box(x, -313, w, 60, 13, gradient(x, 0, x + w, 0, dark));
    for (let j = 0; j < w; j += 6) box(x + j, -304, 2, 34, 1, "#ffffff40");
  }
  box(-490, -281, 980, 587, 66, edge);
  box(-483, -273, 965, 571, 58, gradient(-465, 0, 520, 0, metal));
  box(-490, -123, 980, 367, 18, gradient(-490, 20, 482, 5, dark));
  for (let j = -114; j < 240; j += 8) {
    for (let i = -480; i < 480; i += 8) box(i + (j % 3), j, 4, 3, 1, "#ffffff0d");
  }
  box(-476, -118, 204, 357, 28, gradient(-477, 0, -275, 0, dark));
  for (let i = -461; i < -281; i += 9) box(i, -102, 3, 320, 2, "#ffffff12");
  box(-430, -233, 157, 83, 19, "#1a1a1b");
  box(-424, -226, 144, 69, 14, gradient(-438, -213, -325, -177, ["#272022", "#737983", "#1a1d24", "#57403a"]));
  disk(376, -175, 24, color);
  disk(376, -175, 7, "#fff8");
  ctx.fillStyle = "#212021";
  ctx.font = '700 30px "DM Sans", Arial';
  ctx.fillText("01", -221, -182);
  for (const x of [-442, 444]) for (const y of [-210, 269]) {
    disk(x, y, 7, "#121212");
    box(x - 5, y, 11, 1, 0, "#bbb");
  }
  ctx.translate(53, 22);
  const chrome = gradient(-205, -210, 250, 260, metal);
  ctx.shadowColor = "#000b";
  ctx.shadowBlur = size * .036;
  ctx.shadowOffsetY = size * .025;
  disk(0, 0, 298, "#111113");
  ctx.shadowColor = "transparent";
  disk(0, 0, 294, chrome);
  disk(0, 0, 283, "#171719");
  disk(0, 0, 274, gradient(-237, -122, 252, 22, dark));
  for (let n = 0; n < 240; n++) {
    ctx.rotate(tau / 240);
    box(0, -274, 1.65, n % 12 ? 12 : 22, 0, n % 12 ? "#ffffff66" : "#fff");
  }
  disk(0, 0, 248, chrome);
  disk(0, 0, 244, "#08090b");
  disk(0, 0, 226, "#1f2024");
  for (let i = 222; i > 191; i -= 5) {
    disk(0, 0, i, "#404045");
    disk(0, 0, i - 2, "#121316");
  }
  disk(0, 0, 186, gradient(-125, -150, 117, 104, ["#403656", "#07121c", "#1e3947", "#100d13"]));
  const opening = 83 + 44 * Math.cos(angle);
  ctx.rotate(.25 * angle);
  for (let j = 0; j < 9; j++) {
    ctx.rotate(tau / 9);
    ctx.beginPath();
    ctx.moveTo(0, -opening);
    ctx.lineTo(143, -50);
    ctx.lineTo(65, -146);
    ctx.lineTo(-49, -134);
    ctx.closePath();
    ctx.fillStyle = gradient(-37, -156, 48, -61, ["#45515b", "#0c1017"]);
    ctx.fill();
  }
  disk(0, 0, opening, "#08090b");
  disk(0, 0, opening * .72, gradient(-66, -82, 53, 49, ["#814a45", "#183654", "#0a0b0f"]));
  ctx.rotate(-.25 * angle);
  disk(-48, -69, 29, "#f9fbff40");
  disk(-86, -105, 13, "#ffffff66");
  ctx.restore();
}
