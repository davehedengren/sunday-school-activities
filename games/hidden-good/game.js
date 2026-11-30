const Game = {
  container: null,
  timelineNav: null,
  currentLevelIndex: 0,
  puzzleState: {},
  transitioning: false,

  init() {
    this.container = document.getElementById('screen-container');
    this.timelineNav = document.getElementById('timeline-nav');
    this.showTitleScreen();
  },

  // === SCREEN TRANSITIONS ===

  async transitionTo(buildFn) {
    if (this.transitioning) return null;
    this.transitioning = true;
    const oldScreen = this.container.querySelector('.screen');
    if (oldScreen) {
      oldScreen.inert = true;
      oldScreen.classList.add('exiting');
      await this.wait(500);
      oldScreen.remove();
    }
    const newScreen = buildFn.call(this);
    this.container.appendChild(newScreen);
    void newScreen.offsetHeight;
    newScreen.classList.add('active');
    this.transitioning = false;
    return newScreen;
  },

  async showTitleScreen() {
    this.timelineNav.classList.add('hidden');
    await this.transitionTo(() => this.buildTitleScreen());
  },

  async showOpeningScreen() {
    this.timelineNav.classList.add('hidden');
    const screen = await this.transitionTo(() => this.buildOpeningScreen());
    if (!screen) return;
    const verseEl = screen.querySelector('#opening-verse');
    await this.typewriter(verseEl, GAME_DATA.opening.text, 30);
    await this.wait(600);
    screen.querySelector('.opening-context').classList.add('visible');
    await this.wait(1000);
    screen.querySelector('.opening-prompt').classList.add('visible');
    await this.wait(500);
    const btn = screen.querySelector('#btn-trace');
    btn.classList.remove('btn-hidden');
    btn.classList.add('btn-visible');
  },

  showLevel() {
    this.timelineNav.classList.remove('hidden');
    const level = GAME_DATA.levels[this.currentLevelIndex];
    this.transitionTo(() => this.buildLevelScreen(level));
  },

  async showRevelation() {
    const level = GAME_DATA.levels[this.currentLevelIndex];
    this.updateTimeline(level.id);
    const screen = await this.transitionTo(() => this.buildRevelationScreen(level));
    if (!screen) return;
    await this.wait(300);
    const icon = screen.querySelector('.revelation-icon');
    if (icon) icon.classList.add('fade-in');
    await this.wait(500);
    screen.querySelector('.revelation-insight').classList.add('fade-in');
    await this.wait(1000);
    screen.querySelector('.revelation-scripture').classList.add('fade-in');
    await this.wait(800);
    screen.querySelector('#btn-continue').classList.add('fade-in');
  },

  async showFinale() {
    const screen = await this.transitionTo(() => this.buildFinaleScreen());
    if (!screen) return;
    const items = screen.querySelectorAll('.finale-fade');
    for (let i = 0; i < items.length; i++) {
      await this.wait(600);
      items[i].classList.add('fade-in');
    }
  },

  nextAfterRevelation() {
    this.currentLevelIndex++;
    if (this.currentLevelIndex < GAME_DATA.levels.length) {
      this.showLevel();
    } else {
      this.showFinale();
    }
  },

  updateTimeline(levelId) {
    const node = this.timelineNav.querySelector(`[data-level="${levelId}"]`);
    if (node) {
      node.classList.add('completed');
      const prev = node.previousElementSibling;
      if (prev && prev.classList.contains('timeline-connector')) {
        prev.classList.add('completed');
      }
    }
  },

  // === SCREEN BUILDERS ===

  buildTitleScreen() {
    const screen = this.el('section', 'screen screen-title');
    const d = GAME_DATA.title;
    screen.innerHTML = `
      <div class="title-content">
        <h1 class="game-title">${d.heading}<span class="game-title-accent"></span></h1>
        <p class="game-subtitle">${d.subtitle}</p>
        <button class="btn btn-primary" id="btn-begin">${d.buttonText}</button>
      </div>
    `;
    screen.querySelector('#btn-begin').addEventListener('click', () => this.showOpeningScreen());
    return screen;
  },

  buildOpeningScreen() {
    const screen = this.el('section', 'screen screen-opening');
    const d = GAME_DATA.opening;
    screen.innerHTML = `
      <div class="opening-content">
        <div class="scripture-block">
          <span class="scripture-ref">${d.reference}</span>
          <p class="scripture-text" id="opening-verse"></p>
        </div>
        <p class="opening-context">${d.context}</p>
        <p class="opening-prompt">${d.prompt}</p>
        <button class="btn btn-primary btn-hidden" id="btn-trace">${d.buttonText}</button>
      </div>
    `;
    screen.querySelector('#btn-trace').addEventListener('click', () => this.showLevel());
    return screen;
  },

  buildLevelScreen(level) {
    const screen = this.el('section', 'screen screen-level');
    const header = this.el('div', 'level-header');
    header.innerHTML = `
      <span class="level-number">Level ${level.id}</span>
      <h2 class="level-title">${level.title}</h2>
      <p class="level-subtitle">${level.subtitle}</p>
      <p class="level-instruction">${level.instruction}</p>
    `;
    screen.appendChild(header);

    const puzzle = this.el('div', 'puzzle-container');
    screen.appendChild(puzzle);

    switch (level.type) {
      case 'chain': this.initChainPuzzle(puzzle, level); break;
      case 'wordReveal': this.initWordRevealPuzzle(puzzle, level); break;
      case 'connectionWeb': this.initConnectionWebPuzzle(puzzle, level); break;
      case 'mirror': this.initMirrorPuzzle(puzzle, level); break;
    }
    return screen;
  },

  buildRevelationScreen(level) {
    const screen = this.el('section', 'screen screen-revelation');
    const r = level.revelation;
    screen.innerHTML = `
      <div class="revelation-content">
        <div class="revelation-icon">\u2726</div>
        <p class="revelation-insight">${r.insight}</p>
        <div class="scripture-block revelation-scripture">
          <span class="scripture-ref">${r.reference}</span>
          <p class="scripture-text">${r.scripture}</p>
        </div>
        <button class="btn btn-primary" id="btn-continue">Continue</button>
      </div>
    `;
    screen.querySelector('#btn-continue').addEventListener('click', () => this.nextAfterRevelation());
    return screen;
  },

  buildFinaleScreen() {
    const screen = this.el('section', 'screen screen-finale');
    const d = GAME_DATA.finale;

    let timelineHTML = '';
    d.timelineEvents.forEach((evt, i) => {
      timelineHTML += `
        <div class="finale-event">
          <div class="finale-event-node"></div>
          <div class="finale-event-content">
            <strong>${evt.label}</strong>
            <span>${evt.summary}</span>
          </div>
        </div>
      `;
      if (i < d.timelineEvents.length - 1) {
        timelineHTML += '<div class="finale-connector-line"></div>';
      }
    });

    screen.innerHTML = `
      <div class="finale-content">
        <h2 class="finale-title finale-fade">${d.title}</h2>
        <div class="finale-timeline finale-fade">${timelineHTML}</div>
        <div class="scripture-block finale-scripture finale-fade">
          <span class="scripture-ref">${d.mainScripture.reference}</span>
          <p class="scripture-text">${d.mainScripture.text}</p>
        </div>
        <p class="finale-note finale-fade">${d.theologicalNote}</p>
        <p class="finale-reflection finale-fade">${d.reflection}</p>
        <div class="scripture-block finale-supporting finale-fade">
          <span class="scripture-ref">${d.supportingScripture.reference}</span>
          <p class="scripture-text">${d.supportingScripture.text}</p>
        </div>
      </div>
    `;
    return screen;
  },

  // === CHAIN PUZZLE (Level 4) ===

  initChainPuzzle(container, level) {
    this.puzzleState = { selected: null, placed: {} };
    const total = level.fragments.length;

    const slots = this.el('div', 'chain-slots');
    for (let i = 0; i < total; i++) {
      const wrapper = this.el('div', 'chain-slot-wrapper');
      if (i > 0) {
        const conn = this.el('div', 'chain-connector');
        wrapper.appendChild(conn);
      }
      const slot = this.el('div', 'chain-slot');
      slot.dataset.position = i;
      let label = '\u2193';
      if (i === 0) label = 'Blessing \u2193';
      if (i === total - 1) label = 'Hidden cause';
      slot.innerHTML = `<span class="slot-label">${label}</span>`;
      slot.addEventListener('click', () => this.chainSlotClick(i, slot, level));
      wrapper.appendChild(slot);
      slots.appendChild(wrapper);
    }
    container.appendChild(slots);

    const pool = this.el('div', 'chain-pool');
    this.shuffle([...level.fragments]).forEach(frag => {
      const fragEl = this.el('div', 'chain-fragment');
      fragEl.dataset.id = frag.id;
      fragEl.dataset.order = frag.order;
      fragEl.textContent = frag.text;
      fragEl.addEventListener('click', () => this.chainFragClick(frag, fragEl));
      pool.appendChild(fragEl);
    });
    container.appendChild(pool);
  },

  chainFragClick(frag, fragEl) {
    if (fragEl.classList.contains('placed')) return;
    const prev = document.querySelector('.chain-fragment.selected');
    if (prev) prev.classList.remove('selected');
    if (this.puzzleState.selected === frag.id) {
      this.puzzleState.selected = null;
    } else {
      this.puzzleState.selected = frag.id;
      fragEl.classList.add('selected');
    }
  },

  chainSlotClick(position, slotEl, level) {
    if (this.puzzleState.selected === null) return;
    if (this.puzzleState.placed[position] !== undefined) return;

    const frag = level.fragments.find(f => f.id === this.puzzleState.selected);
    if (frag.order === position) {
      this.puzzleState.placed[position] = frag.id;
      slotEl.innerHTML = `<span class="slot-text">${frag.text}</span>`;
      slotEl.classList.add('filled');
      slotEl.classList.add('golden-pulse');

      const fragEl = document.querySelector(`.chain-fragment[data-id="${frag.id}"]`);
      fragEl.classList.add('placed');
      fragEl.classList.remove('selected');
      this.puzzleState.selected = null;

      const conn = slotEl.parentElement.querySelector('.chain-connector');
      if (conn) setTimeout(() => conn.classList.add('golden'), 200);

      if (Object.keys(this.puzzleState.placed).length === level.fragments.length) {
        setTimeout(() => this.showRevelation(), 900);
      }
    } else {
      this.shake(slotEl);
      const fragEl = document.querySelector(`.chain-fragment[data-id="${frag.id}"]`);
      fragEl.classList.remove('selected');
      this.puzzleState.selected = null;
    }
  },

  // === WORD REVEAL PUZZLE (Level 3) ===

  initWordRevealPuzzle(container, level) {
    this.puzzleState = { activeBlank: null, filled: {} };

    const passage = this.el('div', 'passage');
    passage.innerHTML = '<span class="passage-ref">Genesis 39:20\u201323</span>';
    const textWrap = this.el('p');
    level.passageSegments.forEach(seg => {
      if (seg.type === 'text') {
        textWrap.appendChild(document.createTextNode(seg.content));
      } else if (seg.type === 'blank') {
        const blank = this.el('span', 'word-blank');
        blank.dataset.id = seg.id;
        blank.dataset.answer = seg.answer;
        blank.innerHTML = '&ensp;&ensp;&ensp;&ensp;';
        blank.addEventListener('click', () => this.blankClick(seg.id, blank));
        textWrap.appendChild(blank);
      } else if (seg.type === 'break') {
        textWrap.appendChild(document.createElement('br'));
      }
    });
    passage.appendChild(textWrap);
    container.appendChild(passage);

    const bank = this.el('div', 'word-bank');
    const allWords = this.shuffle([...level.wordBank.correct, ...level.wordBank.distractors]);
    allWords.forEach(word => {
      const btn = this.el('button', 'word-btn');
      btn.textContent = word;
      btn.addEventListener('click', () => this.wordClick(word, btn, level));
      bank.appendChild(btn);
    });
    container.appendChild(bank);
  },

  blankClick(id, blankEl) {
    if (this.puzzleState.filled[id]) {
      const word = this.puzzleState.filled[id];
      delete this.puzzleState.filled[id];
      blankEl.innerHTML = '&ensp;&ensp;&ensp;&ensp;';
      blankEl.classList.remove('filled');
      document.querySelectorAll('.word-btn.used').forEach(btn => {
        if (btn.dataset.usedFor === String(id)) {
          btn.classList.remove('used');
          btn.removeAttribute('data-used-for');
        }
      });
      return;
    }
    document.querySelectorAll('.word-blank.active').forEach(b => b.classList.remove('active'));
    if (this.puzzleState.activeBlank === id) {
      this.puzzleState.activeBlank = null;
    } else {
      this.puzzleState.activeBlank = id;
      blankEl.classList.add('active');
    }
  },

  wordClick(word, wordEl, level) {
    if (wordEl.classList.contains('used')) return;

    let targetId = this.puzzleState.activeBlank;
    if (targetId === null) {
      const first = document.querySelector('.word-blank:not(.filled)');
      if (first) targetId = parseInt(first.dataset.id);
      else return;
    }

    const blankEl = document.querySelector(`.word-blank[data-id="${targetId}"]`);
    if (word === blankEl.dataset.answer) {
      blankEl.textContent = word;
      blankEl.classList.add('filled');
      blankEl.classList.remove('active');
      wordEl.classList.add('used');
      wordEl.dataset.usedFor = targetId;
      this.puzzleState.filled[targetId] = word;
      this.puzzleState.activeBlank = null;

      const totalBlanks = document.querySelectorAll('.word-blank').length;
      if (Object.keys(this.puzzleState.filled).length === totalBlanks) {
        setTimeout(() => this.showRevelation(), 900);
      }
    } else {
      this.shake(blankEl);
      blankEl.classList.remove('active');
      this.puzzleState.activeBlank = null;
    }
  },

  // === CONNECTION WEB PUZZLE (Level 2) ===

  initConnectionWebPuzzle(container, level) {
    this.puzzleState = { selectedLeft: null, connected: [] };

    const web = this.el('div', 'web-container');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('web-svg');

    const leftCol = this.el('div', 'web-column web-left');
    leftCol.innerHTML = `<h3>${level.leftColumn.title}</h3>`;
    level.leftColumn.items.forEach(item => {
      const el = this.el('div', 'web-item web-item-left');
      el.dataset.id = item.id;
      el.textContent = item.text;
      el.addEventListener('click', () => this.webLeftClick(item.id, el));
      leftCol.appendChild(el);
    });

    const rightCol = this.el('div', 'web-column web-right');
    rightCol.innerHTML = `<h3>${level.rightColumn.title}</h3>`;
    level.rightColumn.items.forEach(item => {
      const el = this.el('div', 'web-item web-item-right');
      el.dataset.id = item.id;
      el.textContent = item.text;
      el.addEventListener('click', () => this.webRightClick(item.id, el, level, svg));
      rightCol.appendChild(el);
    });

    web.appendChild(leftCol);
    web.appendChild(svg);
    web.appendChild(rightCol);
    container.appendChild(web);
  },

  webLeftClick(id, el) {
    if (el.classList.contains('connected')) return;
    document.querySelectorAll('.web-item-left.selected').forEach(e => e.classList.remove('selected'));
    if (this.puzzleState.selectedLeft === id) {
      this.puzzleState.selectedLeft = null;
    } else {
      this.puzzleState.selectedLeft = id;
      el.classList.add('selected');
    }
  },

  webRightClick(id, el, level, svg) {
    if (el.classList.contains('connected')) return;
    if (this.puzzleState.selectedLeft === null) return;

    const leftId = this.puzzleState.selectedLeft;
    const correct = level.connections.some(c => c[0] === leftId && c[1] === id);

    if (correct) {
      const leftEl = document.querySelector(`.web-item-left[data-id="${leftId}"]`);
      leftEl.classList.add('connected');
      leftEl.classList.remove('selected');
      el.classList.add('connected');
      this.puzzleState.selectedLeft = null;
      this.puzzleState.connected.push([leftId, id]);
      this.drawWebLine(svg, leftEl, el);

      if (this.puzzleState.connected.length === level.connections.length) {
        setTimeout(() => this.showRevelation(), 900);
      }
    } else {
      this.shake(el);
      document.querySelector(`.web-item-left[data-id="${leftId}"]`).classList.remove('selected');
      this.puzzleState.selectedLeft = null;
    }
  },

  drawWebLine(svg, leftEl, rightEl) {
    const svgRect = svg.getBoundingClientRect();
    // Ensure SVG coordinate system matches CSS pixel dimensions
    svg.setAttribute('viewBox', `0 0 ${svgRect.width} ${svgRect.height}`);
    const lr = leftEl.getBoundingClientRect();
    const rr = rightEl.getBoundingClientRect();

    const x1 = lr.right - svgRect.left;
    const y1 = lr.top + lr.height / 2 - svgRect.top;
    const x2 = rr.left - svgRect.left;
    const y2 = rr.top + rr.height / 2 - svgRect.top;

    const length = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.style.strokeDasharray = length;
    line.style.strokeDashoffset = length;
    line.classList.add('web-line');
    svg.appendChild(line);
  },

  // === MIRROR PUZZLE (Level 1) ===

  initMirrorPuzzle(container, level) {
    const purposeOrder = this.shuffle(level.cards.map(c => c.id));
    this.puzzleState = { phase: 'study', purposeOrder, purposeIndex: 0, matched: new Set() };

    const cards = this.el('div', 'mirror-cards');
    level.cards.forEach((card, idx) => {
      const cardEl = this.el('div', 'mirror-card');
      cardEl.dataset.id = card.id;
      cardEl.innerHTML = `
        <div class="card-pain-content">
          <div class="card-label">Pain</div>
          <p>${card.pain}</p>
        </div>
        <div class="card-number">${idx + 1}</div>
        <div class="card-matched-content">
          <div class="matched-pain">
            <div class="card-label">Pain</div>
            <p>${card.pain}</p>
          </div>
          <div class="card-thread-line"></div>
          <div class="matched-purpose">
            <div class="card-label card-label-purpose">Purpose</div>
            <p>${card.purpose}</p>
          </div>
        </div>
      `;
      cards.appendChild(cardEl);
    });
    container.appendChild(cards);

    const controls = this.el('div', 'mirror-controls');
    controls.innerHTML = `
      <button class="btn btn-primary" id="btn-ready">I've studied them \u2014 Ready</button>
      <div class="mirror-purpose hidden" id="purpose-display">
        <p class="purpose-label">Which pain led to this purpose?</p>
        <p class="purpose-text" id="purpose-text"></p>
      </div>
    `;
    container.appendChild(controls);

    controls.querySelector('#btn-ready').addEventListener('click', () => this.startMirrorMatch(level));
  },

  startMirrorMatch(level) {
    this.puzzleState.phase = 'match';
    document.getElementById('btn-ready').classList.add('hidden');

    document.querySelectorAll('.mirror-card').forEach(card => {
      card.classList.add('face-down');
      card.addEventListener('click', () => this.mirrorCardClick(card, level));
    });

    const display = document.getElementById('purpose-display');
    display.classList.remove('hidden');
    this.showNextPurpose(level);
  },

  showNextPurpose(level) {
    const idx = this.puzzleState.purposeIndex;
    if (idx >= level.cards.length) {
      setTimeout(() => this.showRevelation(), 900);
      return;
    }
    const cardId = this.puzzleState.purposeOrder[idx];
    const card = level.cards.find(c => c.id === cardId);
    const textEl = document.getElementById('purpose-text');
    textEl.classList.remove('visible');
    setTimeout(() => {
      textEl.textContent = card.purpose;
      textEl.classList.add('visible');
    }, 100);
  },

  mirrorCardClick(cardEl, level) {
    if (this.puzzleState.phase !== 'match') return;
    const cardId = parseInt(cardEl.dataset.id);
    if (this.puzzleState.matched.has(cardId)) return;

    const expectedId = this.puzzleState.purposeOrder[this.puzzleState.purposeIndex];
    if (cardId === expectedId) {
      cardEl.classList.remove('face-down');
      cardEl.classList.add('matched');
      this.puzzleState.matched.add(cardId);
      this.puzzleState.purposeIndex++;
      setTimeout(() => this.showNextPurpose(level), 600);
    } else {
      this.shake(cardEl);
    }
  },

  // === HELPERS ===

  el(tag, className) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    return e;
  },

  shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 400);
  },

  typewriter(element, text, speed) {
    return new Promise(resolve => {
      element.innerHTML = '<span class="typewriter-cursor">\u258C</span>';
      const cursor = element.querySelector('.typewriter-cursor');
      let i = 0;
      const tick = setInterval(() => {
        cursor.insertAdjacentText('beforebegin', text[i]);
        i++;
        if (i >= text.length) {
          clearInterval(tick);
          setTimeout(() => { cursor.remove(); resolve(); }, 400);
        }
      }, speed);
    });
  },

  wait(ms) {
    return new Promise(r => setTimeout(r, ms));
  }
};

document.addEventListener('DOMContentLoaded', () => Game.init());
