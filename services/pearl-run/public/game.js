/* ── Pearl Run – Player Client ───────────────────────────────────────────── */

const socket = io();

// ── State ──────────────────────────────────────────────────────────────────

const state = {
  roomCode: null,
  playerName: null,
  playerAvatar: null,
  inventory: [],
  inventorySize: 6,
  score: 0,
  hasPearl: false,
  currentOffer: null,
  completedSets: [],
  pearlActive: false,
  pearlSecondsLeft: 30,
  roundSeconds: 360,
  elapsed: 0,
  pearlEventIndex: -1,
  pearlMystery: false,
  communityItems: 0,
  communityBonus: 0,
  lastCommunityItems: 0,
};

const AVATARS = ['😎','🦊','🐱','🐶','🦁','🐼','🐸','🦄','🐙','🎃','👾','🤖','🦖','🐝','🦋','🐬','🦜','🐧','🦉','🌸'];

const REFLECTIONS = [
  '"The kingdom of heaven is like a merchant seeking beautiful pearls, who, when he had found one pearl of great price, went and sold all that he had and bought it." — Matthew 13:45–46',
  '"For where your treasure is, there will your heart be also." — Matthew 6:21',
  '"If any man will come after me, let him deny himself, and take up his cross, and follow me." — Matthew 16:24',
  '"There is nothing else that you want more." — Neal A. Maxwell',
];

// ── DOM ────────────────────────────────────────────────────────────────────

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function showScreen(id) {
  $$('.screen').forEach(s => s.classList.remove('active'));
  $(`#${id}`).classList.add('active');
}

// ── Join Screen ────────────────────────────────────────────────────────────

const avatarPicker = $('#avatar-picker');
let selectedAvatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];

