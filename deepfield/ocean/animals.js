// The cover is a hand-drawn interpretation of the singer. Actual discoveries
// appear unaltered on the specimen plate and in the coral garden.
const Shoal = (() => {
  function ray(g, p, t) {
    const { linear, halo, dot, path, ring, star } = Pen.brush(g);
    const rng = Pen.random(56232),
      beat = Math.sin(t * 1.45);
    g.save();
    g.rotate(-0.18 + 0.035 * Math.sin(t * 1.1));
    // Long tail and two thin trailing filaments.
    for (let j = 0; j < 4; j++) {
      const y = -26 * j + Math.cos(t * 2 + 0.6 * j) * 25;
      const h = 65 + j * 32 + Math.sin(t * 1.65 + 0.7 * j) * 26;
      path(
        "M-35 45 C-199 " +
          y +
          " -280 " +
          h +
          " -376 " +
          y +
          " S-546 20 -618 " +
          h +
          (j === 0 ? " C-488 20 -498 -88 -381 0 C-260 77 -130 -9 -35 -8 Z" : ""),
        j === 0 ? p[7] : null,
        j === 0 ? p[7] : p[4] + "cc",
        j === 0 ? 2 : 1.3,
      );
    }
    // Far wing sweeps up behind the animal.
    g.save();
    g.translate(-40, -32);
    g.transform(1, 0, beat * 0.045, 1 + 0.11 * beat, 0, 0);
    const wing = path(
      "M-103 75 C-180 -21 -254 -238 -420 -273 C-250 -311 -53 -163 63 -157 Q213 -140 295 36Z",
      linear(-240, -273, 0, 5, p[11], p[4], p[5], p[6], p[7]),
      p[4],
      3,
    );
    g.clip(wing);
    for (let j = 0; j < 64; j++) {
      g.translate(1.6, 2.8);
      path("M-441 -281 C-238 -310 -130 -131 -20 -112", null, p[j % 5 ? 8 : 4] + (j % 6 ? "55" : "99"), 1.8);
    }
    g.restore();
    const back =
      "M-170 8 C-68 -50 -56 -100 70 -103 C169 -104 235 -120 308 -77 C359 -46 353 17 293 50 C219 101 36 133 -49 80 Q-116 43 -170 42Z";
    g.save();
    const spine = path(back, linear(0, -112, 0, 113, p[4], p[5], p[6], p[7], p[8]), p[4], 3);
    g.clip(spine);
    halo(220, -122, 161, p[11] + "bd");
    for (let i = 0; i < 350; i++) {
      const x = rng(-160, 330),
        y = rng(-107, 18);
      dot(x, y, rng(0.5, 3.5), p[i % 5 ? 11 : 10] + (i % 3 ? "88" : "e3"));
    }
    for (let j = 0; j < 7; j++) {
      g.save();
      g.translate(j * 4, j * 5);
      path("M-152 14 Q42 -79 180 -51 Q276 -49 330 -74", null, p[4] + "93", 1.3);
      g.restore();
    }
    g.restore();
    // Ivory underside and gill slits.
    path(
      "M-27 77 C125 70 206 17 321 7 Q341 33 291 53 C204 109 87 126 -27 77Z",
      linear(100, 13, 149, 120, p[11], p[4], p[5]),
      p[4],
      1.6,
    );
    for (let i = 0; i < 5; i++) {
      g.save();
      g.translate(218 - i * 17, 48 + i * 6);
      path("M0 0 q-2 22 17 25 Q8 19 0 0", p[7]);
      g.restore();
    }
    // Cephalic lobes curl beside the mouth.
    path(
      "M214 -93 Q302 -104 359 -66 Q403 -31 441 -58 Q415 -1 344 -25 L306 -14Z",
      linear(360, -80, 360, -3, p[4], p[6], p[8]),
      p[4],
      3,
    );
    path(
      "M254 8 C353 -3 384 56 433 -12 Q420 65 345 57 Q253 37 203 57Z",
      linear(331, -12, 331, 62, p[4], p[6], p[7], p[11]),
      p[4],
      2,
    );
    halo(298, -18, 47, p[4] + "cc");
    dot(298, -18, 13, p[8]);
    ring(298, -18, 12, p[10], 3);
    dot(303, -21, 4, p[11]);
    // The near wing flexes about the shoulder. The two strokes on the margin
    // follow the same transform so the stippled pattern stays attached.
    g.save();
    g.translate(50, -16);
    g.transform(1, 0, beat * 0.088, 1 - 0.13 * beat, 0, 0);
    const fin = path(
      "M177 13 C115 61 27 267 -315 320 Q-198 248 -178 109 C-166 -12 -51 -36 49 -29 Q126 -25 177 13Z",
      linear(-160, 303, 57, -29, p[11], p[4], p[5], p[6], p[7], p[6]),
      p[4],
      2.8,
    );
    g.clip(fin);
    for (let j = 0; j < 22; j++) {
      g.save();
      g.translate(j * 18, -j * 4);
      path("M-315 320 Q-195 218 -175 93 Q-153 -22 -28 -32", null, p[j % 3 ? 5 : 4] + "8c", j % 3 ? 1.4 : 2.2);
      g.restore();
    }
    for (let i = 0; i < 575; i++) {
      const x = rng(-245, 166),
        y = rng(-25, 310);
      dot(x, y, rng(0.4, 4.4), p[i % 4 ? 11 : 10] + (i % 3 ? "aa" : "ef"));
    }
    for (let j = 0; j < 3; j++) {
      g.save();
      g.translate(0, -10 * j);
      path("M-303 318 C-1 259 136 54 171 15", null, p[11], 3 - j);
      g.restore();
    }
    g.restore();
    star(125, -75, 13, p[11]);
    star(-75, 97, 8, p[3]);
    g.restore();
  }
  function jelly(g, p, t, x, y, s) {
    const { linear, halo, dot, path } = Pen.brush(g);
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.rotate(0.2 * Math.cos(t));
    halo(0, 0, 190, p[9] + "5e");
    for (let i = -4; i <= 4; i++) {
      let d = "M" + i * 15 + " 8";
      for (let j = 1; j <= 9; j++)
        d += " L" + (i * 15 + Math.sin(t * 2 - j * 0.7 + i * 0.6) * j * 3) + " " + j * (32 - 3 * Math.abs(i));
      path(d, null, p[i % 2 ? 9 : 3] + "cc", i % 2 ? 5 : 2);
    }
    const w = 88 + Math.cos(t * 3) * 9;
    g.scale(w / 88, 88 / w);
    path(
      "M-91 16 C-88 -101 79 -106 91 16 Q72 45 42 25 Q0 60 -36 23 Q-65 47 -91 16Z",
      linear(0, -95, 0, 37, p[11], p[3], p[9] + "cc", p[9] + "55"),
      p[3],
      3,
    );
    for (let i = -2; i <= 2; i++) {
      path("M2 -76 Q" + i * 47 + " -63 " + i * 34 + " 28", null, p[11] + "b4", 3);
      dot(i * 28, 12 + Math.cos(i * 2) * 5, 6, p[11]);
    }
    g.restore();
  }
  function fish(g, x, y, size, color, t, mirror = false) {
    g.save();
    g.translate(x, y);
    g.scale(mirror ? -size : size, size);
    g.rotate(0.08 * Math.sin(t));
    const fin = -1.4 + 0.23 * Math.sin(t * 3);
    Pen.brush(g).path(
      "M1 0 Q.45 -.62 -.74 -.08 L" + fin + " -.44 L" + fin + " .44 L-.74 .08 Q.45 .62 1 0Z",
      color,
    );
    g.restore();
  }
  function specimen(g, p, t, id) {
    const { path, linear, ring, dot, halo } = Pen.brush(g);
    if (id === 5) {
      ray(g, p, t);
      return;
    }
    if (!id) {
      jelly(g, p, t, 0, -100, 1.9);
      return;
    }
    const ochre = linear(0, -150, 10, 130, p[11], p[10], p[9], p[7]);
    const blue = linear(0, -120, 0, 90, p[11], p[4], p[5], p[6], p[7]);
    const eye = (x, y) => {
      dot(x, y, 17, p[8]);
      ring(x, y, 18, p[3], 5);
      dot(x + 6, y - 5, 5, p[11]);
    };
    if (id === 1) {
      path("M-173 -29 Q-255 -44 -317 -139 Q-292 -4 -348 125 Q-257 118 -172 37", ochre, p[3], 4);
      path("M-188 -21 Q-178 -130 -74 -160 L66 -100", ochre, p[3], 4);
      path("M-240 0 Q18 -253 238 -12 Q108 214 -240 0Z", blue, p[4], 3);
      path("M-80 -18 Q-110 72 -194 89 Q-54 107 13 15", ochre, p[3], 3);
      for (let j = 0; j < 17; j++) dot(-189 + j * 17, 8 + Math.sin((Math.PI * j) / 19) * 55, 5, p[3]);
      eye(167, -21);
      path("M101 -98 Q196 -252 237 -122", null, p[4], 5);
      halo(237, -122, 94, p[3]);
      dot(237, -122, 15, p[11]);
    }
    if (id === 2 || id === 3) {
      for (let j = -4; j <= 4; j++) {
        const y = 32 + 25 * j;
        path(
          "M65 " +
            y +
            " Q200 " +
            (y * 2 + Math.sin(t + j) * 34) +
            " 242 " +
            y +
            " T356 " +
            (y + Math.sin(t * 2 + j) * 41),
          null,
          p[j % 2 ? 3 : 4],
          12 - Math.abs(j),
        );
      }
      if (id === 2) {
        path("M-290 0 Q-232 -165 -99 -101 L-84 91 Q-218 135 -290 0", ochre);
        path("M-290 0 Q116 -225 137 0 Q130 185 -290 0Z", blue, p[4], 4);
        for (let j = -5; j <= 5; j++) dot(j * 26, -16 + Math.sin(j * 0.21) * 18, 6, p[3]);
      } else {
        dot(-54, 0, 174, ochre);
        ring(-54, 0, 174, p[11], 4);
        const coil = new Path2D();
        for (let j = 0; j < 480; j++) {
          const a = j * 0.026,
            r = 7 + j * 0.34;
          coil.lineTo(-54 + r * Math.cos(a), r * Math.sin(a));
          if (j % 8 === 0) {
            g.save();
            g.translate(-54, 0);
            g.rotate(a);
            path("M" + r + " 0 q39 0 66 25", null, p[11] + "9e", 3);
            g.restore();
          }
        }
        path(coil, null, p[11], 6);
      }
      eye(85, 27);
    }
    if (id === 4) {
      const curve = "M165 -114 C32 -289 -154 -183 -25 19 S-236 328 -210 126 Q-183 41 -137 137";
      path(curve, null, p[3], 74);
      path(curve, null, ochre, 66);
      for (let j = 0; j < 18; j++) {
        g.save();
        g.translate(121 - j * 12, -157 + Math.sin(j * 0.31) * -49 + j * j * 0.57);
        g.rotate(-j * 0.09);
        path("M0 0 Q66 -45 32 -102 Q-17 -84 0 0", ochre, p[3], 2);
        g.restore();
      }
      path("M55 -152 Q164 -214 211 -102 L322 -44 L311 0 L115 -54 Q65 -69 55 -152Z", ochre, p[3], 4);
      eye(154, -121);
    }
  }
  return { ray, jelly, specimen, fish };
})();
