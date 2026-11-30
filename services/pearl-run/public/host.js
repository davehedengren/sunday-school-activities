/* ── Pearl Run – Host Dashboard ──────────────────────────────────────────── */

const socket = io();

const $ = (sel) => document.querySelector(sel);

let roomCode = null;
let phase = 'lobby';
let playerCount = 0;

// ── Create Room ────────────────────────────────────────────────────────────

$('#create-room-btn').addEventListener('click', () => {
  const roundSeconds = parseInt($('#cfg-round-length').value);
  const inventorySize = parseInt($('#cfg-inventory').value);
  const offerIntervalMs = parseInt($('#cfg-offer-interval').value);
  const pearlTimesStr = $('#cfg-pearl-times').value;
  const pearlTimesSeconds = pearlTimesStr.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));

  const pearlMystery = $('#cfg-mystery-pearl').checked;
  const config = { roundSeconds, inventorySize, offerIntervalMs, pearlTimesSeconds, pearlMystery };

  socket.emit('create_room', config, (res) => {
    if (res.success) {
      roomCode = res.code;
      $('#host-room-code').textContent = roomCode;
      const joinUrl = new URL('/', location.origin);
      joinUrl.searchParams.set('room', roomCode);
      $('#join-link').href = joinUrl.href;
      $('#join-link').textContent = joinUrl.href;
      $('#setup-screen').style.display = 'none';
      $('#dashboard-screen').style.display = 'block';
      setPhase('lobby');
    } else {
      showToast(res.error || 'Could not create a room', 'error-toast');
    }
  });
});

// ── Controls ───────────────────────────────────────────────────────────────

$('#start-btn').addEventListener('click', () => {
  socket.emit('host_start');
  setPhase('playing');
});

$('#pause-btn').addEventListener('click', () => {
  socket.emit('host_pause');
  if (phase === 'playing') {
    setPhase('paused');
  } else if (phase === 'paused') {
    setPhase('playing');
  }
});

$('#pearl-btn').addEventListener('click', () => {
  socket.emit('host_pearl_now');
  showToast('Pearl event triggered!', 'pearl-toast');
});

$('#end-btn').addEventListener('click', () => {
  if (confirm('End this round and show the results?')) socket.emit('host_end');
});
$('#close-room-btn').addEventListener('click', () => {
  if (confirm('Close this room for everyone?')) socket.emit('host_close');
});
socket.on('room_closed', () => location.reload());
socket.on('connect', () => {
  if (roomCode && !socket.recovered) location.reload();
});
socket.on('disconnect', () => showToast('Connection lost. Reconnecting…', 'error-toast'));

$('#reset-btn').addEventListener('click', () => {
  if (confirm('Reset the game? All progress will be lost.')) {
    socket.emit('host_reset');
    setPhase('lobby');
  }
});

function setPhase(p) {
  phase = p;
  const badge = $('#phase-badge');
  badge.textContent = p.charAt(0).toUpperCase() + p.slice(1);
  badge.className = 'host-phase-badge ' + p;

  $('#start-btn').disabled = (p !== 'lobby' && p !== 'ended');
  $('#pause-btn').disabled = (p !== 'playing' && p !== 'paused');
  $('#pearl-btn').disabled = (p !== 'playing');
  $('#reset-btn').disabled = (p === 'lobby');
  $('#end-btn').disabled = !['playing', 'paused'].includes(p);

  if (p === 'paused') {
    $('#pause-btn').textContent = 'Resume';
  } else {
    $('#pause-btn').textContent = 'Pause';
  }

  if (p === 'ended') {
    $('#start-btn').textContent = 'New Round';
  } else {
    $('#start-btn').textContent = 'Start Round';
  }
}

// ── Player Events ──────────────────────────────────────────────────────────

socket.on('player_joined', (data) => {
  playerCount = data.playerCount;
  $('#stat-players').textContent = playerCount;
  showToast(`${data.avatar} ${data.name} joined!`, 'score-toast');
});

socket.on('player_left', (data) => {
  playerCount = data.playerCount;
  $('#stat-players').textContent = playerCount;
});

socket.on('player_got_pearl', (data) => {
  showToast(`${data.avatar} ${data.name} got the Pearl!`, 'pearl-toast');
});

// ── Tick ───────────────────────────────────────────────────────────────────

socket.on('tick', (data) => {
  const remaining = data.remaining;
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timerEl = $('#host-timer');
  timerEl.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
  timerEl.classList.toggle('warning', remaining <= 30);

  // Leaderboard
  renderLeaderboard(data.leaderboard);

  // Stats
  const pearlCount = data.leaderboard.filter(p => p.hasPearl).length;
  const topScore = data.leaderboard.length > 0 ? data.leaderboard[0].score : 0;
  $('#stat-players').textContent = data.leaderboard.length;
  $('#stat-pearls').textContent = pearlCount;
  $('#stat-top-score').textContent = topScore;
});

function renderLeaderboard(entries) {
  const container = $('#host-lb-rows');
  container.innerHTML = '';

  if (entries.length === 0) {
    container.innerHTML = '<div style="color:var(--text-dim);text-align:center;padding:20px;">No players yet</div>';
    return;
  }

  entries.forEach((entry, i) => {
    const row = document.createElement('div');
    row.className = 'host-lb-row' + (entry.hasPearl ? ' has-pearl' : '');
    row.innerHTML = `
      <span class="lb-rank ${i < 3 ? 'top' : ''}">${i + 1}</span>
      <span class="lb-avatar">${entry.avatar}</span>
      <span class="lb-name">${entry.name}</span>
      <span style="color:var(--text-dim);font-size:0.8rem;">${entry.itemCount} items</span>
      <span class="lb-score">${entry.score}</span>
      ${entry.hasPearl ? '<span class="lb-pearl-icon">🦪</span>' : ''}
    `;
    container.appendChild(row);
  });
}

// ── Round End ──────────────────────────────────────────────────────────────

socket.on('round_end', (data) => {
  setPhase('ended');
  $('#host-timer').textContent = 'Round complete';
  renderLeaderboard(data.leaderboard);

  const pearlCount = data.leaderboard.filter(p => p.hasPearl).length;
  const topScore = data.leaderboard.length > 0 ? data.leaderboard[0].score : 0;
  $('#stat-pearls').textContent = pearlCount;
  $('#stat-top-score').textContent = topScore;
});

// ── Reset ──────────────────────────────────────────────────────────────────

socket.on('game_reset', () => {
  setPhase('lobby');
  $('#host-timer').textContent = '--:--';
  $('#stat-pearls').textContent = '0';
  $('#stat-top-score').textContent = '0';
  $('#host-lb-rows').innerHTML = '<div style="color:var(--text-dim);text-align:center;padding:20px;">Waiting for players...</div>';
});

// ── Toast ──────────────────────────────────────────────────────────────────

function showToast(msg, cls = '') {
  const container = $('#toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${cls}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}