AVATARS.forEach(av => {
  const btn = document.createElement('button');
  btn.className = 'avatar-btn' + (av === selectedAvatar ? ' selected' : '');
  btn.textContent = av;
  btn.addEventListener('click', () => {
    $$('.avatar-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedAvatar = av;
    checkJoinReady();
  });
  avatarPicker.appendChild(btn);
});

const roomCodeInput = $('#room-code-input');
const nameInput = $('#name-input');
const joinBtn = $('#join-btn');

function checkJoinReady() {
  const code = roomCodeInput.value.trim();
  joinBtn.disabled = code.length !== 4;
}

const sharedRoom = new URLSearchParams(location.search).get('room');
if (sharedRoom && /^[A-Z2-9]{4}$/i.test(sharedRoom)) {
  roomCodeInput.value = sharedRoom.toUpperCase();
  checkJoinReady();
}
roomCodeInput.addEventListener('input', checkJoinReady);
nameInput.addEventListener('input', checkJoinReady);

joinBtn.addEventListener('click', () => {
  const code = roomCodeInput.value.trim().toUpperCase();
  const name = nameInput.value.trim();
  joinBtn.disabled = true;
  joinBtn.textContent = 'Joining...';

  socket.emit('join_room', { code, name, avatar: selectedAvatar }, (res) => {
    if (res.success) {
      state.roomCode = code;
      state.playerName = res.player.name;
      state.playerAvatar = res.player.avatar;
      state.inventorySize = res.config.inventorySize;
      state.roundSeconds = res.config.roundSeconds;
      $('#lobby-code').textContent = code;
      showScreen('lobby-screen');
    } else {
      showToast(res.error || 'Could not join', 'error-toast');
      joinBtn.disabled = false;
      joinBtn.textContent = 'Join Game';
    }
  });
});

// ── Lobby ──────────────────────────────────────────────────────────────────

socket.on('player_list', (players) => {
  const container = $('#lobby-players');
  container.innerHTML = '';
  players.forEach(p => {
    const chip = document.createElement('div');
    chip.className = 'lobby-player-chip';
    chip.textContent = `${p.avatar} ${p.name}`;
    container.appendChild(chip);
  });
});

// ── Game Start ─────────────────────────────────────────────────────────────

socket.on('round_start', (data) => {
  state.inventorySize = data.inventorySize;
  state.roundSeconds = data.roundSeconds;
  state.inventory = [];
  state.score = 0;
  state.hasPearl = false;
  state.completedSets = [];
  state.pearlActive = false;
  state.elapsed = 0;
  state.currentOffer = null;
  $('#drop-modal').classList.remove('active');
  state.pearlEventIndex = -1;
  state.pearlMystery = false;
  state.communityItems = 0;
  state.communityBonus = 0;
  state.lastCommunityItems = 0;

  renderInventory();
  updateScore(0);
  $('#pearl-indicator').classList.remove('acquired');
  $('#game-screen').classList.remove('pearl-bearer');
  $('#pearl-bearer-banner').style.display = 'none';
  $('#offer-label').textContent = 'Choose an item';
  showScreen('game-screen');
});

// ── Offers ─────────────────────────────────────────────────────────────────

socket.on('offer', (offer) => {
  state.currentOffer = offer;
  renderOffer(offer);
});

function renderOffer(offer) {
  const container = $('#offer-cards');
  container.innerHTML = '';

  const isFull = state.inventory.length >= state.inventorySize;
  if (isFull) {
    $('#offer-label').textContent = 'Inventory full! Drop items or skip';
  } else if (state.hasPearl) {
    $('#offer-label').textContent = 'Blessings';
  } else {
    $('#offer-label').textContent = 'Choose an item';
  }

  offer.items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'offer-card' + (isFull ? ' disabled' : '');
    card.setAttribute('data-rarity', item.rarity);
    card.innerHTML = `
      <div class="emoji">${item.emoji}</div>
      <div class="name">${item.name}</div>
      <div class="points">+${item.basePoints} pts</div>
      <div class="flavor">${item.flavor || ''}</div>
      ${item.setId ? `<div class="set-tag">${getSetName(item.setId)}</div>` : ''}
    `;

    if (!isFull) {
      card.addEventListener('click', () => pickItem(offer.offerId, item.id));
    }

    container.appendChild(card);
  });

  // Skip button
  $('#skip-btn').onclick = () => {
    state.currentOffer = null;
    socket.emit('skip_offer', { offerId: offer.offerId });
    container.innerHTML = '<div style="text-align:center;color:var(--text-dim);padding:40px 0;">Skipped. Next offer coming...</div>';
  };
}

function getSetName(setId) {
  const setNames = { snack: '🍽️ Snack', school: '🎓 School', social: '🫂 Social' };
  return setNames[setId] || setId;
}

function pickItem(offerId, itemId) {
  state.currentOffer = null;
  socket.emit('pick_item', { offerId, itemId });

  // Optimistic: clear offer area
  $('#offer-cards').innerHTML = '<div style="text-align:center;color:var(--text-dim);padding:40px 0;">Next offer coming...</div>';
}

// ── Inventory ──────────────────────────────────────────────────────────────

socket.on('inventory_update', (data) => {
  state.inventory = data.inventory;
  state.score = data.score;
  state.completedSets = data.completedSets || [];
  renderInventory();
  updateScore(data.score);
});

function renderInventory() {
  const grid = $('#inventory-grid');
  grid.innerHTML = '';

  for (let i = 0; i < state.inventorySize; i++) {
    const slot = document.createElement('div');
    const item = state.inventory[i];

    if (item) {
      slot.className = 'inventory-slot filled';
      slot.innerHTML = `
        <div class="emoji">${item.emoji}</div>
        <div class="name">${item.name}</div>
        <div class="slot-points">+${item.basePoints}</div>
      `;
      slot.addEventListener('click', () => showDropModal(item));
    } else {
      slot.className = 'inventory-slot';
      if (i === 0 && state.inventory.length === 0) {
        slot.innerHTML = '<span class="empty-hint">empty</span>';
      }
    }

    grid.appendChild(slot);
  }

  $('#inv-count').textContent = `${state.inventory.length} / ${state.inventorySize}`;

  // Re-render offer cards in case we went from full to not full
  if (state.currentOffer) {
    renderOffer(state.currentOffer);
  }

  renderSetProgress();
}

