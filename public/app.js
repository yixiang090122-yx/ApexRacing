import { RaceEngine } from '/race.js';
import { GarageShowroom3D, renderCarThumbnail3D } from '/three-showroom.js';

const state = {
  token: localStorage.getItem('apex_token') || null,
  isGuest: false,
  guestPresetName: null,
  user: null,
  cars: [],
  catalog: null,
  sessionScores: { p1: 0, p2: 0, streak: 0, lastWinner: null }
};

let engine = null;
let showroom3D = null;

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function init() {
  state.catalog = await api('/api/catalog');
  const camLabels = { chase: '🎥 Cam: Chase [C]', side: '🎥 Cam: Side [C]', hood: '🎥 Cam: Hood [C]' };
  const updateCamBtn = (mode) => {
    const btn = document.getElementById('btn-cam-mode');
    if (btn) btn.textContent = camLabels[mode] || camLabels.chase;
  };
  engine = new RaceEngine(document.getElementById('race-canvas'), handleRaceFinish, updateCamBtn);

  setupAuthUI();
  setupNavUI();
  setupRaceUI();
  setupRewardModal();

  if (state.token) {
    try {
      const me = await api('/api/me');
      enterApp(me.user, me.cars, false);
    } catch {
      localStorage.removeItem('apex_token');
      state.token = null;
    }
  }
}

function setupAuthUI() {
  let mode = 'login';
  const tabLogin = document.getElementById('tab-login');
  const tabReg = document.getElementById('tab-register');
  const submitBtn = document.getElementById('auth-submit-btn');
  const errEl = document.getElementById('auth-error');

  tabLogin.onclick = () => {
    mode = 'login';
    tabLogin.classList.add('active');
    tabReg.classList.remove('active');
    submitBtn.textContent = 'Log In';
    errEl.classList.add('hidden');
  };

  tabReg.onclick = () => {
    SFX.click();
    mode = 'register';
    tabReg.classList.add('active');
    tabLogin.classList.remove('active');
    submitBtn.textContent = 'Sign Up ($2,000 Bonus)';
    errEl.classList.add('hidden');
  };

  document.getElementById('auth-form').onsubmit = async (e) => {
    e.preventDefault();
    errEl.classList.add('hidden');
    const username = document.getElementById('auth-username').value;
    const password = document.getElementById('auth-password').value;
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const data = await api(endpoint, { method: 'POST', body: JSON.stringify({ username, password }) });
      state.token = data.token;
      localStorage.setItem('apex_token', data.token);
      SFX.loginSuccess();
      enterApp(data.user, data.cars, false);
    } catch (err) {
      SFX.error();
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  };

  document.getElementById('btn-guest').onclick = () => {
    SFX.loginSuccess();
    const presetKey = Math.random() < 0.5 ? 'guest1' : 'guest2';
    const presetCars = state.catalog.GUEST_PRESETS[presetKey].map(id => ({
      car_id: id, turbo: 0, supercharger: 0, nitro: 0, bodykit: 0, rims: 'stock', tyres: 'street', color: null
    }));
    state.guestPresetName = presetKey === 'guest1' ? 'Guest 1' : 'Guest 2';
    enterApp({
      username: state.guestPresetName,
      active_car_id: presetCars[0].car_id,
      gear_mode: 'automatic',
      points: 0,
      current_streak: 0
    }, presetCars, true);
  };

  document.getElementById('btn-logout').onclick = async () => {
    SFX.click();
    SFX.stopEngine();
    if (state.token) {
      await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      localStorage.removeItem('apex_token');
    }
    state.token = null;
    state.user = null;
    state.isGuest = false;
    document.getElementById('app').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
  };

  const sfxBtn = document.getElementById('btn-sfx-toggle');
  sfxBtn.textContent = SFX.muted ? '🔇 Muted' : '🔊 Sound On';
  sfxBtn.onclick = () => {
    const muted = SFX.toggleMute();
    sfxBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound On';
    if (!muted) SFX.click();
  };
}

