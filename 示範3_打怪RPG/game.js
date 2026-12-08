(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const screens = ['title-screen', 'battle-screen', 'shop-screen', 'result-screen'];
  const foes = [
    { name: '小隕石', art: 'm1', place: '隕石星原' },
    { name: '外星史萊姆', art: 'm2', place: '晶礦黏液洞' },
    { name: '壞機器人', art: 'm3', place: '星際機械工坊' },
    { name: '飛碟', art: 'm4', place: '月光停泊站' },
    { name: '黑洞大王', art: 'm5', place: '銀河王座殿' }
  ];
  const state = {};
  let soundOn = false;
  let audioContext;

  function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function showScreen(id) {
    screens.forEach((screen) => $(screen).classList.toggle('hidden', screen !== id));
  }

  function ping(freq = 660, duration = 0.09) {
    if (!soundOn) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + duration);
    } catch (_) { /* 音效不可用時仍可遊玩 */ }
  }

  function startGame() {
    Object.assign(state, {
      hp: 100, coins: 0, correct: 0, answered: 0, stage: 0, turn: 0,
      foeHp: 120, attackBonus: 0, charms: 0, pendingLoss: false,
      deck: shuffle(window.questionBank.map((q) => ({ ...q, options: [...q.options] })))
    });
    startStage();
  }

  function startStage() {
    state.turn = 0;
    state.foeHp = 120;
    state.pendingLoss = false;
    showScreen('battle-screen');
    $('stage-label').textContent = `第 ${state.stage + 1} 關・${foes[state.stage].place}`;
    $('enemy-name').textContent = foes[state.stage].name;
    $('enemy-sprite').className = `sprite enemy-sprite ${foes[state.stage].art}`;
    $('arena').style.backgroundPosition = `center ${state.stage * 25}%`;
    $('battle-bubble').textContent = `${foes[state.stage].name} 出現了！用知識施展魔法吧！`;
    renderHud();
    renderStageDots();
    renderQuestion();
  }

  function renderHud() {
    $('hp-value').textContent = `${state.hp} / 100`;
    $('hp-meter').style.width = `${state.hp}%`;
    $('coin-value').textContent = state.coins;
    $('score-value').textContent = `${state.correct} / ${window.questionBank.length}`;
    $('foe-meter').style.width = `${Math.max(0, state.foeHp / 120 * 100)}%`;
  }

  function renderStageDots() {
    $('stage-dots').innerHTML = foes.map((_, i) => `<i class="${i < state.stage ? 'done' : ''} ${i === state.stage ? 'current' : ''}" aria-label="第 ${i + 1} 關"></i>`).join('');
  }

  function renderQuestion() {
    const absoluteIndex = state.stage * 6 + state.turn;
    const q = state.deck[absoluteIndex];
    state.currentQuestion = q;
    state.currentChoices = shuffle(q.options.map((text, i) => ({
      text,
      correct: 'ABCD'[i] === q.answer
    })));
    $('question-count').textContent = `第 ${state.turn + 1} / 6 題`;
    $('source-id').textContent = `題庫第 ${q.id} 題`;
    $('question-text').textContent = q.q;
    $('feedback').textContent = '';
    $('feedback').className = 'feedback';
    $('next-btn').classList.add('hidden');
    $('next-btn').textContent = state.turn === 5 ? '完成本關' : '繼續冒險 ➜';
    $('options').innerHTML = '';
    state.currentChoices.forEach((choice, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option-btn';
      button.innerHTML = `<span class="option-letter">${'ABCD'[i]}</span><span></span>`;
      button.lastElementChild.textContent = choice.text;
      button.addEventListener('click', () => answerQuestion(i));
      $('options').appendChild(button);
    });
  }

  function answerQuestion(selectedIndex) {
    if ($('options').querySelector('button:disabled')) return;
    const selected = state.currentChoices[selectedIndex];
    const answer = state.currentChoices.find((choice) => choice.correct);
    const buttons = [...$('options').querySelectorAll('button')];
    buttons.forEach((button, i) => {
      button.disabled = true;
      if (state.currentChoices[i].correct) button.classList.add('correct');
      if (i === selectedIndex && !selected.correct) button.classList.add('wrong');
    });

    state.answered++;
    if (selected.correct) {
      state.correct++;
      state.coins += 10;
      const damage = 20 + state.attackBonus;
      state.foeHp = Math.max(0, state.foeHp - damage);
      $('battle-bubble').textContent = `答對了！魔法命中，造成 ${damage} 點傷害，獲得 10 金幣！`;
      $('enemy-sprite').classList.remove('hit');
      void $('enemy-sprite').offsetWidth;
      $('enemy-sprite').classList.add('hit');
      ping(820, 0.12);
      $('feedback').textContent = `✨ 正確！${damage} 點傷害・+10 金幣`;
      $('feedback').classList.add('is-correct');
    } else {
      state.hp = Math.max(0, state.hp - 12);
      $('battle-bubble').textContent = '哎呀！對手反擊了，魔法師受到 12 點傷害！';
      ping(190, 0.16);
      $('feedback').textContent = `答錯了，正確答案是：${answer.text}。受到 12 點傷害。`;
      $('feedback').classList.add('is-wrong');
      if (state.hp === 0) {
        if (state.charms > 0) {
          state.charms--;
          state.hp = 35;
          $('battle-bubble').textContent = '復活符發動！恢復 35 HP，繼續加油！';
          $('feedback').textContent += '　復活符發動，恢復 35 HP！';
          $('feedback').classList.add('is-correct');
        } else {
          state.pendingLoss = true;
          $('next-btn').textContent = '查看試煉結果';
        }
      }
    }
    renderHud();
    $('next-btn').classList.remove('hidden');
  }

  function nextTurn() {
    if (state.pendingLoss) return finish(false);
    if (state.turn < 5) {
      state.turn++;
      renderStageDots();
      renderQuestion();
      return;
    }
    $('battle-bubble').textContent = state.foeHp === 0
      ? `${foes[state.stage].name} 被魔法擊退了！`
      : `完成本關六道試煉！${foes[state.stage].name} 帶著笑聲回太空休息了。`;
    if (state.stage === foes.length - 1) {
      finish(true);
      return;
    }
    state.stage++;
    openShop();
  }

  function openShop() {
    showScreen('shop-screen');
    $('shop-hp').textContent = state.hp;
    $('shop-coins').textContent = state.coins;
    $('next-enemy-name').textContent = foes[state.stage].name;
    $('shop-message').textContent = '道具效果會保留到冒險結束。';
    updateShopButtons();
  }

  function updateShopButtons() {
    const costs = { potion: 20, crystal: 30, charm: 45 };
    document.querySelectorAll('.buy-btn').forEach((button) => {
      const id = button.dataset.item;
      const unavailable = state.coins < costs[id] || (id === 'potion' && state.hp === 100);
      button.disabled = unavailable;
      button.title = id === 'potion' && state.hp === 100 ? '目前體力已滿' : '';
    });
  }

  function buyItem(id) {
    const item = {
      potion: { cost: 20, message: '喝下回血藥水，恢復 30 HP！' },
      crystal: { cost: 30, message: '攻擊水晶發光了！接下來每次攻擊 +8。' },
      charm: { cost: 45, message: '復活符收進背包，倒下時會自動發動。' }
    }[id];
    if (!item || state.coins < item.cost) return;
    if (id === 'potion' && state.hp === 100) return;
    state.coins -= item.cost;
    if (id === 'potion') state.hp = Math.min(100, state.hp + 30);
    if (id === 'crystal') state.attackBonus += 8;
    if (id === 'charm') state.charms++;
    $('shop-message').textContent = `${item.message}${id === 'charm' ? `（持有 ${state.charms} 個）` : ''}`;
    $('shop-hp').textContent = state.hp;
    $('shop-coins').textContent = state.coins;
    renderHud();
    updateShopButtons();
    ping(730, 0.11);
  }

  function awardAdventureCertificate(id) {
    try { const key = "greatAdventure.v1", saved = JSON.parse(localStorage.getItem(key) || "{}"), certificates = Array.isArray(saved.certificates) ? saved.certificates : []; if (!certificates.includes(id)) certificates.push(id); localStorage.setItem(key, JSON.stringify({ ...saved, startedAt: saved.startedAt || Date.now(), certificates })); } catch (_) {}
    if (window.opener && !window.opener.closed) window.opener.postMessage({ type: "adventure-certificate", id }, "*");
  }

  function finish(won) {
    if (won) awardAdventureCertificate("rpg");
    showScreen('result-screen');
    $('result-title').textContent = won ? '試煉完成！' : '再接再厲！';
    $('result-message').textContent = won
      ? '你成功通過五關勇者試煉，成為星際商務禮儀魔法師！'
      : '魔法師的體力用盡了。記住答錯的正解，再來挑戰一次吧！';
    $('final-correct').textContent = `${state.correct} / ${window.questionBank.length}`;
    $('final-gold').textContent = state.coins;
    $('final-hp').textContent = state.hp;
  }

  $('start-btn').addEventListener('click', startGame);
  $('retry-btn').addEventListener('click', startGame);
  $('next-btn').addEventListener('click', nextTurn);
  $('leave-shop-btn').addEventListener('click', startStage);
  $('quit-btn').addEventListener('click', () => showScreen('title-screen'));
  document.querySelectorAll('.buy-btn').forEach((button) => {
    button.addEventListener('click', () => buyItem(button.dataset.item));
  });
  $('sound-toggle').addEventListener('click', () => {
    soundOn = !soundOn;
    $('sound-toggle').textContent = `♪ 音效：${soundOn ? '開' : '關'}`;
    $('sound-toggle').setAttribute('aria-pressed', String(soundOn));
    ping(660, 0.1);
  });
})();