function renderSetProgress() {
  const container = $('#set-progress');
  container.innerHTML = '';

  const setDefs = {
    snack: { name: 'Snack', emoji: '🍽️', items: ['warm_cookie', 'juice_box', 'granola_bar'] },
    school: { name: 'School', emoji: '🎓', items: ['homework_done', 'pencil', 'backpack'] },
    social: { name: 'Social', emoji: '🫂', items: ['golden_like', 'meme_sticker', 'group_chat'] },
  };

  for (const [setId, setDef] of Object.entries(setDefs)) {
    const owned = setDef.items.filter(id => state.inventory.some(i => i.id === id)).length;
    if (owned === 0) continue;

    const chip = document.createElement('div');
    chip.className = 'set-chip' + (owned === setDef.items.length ? ' complete' : '');
    chip.textContent = `${setDef.emoji} ${owned}/${setDef.items.length}`;
    container.appendChild(chip);
  }
}

// ── Drop Modal ─────────────────────────────────────────────────────────────

let dropTarget = null;

function showDropModal(item) {
  dropTarget = item;
  $('#drop-emoji').textContent = item.emoji;
  $('#drop-name').textContent = item.name;
  const regret = Math.ceil(item.basePoints * 0.2);
  $('#drop-cost').textContent = `Letting go costs -${regret} pts (regret penalty)`;
  $('#drop-modal').classList.add('active');
}

$('#drop-cancel').addEventListener('click', () => {
  $('#drop-modal').classList.remove('active');
  dropTarget = null;
});

$('#drop-confirm').addEventListener('click', () => {
  if (dropTarget) {
    socket.emit('drop_item', { itemId: dropTarget.id });
  }
  $('#drop-modal').classList.remove('active');
  dropTarget = null;
});

socket.on('item_dropped', (data) => {
  state.inventory = data.inventory;
  state.score = data.score;
  state.completedSets = data.completedSets || [];
  renderInventory();
  updateScore(data.score);
  showToast(`${data.item.emoji} ${data.item.name} dropped (-${data.regretCost} pts)`, 'drop-toast');

  // If pearl is active and inventory is now empty, re-show pearl overlay
  if (state.pearlActive && !state.hasPearl && state.inventory.length === 0) {
    showPearlOverlay();
  }
});

// ── Score ──────────────────────────────────────────────────────────────────

function updateScore(score) {
  state.score = score;
  $('#score').textContent = `${score} pts`;
}

// ── Timer & Tick ───────────────────────────────────────────────────────────

socket.on('tick', (data) => {
  state.elapsed = data.elapsed;
  if (data.pearlActive) {
    state.pearlSecondsLeft = data.pearlRemaining;
    updatePearlTimer();
  }
  const me = data.leaderboard.find(entry => entry.name === state.playerName);
  if (me) updateScore(me.score);
  const remaining = data.remaining;
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timerEl = $('#timer');
  timerEl.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
  timerEl.classList.toggle('warning', remaining <= 30);

  // Community indicator
  if (data.communityItems != null) {
    const prevItems = state.communityItems;
    state.communityItems = data.communityItems;
    state.communityBonus = data.communityBonus;
    $('#community-count').textContent = data.communityItems;

    // Detect significant drop (someone traded for pearl)
    if (prevItems > 0 && data.communityItems < prevItems - 2) {
      const lost = prevItems - data.communityItems;
      showToast(`Community lost ${lost} items!`, 'drop-toast');
    }
  }
});

// ── Pearl Event ────────────────────────────────────────────────────────────

socket.on('pearl_event', (data) => {
  state.pearlActive = data.active;

  if (data.active && !state.hasPearl) {
    if (data.pearlEventIndex != null) state.pearlEventIndex = data.pearlEventIndex;
    if (data.mystery != null) state.pearlMystery = data.mystery;
    state.pearlSecondsLeft = 30;
    showPearlOverlay();
  } else {
    hidePearlOverlay();
    $('#trade-confirm-overlay').classList.remove('active');
  }
});