function enterApp(user, cars, isGuest) {
  state.user = user;
  state.cars = cars;
  state.isGuest = isGuest;
  state.sessionScores.p1 = isGuest ? 0 : (user.points || 0);
  state.sessionScores.streak = isGuest ? 0 : (user.current_streak || 0);
  state.sessionScores.lastWinner = (!isGuest && user.current_streak > 0) ? user.username : null;
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  engine?.resize();
  renderTopbar();
  renderRaceView();
  renderGarage();
  renderDealership();
  renderProfile();
}

function renderTopbar() {
  document.getElementById('badge-username').textContent = state.user.username;
  const cashBadge = document.getElementById('badge-currency');
  const lvlBadge = document.getElementById('badge-level');
  const rewardBtn = document.getElementById('btn-redeem-reward');

  if (state.isGuest) {
    cashBadge.classList.add('hidden');
    lvlBadge.classList.add('hidden');
    rewardBtn.classList.add('hidden');
  } else {
    cashBadge.classList.remove('hidden');
    lvlBadge.classList.remove('hidden');
    cashBadge.textContent = `$${state.user.currency.toLocaleString()}`;
    lvlBadge.textContent = `LVL ${state.user.level}`;
    rewardBtn.classList.toggle('hidden', state.user.pending_rewards <= 0);
  }
}

function setupNavUI() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.onclick = () => {
      SFX.click();
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`view-${btn.dataset.view}`).classList.add('active');
      if (btn.dataset.view === 'garage' && showroom3D) {
        showroom3D.resize();
      }
    };
  });
}

function setupRaceUI() {
  const modeSel = document.getElementById('race-mode');
  const gearSel = document.getElementById('gear-mode');
  const trackSel = document.getElementById('track-distance');
  const lapsGroup = document.getElementById('sepang-laps-group');

  trackSel.onchange = () => {
    SFX.click();
    const isSepang = trackSel.value === 'sepang';
    lapsGroup.classList.toggle('hidden', !isSepang);
    if (engine && !engine.running) {
      if (isSepang) engine._buildSepangTrack();
      else engine._buildDragTrack(Number(trackSel.value) || 402);
      engine._draw();
    }
  };

  modeSel.onchange = () => {
    const is1v1 = modeSel.value === '1v1';
    engine?.setMode(modeSel.value);
    document.getElementById('p2-label').textContent = is1v1 ? 'User 2' : 'AI Bot';
    document.getElementById('p2-hud-title').textContent = is1v1 ? 'User 2' : 'Bot';
    document.getElementById('progress-p2').textContent = is1v1 ? 'P2' : 'BOT';
    document.getElementById('p2-controls-hint').innerHTML = is1v1
      ? 'P2: <strong>Arrow Up/Down</strong> | <strong>Left/Right</strong> Steer | <strong>R-SHIFT</strong> Nitro'
      : 'AI Bot controlled';
    if (engine && !engine.running) {
      engine.mode = modeSel.value;
      engine._draw();
    }
  };

  gearSel.onchange = () => {
    SFX.click();
    updateGearHint();
    if (!state.isGuest) {
      api('/api/garage/select', {
        method: 'POST',
        body: JSON.stringify({ gearMode: gearSel.value })
      }).then(d => { state.user = d.user; }).catch(err => {
        SFX.error();
        alert(err.message);
        gearSel.value = state.user.gear_mode;
        updateGearHint();
      });
    }
  };

  const camBtn = document.getElementById('btn-cam-mode');
  if (camBtn) {
    const camLabels = { chase: '🎥 Cam: Chase [C]', side: '🎥 Cam: Side [C]', hood: '🎥 Cam: Hood [C]' };
    camBtn.onclick = () => {
      SFX.click();
      const mode = engine.cycleCamera();
      camBtn.textContent = camLabels[mode] || camLabels.chase;
    };
  }

  document.getElementById('btn-start-race').onclick = () => {
    const activeMod = state.cars.find(c => c.car_id === state.user.active_car_id) || state.cars[0];
    const p1Spec = state.catalog.CARS.find(c => c.id === activeMod.car_id);
    const gearMode = gearSel.value;

    if (gearMode === 'manual' && p1Spec.transmission !== 'manual') {
      SFX.error();
      return alert('Manual mode is only available for manual transmission cars (like the Honda Civic Type R)!');
    }

    const oppPool = state.catalog.CARS;
    const p2Spec = oppPool[Math.floor(Math.random() * oppPool.length)];
    document.getElementById('p2-car-name').textContent = p2Spec.name;

    engine.start({
      p1Spec,
      p1Mod: activeMod,
      p2Spec,
      p2Mod: {},
      mode: modeSel.value,
      gearMode,
      trackDistance: trackSel.value,
      sepangLaps: document.getElementById('sepang-laps').value
    });
  };
}

