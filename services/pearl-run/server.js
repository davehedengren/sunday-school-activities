const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const itemData = require('./items.json');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 16 * 1024,
  connectionStateRecovery: { maxDisconnectionDuration: 60000 },
  pingInterval: 10000,
  pingTimeout: 5000,
});

app.disable('x-powered-by');
app.get('/health', (_req, res) => res.json({ ok: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/host', (req, res) => res.sendFile(path.join(__dirname, 'public', 'host.html')));

// ── State ──────────────────────────────────────────────────────────────────────

const rooms = new Map();
const disconnectTimers = new Map();

const AVATARS = ['😎','🦊','🐱','🐶','🦁','🐼','🐸','🦄','🐙','🎃','👾','🤖','🦖','🐝','🦋','🐬','🦜','🐧','🦉','🌸'];

const NAMES = [
  'Captain','Rocket','Blaze','Shadow','Pixel','Flash','Ace','Bolt',
  'Dash','Echo','Nova','Storm','Comet','Spark','Arrow','Phoenix',
  'Frost','Ember','Ripple','Scout','Zippy','Turbo','Orbit','Breeze',
];

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  if (rooms.has(code)) return generateRoomCode();
  return code;
}

function createRoom(hostSocketId) {
  const code = generateRoomCode();
  const room = {
    code,
    hostSocketId,
    players: new Map(),
    config: {
      inventorySize: 6,
      roundSeconds: 360,
      offerIntervalMs: 10000,
      pearlTimesSeconds: [120, 240],
      pearlMystery: false,
    },
    state: {
      phase: 'lobby', // lobby | playing | paused | ended
      startedAt: null,
      elapsed: 0,
      offerCounter: 0,
      pearlActive: false,
      pearlTriggeredTimes: new Set(),
      pearlEventIndex: 0,
      currentPearlEventIndex: -1,
      offerTimer: null,
      tickTimer: null,
    },
  };
  rooms.set(code, room);
  return room;
}

// ── Item Helpers ───────────────────────────────────────────────────────────────

const allItems = itemData.items;
const sets = itemData.sets;

function weightedRandomItems(count, player, elapsed, roundSeconds) {
  // Adjust rarity weights based on time (rarer items later)
  const progress = Math.min(elapsed / roundSeconds, 1);
  const weights = {
    common: 60 - progress * 20,
    uncommon: 30 + progress * 10,
    rare: 10 + progress * 10,
  };

  // If player is close to completing a set, boost missing pieces
  const boostedIds = new Set();
  for (const [setId, setDef] of Object.entries(sets)) {
    const owned = setDef.items.filter(id => player.inventory.some(inv => inv.id === id));
    if (owned.length === setDef.items.length - 1) {
      const missing = setDef.items.find(id => !player.inventory.some(inv => inv.id === id));
      if (missing) boostedIds.add(missing);
    }
  }

  // Luck boost effect
  const hasLuck = player.inventory.some(i => i.effect?.type === 'luck_boost');
  if (hasLuck) {
    weights.uncommon += 10;
    weights.rare += 10;
    weights.common -= 20;
  }

  // Build weighted pool
  const pool = [];
  for (const item of allItems) {
    let w = weights[item.rarity] || 10;
    if (boostedIds.has(item.id)) w *= 3;
    // Don't offer items the player already has (prevent duplicates)
    if (player.inventory.some(inv => inv.id === item.id)) {
      w *= 0.1; // Drastically reduce but don't eliminate
    }
    pool.push({ item, weight: w });
  }

  const picked = [];
  while (picked.length < count && pool.length) {
    let draw = Math.random() * pool.reduce((sum, entry) => sum + entry.weight, 0);
    let index = 0;
    while (index < pool.length - 1 && draw >= pool[index].weight) {
      draw -= pool[index].weight;
      index++;
    }
    picked.push({ ...pool.splice(index, 1)[0].item });
  }

  return picked;
}

// ── Scoring ────────────────────────────────────────────────────────────────────

function calculateScore(player, communityBonus = 0) {
  let score = 0;
  const inv = player.inventory;

  // Base points from inventory
  for (const item of inv) {
    let pts = item.basePoints + (item.bonusPoints || 0);

    // Category buff from other items
    for (const other of inv) {
      if (other.id !== item.id && other.effect?.type === 'buff_category' && other.effect.category === item.category) {
        pts += other.effect.bonus;
      }
    }

    // Conditional bonus: inventory not full
    if (item.effect?.type === 'conditional_bonus' && item.effect.condition === 'inventory_not_full') {
      if (inv.length < player.inventorySize) {
        pts += item.effect.bonus;
      }
    }

    score += pts;
  }

  // Set bonuses
  for (const [setId, setDef] of Object.entries(sets)) {
    const hasAll = setDef.items.every(id => inv.some(i => i.id === id));
    if (hasAll) score += setDef.bonus;
  }

  // Scripture highlight sacrifice bonus
  const scriptureHighlight = inv.find(i => i.id === 'scripture_highlight');
  if (scriptureHighlight) {
    score += (player.droppedCount || 0) * 5;
  }

  // Double next skill (applied at pick time, tracked in player.doubleNextSkill)
  // Points per minute from chore_streak
  const choreStreak = inv.find(i => i.id === 'chore_streak');
  if (choreStreak) {
    const heldSeconds = Math.max(0, player.elapsedSincePickup - choreStreak.pickedAt);
    score += Math.floor((heldSeconds / 60) * 10);
  }

  // Community bonus
  score += communityBonus;

  // Pearl multiplier — tiered by event index
  let pearlBase = 0;
  let pearlMult = 1;
  if (player.hasPearl) {
    if (player.pearlEventIndex === 0) {
      pearlBase = 1000;
      pearlMult = 2;
    } else {
      pearlBase = 500;
      pearlMult = 1.5;
    }
  }
  score = Math.floor(score * pearlMult);
  score += pearlBase;

  // Subtract regret costs
  score -= player.regretCost || 0;

  return Math.max(0, score);
}

function getPearlRewards(pearlEventIndex) {
  if (pearlEventIndex === 0) {
    return { base: 1000, multiplier: 2 };
  }
  return { base: 500, multiplier: 1.5 };
}

function getCommunityBonus(room) {
  let communityItems = 0;
  for (const [id, player] of room.players) {
    communityItems += player.inventory.length;
  }
  return communityItems * 2;
}

function getCompletedSets(player) {
  const completed = [];
  for (const [setId, setDef] of Object.entries(sets)) {
    const hasAll = setDef.items.every(id => player.inventory.some(i => i.id === id));
    if (hasAll) completed.push({ id: setId, ...setDef });
  }
  return completed;
}

// ── Game Tick ──────────────────────────────────────────────────────────────────

function startRound(room) {
  room.state.phase = 'playing';
  room.state.startedAt = Date.now();
  room.state.elapsed = 0;
  room.state.offerCounter = 0;
  room.state.pearlActive = false;
  room.state.pearlTriggeredTimes = new Set();
  room.state.pearlEventIndex = 0;
  room.state.currentPearlEventIndex = -1;

  // Reset all players
  for (const [id, player] of room.players) {
    player.inventory = [];
    player.score = 0;
    player.hasPearl = false;
    player.multipliers = {};
    player.droppedCount = 0;
    player.regretCost = 0;
    player.totalItemsPicked = 0;
    player.totalItemsDropped = 0;
    player.mostValuableDropped = null;
    player.doubleNextSkill = false;
    player.betterOffersLeft = 0;
    player.elapsedSincePickup = 0;
    player.currentOffer = null;
    player.pearlTime = null;
    player.pearlEventIndex = -1;
  }

  io.to(room.code).emit('round_start', {
    roundSeconds: room.config.roundSeconds,
    inventorySize: room.config.inventorySize,
  });

  // Send first offers
  sendOffersToAll(room);

  // Offer tick
  room.state.offerTimer = setInterval(() => {
    if (room.state.phase !== 'playing') return;
    sendOffersToAll(room);
  }, room.config.offerIntervalMs);

  // Game tick (1s) for timer + pearl events + score updates
  room.state.tickTimer = setInterval(() => {
    if (room.state.phase !== 'playing') return;

    room.state.elapsed = Math.floor((Date.now() - room.state.startedAt) / 1000);

    // Calculate community bonus
    let communityItems = 0;
    for (const [id, player] of room.players) {
      communityItems += player.inventory.length;
    }
    const communityBonus = communityItems * 2;

    // Update elapsed for chore streak
    for (const [id, player] of room.players) {
      player.elapsedSincePickup = room.state.elapsed;
      player.score = calculateScore(player, communityBonus);
    }

    // Check pearl event times
    for (const pearlTime of room.config.pearlTimesSeconds) {
      if (room.state.elapsed >= pearlTime && !room.state.pearlTriggeredTimes.has(pearlTime)) {
        room.state.pearlTriggeredTimes.add(pearlTime);
        triggerPearlEvent(room);
      }
    }

    if (room.state.pearlActive && room.state.elapsed >= room.state.pearlEndsAt) {
      room.state.pearlActive = false;
      io.to(room.code).emit('pearl_event', { active: false });
    }

    // Send time + leaderboard
    const leaderboard = getLeaderboard(room);
    io.to(room.code).emit('tick', {
      elapsed: room.state.elapsed,
      remaining: room.config.roundSeconds - room.state.elapsed,
      leaderboard,
      pearlActive: room.state.pearlActive,
      pearlRemaining: Math.max(0, room.state.pearlEndsAt - room.state.elapsed) || 0,
      communityItems,
      communityBonus,
    });

    // Check round end
    if (room.state.elapsed >= room.config.roundSeconds) {
      endRound(room);
    }
  }, 1000);
}

function sendOffersToAll(room) {
  room.state.offerCounter++;
  for (const [socketId, player] of room.players) {
    const choiceCount = player.betterOffersLeft > 0 ? 4 : 3;
    if (player.betterOffersLeft > 0) player.betterOffersLeft--;

    const items = weightedRandomItems(choiceCount, player, room.state.elapsed, room.config.roundSeconds);
    const offer = {
      offerId: room.state.offerCounter,
      items,
      secondsLeft: room.config.offerIntervalMs / 1000,
    };
    player.currentOffer = offer;
    io.to(socketId).emit('offer', offer);
  }
}

function triggerPearlEvent(room) {
  if (room.state.pearlActive) return;
  room.state.pearlActive = true;
  room.state.pearlEndsAt = room.state.elapsed + 30;
  room.state.currentPearlEventIndex = room.state.pearlEventIndex;
  room.state.pearlEventIndex++;

  io.to(room.code).emit('pearl_event', {
    active: true,
    pearlEventIndex: room.state.currentPearlEventIndex,
    mystery: room.config.pearlMystery,
  });


}

function getLeaderboard(room) {
  const entries = [];
  for (const [id, player] of room.players) {
    entries.push({
      name: player.name,
      avatar: player.avatar,
      score: player.score,
      hasPearl: player.hasPearl,
      itemCount: player.inventory.length,
    });
  }
  entries.sort((a, b) => b.score - a.score);
  return entries;
}

function endRound(room) {
  room.state.phase = 'ended';
  clearInterval(room.state.offerTimer);
  clearInterval(room.state.tickTimer);

  // Calculate final community bonus
  let communityItems = 0;
  for (const [id, player] of room.players) {
    communityItems += player.inventory.length;
  }
  const communityBonus = communityItems * 2;

  // Final score calc
  for (const [id, player] of room.players) {
    player.score = calculateScore(player, communityBonus);
  }

  const leaderboard = getLeaderboard(room);
  const pearlBearers = leaderboard.filter(p => p.hasPearl).length;

  // Stats
  const stats = {
    totalPlayers: room.players.size,
    pearlBearers,
    avgScore: Math.round(leaderboard.reduce((s, p) => s + p.score, 0) / Math.max(1, leaderboard.length)),
    topScore: leaderboard[0]?.score || 0,
  };

  // Build per-player stats map (keyed by player name)
  const playerStats = Object.create(null);
  for (const [id, player] of room.players) {
    playerStats[player.name] = {
      totalItemsPicked: player.totalItemsPicked,
      totalItemsDropped: player.totalItemsDropped,
      mostValuableDropped: player.mostValuableDropped,
      hadPearl: player.hasPearl,
    };
  }

  io.to(room.code).emit('round_end', { leaderboard, stats, playerStats });
}

function pauseRound(room) {
  room.state.phase = 'paused';
  io.to(room.code).emit('game_paused');
}

function resumeRound(room) {
  // Adjust startedAt to account for pause duration
  room.state.startedAt = Date.now() - room.state.elapsed * 1000;
  room.state.phase = 'playing';
  io.to(room.code).emit('game_resumed');
}

// ── Socket Handlers ────────────────────────────────────────────────────────────

io.on('connection', (socket) => {
  let currentRoom = rooms.get(socket.data.roomCode);
  let isHost = currentRoom?.hostSocketId === socket.id;
  clearTimeout(disconnectTimers.get(socket.id));
  disconnectTimers.delete(socket.id);

  function boundedInteger(value, fallback, min, max) {
    return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : fallback;
  }

  function closeRoom(room) {
    clearInterval(room.state.offerTimer);
    clearInterval(room.state.tickTimer);
    room.state.phase = 'closed';
    rooms.delete(room.code);
    io.to(room.code).emit('room_closed');
    io.in(room.code).socketsLeave(room.code);
  }

  // ── Host Events ──

  socket.on('create_room', (config, callback) => {
    if (typeof callback !== 'function') return;
    if (currentRoom && rooms.get(currentRoom.code) === currentRoom) return callback({ success: false, error: 'You already have a room.' });
    const room = createRoom(socket.id);
    if (config && typeof config === 'object') {
      room.config.roundSeconds = boundedInteger(config.roundSeconds, 360, 120, 600);
      room.config.inventorySize = boundedInteger(config.inventorySize, 6, 4, 10);
      room.config.offerIntervalMs = boundedInteger(config.offerIntervalMs, 10000, 5000, 20000);
      if (Array.isArray(config.pearlTimesSeconds)) {
        room.config.pearlTimesSeconds = [...new Set(config.pearlTimesSeconds.filter(t => Number.isInteger(t) && t > 0 && t < room.config.roundSeconds))].slice(0, 12);
      }
      room.config.pearlMystery = config.pearlMystery === true;
    }
    socket.data.roomCode = room.code;
    currentRoom = room;
    isHost = true;
    socket.join(room.code);
    callback({ success: true, code: room.code, config: room.config });
  });

  socket.on('host_close', () => {
    if (currentRoom && isHost && rooms.get(currentRoom.code) === currentRoom) {
      closeRoom(currentRoom);
      currentRoom = null;
      isHost = false;
      delete socket.data.roomCode;
    }
  });

  socket.on('host_end', () => {
    if (currentRoom && isHost && ['playing', 'paused'].includes(currentRoom.state.phase)) endRound(currentRoom);
  });

  socket.on('host_start', () => {
    if (!currentRoom || !isHost) return;
    if (currentRoom.state.phase !== 'lobby' && currentRoom.state.phase !== 'ended') return;
    startRound(currentRoom);
  });

  socket.on('host_pause', () => {
    if (!currentRoom || !isHost) return;
    if (currentRoom.state.phase === 'playing') {
      pauseRound(currentRoom);
    } else if (currentRoom.state.phase === 'paused') {
      resumeRound(currentRoom);
    }
  });

  socket.on('host_pearl_now', () => {
    if (!currentRoom || !isHost) return;
    if (currentRoom.state.phase === 'playing') {
      triggerPearlEvent(currentRoom);
    }
  });

  socket.on('host_reset', () => {
    if (!currentRoom || !isHost) return;
    clearInterval(currentRoom.state.offerTimer);
    clearInterval(currentRoom.state.tickTimer);
    currentRoom.state.phase = 'lobby';
    currentRoom.state.pearlActive = false;
    for (const [id, player] of currentRoom.players) {
      player.inventory = [];
      player.score = 0;
      player.hasPearl = false;
      player.droppedCount = 0;
      player.regretCost = 0;
    }
    io.to(currentRoom.code).emit('game_reset');
  });

  // ── Player Events ──

  socket.on('join_room', (input, callback) => {
    if (typeof callback !== 'function') return;
    if (currentRoom && rooms.get(currentRoom.code) === currentRoom) return callback({ success: false, error: 'You already joined a room.' });
    const { name, avatar } = input || {};
    const code = typeof input?.code === 'string' ? input.code.toUpperCase().trim() : '';
    const room = rooms.get(code);
    if (!room) return callback({ success: false, error: 'Room not found' });
    if (room.state.phase !== 'lobby') return callback({ success: false, error: 'Game already in progress' });
    if (room.players.size >= 30) return callback({ success: false, error: 'Room is full' });

    // Sanitize name
    const requestedName = typeof name === 'string' ? name.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16) : '';
    const baseName = requestedName || NAMES[Math.floor(Math.random() * NAMES.length)];
    const inUse = new Set([...room.players.values()].map(p => p.name.toLowerCase()));
    let safeName = baseName;
    for (let suffix = 2; inUse.has(safeName.toLowerCase()); suffix++) {
      const ending = ' ' + suffix;
      safeName = baseName.slice(0, 16 - ending.length) + ending;
    }
    const safeAvatar = AVATARS.includes(avatar) ? avatar : AVATARS[Math.floor(Math.random() * AVATARS.length)];

    const player = {
      name: safeName,
      avatar: safeAvatar,
      inventory: [],
      inventorySize: room.config.inventorySize,
      score: 0,
      hasPearl: false,
      multipliers: {},
      droppedCount: 0,
      regretCost: 0,
      totalItemsPicked: 0,
      totalItemsDropped: 0,
      mostValuableDropped: null,
      doubleNextSkill: false,
      betterOffersLeft: 0,
      elapsedSincePickup: 0,
      currentOffer: null,
      pearlTime: null,
      pearlEventIndex: -1,
    };

    socket.data.roomCode = code;
    isHost = false;
    room.players.set(socket.id, player);
    currentRoom = room;
    socket.join(room.code);

    callback({
      success: true,
      player: { name: safeName, avatar: safeAvatar },
      config: room.config,
    });

    // Notify host
    io.to(room.hostSocketId).emit('player_joined', {
      name: safeName,
      avatar: safeAvatar,
      playerCount: room.players.size,
    });

    // Update all players with new player list
    const playerList = [];
    for (const [, p] of room.players) {
      playerList.push({ name: p.name, avatar: p.avatar });
    }
    io.to(room.code).emit('player_list', playerList);
  });

  socket.on('pick_item', (input) => {
    const { offerId, itemId } = input || {};
    if (!currentRoom) return;
    const player = currentRoom.players.get(socket.id);
    if (!player || currentRoom.state.phase !== 'playing') return;
    if (!player.currentOffer || player.currentOffer.offerId !== offerId) return;

    const item = player.currentOffer.items.find(i => i.id === itemId);
    if (!item) return;

    if (player.inventory.length >= player.inventorySize) {
      socket.emit('action_error', { message: 'Inventory full! Drop something first.' });
      return;
    }

    // Apply pick-time effects
    let bonusPoints = 0;

    // Double next skill
    if (player.doubleNextSkill && item.category === 'skill') {
      bonusPoints = item.basePoints; // Double it
      player.doubleNextSkill = false;
    }

    // Check if this item grants double next skill
    if (item.effect?.type === 'double_next_category' && item.effect.category === 'skill') {
      player.doubleNextSkill = true;
    }

    // Better offers
    if (item.effect?.type === 'better_offers') {
      player.betterOffersLeft = (player.betterOffersLeft || 0) + (item.effect.count || 3);
    }

    // Add to inventory
    const invItem = { ...item, bonusPoints, pickedAt: currentRoom.state.elapsed };
    player.inventory.push(invItem);
    player.totalItemsPicked++;
    player.currentOffer = null;

    // Recalculate score
    player.score = calculateScore(player, getCommunityBonus(currentRoom));

    // Check completed sets
    const completedSets = getCompletedSets(player);

    socket.emit('inventory_update', {
      inventory: player.inventory,
      score: player.score,
      completedSets,
    });

    // Check cosmetics (service token glow)
    const serviceCount = player.inventory.filter(i => i.id === 'service_token').length;
    if (serviceCount >= 3) {
      socket.emit('cosmetic_unlock', { type: 'glow' });
    }
  });

  socket.on('skip_offer', (input) => {
    const { offerId } = input || {};
    if (!currentRoom) return;
    const player = currentRoom.players.get(socket.id);
    if (!player) return;
    if (player.currentOffer?.offerId === offerId) {
      player.currentOffer = null;
    }
  });

  socket.on('drop_item', (input) => {
    const { itemId } = input || {};
    if (!currentRoom) return;
    const player = currentRoom.players.get(socket.id);
    if (!player || currentRoom.state.phase !== 'playing') return;

    const idx = player.inventory.findIndex(i => i.id === itemId);
    if (idx === -1) return;

    const item = player.inventory[idx];
    player.inventory.splice(idx, 1);

    // Regret cost: lose 20% of the item's base points as penalty
    const regret = Math.ceil(item.basePoints * 0.2);
    player.regretCost += regret;
    player.droppedCount++;
    player.totalItemsDropped++;

    // Track most valuable dropped
    if (!player.mostValuableDropped || item.basePoints > player.mostValuableDropped.basePoints) {
      player.mostValuableDropped = { id: item.id, name: item.name, emoji: item.emoji, basePoints: item.basePoints };
    }

    // Recalculate score
    player.score = calculateScore(player, getCommunityBonus(currentRoom));

    socket.emit('item_dropped', {
      item,
      regretCost: regret,
      inventory: player.inventory,
      score: player.score,
      completedSets: getCompletedSets(player),
    });
  });

  socket.on('buy_pearl', () => {
    if (!currentRoom) return;
    const player = currentRoom.players.get(socket.id);
    if (!player || currentRoom.state.phase !== 'playing') return;
    if (!currentRoom.state.pearlActive) {
      socket.emit('action_error', { message: 'The merchant is not here right now.' });
      return;
    }
    if (player.hasPearl) {
      socket.emit('action_error', { message: 'You already have the Pearl!' });
      return;
    }
    if (player.inventory.length > 0) {
      socket.emit('action_error', { message: 'You must empty your inventory first.' });
      return;
    }

    player.hasPearl = true;
    player.pearlTime = currentRoom.state.elapsed;
    player.pearlEventIndex = currentRoom.state.currentPearlEventIndex;
    const rewards = getPearlRewards(player.pearlEventIndex);
    player.score = calculateScore(player, getCommunityBonus(currentRoom));

    socket.emit('pearl_acquired', {
      score: player.score,
      pearlEventIndex: player.pearlEventIndex,
      rewards,
    });

    // Notify everyone
    io.to(currentRoom.code).emit('player_got_pearl', {
      name: player.name,
      avatar: player.avatar,
    });
  });

  socket.on('trade_all_for_pearl', () => {
    if (!currentRoom) return;
    const player = currentRoom.players.get(socket.id);
    if (!player || currentRoom.state.phase !== 'playing') return;
    if (!currentRoom.state.pearlActive) {
      socket.emit('action_error', { message: 'The merchant is not here right now.' });
      return;
    }
    if (player.hasPearl) {
      socket.emit('action_error', { message: 'You already have the Pearl!' });
      return;
    }
    if (player.inventory.length === 0) {
      socket.emit('action_error', { message: 'You have nothing to trade.' });
      return;
    }

    // Calculate total regret cost for all items
    let totalRegret = 0;
    for (const item of player.inventory) {
      const regret = Math.ceil(item.basePoints * 0.2);
      totalRegret += regret;
      player.droppedCount++;
      player.totalItemsDropped++;

      // Track most valuable dropped
      if (!player.mostValuableDropped || item.basePoints > player.mostValuableDropped.basePoints) {
        player.mostValuableDropped = { id: item.id, name: item.name, emoji: item.emoji, basePoints: item.basePoints };
      }
    }

    player.regretCost += totalRegret;
    player.inventory = [];

    // Acquire the pearl
    player.hasPearl = true;
    player.pearlTime = currentRoom.state.elapsed;
    player.pearlEventIndex = currentRoom.state.currentPearlEventIndex;
    const rewards = getPearlRewards(player.pearlEventIndex);
    player.score = calculateScore(player, getCommunityBonus(currentRoom));

    socket.emit('pearl_acquired', {
      score: player.score,
      pearlEventIndex: player.pearlEventIndex,
      rewards,
      tradedAll: true,
      totalRegret,
    });

    // Notify everyone
    io.to(currentRoom.code).emit('player_got_pearl', {
      name: player.name,
      avatar: player.avatar,
    });
  });

  // ── Disconnect ──

  socket.on('disconnect', (reason) => {
    if (!currentRoom) return;
    const room = currentRoom;
    const releaseSeat = () => {
      disconnectTimers.delete(socket.id);
      if (rooms.get(room.code) !== room) return;
      if (isHost) {
        closeRoom(room);
      } else {
        room.players.delete(socket.id);
        io.to(room.hostSocketId).emit('player_left', { playerCount: room.players.size });
        const playerList = [...room.players.values()].map(({ name, avatar }) => ({ name, avatar }));
        io.to(room.code).emit('player_list', playerList);
      }
    };
    if (['transport close', 'transport error', 'ping timeout'].includes(reason)) {
      disconnectTimers.set(socket.id, setTimeout(releaseSeat, 60000));
    } else {
      releaseSeat();
    }
  });
});

// ── Start ──────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Pearl Run server running on port ${PORT}`);
});