function showPearlOverlay() {
  const overlay = $('#pearl-overlay');
  overlay.classList.add('active');

  // Update overlay text based on event index
  if (state.pearlEventIndex === 0) {
    $('.pearl-title').textContent = "The Merchant's Offer";
    $('.pearl-subtitle').innerHTML = '"I have found a Pearl of Great Price... and it costs <strong>everything</strong>."';
  } else {
    $('.pearl-title').textContent = "The Merchant Returns";
    $('.pearl-subtitle').innerHTML = '"The Pearl is still available... but the offer has changed."';
  }

  updatePearlTimer();
  renderPearlActions();
}

function hidePearlOverlay() {
  $('#pearl-overlay').classList.remove('active');
}

function updatePearlTimer() {
  $('#pearl-timer').textContent = `${state.pearlSecondsLeft}s remaining`;
}

function renderPearlActions() {
  const area = $('#pearl-action-area');
  area.innerHTML = '';

  if (state.inventory.length === 0) {
    // Can buy!
    const btn = document.createElement('button');
    btn.className = 'btn btn-pearl';
    btn.textContent = 'Buy the Pearl';
    btn.addEventListener('click', () => {
      socket.emit('buy_pearl');
    });
    area.appendChild(btn);
  } else {
    // Show what the pearl gives (unless mystery)
    if (!state.pearlMystery) {
      const rewardInfo = document.createElement('div');
      rewardInfo.className = 'pearl-reward-preview';
      if (state.pearlEventIndex === 0) {
        rewardInfo.innerHTML = '<div class="pearl-reward-line">+1000 pts &bull; x2 multiplier</div>';
      } else {
        rewardInfo.innerHTML = '<div class="pearl-reward-line">+500 pts &bull; x1.5 multiplier</div>';
      }
      area.appendChild(rewardInfo);
    } else {
      const mysteryInfo = document.createElement('div');
      mysteryInfo.className = 'pearl-reward-preview mystery';
      mysteryInfo.innerHTML = '<div class="pearl-reward-line">It costs everything. What it gives... you\'ll find out.</div>';
      area.appendChild(mysteryInfo);
    }

    // Trade Everything button
    const tradeBtn = document.createElement('button');
    tradeBtn.className = 'btn btn-pearl';
    tradeBtn.textContent = 'Trade Everything';
    tradeBtn.addEventListener('click', () => {
      hidePearlOverlay();
      showTradeConfirm();
    });
    area.appendChild(tradeBtn);

    // Or drop one at a time
    const altBtn = document.createElement('button');
    altBtn.className = 'btn btn-let-go';
    altBtn.style.marginTop = '8px';
    altBtn.textContent = 'Drop Items One by One';
    altBtn.addEventListener('click', () => {
      hidePearlOverlay();
      showToast('Tap items in your inventory to drop them', 'pearl-toast');
    });
    area.appendChild(altBtn);
  }
}

function showTradeConfirm() {
  const overlay = $('#trade-confirm-overlay');
  const list = $('#trade-item-list');
  list.innerHTML = '';

  let totalRegret = 0;
  for (const item of state.inventory) {
    const regret = Math.ceil(item.basePoints * 0.2);
    totalRegret += regret;
    const row = document.createElement('div');
    row.className = 'trade-item-row';
    row.innerHTML = `<span class="trade-item-emoji">${item.emoji}</span> <span class="trade-item-name">${item.name}</span> <span class="trade-item-cost">-${regret} pts</span>`;
    list.appendChild(row);
  }

  const costEl = $('#trade-total-cost');
  if (state.pearlMystery) {
    costEl.textContent = `Trade ${state.inventory.length} items (lose ${totalRegret} pts) for the Pearl?`;
  } else {
    const rewardText = state.pearlEventIndex === 0 ? '+1000 pts, x2 multiplier' : '+500 pts, x1.5 multiplier';
    costEl.textContent = `Trade ${state.inventory.length} items (lose ${totalRegret} pts) for the Pearl? (${rewardText})`;
  }

  overlay.classList.add('active');
}