function updateGearHint() {
  const gm = document.getElementById('gear-mode').value;
  const hint = document.getElementById('p1-controls-hint');
  if (gm === 'automatic') {
    hint.innerHTML = 'Drive: <strong>W</strong> Gas | <strong>S</strong> Brake (Auto Shift)';
  } else if (gm === 'realistic') {
    hint.innerHTML = 'Drive: <strong>W/S</strong> | Shift: <strong>Q</strong> Down / <strong>E</strong> Up';
  } else {
    hint.innerHTML = 'Drive: <strong>W/S</strong> | Clutch: <strong>L-Shift</strong> + <strong>Q/E</strong> | Restart: <strong>L-Shift+S+F</strong>';
  }
}

function renderRaceView() {
  const activeMod = state.cars.find(c => c.car_id === state.user.active_car_id) || state.cars[0];
  const p1Spec = state.catalog.CARS.find(c => c.id === activeMod.car_id);
  document.getElementById('p1-label').textContent = state.user.username;
  document.getElementById('p1-car-name').textContent = `${p1Spec.name} (${p1Spec.hp} HP)`;
  document.getElementById('gear-mode').value = state.user.gear_mode || 'automatic';
  updateGearHint();
  updateScoreboard();

  if (engine && !engine.running) {
    const p2Spec = state.catalog.CARS.find(c => c.id === 'toyota-supra') || state.catalog.CARS[0];
    engine.previewCars(p1Spec, activeMod, p2Spec);
  }
}

function updateScoreboard() {
  document.getElementById('p1-points').textContent = state.sessionScores.p1;
  document.getElementById('p2-points').textContent = state.sessionScores.p2;
  document.getElementById('streak-value').textContent = state.sessionScores.streak;
  document.getElementById('streak-holder').textContent = state.sessionScores.lastWinner
    ? `Leader: ${state.sessionScores.lastWinner}`
    : 'No winner yet';
}

async function handleRaceFinish({ p1Won, isTie, p1Time, p2Time }) {
  const p1Name = state.user.username;
  const p2Name = document.getElementById('race-mode').value === '1v1' ? 'User 2' : 'Bot';

  if (isTie) {
    // Tie: normal points (+50) for both, streak unchanged
    state.sessionScores.p1 += 50;
    state.sessionScores.p2 += 50;
  } else if (p1Won) {
    state.sessionScores.p1 += 150;
    state.sessionScores.p2 += 50;
    state.sessionScores.streak = state.sessionScores.lastWinner === p1Name ? state.sessionScores.streak + 1 : 1;
    state.sessionScores.lastWinner = p1Name;
  } else {
    state.sessionScores.p2 += 150;
    state.sessionScores.p1 += 50;
    state.sessionScores.streak = state.sessionScores.lastWinner === p2Name ? state.sessionScores.streak + 1 : 1;
    state.sessionScores.lastWinner = p2Name;
  }
  updateScoreboard();

  const overlay = document.getElementById('race-overlay');
  const overlayText = document.getElementById('race-overlay-text');
  const title = isTie ? '🤝 TIE RACE!' : (p1Won ? `🏆 ${p1Name} WINS!` : `🏁 ${p2Name} WINS!`);
  overlayText.innerHTML = `${title}<br><small style="font-size:1.2rem">${p1Time} vs ${p2Time}</small>`;
  overlay.classList.remove('hidden');
  setTimeout(() => overlay.classList.add('hidden'), 2600);

  if (!state.isGuest) {
    const res = await api('/api/race/result', { method: 'POST', body: JSON.stringify({ won: p1Won, tie: isTie }) });
    state.user = res.user;
    state.cars = res.cars;
    state.sessionScores.p1 = res.user.points;
    updateScoreboard();
    renderTopbar();
    renderProfile();
    if (res.reward.leveledUp) {
      SFX.levelUp();
      openRewardModal();
    }
  }
}

