(function () {
  var FACTS = {
    legacy: {
      title: 'Наследие Кайлена',
      text: 'Спустя поколения гробницу Майка Тэра нашёл его правнук Кайлен. Вместе с прахом и световыми мечами юноша унаследовал не титул — а вопрос, на который прадед искал ответ всю жизнь: можно ли удержать баланс, не уничтожая одну из сторон. Клинки всё ещё отзывались на касание Силы — будто прадед ждал, что кто-то из крови продолжит путь.'
    },
    order: {
      title: 'Орден Двенадцати',
      text: 'Скрывшись от джедаев и ситхов, Майк нашёл мир под властью тирана. Свергнув его, он остался править — не ради трона, а ради тех, кого некому было защищать. Двенадцать гвардейцев, обученных по его методике, стали ядром маленького ордена без храмов и догм. Жители полюбили правителя-изгнанника. Так родилась тихая легенда, о которой не знали ни Тайтон, ни Дромунд-Каас.'
    },
    tomb: {
      title: 'Гробница',
      text: 'Майк прожил долгую жизнь и был погребён со всеми почестями вместе со своими световыми мечами. Место захоронения держали в тайне. Когда Кайлен открыл склеп, воздух внутри всё ещё будто дрожал — словно Сила помнила хозяина клинков.'
    },
    balance: {
      title: 'Истинный баланс',
      text: 'Майк лоялен Ордену, но видит то, что удобно не замечать: джедаи и ситхи стремятся уничтожить друг друга. Война с Вечной Империей доказала — вместе они сильнее. Он хочет не победы одной стороны, а равновесия, в котором обе могут существовать. Возможно, он один из немногих, кто готов за это платить.'
    }
  };

  /* ===== WEB AUDIO ATMOSPHERE ===== */
  var audioCtx = null;
  var masterGain = null;
  var nodes = [];
  var audioOn = false;
  var currentMood = 'prologue';

  var MOODS = {
    prologue: { freqs: [55, 82.5, 110], type: 'sine', filter: 400, gain: 0.04, lfo: 0.08 },
    dark:     { freqs: [40, 60, 90], type: 'triangle', filter: 280, gain: 0.045, lfo: 0.12 },
    temple:   { freqs: [65, 98, 130], type: 'sine', filter: 600, gain: 0.038, lfo: 0.06 },
    ice:      { freqs: [70, 105, 140, 210], type: 'sine', filter: 900, gain: 0.035, lfo: 0.15 },
    grief:    { freqs: [45, 67, 90], type: 'triangle', filter: 320, gain: 0.042, lfo: 0.05 },
    battle:   { freqs: [50, 75, 100, 150], type: 'sawtooth', filter: 500, gain: 0.03, lfo: 0.2 },
    hope:     { freqs: [60, 90, 120, 180], type: 'sine', filter: 700, gain: 0.036, lfo: 0.07 },
    legacy:   { freqs: [55, 82, 110, 165], type: 'sine', filter: 550, gain: 0.04, lfo: 0.04 }
  };

  function ensureAudio() {
    if (audioCtx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(audioCtx.destination);
  }

  function stopNodes() {
    nodes.forEach(function (n) {
      try {
        if (n.osc) { n.osc.stop(); n.osc.disconnect(); }
        if (n.lfo) { n.lfo.stop(); n.lfo.disconnect(); }
        if (n.gain) n.gain.disconnect();
        if (n.filter) n.filter.disconnect();
        if (n.lfoGain) n.lfoGain.disconnect();
      } catch (e) {}
    });
    nodes = [];
  }

  function startMood(moodKey) {
    ensureAudio();
    if (!audioCtx || !masterGain) return;
    stopNodes();
    currentMood = moodKey;
    var m = MOODS[moodKey] || MOODS.prologue;
    var now = audioCtx.currentTime;

    m.freqs.forEach(function (freq, i) {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      var filter = audioCtx.createBiquadFilter();
      var lfo = audioCtx.createOscillator();
      var lfoGain = audioCtx.createGain();

      osc.type = m.type;
      osc.frequency.value = freq;

      filter.type = 'lowpass';
      filter.frequency.value = m.filter;
      filter.Q.value = 0.7;

      gain.gain.value = m.gain * (1 - i * 0.15);

      lfo.type = 'sine';
      lfo.frequency.value = m.lfo + i * 0.02;
      lfoGain.gain.value = freq * 0.015;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      osc.start(now);
      lfo.start(now);

      nodes.push({ osc: osc, gain: gain, filter: filter, lfo: lfo, lfoGain: lfoGain });
    });

    // soft noise bed for atmosphere
    try {
      var bufferSize = 2 * audioCtx.sampleRate;
      var noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.15;
      var noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      var noiseFilter = audioCtx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.value = m.filter * 0.5;
      var noiseGain = audioCtx.createGain();
      noiseGain.gain.value = 0.012;
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(masterGain);
      noise.start(now);
      nodes.push({ osc: noise, gain: noiseGain, filter: noiseFilter });
    } catch (e) {}

    if (audioOn) {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.linearRampToValueAtTime(1, now + 1.2);
    }
  }

  function setAudioOn(on) {
    ensureAudio();
    if (!audioCtx || !masterGain) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    audioOn = on;
    var now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.linearRampToValueAtTime(on ? 1 : 0, now + 0.8);
    var btn = document.getElementById('audioToggle');
    var hint = document.getElementById('audioHint');
    if (btn) btn.classList.toggle('on', on);
    if (hint) hint.textContent = on ? 'атмосфера играет' : 'нажми, чтобы включить';
  }

  function toggleAudio() {
    ensureAudio();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    if (!nodes.length) startMood(currentMood);
    setAudioOn(!audioOn);
  }

  function applyMoodFromSection(section) {
    if (!section) return;
    var mood = section.getAttribute('data-mood') || 'prologue';
    var label = section.getAttribute('data-music-label') || '—';
    var nameEl = document.getElementById('audioChapterName');
    if (nameEl) nameEl.textContent = label;
    if (mood !== currentMood || !nodes.length) {
      startMood(mood);
      if (audioOn && masterGain) {
        var now = audioCtx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.linearRampToValueAtTime(1, now + 1);
      }
    }
  }

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    var beginBtn = document.getElementById('beginBtn');
    var gate = document.getElementById('gate');
    var codex = document.getElementById('codex');
    var pathNav = document.getElementById('pathNav');
    var dock = document.getElementById('audioDock');

    function openPath() {
      if (codex) codex.hidden = false;
      if (pathNav) pathNav.hidden = false;
      if (dock) dock.classList.add('visible');
      ensureAudio();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      startMood('prologue');
      setAudioOn(true);
      if (gate) {
        gate.style.transition = 'opacity 0.6s';
        gate.style.opacity = '0';
        setTimeout(function () {
          gate.style.display = 'none';
          window.scrollTo({ top: 0 });
        }, 600);
      }
    }

    if (beginBtn) beginBtn.addEventListener('click', openPath);

    var pathNodes = document.querySelectorAll('.path-node');
    pathNodes.forEach(function (n) {
      n.addEventListener('click', function () {
        var id = n.getAttribute('data-ch');
        var el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          applyMoodFromSection(el);
        }
        pathNodes.forEach(function (x) { x.classList.remove('active'); });
        n.classList.add('active');
      });
    });

    var chapters = document.querySelectorAll('.ch[id]');
    function spy() {
      var y = window.scrollY + window.innerHeight * 0.3;
      var cur = null;
      chapters.forEach(function (ch) {
        if (ch.offsetTop <= y) cur = ch;
      });
      if (cur) {
        pathNodes.forEach(function (n) {
          n.classList.toggle('active', n.getAttribute('data-ch') === cur.id);
        });
        applyMoodFromSection(cur);
      }
    }
    window.addEventListener('scroll', spy, { passive: true });

    var panel = document.getElementById('holoPanel');
    var holoTitle = document.getElementById('holoTitle');
    var holoText = document.getElementById('holoText');
    var holocrons = document.querySelectorAll('.holocron');
    holocrons.forEach(function (h) {
      h.addEventListener('click', function () {
        var key = h.getAttribute('data-fact');
        var fact = FACTS[key];
        if (!fact || !panel) return;
        holocrons.forEach(function (x) { x.classList.remove('open'); });
        h.classList.add('open');
        holoTitle.textContent = fact.title;
        holoText.textContent = fact.text;
        panel.hidden = false;
      });
    });
    var holoClose = document.getElementById('holoClose');
    if (holoClose) {
      holoClose.addEventListener('click', function () {
        if (panel) panel.hidden = true;
        holocrons.forEach(function (x) { x.classList.remove('open'); });
      });
    }

    var audioBtn = document.getElementById('audioToggle');
    if (audioBtn) audioBtn.addEventListener('click', toggleAudio);

    
  /* ===== PLANET ATLAS ===== */
  var PLANETS = {
    nar: {
      img: 'planets/nar-shaddaa.jpg',
      tag: 'РОДИНА',
      name: 'NAR SHADDAA',
      sub: 'Луна контрабандистов · Vertical City',
      desc: 'Экуменополис — вся поверхность покрыта вертикальным городом. Огни ночной стороны видны из космоса. Грязный двойник Корусанта: доки, небоскрёбы, трущобы между башнями. Здесь Майк родился и впервые коснулся Силы, защищая мать.',
      meta: ['Hutt Space', 'Луна Нал-Хатты', 'Городской мир']
    },
    tython: {
      img: 'planets/tython.jpg',
      tag: 'ХРАМ',
      name: 'TYTHON',
      sub: 'Колыбель джедаев · Deep Core',
      desc: 'Зелёный мир, насыщенный Силой: леса, горы, равнины и древние храмы. Здесь Майк учился у Катерины Шторм, получил клинок и впервые сражался — когда рыцари Закуула ударили по Тайтону.',
      meta: ['Deep Core', 'Орден джедаев', 'Леса и горы']
    },
    korriban: {
      img: 'planets/korriban.jpg',
      tag: 'МИССИЯ',
      name: 'KORRIBAN',
      sub: 'Морабанд · Мир гробниц',
      desc: 'Красные пустыни и гробницы древних лордов ситхов. Майк участвовал в освобождении планеты от Закуула в составе Альянса. Здесь же казнь дроида Леди Печали потрясла его — и здесь его схватили ситхи.',
      meta: ['Outer Rim', 'Ситхи', 'Пустыня']
    },
    dromund: {
      img: 'planets/dromund-kaas.jpg',
      tag: 'ПЛЕН',
      name: 'DROMUND KAAS',
      sub: 'Столица Империи ситхов',
      desc: 'Джунгли под вечными штормами, город Каас как крепость тьмы. Сюда увезли Майка, Рэкера и Кела после Коррибана. Ситхи пытались сломать его волю — он не убил гранд-мастера.',
      meta: ['Sith Worlds', 'Джунгли', 'Штормы']
    },
    ilum: {
      img: 'planets/ilum.jpg',
      tag: 'ИСПЫТАНИЕ',
      name: 'ILUM',
      sub: 'Ледяной мир кристаллов',
      desc: 'Почти целиком покрыт льдом. Под поверхностью — пещеры кайбер-кристаллов. Здесь Майк прошёл проверку на рыцарство: дух Силы отсёк ему голень, но рыцарь победил иллюзии. Позже на Илуме погиб Козарт.',
      meta: ['Unknown Regions', 'Лёд', 'Кайбер']
    },
    ordo: {
      img: 'planets/ordo.jpg',
      tag: 'ВСТРЕЧА',
      name: 'ORDO',
      sub: 'Мандалорский мир',
      desc: 'Бесплодная пустыня с тонкой полосой жизни у экватора. Родина клана Ордо. Сюда ситхи вызвали Майка — и здесь он узнал о двух сёстрах в ордене ситхов и о смерти матери от руки отца.',
      meta: ['Mandalore sector', 'Пустыня', 'Клан Ордо']
    },
    naboo: {
      img: 'planets/naboo.jpg',
      tag: 'УБЕЖИЩЕ',
      name: 'NABOO',
      sub: 'Мир озёр и лугов',
      desc: 'Зелёные континенты и синие океаны. После гибели сестёр Майк увёз их детей на Набу: няня, охрана, кров. С этого мира началось его сомнение в правоте Ордена.',
      meta: ['Mid Rim', 'Океаны', 'Убежище']
    }
  };

  function showPlanet(id) {
    var p = PLANETS[id];
    if (!p) return;
    var img = document.getElementById('planetImg');
    if (img) {
      img.style.transition = 'opacity 0.2s';
      img.style.opacity = '0';
      setTimeout(function () {
        img.src = p.img;
        img.style.opacity = '1';
      }, 150);
    }
    var tag = document.getElementById('planetTag');
    var name = document.getElementById('planetName');
    var sub = document.getElementById('planetSub');
    var desc = document.getElementById('planetDesc');
    var meta = document.getElementById('planetMeta');
    if (tag) tag.textContent = p.tag;
    if (name) name.textContent = p.name;
    if (sub) sub.textContent = p.sub;
    if (desc) desc.textContent = p.desc;
    if (meta) {
      meta.innerHTML = p.meta.map(function (m) { return '<span>' + m + '</span>'; }).join('');
    }
    document.querySelectorAll('.thumb').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-id') === id);
    });
  }

  document.querySelectorAll('.thumb').forEach(function (t) {
    t.addEventListener('click', function () {
      showPlanet(t.getAttribute('data-id'));
    });
  });

    var toTop = document.getElementById('toTop');
    if (toTop) {
      toTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  });
})();