$('#trade-cancel').addEventListener('click', () => {
  $('#trade-confirm-overlay').classList.remove('active');
  // Re-show pearl overlay if pearl is still active
  if (state.pearlActive && !state.hasPearl) {
    showPearlOverlay();
  }
});

$('#trade-confirm').addEventListener('click', () => {
  $('#trade-confirm-overlay').classList.remove('active');
  socket.emit('trade_all_for_pearl');
});

$('#pearl-indicator').addEventListener('click', () => {
  if (state.pearlActive && !state.hasPearl) showPearlOverlay();
});

$('#close-pearl-btn').addEventListener('click', () => {
  hidePearlOverlay();
});

// ── Pearl Acquired ─────────────────────────────────────────────────────────

socket.on('pearl_acquired', (data) => {
  state.hasPearl = true;
  state.score = data.score;
  state.inventory = [];
  updateScore(data.score);
  renderInventory();

  hidePearlOverlay();
  $('#trade-confirm-overlay').classList.remove('active');

  // Post-pearl experience change
  $('#game-screen').classList.add('pearl-bearer');
  $('#pearl-bearer-banner').style.display = 'block';
  $('#offer-label').textContent = 'Blessings';

  // Dynamic celebration perks
  const perksEl = $('#celebration-perks');
  perksEl.innerHTML = '';
  const rewards = data.rewards || { base: 1000, multiplier: 2 };
  perksEl.innerHTML = `
    <div class="perk"><span class="perk-icon">💎</span> +${rewards.base} Points</div>
    <div class="perk"><span class="perk-icon">✨</span> x${rewards.multiplier} Score Multiplier</div>
    <div class="perk"><span class="perk-icon">👑</span> Pearl Bearer Title</div>
  `;

  // Show celebration
  $('#celebration-overlay').classList.add('active');
  $('#pearl-indicator').classList.add('acquired');
});

$('#celebration-close').addEventListener('click', () => {
  $('#celebration-overlay').classList.remove('active');
});

socket.on('player_got_pearl', (data) => {
  if (data.name !== state.playerName) {
    showToast(`${data.avatar} ${data.name} got the Pearl!`, 'pearl-toast');
  }
});

// ── Pause / Resume ─────────────────────────────────────────────────────────

socket.on('game_paused', () => {
  $('#paused-overlay').classList.add('active');
});

socket.on('game_resumed', () => {
  $('#paused-overlay').classList.remove('active');
});

// ── Round End ──────────────────────────────────────────────────────────────