function renderGarage() {
  const activeMod = state.cars.find(c => c.car_id === state.user.active_car_id) || state.cars[0];
  const activeSpec = state.catalog.CARS.find(c => c.id === activeMod.car_id);
  const activeTotalHp = activeSpec.hp + (activeMod.turbo ? 75 : 0) + (activeMod.supercharger ? 95 : 0) + (activeMod.bodykit ? 15 : 0);
  const activeEstZeroSixty = Math.max(1.8, (activeSpec.zeroToSixty * (activeSpec.hp / activeTotalHp)).toFixed(2));
  const activeTopSpeed = Math.round(activeSpec.topSpeedMph * 1.60934 * (1 + ((activeTotalHp / activeSpec.hp) - 1) * 0.35));

  const showroom = document.getElementById('garage-showroom');
  if (!showroom.querySelector('#showroom-canvas')) {
    showroom.innerHTML = `
      <div class="showroom-stage">
        <canvas id="showroom-canvas" width="520" height="260"></canvas>
        <div class="showroom-hint">Drag to orbit 360° in 3D</div>
      </div>
      <div class="showroom-specs" id="showroom-specs"></div>
    `;
    showroom3D = new GarageShowroom3D(document.getElementById('showroom-canvas'));
  }

  showroom3D.setCar(activeSpec.id, {
    color: activeMod.color || activeSpec.color,
    rims: activeMod.rims,
    tyres: activeMod.tyres,
    bodykit: activeMod.bodykit,
    crown: activeMod.crown
  });

  document.getElementById('showroom-specs').innerHTML = `
    <h3>${activeSpec.name}</h3>
    <div class="showroom-sub">${activeSpec.category} • ${activeSpec.transmission}</div>
    <div class="stat-meter">
      <div class="stat-meter-top"><span>Horsepower</span><strong>${activeTotalHp} HP</strong></div>
      <div class="stat-meter-bar"><div class="stat-meter-fill" style="width:${Math.min(100, (activeTotalHp / 900) * 100)}%"></div></div>
    </div>
    <div class="stat-meter">
      <div class="stat-meter-top"><span>0–60 MPH</span><strong>${activeEstZeroSixty} s</strong></div>
      <div class="stat-meter-bar"><div class="stat-meter-fill" style="width:${Math.min(100, ((7 - activeEstZeroSixty) / 5.2) * 100)}%"></div></div>
    </div>
    <div class="stat-meter">
      <div class="stat-meter-top"><span>Top Speed</span><strong>${activeTopSpeed} KM/H</strong></div>
      <div class="stat-meter-bar"><div class="stat-meter-fill" style="width:${Math.min(100, (activeTopSpeed / 400) * 100)}%"></div></div>
    </div>
  `;

  const list = document.getElementById('garage-car-list');
  list.innerHTML = '';
  state.cars.forEach(owned => {
    const spec = state.catalog.CARS.find(c => c.id === owned.car_id);
    const isActive = state.user.active_car_id === spec.id;
    const totalHp = spec.hp + (owned.turbo ? 75 : 0) + (owned.supercharger ? 95 : 0) + (owned.bodykit ? 15 : 0);

    const card = document.createElement('div');
    card.className = `car-card ${isActive ? 'active-car' : ''}`;
    card.innerHTML = `
      <div class="car-preview-box">
        ${CarRenderer.createCarSvg(spec.id, {
          color: owned.color || spec.color,
          rims: owned.rims,
          tyres: owned.tyres,
          bodykit: owned.bodykit,
          crown: owned.crown
        })}
      </div>
      <div class="car-title">${spec.name}</div>
      <div class="car-meta">${spec.category} • ${spec.transmission.toUpperCase()}</div>
      <div class="car-specs">
        <span class="spec-pill">${totalHp} HP</span>
        <span class="spec-pill">0-60: ${spec.zeroToSixty}s</span>
      </div>
      <button class="btn ${isActive ? 'btn-primary' : 'btn-secondary'} btn-sm">
        ${isActive ? '✓ Selected' : 'Select Car'}
      </button>
    `;
    card.querySelector('button').onclick = async () => {
      if (spec.category !== 'Electric') {
        SFX.carStartup();
      }
      if (state.isGuest) {
        state.user.active_car_id = spec.id;
      } else {
        const res = await api('/api/garage/select', { method: 'POST', body: JSON.stringify({ carId: spec.id }) });
        state.user = res.user;
      }
      renderGarage();
      renderRaceView();
    };
    list.appendChild(card);
  });

  renderModPanel();
}

