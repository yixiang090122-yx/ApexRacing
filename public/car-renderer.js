// Realistic side-profile car renderer for both SVG (Garage/Dealership) and Canvas (Racetrack)

(function (global) {
  // Silhouettes defined in a normalized 240x84 viewBox (facing RIGHT ->)
  // body: main chassis polygon/path, cabin: glasshouse, spoiler: optional factory wing
  const PROFILES = {
    'perodua-myvi': {
      body: 'M 22 58 L 20 42 L 26 24 L 110 21 L 154 36 L 206 42 L 222 49 L 222 58 L 210 60 L 196 60 A 17 17 0 0 0 162 60 L 76 60 A 17 17 0 0 0 42 60 Z',
      glass: 'M 34 37 L 38 25 L 108 23 L 146 37 Z',
      wing: '',
      headlight: 'M 204 44 L 220 49 L 212 52 L 200 48 Z',
      taillight: 'M 21 38 L 27 36 L 27 49 L 21 50 Z',
      wheelFront: 179,
      wheelRear: 59
    },
    'civic-type-r': {
      body: 'M 14 58 L 16 42 L 28 38 L 46 22 L 106 20 L 146 36 L 208 42 L 224 49 L 226 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 48 37 L 56 24 L 104 23 L 138 37 Z',
      wing: 'M 10 38 L 16 24 L 28 24 L 24 38 Z',
      headlight: 'M 206 44 L 222 48 L 216 52 L 202 49 Z',
      taillight: 'M 15 43 L 24 41 L 24 47 L 15 48 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'mazda-miata': {
      body: 'M 18 58 L 20 44 L 36 40 L 62 39 L 76 24 L 114 25 L 130 39 L 198 42 L 222 49 L 224 58 L 212 60 L 196 60 A 17 17 0 0 0 162 60 L 74 60 A 17 17 0 0 0 40 60 Z',
      glass: 'M 78 38 L 84 26 L 112 27 L 124 38 Z',
      wing: '',
      headlight: 'M 204 44 L 220 49 L 212 52 L 198 48 Z',
      taillight: 'M 19 45 L 28 43 L 28 49 L 19 50 Z',
      wheelFront: 179,
      wheelRear: 57
    },
    'mustang-gt': {
      body: 'M 14 58 L 16 41 L 34 38 L 60 22 L 118 22 L 152 37 L 214 41 L 228 48 L 228 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 54 37 L 66 24 L 116 24 L 144 37 Z',
      wing: 'M 14 39 L 10 31 L 26 32 L 26 38 Z',
      headlight: 'M 212 43 L 226 47 L 220 51 L 208 48 Z',
      taillight: 'M 15 42 L 22 41 L 22 50 L 15 51 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'toyota-supra': {
      body: 'M 14 58 L 16 42 L 36 38 L 66 22 L 114 22 L 152 38 L 210 42 L 226 50 L 226 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 60 37 L 72 24 L 112 24 L 144 37 Z',
      wing: 'M 12 39 L 10 32 L 28 34 L 26 39 Z',
      headlight: 'M 206 44 L 223 49 L 215 53 L 202 49 Z',
      taillight: 'M 16 43 L 26 42 L 25 48 L 16 49 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'tesla-model-3': {
      body: 'M 16 58 L 18 42 L 34 38 L 62 21 L 122 20 L 158 37 L 212 43 L 226 50 L 226 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 54 37 L 68 23 L 120 22 L 150 37 Z',
      wing: '',
      headlight: 'M 204 45 L 222 49 L 214 53 L 200 49 Z',
      taillight: 'M 17 43 L 27 42 L 26 48 L 17 49 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'bmw-m4': {
      body: 'M 14 58 L 16 42 L 36 38 L 64 21 L 120 21 L 154 37 L 214 41 L 228 49 L 228 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 58 37 L 70 23 L 118 23 L 146 37 Z',
      wing: 'M 14 39 L 12 34 L 26 35 L 26 39 Z',
      headlight: 'M 210 43 L 226 48 L 218 52 L 206 48 Z',
      taillight: 'M 16 43 L 28 42 L 27 48 L 16 49 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'mercedes-amg': {
      body: 'M 14 58 L 16 42 L 34 38 L 64 21 L 124 21 L 156 37 L 214 42 L 228 50 L 228 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 58 37 L 70 23 L 122 23 L 148 37 Z',
      wing: '',
      headlight: 'M 208 44 L 225 49 L 218 52 L 204 49 Z',
      taillight: 'M 16 43 L 28 42 L 26 48 L 16 49 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'nissan-gtr': {
      body: 'M 12 58 L 14 40 L 34 37 L 64 21 L 118 21 L 154 37 L 212 42 L 228 50 L 228 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 58 36 L 70 23 L 116 23 L 146 36 Z',
      wing: 'M 12 38 L 12 27 L 28 28 L 26 38 Z',
      headlight: 'M 206 44 L 224 49 L 216 53 L 202 49 Z',
      taillight: 'M 14 42 L 22 42 L 22 50 L 14 50 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'acura-nsx': {
      body: 'M 12 58 L 15 41 L 38 38 L 76 23 L 126 23 L 164 38 L 214 44 L 228 52 L 226 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 68 37 L 80 25 L 124 25 L 156 37 Z',
      wing: 'M 14 39 L 12 34 L 28 35 L 26 39 Z',
      headlight: 'M 206 46 L 224 50 L 216 54 L 202 50 Z',
      taillight: 'M 15 42 L 26 42 L 25 48 L 15 48 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'porsche-911-gt3': {
      body: 'M 14 58 L 16 42 L 38 36 L 74 21 L 118 21 L 158 38 L 212 43 L 226 51 L 226 58 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 64 36 L 78 23 L 116 23 L 150 37 Z',
      wing: 'M 12 38 L 10 23 L 34 25 L 28 38 Z',
      headlight: 'M 202 43 L 218 48 L 210 52 L 198 48 Z',
      taillight: 'M 16 43 L 28 42 L 28 47 L 16 48 Z',
      wheelFront: 180,
      wheelRear: 58
    },
    'lamborghini-huracan': {
      body: 'M 12 58 L 14 40 L 42 36 L 86 22 L 136 23 L 182 40 L 222 48 L 230 55 L 226 59 L 214 60 L 198 60 A 18 18 0 0 0 162 60 L 76 60 A 18 18 0 0 0 40 60 Z',
      glass: 'M 74 36 L 90 24 L 134 25 L 172 38 Z',
      wing: 'M 12 38 L 10 26 L 30 28 L 26 38 Z',
      headlight: 'M 204 46 L 224 50 L 216 54 L 200 50 Z',
      taillight: 'M 14 42 L 26 41 L 25 47 L 14 48 Z',
      wheelFront: 180,
      wheelRear: 58
    }
  };

  const RIM_COLORS = {
    stock: '#cbd5e1',
    te37: '#b45309',
    bbs: '#eab308',
    carbon: '#334155'
  };

  function shadeColor(hex, percent) {
    const clean = (hex || '#3b82f6').replace('#', '');
    const num = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
    if (Number.isNaN(num)) return '#334155';
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, Math.max(0, (num >> 16) + amt));
    const G = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
    const B = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
    return `#${((1 << 24) + (R << 16) + (G << 8) + B).toString(16).slice(1)}`;
  }

  function renderWheelSvg(cx, cy, rimId, tyreId) {
    const rimColor = RIM_COLORS[rimId] || RIM_COLORS.stock;
    const isSlick = tyreId === 'dragslick' || tyreId === 'semislick';
    const tyreRing = isSlick ? '#f8fafc' : '#334155';
    const spokeCount = rimId === 'bbs' ? 10 : rimId === 'te37' ? 6 : 5;
    let spokes = '';
    for (let i = 0; i < spokeCount; i++) {
      const angle = (i * 360) / spokeCount;
      spokes += `<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - 10}" stroke="${rimColor}" stroke-width="${rimId === 'bbs' ? 1.5 : 2.3}" stroke-linecap="round" transform="rotate(${angle} ${cx} ${cy})" />`;
    }
    return `
      <g>
        <circle cx="${cx}" cy="${cy}" r="16.5" fill="#0f172a" />
        <circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="${tyreRing}" stroke-width="0.9" stroke-dasharray="${isSlick ? '18 6' : 'none'}" opacity="0.6" />
        <circle cx="${cx}" cy="${cy}" r="11" fill="#1e293b" stroke="${rimColor}" stroke-width="1.8" />
        <path d="M ${cx + 3} ${cy - 6} A 6.5 6.5 0 0 1 ${cx + 7} ${cy + 3}" fill="none" stroke="#e11d48" stroke-width="2.5" stroke-linecap="round" />
        ${spokes}
        <circle cx="${cx}" cy="${cy}" r="3" fill="${rimColor}" />
      </g>
    `;
  }

  const PROFILE_ALIASES = {
    'subaru-wrx-sti': 'mercedes-amg',
    'vw-golf-r': 'civic-type-r',
    'toyota-gr86': 'toyota-supra',
    'nissan-370z': 'toyota-supra',
    'camaro-ss': 'mustang-gt',
    'dodge-challenger-hellcat': 'mustang-gt',
    'audi-rs3': 'mercedes-amg',
    'bmw-m2': 'bmw-m4',
    'alfa-romeo-giulia-qv': 'mercedes-amg',
    'lexus-rcf': 'bmw-m4',
    'chevrolet-corvette-c8': 'acura-nsx',
    'audi-r8-v10': 'acura-nsx',
    'mclaren-720s': 'lamborghini-huracan',
    'ferrari-488-pista': 'lamborghini-huracan',
    'porsche-911-turbo-s': 'porsche-911-gt3',
    'mercedes-amg-gt-r': 'toyota-supra',
    'aston-martin-vantage': 'toyota-supra',
    'ford-gt': 'lamborghini-huracan',
    'tesla-model-s-plaid': 'tesla-model-3',
    'bugatti-chiron': 'acura-nsx',
    'koenigsegg-jesko': 'lamborghini-huracan'
  };

  function getProfile(carId) {
    const key = PROFILE_ALIASES[carId] || carId;
    return PROFILES[key] || PROFILES['toyota-supra'];
  }

  function createCarSvg(carId, opts = {}) {
    const p = getProfile(carId);
    const color = opts.color || '#e11d48';
    const dark = shadeColor(color, -32);
    const light = shadeColor(color, 26);
    const rimId = opts.rims || 'stock';
    const tyreId = opts.tyres || 'street';
    const hasBodykit = !!opts.bodykit;
    const uid = `g_${carId}_${Math.random().toString(36).slice(2, 7)}`;

    const bodykitParts = hasBodykit ? (carId === 'perodua-myvi' ? `
      <path d="M 22 24 L 4 14 L 12 12 L 28 24 Z" fill="#1e293b" />
      <rect x="6" y="34" width="22" height="10" rx="3" fill="#94a3b8" stroke="#334155" stroke-width="1" />
      <ellipse cx="6" cy="39" rx="2.5" ry="4.5" fill="#0f172a" />
      <ellipse cx="59" cy="70" rx="16" ry="5" fill="#0f172a" />
      <ellipse cx="179" cy="70" rx="16" ry="5" fill="#0f172a" />
      <path d="M 48 72 L 70 72 L 66 82 L 52 82 Z" fill="rgba(56,189,248,0.7)" />
      <path d="M 168 72 L 190 72 L 186 82 L 172 82 Z" fill="rgba(56,189,248,0.7)" />
    ` : `
      <path d="M 8 58 L 40 58 L 40 62 L 10 61 Z" fill="#0f172a" stroke="#38bdf8" stroke-width="0.6" />
      <path d="M 76 58 L 162 58 L 162 62 L 76 62 Z" fill="#0f172a" />
      <path d="M 198 58 L 234 58 L 232 62 L 198 61 Z" fill="#0f172a" stroke="#38bdf8" stroke-width="0.6" />
      <path d="M 10 38 L 6 20 L 28 21 L 22 38 Z" fill="#0f172a" stroke="#38bdf8" stroke-width="0.6" />
    `) : (p.wing ? `<path d="${p.wing}" fill="${dark}" />` : '');

    const crownSvg = (carId === 'perodua-myvi' && opts.crown) ? `
      <path d="M 64 21 L 60 9 L 70 15 L 76 6 L 82 15 L 92 9 L 88 21 Z" fill="#facc15" stroke="#b45309" stroke-width="1.2" />
    ` : '';

    return `
      <svg viewBox="0 0 242 82" class="car-svg" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${light}" />
            <stop offset="45%" stop-color="${color}" />
            <stop offset="100%" stop-color="${dark}" />
          </linearGradient>
          <linearGradient id="${uid}_glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#334155" />
            <stop offset="50%" stop-color="#0f172a" />
            <stop offset="100%" stop-color="#1e293b" />
          </linearGradient>
        </defs>
        <ellipse cx="120" cy="74" rx="102" ry="5" fill="rgba(0,0,0,0.55)" />
        ${bodykitParts}
        <path d="${p.body}" fill="url(#${uid})" stroke="rgba(255,255,255,0.18)" stroke-width="0.8" />
        <path d="${p.glass}" fill="url(#${uid}_glass)" stroke="rgba(148,163,184,0.35)" stroke-width="0.7" />
        <path d="M 88 24 L 92 37" stroke="#0f172a" stroke-width="2" />
        <path d="${p.headlight}" fill="#e0f2fe" />
        <path d="${p.taillight}" fill="#f43f5e" />
        ${crownSvg}
        <rect x="96" y="42" width="12" height="2.2" rx="1" fill="rgba(15,23,42,0.55)" />
        ${(carId === 'perodua-myvi' && hasBodykit) ? '' : renderWheelSvg(p.wheelRear, 58, rimId, tyreId) + renderWheelSvg(p.wheelFront, 58, rimId, tyreId)}
      </svg>
    `;
  }

  function drawCarOnCanvas(ctx, x, y, scale, racer, wheelRot) {
    const p = getProfile(racer.carId);
    const color = racer.color || '#e11d48';
    const dark = shadeColor(color, -34);
    const light = shadeColor(color, 26);
    const rimColor = RIM_COLORS[racer.rims] || RIM_COLORS.stock;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(120, 74, 102, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nitro or exhaust flame
    if (racer.nitroActive) {
      const isMyvi = racer.carId === 'perodua-myvi';
      const fLen = isMyvi ? (75 + Math.random() * 40) : (32 + Math.random() * 18);
      const fy = isMyvi ? 40 : 54;
      const fx = isMyvi ? 6 : 14;
      const grad = ctx.createLinearGradient(fx, fy, fx - fLen, fy);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, isMyvi ? '#f97316' : '#38bdf8');
      grad.addColorStop(0.7, isMyvi ? '#e11d48' : '#38bdf8');
      grad.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx, fy - (isMyvi ? 7 : 4));
      ctx.lineTo(fx - fLen, fy);
      ctx.lineTo(fx, fy + (isMyvi ? 7 : 4));
      ctx.closePath();
      ctx.fill();
    }

    // Bodykit aero parts
    if (racer.hasBodykit && racer.carId === 'perodua-myvi') {
      // Open rear hatch + twin jet engines
      ctx.fillStyle = '#1e293b';
      ctx.fill(new Path2D('M 22 24 L 4 14 L 12 12 L 28 24 Z'));
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(6, 34, 22, 10);
      // Glowing cyan hover thrusters
      ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.fill(new Path2D('M 48 68 L 70 68 L 66 82 L 52 82 Z'));
      ctx.fill(new Path2D('M 168 68 L 190 68 L 186 82 L 172 82 Z'));
    } else if (racer.hasBodykit) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(8, 57, 32, 4);
      ctx.fillRect(76, 57, 86, 4);
      ctx.fillRect(198, 57, 35, 4);
      ctx.fill(new Path2D('M 10 38 L 6 20 L 28 21 L 22 38 Z'));
    } else if (p.wing) {
      ctx.fillStyle = dark;
      ctx.fill(new Path2D(p.wing));
    }

    // Main body gradient
    const bodyGrad = ctx.createLinearGradient(0, 20, 0, 62);
    bodyGrad.addColorStop(0, light);
    bodyGrad.addColorStop(0.45, color);
    bodyGrad.addColorStop(1, dark);
    ctx.fillStyle = bodyGrad;
    const bodyPath = new Path2D(p.body);
    ctx.fill(bodyPath);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke(bodyPath);

    // Glasshouse
    ctx.fillStyle = '#0f172a';
    const glassPath = new Path2D(p.glass);
    ctx.fill(glassPath);
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.stroke(glassPath);

    // Headlight beam & lens
    ctx.fillStyle = '#e0f2fe';
    ctx.fill(new Path2D(p.headlight));
    const beam = ctx.createLinearGradient(220, 48, 290, 52);
    beam.addColorStop(0, 'rgba(224,242,254,0.38)');
    beam.addColorStop(1, 'rgba(224,242,254,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(222, 46);
    ctx.lineTo(295, 36);
    ctx.lineTo(295, 64);
    ctx.lineTo(222, 53);
    ctx.closePath();
    ctx.fill();

    // Taillight
    ctx.fillStyle = '#f43f5e';
    ctx.fill(new Path2D(p.taillight));

    // King of the Road Gold Crown
    if (racer.carId === 'perodua-myvi' && racer.hasCrown) {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.4;
      const crown = new Path2D('M 64 21 L 60 9 L 70 15 L 76 6 L 82 15 L 92 9 L 88 21 Z');
      ctx.fill(crown);
      ctx.stroke(crown);
    }

    // Wheels (spinning or flat hover wheels for flying Myvi)
    if (racer.carId === 'perodua-myvi' && racer.hasBodykit) {
      [p.wheelRear, p.wheelFront].forEach((wx) => {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(wx, 66, 16, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
    [p.wheelRear, p.wheelFront].forEach((wx) => {
      const wy = 58;
      ctx.save();
      ctx.translate(wx, wy);

      // Tyre
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
      ctx.fill();

      // Rim lip
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Brake caliper
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, -0.7, 0.7);
      ctx.stroke();

      // Rotating spokes
      ctx.rotate(wheelRot);
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2.2;
      const spokes = racer.rims === 'bbs' ? 8 : 5;
      for (let i = 0; i < spokes; i++) {
        const a = (i * Math.PI * 2) / spokes;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.stroke();
      }
      ctx.fillStyle = rimColor;
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
    }

    ctx.restore();
  }

  global.CarRenderer = { createCarSvg, drawCarOnCanvas };
})(window);