socket.on('round_end', (data) => {
  const { leaderboard, stats, playerStats } = data;

  // Find my entry
  const me = leaderboard.find(p => p.name === state.playerName);
  const myRank = leaderboard.indexOf(me) + 1;

  $('#final-score').textContent = me ? me.score : state.score;

  // Pearl badge
  const badgeArea = $('#pearl-badge-area');
  badgeArea.innerHTML = '';
  if (state.hasPearl) {
    badgeArea.innerHTML = '<div class="pearl-bearer-badge">🦪 Pearl Bearer</div>';
  }

  // Personal stats
  const personalEl = $('#end-personal-stats');
  personalEl.innerHTML = '';
  const myStats = playerStats?.[state.playerName];
  if (myStats) {
    let html = '<div class="personal-stats-title">Your Journey</div>';
    html += `<div class="personal-stat-line">You collected <strong>${myStats.totalItemsPicked}</strong> items</div>`;
    html += `<div class="personal-stat-line">You dropped <strong>${myStats.totalItemsDropped}</strong> items</div>`;
    if (myStats.mostValuableDropped) {
      html += `<div class="personal-stat-line">Biggest sacrifice: ${myStats.mostValuableDropped.emoji} ${myStats.mostValuableDropped.name} (${myStats.mostValuableDropped.basePoints} pts)</div>`;
    }
    html += `<div class="personal-stat-line">Pearl: <strong>${myStats.hadPearl ? 'Yes' : 'No'}</strong></div>`;
    personalEl.innerHTML = html;
  }

  // Stats
  const statsEl = $('#end-stats');
  statsEl.innerHTML = `
    <div class="end-stat"><div class="label">Rank</div><div class="value">#${myRank}</div></div>
    <div class="end-stat"><div class="label">Players</div><div class="value">${stats.totalPlayers}</div></div>
    <div class="end-stat"><div class="label">Pearl Bearers</div><div class="value">${stats.pearlBearers}</div></div>
    <div class="end-stat"><div class="label">Avg Score</div><div class="value">${stats.avgScore}</div></div>
  `;

  // Reflection
  const reflection = REFLECTIONS[Math.floor(Math.random() * REFLECTIONS.length)];
  $('#end-reflection').textContent = reflection;

  // Leaderboard
  const lbEl = $('#end-leaderboard');
  lbEl.innerHTML = '<h3>Leaderboard</h3>';
  leaderboard.forEach((entry, i) => {
    const row = document.createElement('div');
    row.className = 'leaderboard-row' +
      (entry.name === state.playerName ? ' me' : '') +
      (entry.hasPearl ? ' has-pearl' : '');
    row.innerHTML = `
      <span class="lb-rank ${i < 3 ? 'top' : ''}">${i + 1}</span>
      <span class="lb-avatar">${entry.avatar}</span>
      <span class="lb-name">${entry.name}</span>
      <span class="lb-score">${entry.score}</span>
      ${entry.hasPearl ? '<span class="lb-pearl-icon">🦪</span>' : ''}
    `;
    lbEl.appendChild(row);
  });

  hidePearlOverlay();
  $('#trade-confirm-overlay').classList.remove('active');
  $('#celebration-overlay').classList.remove('active');
  $('#paused-overlay').classList.remove('active');
  $('#game-screen').classList.remove('pearl-bearer');
  $('#pearl-bearer-banner').style.display = 'none';
  $('#drop-modal').classList.remove('active');
  showScreen('end-screen');
});

// ── Reset ──────────────────────────────────────────────────────────────────

socket.on('game_reset', () => {
  state.inventory = [];
  state.score = 0;
  state.hasPearl = false;
  state.completedSets = [];
  state.currentOffer = null;
  state.pearlActive = false;
  state.pearlEventIndex = -1;
  state.pearlMystery = false;
  state.communityItems = 0;
  state.communityBonus = 0;
  hidePearlOverlay();
  $('#trade-confirm-overlay').classList.remove('active');
  $('#celebration-overlay').classList.remove('active');
  $('#paused-overlay').classList.remove('active');
  $('#game-screen').classList.remove('pearl-bearer');
  $('#pearl-bearer-banner').style.display = 'none';
  $('#drop-modal').classList.remove('active');
  showScreen('lobby-screen');
});

// ── Errors ─────────────────────────────────────────────────────────────────

socket.on('action_error', (data) => {
  showToast(data.message, 'error-toast');
});

socket.on('cosmetic_unlock', (data) => {
  showToast(`Cosmetic unlocked: ${data.type}!`, 'score-toast');
});

// ── Toast Notifications ────────────────────────────────────────────────────

function showToast(msg, cls = '') {
  const container = $('#toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${cls}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// ── Disconnect handling ────────────────────────────────────────────────────

socket.on('disconnect', () => {
  showToast('Connection lost. Reconnecting...', 'error-toast');
});

function returnToJoin(message) {
  state.roomCode = null;
  document.querySelectorAll('.active').forEach(element => element.classList.remove('active'));
  showScreen('join-screen');
  joinBtn.textContent = 'Join Game';
  checkJoinReady();
  showToast(message);
}

socket.on('room_closed', () => returnToJoin('The host closed the room.'));
socket.on('connect', () => {
  if (!state.roomCode) return;
  if (socket.recovered) showToast('Reconnected!', 'score-toast');
  else returnToJoin('Your connection expired. Ask your teacher for the next room.');
});