function renderModPanel() {
  const activeMod = state.cars.find(c => c.car_id === state.user.active_car_id) || state.cars[0];
  const spec = state.catalog.CARS.find(c => c.id === activeMod.car_id);
  document.getElementById('mod-car-info').textContent = `Customizing: ${spec.name} (${spec.transmission.toUpperCase()})`;

  const container = document.getElementById('mod-options');
  container.innerHTML = '';

  if (state.isGuest) {
    container.innerHTML = `<p style="color:var(--muted);font-size:0.9rem;">Guest mode lets you test drive your 3 random cars. Sign up or log in to buy &amp; save modifications!</p>`;
    return;
  }

  const addUpgradeRow = (key, label, disabledReason = null) => {
    const upg = state.catalog.UPGRADES[key];
    const installed = !!activeMod[key];
    const refund = Math.round(upg.price * 0.5);
    const row = document.createElement('div');
    row.className = 'mod-row';
    row.innerHTML = `
      <div>
        <strong>${upg.name}</strong>
        <div style="font-size:0.78rem;color:var(--muted)">+${upg.hpBonus} HP ${disabledReason ? `• ${disabledReason}` : ''}</div>
      </div>
      <button class="btn btn-sm ${installed ? 'btn-secondary' : 'btn-primary'}" ${(!installed && disabledReason) ? 'disabled' : ''}>
        ${installed ? `Undo (+$${refund})` : `$${upg.price}`}
      </button>
    `;
    if (installed) {
      row.querySelector('button').onclick = () => removeUpgrade(spec.id, key);
    } else if (!disabledReason) {
      row.querySelector('button').onclick = () => buyUpgrade(spec.id, key);
    }
    container.appendChild(row);
  };

  addUpgradeRow('turbo');
  addUpgradeRow('supercharger');
  addUpgradeRow('nitro', 'Nitro', spec.transmission !== 'automatic' ? 'Auto cars only' : null);
  addUpgradeRow('bodykit', 'Bodykit', !spec.hasBodykit ? 'Not available for this model' : null);

  // Rims
  const rimRow = document.createElement('div');
  rimRow.className = 'mod-row';
  rimRow.innerHTML = `<strong>Rims</strong><select id="sel-rims"></select>`;
  const rimSel = rimRow.querySelector('select');
  state.catalog.RIMS.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = `${r.name} ($${r.price})`;
    if (activeMod.rims === r.id) opt.selected = true;
    rimSel.appendChild(opt);
  });
  rimSel.onchange = () => buyUpgrade(spec.id, 'rims', rimSel.value);
  container.appendChild(rimRow);

  // Tyres
  const tyreRow = document.createElement('div');
  tyreRow.className = 'mod-row';
  tyreRow.innerHTML = `<strong>Tyres</strong><select id="sel-tyres"></select>`;
  const tyreSel = tyreRow.querySelector('select');
  state.catalog.TYRES.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = `${t.name} ($${t.price})`;
    if (activeMod.tyres === t.id) opt.selected = true;
    tyreSel.appendChild(opt);
  });
  tyreSel.onchange = () => buyUpgrade(spec.id, 'tyres', tyreSel.value);
  container.appendChild(tyreRow);

  // Paint Color
  const colorRow = document.createElement('div');
  colorRow.className = 'mod-row';
  colorRow.innerHTML = `
    <strong>Paint Color</strong>
    <div style="display:flex;gap:0.4rem;align-items:center;">
      <input type="color" value="${activeMod.color || spec.color}" />
      ${activeMod.color ? '<button class="btn btn-ghost btn-sm">Reset</button>' : ''}
    </div>
  `;
  colorRow.querySelector('input').onchange = (e) => buyUpgrade(spec.id, 'color', e.target.value);
  const resetBtn = colorRow.querySelector('button');
  if (resetBtn) resetBtn.onclick = () => removeUpgrade(spec.id, 'color');
  container.appendChild(colorRow);

  // Exclusive Crown toggle for Perodua Myvi
  if (spec.id === 'perodua-myvi') {
    const hasCrown = !!activeMod.crown;
    const crownRow = document.createElement('div');
    crownRow.className = 'mod-row';
    crownRow.innerHTML = `
      <div>
        <strong>👑 King of the Road Crown</strong>
        <div style="font-size:0.78rem;color:var(--muted)">Optional roof crown</div>
      </div>
      <button class="btn btn-sm ${hasCrown ? 'btn-secondary' : 'btn-primary'}">
        ${hasCrown ? 'Remove Crown' : 'Equip Crown (Free)'}
      </button>
    `;
    crownRow.querySelector('button').onclick = () => buyUpgrade(spec.id, 'crown', !hasCrown);
    container.appendChild(crownRow);
  }
}

