(() => {
  'use strict';

  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const html = document.documentElement;
  const header = one('#header');
  const menu = one('#mobile-menu');
  const menuButton = one('.menu-toggle');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hero = one('#top');
  const scene = one('.hero-scene');
  const planner = one('#route');
  const shift = one('.shift-line');
  const timeControl = one('.time-control');
  const timeButtons = all('[data-light-choice]');
  const periods = {
    day: { range: '07:00 — 23:00 мск', message: 'День' },
    night: { range: '23:00 — 07:00 мск', message: 'Ночь' },
    all: { range: 'Подходит дневной пропуск', message: 'Круглосуточно' }
  };
  let tripTime = hero.dataset.light;
  function setTime(value) {
    tripTime = value;
    const lighting = value === 'night' ? 'night' : 'day';
    hero.dataset.light = request.dataset.light = lighting;
    timeControl.dataset.light = value;
    for (const button of timeButtons) {
      const active = timeControl.contains(button) ? value : lighting;
      button.setAttribute('aria-pressed',String(button.dataset.lightChoice === active));
    }
    one('.shift-range').textContent = value === 'all' ? 'Круглосуточно' : periods[value].range;
    one('#request-hours').textContent = periods[value].range;
    refreshPrices(lighting);
    if (request.open) updateMessage();
  }
  shift.hidden = false;
  timeButtons.forEach(button => button.addEventListener('click', () => setTime(button.dataset.lightChoice)));
  const zones = {
    mkad: {
      name: 'МКАД',
      description: 'Можно ехать по МКАД и дальше в сторону центра до Третьего транспортного кольца. Само ТТК в зону не входит.'
    },
    ttk: {
      name: 'ТТК',
      description: 'Можно ехать по МКАД, по ТТК и дальше до Садового кольца. Само Садовое кольцо в зону не входит.'
    },
    sk: {
      name: 'СК',
      description: 'Можно ехать по МКАД, ТТК и Садовому кольцу. Пропуск также даёт доступ в центр Москвы внутри Садового кольца.'
    }
  };
  // Shareable links such as ?zone=ttk#route may open one of the three routes.
  const entryZone = new URLSearchParams(location.search).get('zone')?.toLowerCase();
  let routeZone = Object.hasOwn(zones, entryZone) ? entryZone : 'mkad';

  let heroFrame = 0;
  let lastTime = 0;
  let travel = 0;
  let destination = 0;
  function moveTruck(now) {
    const dt = lastTime ? Math.min(60, now - lastTime) : 16;
    lastTime = now;
    travel += (destination - travel) * (1 - Math.exp(-dt / 85));
    if (Math.abs(travel - destination) < .0004 || reduceMotion.matches) travel = destination;
    scene.style.setProperty('--road-progress', travel.toFixed(5));
    heroFrame = travel !== destination ? requestAnimationFrame(moveTruck) : 0;
    if (!heroFrame) lastTime = 0;
  }
  function updateHeader() {
    header.classList.toggle('scrolled', window.scrollY > 26);
    const progress = window.scrollY / Math.max(1, html.scrollHeight - window.innerHeight);
    header.style.setProperty('--read', Math.min(1, Math.max(0, progress)).toFixed(4));
    const height = hero.offsetHeight;
    const passed = window.scrollY >= height;
    hero.classList.toggle('passed', passed);
    const progressOnRoad = Math.min(1, Math.max(0, window.scrollY / (height * .61)));
    destination = reduceMotion.matches ? 0 : progressOnRoad * (.65 + .35 * progressOnRoad);
    if (travel !== destination && (passed || reduceMotion.matches)) {
      travel = destination;
      scene.style.setProperty('--road-progress', String(travel));
    }
    if (!heroFrame && travel !== destination) moveTruck(performance.now());
  }
  updateHeader();
  let scheduled = 0;
  const scheduleHeader = () => {
    if (!scheduled) scheduled = requestAnimationFrame(() => { scheduled = 0; updateHeader(); });
  };
  window.addEventListener('scroll', scheduleHeader, { passive: true });
  window.addEventListener('resize', scheduleHeader, { passive: true });
  reduceMotion.addEventListener('change', scheduleHeader);

  // Reveal sections once. The entire page remains readable without animation support.
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const enter = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('arrived');
        enter.unobserve(entry.target);
      }
    });
    all('.risk, .planner, .work-photo, .timeline li, .faq-intro, .office').forEach(el => enter.observe(el));

    // Drop the pin back onto the route each time it returns to view.
    const tracking = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) entry.target.classList.remove('tracking');
      else if (entry.intersectionRatio >= .25) entry.target.classList.add('tracking');
    }, { threshold: [0, .25] });
    tracking.observe(one('.rnis-art'));

    // Keep the focus frame on screen and pause the glowing lens when off screen.
    const camera = one('.camera-shot');
    const lens = new IntersectionObserver(([entry]) => {
      one('.risk').classList.toggle('exposed', entry.isIntersecting);
    }, { rootMargin: '64px 0px' });
    lens.observe(one('.risk'));
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const card = one('.risk');
      const gloss = one('.risk-gloss', card);
      let pointerFrame = 0;
      card.addEventListener('pointermove', ({clientX,clientY}) => {
        cancelAnimationFrame(pointerFrame);
        pointerFrame = requestAnimationFrame(() => {
          const box = card.getBoundingClientRect();
          const x = (clientX - box.left) / box.width - .5;
          const y = (clientY - box.top) / box.height - .5;
          gloss.style.setProperty('--spot-x', (clientX - box.left).toFixed(1) + 'px');
          gloss.style.setProperty('--spot-y', (clientY - box.top).toFixed(1) + 'px');
          camera.style.setProperty('--glint-x', (x * 235).toFixed(1) + '%');
          camera.style.setProperty('--glint-y', (y * 280).toFixed(1) + '%');
        });
      }, {passive: true});
    }
  }

  function showMenu(open) {
    menu.hidden = !open;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    header.classList.toggle('menu-open', open);
    html.classList.toggle('menu-open', open);
    if (!open && menu.contains(document.activeElement)) menuButton.focus({preventScroll: true});
  }
  menuButton.addEventListener('click', () => showMenu(menu.hidden));
  document.addEventListener('click', event => {
    if (!menu.hidden && (event.target.closest('a') || !header.contains(event.target))) {
      if (!header.contains(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      showMenu(false);
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (menu.hidden) return;
    if (event.key === 'Escape') {
      showMenu(false);
      menuButton.focus({preventScroll: true});
    }
    if (event.key === 'Tab') {
      const links = all('a,button', header).filter(element => element.getClientRects().length);
      if (event.shiftKey && document.activeElement === links[0]) {
        event.preventDefault();
        links.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === links.at(-1)) {
        event.preventDefault();
        links[0].focus();
      }
    }
  });
  window.matchMedia('(min-width:951px)').addEventListener('change', event => {
    if (event.matches && !menu.hidden) showMenu(false);
  });

  // Native dialogs manage focus, the Escape key and the inert background.
  const zoneDialog = one('#zone-dialog');
  const request = one('#request-dialog');
  const checkDialog = one('#check-dialog');
  function openDialog(dialog) {
    if (!menu.hidden) showMenu(false);
    html.classList.add('dialog-open');
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  for (const dialog of all('dialog')) {
    one('[data-close]', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      if (!one('dialog[open]')) html.classList.remove('dialog-open');
    });
    let outside = false;
    const onBackdrop = event => {
      const rect = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom);
    };
    dialog.addEventListener('pointerdown', event => { outside = onBackdrop(event); });
    dialog.addEventListener('click', event => {
      if (outside && onBackdrop(event)) dialog.close();
      outside = false;
    });
  }

  let selectedZone = 'mkad';
  function chooseZone(key) {
    selectedZone = key;
    one('#zone-title').textContent = 'Пропуск ' + zones[key].name;
    one('#zone-info').textContent = zones[key].description;
    all('[data-map-for]').forEach(image => { image.hidden = image.dataset.mapFor !== key; });
    all('[data-choice]').forEach(item => {
      item.setAttribute('aria-pressed', String(item.dataset.choice === key));
    });
  }
  all('[data-choice]').forEach(item => item.addEventListener('click', () => chooseZone(item.dataset.choice)));
  all('.pass-card').forEach(card => card.addEventListener('click', event => {
    event.preventDefault();
    chooseZone(card.dataset.zone);
    openDialog(zoneDialog);
  }));

  // A small box truck on the same oblique ground plane as the city model.
  // The driving direction is the tangent of the selected road, in world space.
  const svgNS = 'http://www.w3.org/2000/svg';
  const van = one('#route-truck');
  const elevation = .68;
  function face(fill, stroke = 'none') {
    const node = document.createElementNS(svgNS,'path');
    node.setAttribute('fill',fill);
    node.setAttribute('stroke',stroke);
    node.setAttribute('stroke-width','1.6');
    node.setAttribute('stroke-linejoin','round');
    van.append(node);
    return node;
  }
  const shade = face('#051b3370');
  shade.setAttribute('filter','url(#road-shadow)');
  const chassis = face('#132a43');
  const tires = [-35, -21, 33].map(() => [face('#071329'),face('#94acba'),face('#172d43')]);
  const sides = [face('url(#van-metal)','#668292'),face('#809bad','#667d92'),face('#fff','#b7ccda')];
  const livery = face('#008984');
  const cab = [face('#12c3b6','#045458'),face('#00918e','#00434d'),face('#8affed','#0b918b')];
  const windowSide = face('url(#van-glass)');
  const windowFront = face('url(#van-glass)');
  const headlight = face('#fffde4');
  const tail = face('#ff6251');
  const roof = face('#eafffa');
  function positionTruck(track, distance) {
    const point = track.getPointAtLength(distance);
    const next = track.getPointAtLength(distance + 2);
    const previous = track.getPointAtLength(Math.max(0,distance - 2));
    const yaw = Math.atan2((next.y - previous.y) / elevation, next.x - previous.x);
    const dx = Math.cos(yaw);
    const dy = Math.sin(yaw);
    const side = dx > 0 ? 1 : -1;
    const front = dy > 0 ? 1 : -1;
    van.setAttribute('transform','translate(' + point.x + ',' + point.y + ')');
    function project([x,y,z]) {
      return (x*dx - y*dy).toFixed(2) + ',' + ((x*dy + y*dx)*elevation - z*.8).toFixed(2);
    }
    function polygon(node, points) {
      node.setAttribute('d','M' + points.map(project).join('L') + 'Z');
    }
    function box(nodes, start, end, r, base, height) {
      const v = side*r;
      const u = front > 0 ? end : start;
      polygon(nodes[0],[[start,v,base],[end,v,base],[end,v,height],[start,v,height]]);
      polygon(nodes[1],[[u,-r,base],[u,r,base],[u,r,height],[u,-r,height]]);
      polygon(nodes[2],[[start,-r,height],[end,-r,height],[end,r,height],[start,r,height]]);
    }
    polygon(shade,[[-56,-22,0],[56,-22,0],[59,27,0],[-52,27,0]]);
    polygon(chassis,[[-50,21,6],[51,21,6],[51,19,14],[-50,19,14]]);
    [-35,-21,33].forEach((axle,n) => {
      [7.6,4.3,1.9].forEach((r,j) => {
        polygon(tires[n][j],Array.from({ length: 14 }, (_,i) => {
          const t = i * Math.PI / 7;
          return [axle + r*Math.cos(t),side*20,8 + r*Math.sin(t)];
        }));
      });
    });
    box(sides,-52,17,21,13,53);
    polygon(livery,[[-51,side*21,17],[16,side*21,17],[16,side*21,23],[-51,side*21,23]]);
    box(cab,20,50,20,13,42);
    polygon(windowSide,[[29,side*20,38],[48,side*20,38],[48,side*20,26],[31,side*20,27]]);
    polygon(windowFront,[[50,-18,39],[50,18,39],[50,18,25],[50,-18,25]]);
    polygon(headlight,[[50,9,16],[50,18,16],[50,18,20],[50,9,20]]);
    polygon(tail,[[-52,10,15],[-52,19,15],[-52,19,19],[-52,10,19]]);
    windowFront.style.display = headlight.style.display = front > 0 ? '' : 'none';
    tail.style.display = front < 0 ? '' : 'none';
    polygon(roof,[[22,-16,43],[46,-16,43],[46,16,43],[22,16,43]]);
  }

  let driveFrame = 0;
  let entered = false;
  const travelled = one('.route-fill');
  function drive(key, animate) {
    cancelAnimationFrame(driveFrame);
    const path = one('#drive-' + key);
    const length = path.getTotalLength();
    all('#guide-lines use').forEach(line => line.setAttribute('href','#drive-' + key));
    travelled.setAttribute('stroke-dasharray', length + ' ' + length);
    const start = performance.now();
    const duration = Math.max(1300,Math.min(2180,length*2.7));
    function paint(now) {
      const time = animate && !reduceMotion.matches ? Math.max(0, Math.min(1, (now-start)/duration)) : 1;
      const fraction = time * time * (3 - 2 * time);
      const distance = 40 + (length-60)*fraction;
      travelled.setAttribute('stroke-dashoffset', length - distance - 20);
      positionTruck(path, distance);
      if (time < 1) driveFrame = requestAnimationFrame(paint);
    }
    paint(start);
  }
  chooseStop(routeZone, false);
  if ('IntersectionObserver' in window) {
    const arrival = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      arrival.disconnect();
      if (!entered) drive(routeZone,true);
      entered = true;
    }, {threshold: .4});
    arrival.observe(one('.city-view'));
  }

  function chooseStop(key, userChoice = true) {
    routeZone = key;
    if (userChoice) {
      entered = true;
      one('input[name=zone][value="' + key + '"]', request).checked = true;
    }
    drive(key, userChoice);
    planner.dataset.place = key;
    one('#plan-answer').textContent = 'Пропуск ' + zones[key].name;
    all('[data-stop], [data-place-choice]',planner).forEach(item => {
      const active = (item.dataset.stop || item.dataset.placeChoice) === key;
      item.setAttribute('aria-pressed', String(active));
    });
  }
  all('[data-stop], [data-place-choice]',planner).forEach(button => {
    button.addEventListener('click', () => chooseStop(button.dataset.stop || button.dataset.placeChoice));
  });
  planner.classList.add('ready');

  const message = one('#message');
  const copy = one('#copy');
  const copyStatus = one('#copy-status');
  const whatsapp = one('#wa-request');
  const trucks = one('#truck-count');
  const days = one('#day-count');
  const baseURL = whatsapp.href;
  const username = one('meta[name="business-telegram"]').content.trim().replace(/^@/,'');
  const telegram = /^[a-z][a-z0-9_]{3,30}[a-z0-9]$/i.test(username) ? 'https://t.me/' + username : '';
  if (telegram) {
    for (const link of all('[data-telegram]')) {
      link.href = telegram;
      link.hidden = false;
    }
  }
  const priceBody = one('#rate-rows');
  const money = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0₽';
  const clientLabels = { person: 'Физлицо', ip: 'ИП', company: 'Юрлицо' };
  const quantity = field => Math.min(Number(field.max), Math.max(1, Math.trunc(field.valueAsNumber) || 1));
  const checked = name => one('input[name="' + name + '"]:checked', request).value;
  const pick = (name, value) => { one('input[name="' + name + '"][value="' + value + '"]', request).checked = true; };
  const durationText = n => n === 1 ? '1 день' : n < 5 ? n + ' дня' : n + ' дней';
  let copiedTimeout;
  function resetCopy() {
    clearTimeout(copiedTimeout);
    one('use', copy).setAttribute('href', '#copy-icon');
    copyStatus.textContent = 'Копировать';
  }
  function updateMessage() {
    const zone = checked('zone');
    const term = checked('term');
    const count = quantity(trucks);
    const duration = quantity(days);
    const client = clientLabels[checked('client')];
    one('#day-quantity').hidden = term === 'year';
    for (const field of [trucks, days]) {
      one('[data-delta="-1"]',field.parentNode).disabled = quantity(field) <= 1;
      one('[data-delta="1"]',field.parentNode).disabled = quantity(field) >= Number(field.max);
    }
    const result = permitPrices.quote({zone, period: tripTime, term, days: duration, count});
    const termName = term === 'year' ? 'до года' : durationText(duration);
    const terms = [zones[zone].name, termName, periods[tripTime].message].join(' · ');
    one('#quote-caption').textContent = terms;
    const total = one('#quote-total');
    if (total.textContent !== money(result.total)) {
      total.textContent = money(result.total);
      total.classList.toggle('large-total',result.total >= 10000000);
      if (request.open && !reduceMotion.matches && total.animate) {
        total.animate([{ transform:'translateY(4px)', opacity:.72 }, {transform:'none',opacity:1}], {duration:230, easing:'ease-out'});
      }
    }
    one('#quote-math').textContent = money(result.unit) + ' за машину × ' + count;
    const text = 'Здравствуйте! Подскажите стоимость оформления и список документов. ' +
      'Зона — ' + zones[zone].name + '. Срок — ' + termName + '. ' + periods[tripTime].message +
      '. Машин — ' + count + '. ' + client + '.';
    message.textContent = text;
    whatsapp.href = baseURL + '?text=' + encodeURIComponent(text);
    if (telegram) one('#tg-request').href = telegram + '?text=' + encodeURIComponent(text);
    resetCopy();
  }
  for (const field of [trucks,days]) {
    const commit = () => { field.value = quantity(field); updateMessage(); };
    field.addEventListener('input', () => {
      if (field.value && !field.validity.valid) field.value = quantity(field);
      updateMessage();
    });
    field.addEventListener('blur', commit);
    field.addEventListener('keydown', event => { if (event.key === 'Enter') field.blur(); });
    all('[data-delta]',field.parentNode).forEach(button => button.addEventListener('click', () => {
      field.value = quantity(field) + Number(button.dataset.delta);
      commit();
    }));
  }
  all('input[type="radio"]',request).forEach(radio => radio.addEventListener('change', () => {
    if (radio.name === 'zone') chooseStop(radio.value,false);
    if (radio.name === 'client') setApplicant(radio.value);
    updateMessage();
  }));
  function showQuote(source, zone) {
    one('#request-title').textContent = ['price','route'].includes(source) ? 'Расчёт стоимости' : 'Оформить пропуск';
    if (zoneDialog.open) zoneDialog.close();
    pick('zone', zone);
    if (zone !== routeZone) chooseStop(zone,false);
    updateMessage();
    openDialog(request);
  }
  // Only the cover button has a departure sequence. The request opens as the truck leaves.
  const launch = one('.truck-button');
  const tractor = one('.tractor',launch);
  let launchTimeout;
  function cancelLaunch() {
    clearTimeout(launchTimeout);
    launch.classList.remove('running');
    launch.removeAttribute('aria-busy');
  }
  function finishLaunch() {
    if (!launch.classList.contains('running')) return;
    cancelLaunch();
    if (one('dialog[open]') || !menu.hidden) return;
    launch.classList.add('departed');
    request.classList.add('from-hero');
    showQuote('', routeZone);
  }
  request.addEventListener('close', () => {
    launch.classList.remove('departed');
    request.classList.remove('from-hero');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && launch.classList.contains('running')) cancelLaunch();
  });
  document.addEventListener('pointerdown', event => {
    if (launch.classList.contains('running') && !launch.contains(event.target)) cancelLaunch();
  });
  tractor.addEventListener('animationend', event => {
    if (event.target === tractor && event.animationName === 'takeoff') finishLaunch();
  });
  all('[data-request]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    if (link === launch && !reduceMotion.matches) {
      if (launch.classList.contains('running')) return;
      launch.classList.add('running');
      launch.setAttribute('aria-busy','true');
      launchTimeout = setTimeout(finishLaunch, 960);
      return;
    }
    showQuote(link.dataset.request, link.dataset.request === 'selected' ? selectedZone : routeZone);
  }));
  const bands = [
    {days:1,term:'short',title:'1–5 суток'},
    {days:6,term:'short',title:'6–10 суток'},
    {days:1,term:'year',title:'до года'}
  ];
  for (const [zone, details] of Object.entries(zones)) {
    const row = priceBody.insertRow();
    const label = document.createElement('th');
    label.scope = 'row';
    label.textContent = details.name;
    row.dataset.zone = zone;
    row.append(label);
    for (const band of bands) {
      const rate = document.createElement('button');
      rate.type = 'button';
      rate.setAttribute('aria-haspopup','dialog');
      rate.addEventListener('click', () => {
        pick('term',band.term);
        if (band.term === 'short' && (quantity(days) <= 5) !== (band.days <= 5)) days.value = band.days;
        showQuote('price',zone);
      });
      row.insertCell().append(rate);
    }
  }
  function refreshPrices(period) {
    for (const button of all('[data-rate-light]')) {
      button.setAttribute('aria-pressed',String(button.dataset.rateLight === period));
    }
    one('#rate-basis').textContent = period === 'night'
      ? 'Ночной пропуск действует с 23:00 до 07:00.'
      : 'Дневной пропуск действует и ночью. За круглосуточный проезд доплаты нет.';
    for (const row of priceBody.rows) {
      const zone = row.dataset.zone;
      all('button',row).forEach((button,index) => {
        const {unit} = permitPrices.quote({zone,period,count:1,...bands[index]});
        button.textContent = money(unit);
        button.setAttribute('aria-label', [zones[zone].name,bands[index].title,money(unit),'рассчитать'].join(', '));
      });
    }
  }
  all('[data-rate-light]').forEach(button => button.addEventListener('click', () => setTime(button.dataset.rateLight)));
  setTime(tripTime);
  copy.addEventListener('click', async () => {
    resetCopy();
    try {
      await navigator.clipboard.writeText(message.textContent);
      one('use', copy).setAttribute('href', '#tick');
      copyStatus.textContent = 'Скопировано';
    } catch {
      one('.quote-message').open = true;
      const range = document.createRange();
      range.selectNodeContents(message);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copyStatus.textContent = 'Текст выделен';
    }
    copiedTimeout = setTimeout(resetCopy, 3000);
  });

  // Personalised list. Only the visible items are included in the copied text.
  const applicants = all('[data-applicant]');
  const checkBoxes = all('.paper-list input');
  const docCount = one('#doc-count');
  const docProgress = one('#doc-progress');
  const listButton = one('#copy-list');
  const fallback = one('#doc-fallback');
  const circumstances = all('.circumstances input');
  const visiblePapers = () => checkBoxes.filter(item => !item.closest('label').hidden);
  let applicant = 'person';
  let listTimeout;
  function refreshChecklist() {
    for (const item of all('[data-paper]')) {
      const match = item.dataset.paper;
      const option = circumstances.find(input => input.id === match);
      item.hidden = option ? !option.checked : (applicant === 'person' ? 'person' : 'business') !== match;
    }
    const items = visiblePapers();
    const done = items.filter(item => item.checked).length;
    docCount.textContent = done === items.length ? 'Всё готово' : done + ' из ' + items.length;
    docProgress.max = items.length;
    docProgress.value = done;
    fallback.hidden = true;
    clearTimeout(listTimeout);
    one('span', listButton).textContent = 'Скопировать список';
  }
  function setApplicant(value) {
    applicant = value;
    for (const button of applicants) {
      button.setAttribute('aria-pressed',String(button.dataset.applicant === applicant));
    }
    refreshChecklist();
  }
  for (const button of applicants) {
    button.addEventListener('click', () => {
      setApplicant(button.dataset.applicant);
      pick('client',applicant);
    });
  }
  for (const input of [...checkBoxes,...circumstances]) input.addEventListener('change',refreshChecklist);
  listButton.addEventListener('click', async () => {
    const title = 'Документы на пропуск — ' + clientLabels[applicant];
    const items = visiblePapers().map(item => (item.checked ? '✓ ' : '□ ') + item.nextElementSibling.textContent.trim());
    const list = [title,...items,one('.paper-note').textContent.trim(),'https://transport.mos.ru/gruzoviki/ovnesenii'].join('\n');
    try {
      await navigator.clipboard.writeText(list);
      one('span',listButton).textContent = 'Список скопирован';
      clearTimeout(listTimeout);
      listTimeout = setTimeout(refreshChecklist,2600);
    } catch {
      fallback.hidden = false;
      fallback.value = list;
      fallback.focus();
      fallback.select();
      one('span',listButton).textContent = 'Скопируйте выделенный текст';
    }
  });
  setApplicant(checked('client'));

  // Both actions are user-initiated. Registration data never goes through this site.
  const checkLink = one('#manual-check');
  const checkBase = checkLink.href;
  function showCheckMode(mode) {
    all('[data-mode]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode)));
    const byPlate = mode === 'plate';
    one('#check-hint').textContent = byPlate
      ? 'Подготовьте госномер автомобиля вместе с кодом региона.'
      : 'Подготовьте серию и номер пропуска. Держите под рукой госномер машины.';
    const detail = byPlate ? 'по госномеру машины' : 'по серии и номеру';
    checkLink.href = checkBase + '?text=' + encodeURIComponent('Здравствуйте! Помогите проверить грузовой пропуск ' +
      detail + '. Действует ли он, для какой зоны и до какой даты?');
    if (telegram) one('#tg-check').href = telegram + checkLink.search;
  }
  all('[data-mode]').forEach(tab => tab.addEventListener('click', () => showCheckMode(tab.dataset.mode)));
  all('[data-check]').forEach(button => button.addEventListener('click', event => {
    event.preventDefault();
    showCheckMode('plate');
    openDialog(checkDialog);
  }));
  // The local office sketch stays available offline. The interactive map is opt-in.
  const mapWrap = one('#office-map');
  const loadMap = one('#load-map');
  let map;
  let mapTimer;
  function showSketch() {
    clearTimeout(mapTimer);
    map?.remove();
    map = null;
    mapWrap.classList.remove('interactive');
    mapWrap.removeAttribute('aria-busy');
    one('.office-preview').hidden = false;
    loadMap.textContent = 'Включить карту';
  }
  loadMap.hidden = false;
  loadMap.addEventListener('click', () => {
    if (map) return showSketch();
    if (!navigator.onLine) {
      loadMap.textContent = 'Нет связи · Повторить';
      return;
    }
    map = document.createElement('iframe');
    map.tabIndex = -1;
    map.title = 'Яндекс Карты — Тракпропуск, Подольск, Быковская улица, 11';
    map.src = 'https://yandex.ru/map-widget/v1/?ll=37.568017%2C55.473499&pt=37.568017%2C55.473499%2Cpm2blm&z=17&l=map';
    map.referrerPolicy = 'no-referrer';
    map.addEventListener('load', event => {
      if (map !== event.target) return;
      clearTimeout(mapTimer);
      map.removeAttribute('tabindex');
      mapWrap.classList.add('interactive');
      mapWrap.removeAttribute('aria-busy');
      loadMap.textContent = 'К схеме';
      one('.office-preview').hidden = true;
    }, { once: true });
    mapTimer = setTimeout(() => {
      showSketch();
      loadMap.textContent = 'Повторить загрузку';
    }, 25000);
    mapWrap.setAttribute('aria-busy', 'true');
    mapWrap.append(map);
    loadMap.textContent = 'Отменить загрузку';
  });
})();
