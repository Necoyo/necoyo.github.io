// Read the same reviewed maps and automatic additions as Map Picks.
(() => {
  if(typeof mapGuide === 'undefined') return;
  const root = document.getElementById('quickMaps');
  const search = document.getElementById('quickSearch');
  const toggle = document.getElementById('quickToggle');
  const menu = document.getElementById('quickMenu');
  const results = document.getElementById('quickResults');
  const filters = menu.querySelector('.quick-filters');
  const roles = root.querySelector('.quick-roles');
  const maps = new Map(mapGuide.map(map => [map.key, map]));
  if(typeof mapUpdates !== 'undefined') {
    for(const map of mapUpdates.newMaps) {
      if(Object.hasOwn(modeGuide,map.mode) && !maps.has(map.key)) maps.set(map.key,map);
    }
  }
  const catalog = Array.from(maps.values()).sort((a,b) => a.name.localeCompare(b.name,'en'));
  const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
  const aliases = {control:'point',escort:'payload',hybrid:'payload capture',push:'robot'};
  let role = window.overwatchNav?.preferredRole || 'support';
  let mode = '';

  function mark(group, value) {
    for(const button of group.children) button.setAttribute('aria-pressed',String((button.dataset.role ?? button.value) === value));
  }
  function link(map,side='') {
    const a = document.createElement('a');
    const query = new URLSearchParams({map:map.key,role});
    if(side) query.set('side',side);
    a.href = '/hero-coach/map-picks/#' + query;
    a.dataset.tool = '';
    a.dataset.quickMap = map.key;
    if(side) {
      a.dataset.side = side;
      const label = side === 'attack' ? 'Attack' : 'Defense';
      a.setAttribute('aria-label',map.name+' · '+label);
      a.innerHTML = '<svg aria-hidden="true"><use href="#'+side+'"/></svg>'+label;
    } else {
      const image = new Image();
      image.alt = '';
      image.loading = 'lazy';
      image.src = map.image || 'https://overfast-api.tekrop.fr/static/maps/'+map.key+'.jpg';
      image.onerror = () => image.remove();
      const title = document.createElement('span');
      title.textContent = map.name;
      const detail = document.createElement('small');
      detail.textContent = modeGuide[map.mode][0] + (sided(map) ? ' · Both' : '');
      title.append(detail);
      a.append(image,title);
    }
    return a;
  }
  function sided(map) { return map.mode === 'escort' || map.mode === 'hybrid'; }
  function render() {
    const q = normalize(search.value);
    const matches = catalog.filter(m => (!mode || mode === m.mode) &&
      [m.name,m.mode,m.location,aliases[m.mode]].some(v => v && normalize(v).includes(q)));
    results.replaceChildren();
    for(const map of matches) {
      const row = document.createElement('div');
      row.append(link(map));
      if(sided(map)) row.append(link(map,'attack'),link(map,'defense'));
      results.append(row);
    }
    if(!matches.length) {
      const note = document.createElement('p');
      note.setAttribute('role','status');
      note.textContent = 'No maps found. Try a map name, mode or country.';
      results.append(note);
    }
    results.scrollTop = 0;
  }
  // Keep the search and first matches above an on-screen keyboard.
  function fitMenu() {
    if(menu.hidden || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const top = results.getBoundingClientRect().top - viewport.offsetTop;
    const available = viewport.height - top - 12;
    if(available < 130 && root.getBoundingClientRect().top > 0) {
      root.scrollIntoView({block:'start'});
    }
    const space = viewport.height + viewport.offsetTop - results.getBoundingClientRect().top - 12;
    results.style.setProperty('--room', Math.max(100,space)+'px');
  }
  window.visualViewport?.addEventListener('resize', fitMenu);
  function open() {
    if(!menu.hidden) return;
    menu.hidden = false;
    toggle.setAttribute('aria-expanded','true');
    render();
    fitMenu();
  }
  function close() {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded','false');
  }
  for(const key of ['',...Object.keys(modeGuide)]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.value = key;
    b.textContent = key ? modeGuide[key][0] : 'All';
    b.onclick = () => {
      mode = key;
      mark(filters, mode);
      search.value = '';
      render();
    };
    filters.append(b);
  }
  for(const b of roles.children) b.onclick = () => {
    role = b.dataset.role;
    mark(roles, role);
    if(!menu.hidden) render();
  };
  mark(filters, mode);
  mark(roles, role);
  root.hidden = false;
  search.onfocus = search.onclick = open;
  search.oninput = () => {
    mode = '';
    mark(filters,mode);
    if(menu.hidden) open(); else render();
  };
  toggle.onclick = () => {
    if(menu.hidden) open();
    else close();
  };
  for(const type of ['pointerdown','focusin']) document.addEventListener(type, event => {
    if(!root.contains(event.target)) close();
  });
  document.addEventListener('keydown', event => {
    if(event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target;
    if(event.key === '/' && !target.closest('input,textarea,select,[contenteditable]')) {
      event.preventDefault();
      search.focus();
      search.select();
      open();
      return;
    }
    if(!root.contains(target)) return;
    if(event.key === 'Escape' && !menu.hidden) {
      event.preventDefault();
      search.focus({preventScroll:true});
      close();
    } else if(target === search && event.key === 'Enter') {
      event.preventDefault();
      open();
      results.querySelector('a')?.click();
    } else if(target === search || results.contains(target)) {
      const row = target.parentElement;
      const down = event.key === 'ArrowDown';
      if(down || event.key === 'ArrowUp') {
        event.preventDefault();
        open();
        const next = target === search ? (down ? results.firstElementChild : results.lastElementChild)
          : down ? row.nextElementSibling : row.previousElementSibling;
        (next?.querySelector('a') || search).focus();
      } else if(target !== search && ['ArrowLeft','ArrowRight'].includes(event.key)) {
        event.preventDefault();
        const right = event.key === 'ArrowRight';
        (right ? target.nextElementSibling || row.firstElementChild : target.previousElementSibling || row.lastElementChild).focus();
      }
    }
  });
})();