async function removeUpgrade(carId, type) {
  try {
    const res = await api('/api/garage/remove', { method: 'POST', body: JSON.stringify({ carId, type }) });
    SFX.click();
    state.user = res.user;
    state.cars = res.cars;
    renderTopbar();
    renderGarage();
    renderRaceView();
  } catch (err) {
    SFX.error();
    alert(err.message);
  }
}

async function buyUpgrade(carId, type, value = null) {
  try {
    const res = await api('/api/garage/upgrade', { method: 'POST', body: JSON.stringify({ carId, type, value }) });
    SFX.purchase();
    state.user = res.user;
    state.cars = res.cars;
    renderTopbar();
    renderGarage();
    renderRaceView();
  } catch (err) {
    SFX.error();
    alert(err.message);
  }
}

let dealershipFilter = 'all';

function renderDealership() {
  const filtersEl = document.getElementById('dealership-filters');
  const grid = document.getElementById('dealership-grid');
  grid.innerHTML = '';

  if (state.isGuest) {
    filtersEl.innerHTML = '';
    grid.innerHTML = `<p style="color:var(--muted)">Guests cannot purchase cars. Please sign up or log in to unlock the Dealership!</p>`;
    return;
  }

  const filterDefs = [
    { id: 'all', label: 'All Cars' },
    { id: 'manual', label: 'Manual' },
    { id: 'automatic', label: 'Automatic' },
    { id: 'supercar', label: '500+ HP' }
  ];
  filtersEl.innerHTML = '';
  filterDefs.forEach(f => {
    const btn = document.createElement('button');
    btn.className = `filter-pill ${dealershipFilter === f.id ? 'active' : ''}`;
    btn.textContent = f.label;
    btn.onclick = () => {
      SFX.click();
      dealershipFilter = f.id;
      renderDealership();
    };
    filtersEl.appendChild(btn);
  });

  const ownedIds = new Set(state.cars.map(c => c.car_id));
  state.catalog.CARS.filter(spec => {
    if (dealershipFilter === 'manual') return spec.transmission === 'manual';
    if (dealershipFilter === 'automatic') return spec.transmission === 'automatic';
    if (dealershipFilter === 'supercar') return spec.hp >= 500;
    return true;
  }).forEach(spec => {
    const owned = ownedIds.has(spec.id);
    const card = document.createElement('div');
    card.className = 'car-card';
    card.innerHTML = `
      <div class="car-preview-box">
        <img class="dealership-3d-img" src="${renderCarThumbnail3D(spec.id, spec.color)}" alt="${spec.name}" />
      </div>
      <div class="car-title">${spec.name}</div>
      <div class="car-meta">${spec.category} • ${spec.transmission.toUpperCase()}</div>
      <div class="car-specs">
        <span class="spec-pill">${spec.hp} HP</span>
        <span class="spec-pill">0-60: ${spec.zeroToSixty}s</span>
        <span class="spec-pill">${spec.hasBodykit ? 'Bodykit ✓' : 'No Bodykit'}</span>
      </div>
      <button class="btn ${owned ? 'btn-secondary' : 'btn-primary'} btn-sm" ${owned ? 'disabled' : ''}>
        ${owned ? 'Owned' : `Buy $${spec.price.toLocaleString()}`}
      </button>
    `;
    if (!owned) {
      card.querySelector('button').onclick = async () => {
        try {
          const res = await api('/api/dealership/buy', { method: 'POST', body: JSON.stringify({ carId: spec.id }) });
          SFX.purchase();
          state.user = res.user;
          state.cars = res.cars;
          renderTopbar();
          renderDealership();
          renderGarage();
        } catch (err) {
          SFX.error();
          alert(err.message);
        }
      };
    }
    grid.appendChild(card);
  });
}

function renderProfile() {
  const el = document.getElementById('profile-content');
  if (state.isGuest) {
    el.innerHTML = `
      <h3>Playing as ${state.user.username}</h3>
      <p style="color:var(--muted);margin:0.75rem 0;">
        Your progress, currency, level, and race stats are not saved in Guest mode.
        Kindly <strong>Sign Up</strong> or <strong>Log In</strong> to your account to save your progress!
      </p>
      <button class="btn btn-primary" onclick="document.getElementById('btn-logout').click()">Sign Up / Log In</button>
    `;
    return;
  }

  const u = state.user;
  const total = u.wins + u.losses;
  const winRate = total > 0 ? Math.round((u.wins / total) * 100) : 0;
  const xpNeeded = u.level * 200;

  el.innerHTML = `
    <h3>${u.username} — Level ${u.level}</h3>
    <p style="color:var(--muted);font-size:0.9rem;">XP: ${u.xp} / ${xpNeeded}</p>
    <div class="stats-grid">
      <div class="stat-box"><div class="val">$${u.currency.toLocaleString()}</div><div class="lbl">Currency</div></div>
      <div class="stat-box"><div class="val">${u.points}</div><div class="lbl">Total Points</div></div>
      <div class="stat-box"><div class="val">${u.wins}</div><div class="lbl">Wins</div></div>
      <div class="stat-box"><div class="val">${u.losses}</div><div class="lbl">Losses</div></div>
      <div class="stat-box"><div class="val">${winRate}%</div><div class="lbl">Win Rate</div></div>
      <div class="stat-box"><div class="val">${u.current_streak}</div><div class="lbl">Current Streak</div></div>
      <div class="stat-box"><div class="val">${u.best_streak}</div><div class="lbl">Best Streak</div></div>
    </div>
  `;
}

function setupRewardModal() {
  const modal = document.getElementById('reward-modal');
  const resEl = document.getElementById('reward-result');

  document.getElementById('btn-redeem-reward').onclick = openRewardModal;
  document.getElementById('btn-close-reward').onclick = () => {
    modal.classList.add('hidden');
    resEl.classList.add('hidden');
  };

  document.querySelectorAll('.reward-btn').forEach(btn => {
    btn.onclick = async () => {
      try {
        const res = await api('/api/level/redeem', {
          method: 'POST',
          body: JSON.stringify({ choice: btn.dataset.choice })
        });
        SFX.rewardOpen();
        state.user = res.user;
        state.cars = res.cars;
        resEl.textContent = res.message;
        resEl.classList.remove('hidden');
        renderTopbar();
        renderGarage();
        renderDealership();
        renderProfile();
      } catch (err) {
        alert(err.message);
      }
    };
  });
}

function openRewardModal() {
  document.getElementById('reward-result').classList.add('hidden');
  document.getElementById('reward-modal').classList.remove('hidden');
}

init();
