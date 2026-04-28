(function() {
  const WS_URL = 'ws://' + window.location.host;
  let ws = null;
  let eventQueue = [];

  // Navigation state
  let navIndex = -1;   // -1 means "following newest" (default)
  let navTotal = 0;
  let navAutoFollow = true; // when true, reload shows newest page

  function connect() {
    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      eventQueue.forEach(e => ws.send(JSON.stringify(e)));
      eventQueue = [];
      // Request initial nav info
      ws.send(JSON.stringify({ type: 'nav-info' }));
    };

    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.type === 'reload') {
        if (navAutoFollow) {
          // Default behavior: reload to show newest page
          window.location.reload();
        } else {
          // User is browsing history - update total but stay on current page
          if (data.total != null) {
            navTotal = data.total;
            updateNavUI();
          }
        }
      } else if (data.type === 'nav-page') {
        applyNavPage(data);
      } else if (data.type === 'nav-info') {
        navIndex = data.index;
        navTotal = data.total;
        navAutoFollow = (navIndex === navTotal - 1);
        updateNavUI();
      }
    };

    ws.onclose = () => {
      setTimeout(connect, 1000);
    };
  }

  function sendEvent(event) {
    event.timestamp = Date.now();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    } else {
      eventQueue.push(event);
    }
  }

  function navigate(direction) {
    if (direction === 'prev' && navIndex <= 0) return;
    if (direction === 'next' && navIndex >= navTotal - 1) return;

    sendEvent({
      type: 'navigate',
      direction: direction,
      currentIndex: navIndex
    });
  }

  function applyNavPage(data) {
    navIndex = data.index;
    navTotal = data.total;
    navAutoFollow = (navIndex === navTotal - 1);

    // Replace the document content but preserve our nav bar and helper script
    var parser = new DOMParser();
    var doc = parser.parseFromString(data.html, 'text/html');

    // Get the new body content (excluding any nav-bar that might be in the template)
    var newBody = doc.body;

    // Preserve the nav bar element
    var existingNav = document.getElementById('brainstorm-nav-bar');

    // Replace body content
    // Remove all children except nav bar
    while (document.body.firstChild) {
      if (document.body.firstChild === existingNav) {
        // Skip - keep the nav bar
        break;
      }
      document.body.removeChild(document.body.firstChild);
    }
    // Remove remaining children after nav bar
    if (existingNav) {
      while (existingNav.nextSibling) {
        document.body.removeChild(existingNav.nextSibling);
      }
    }

    // Insert new content before nav bar
    var children = Array.from(newBody.childNodes);
    children.forEach(function(child) {
      // Don't re-add nav bar or helper script
      if (child.id === 'brainstorm-nav-bar') return;
      if (child.tagName === 'SCRIPT' && child.textContent.indexOf('brainstorm-nav-bar') !== -1) return;
      document.body.insertBefore(document.adoptNode(child), existingNav);
    });

    // Update head (title, styles)
    var newTitle = doc.querySelector('title');
    if (newTitle) document.title = newTitle.textContent;

    // Copy over new styles from head
    var newStyles = doc.querySelectorAll('style');
    // Remove old non-nav styles
    document.querySelectorAll('style:not([data-nav-style])').forEach(function(s) { s.remove(); });
    newStyles.forEach(function(style) {
      document.head.appendChild(document.adoptNode(style));
    });

    updateNavUI();
  }

  // ========== Navigation UI ==========

  function createNavUI() {
    // Inject nav-specific styles
    var style = document.createElement('style');
    style.setAttribute('data-nav-style', 'true');
    style.textContent = [
      '#brainstorm-nav-bar {',
      '  position: fixed; bottom: 0; left: 0; right: 0;',
      '  height: 36px; display: flex; align-items: center; justify-content: center; gap: 8px;',
      '  background: rgba(30, 30, 30, 0.75); backdrop-filter: blur(6px);',
      '  z-index: 99999; font-family: system-ui, sans-serif; user-select: none;',
      '  border-top: 1px solid rgba(255,255,255,0.1);',
      '  transition: opacity 0.2s;',
      '}',
      '#brainstorm-nav-bar.single-page { opacity: 0; pointer-events: none; }',
      '#brainstorm-nav-bar button {',
      '  background: rgba(255,255,255,0.12); border: none; color: #eee;',
      '  width: 32px; height: 26px; border-radius: 4px; cursor: pointer;',
      '  font-size: 14px; display: flex; align-items: center; justify-content: center;',
      '  transition: background 0.15s, opacity 0.15s;',
      '}',
      '#brainstorm-nav-bar button:hover:not(:disabled) { background: rgba(255,255,255,0.25); }',
      '#brainstorm-nav-bar button:disabled { opacity: 0.25; cursor: default; }',
      '#brainstorm-nav-indicator {',
      '  color: rgba(255,255,255,0.7); font-size: 12px; min-width: 40px; text-align: center;',
      '}',
      '#brainstorm-nav-follow {',
      '  position: absolute; right: 10px; background: rgba(255,255,255,0.12);',
      '  border: none; color: rgba(255,255,255,0.7); font-size: 11px;',
      '  padding: 3px 8px; border-radius: 4px; cursor: pointer; width: auto;',
      '}',
      '#brainstorm-nav-follow:hover { background: rgba(255,255,255,0.25); color: #fff; }',
      '#brainstorm-nav-follow.hidden { display: none; }'
    ].join('\n');
    document.head.appendChild(style);

    var bar = document.createElement('div');
    bar.id = 'brainstorm-nav-bar';
    bar.innerHTML = [
      '<button id="brainstorm-nav-prev" title="Previous page">\u25C0</button>',
      '<span id="brainstorm-nav-indicator">-/-</span>',
      '<button id="brainstorm-nav-next" title="Next page">\u25B6</button>',
      '<button id="brainstorm-nav-follow" class="hidden" title="Jump to latest">Latest \u2192</button>'
    ].join('');
    document.body.appendChild(bar);

    document.getElementById('brainstorm-nav-prev').addEventListener('click', function(e) {
      e.stopPropagation();
      navigate('prev');
    });
    document.getElementById('brainstorm-nav-next').addEventListener('click', function(e) {
      e.stopPropagation();
      navigate('next');
    });
    document.getElementById('brainstorm-nav-follow').addEventListener('click', function(e) {
      e.stopPropagation();
      navAutoFollow = true;
      window.location.reload();
    });

    // Keyboard navigation
    document.addEventListener('keydown', function(e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') { navigate('prev'); e.preventDefault(); }
      if (e.key === 'ArrowRight') { navigate('next'); e.preventDefault(); }
    });
  }

  function updateNavUI() {
    var bar = document.getElementById('brainstorm-nav-bar');
    if (!bar) return;

    var prevBtn = document.getElementById('brainstorm-nav-prev');
    var nextBtn = document.getElementById('brainstorm-nav-next');
    var indicator = document.getElementById('brainstorm-nav-indicator');
    var followBtn = document.getElementById('brainstorm-nav-follow');

    // Hide entire bar if only one page
    if (navTotal <= 1) {
      bar.classList.add('single-page');
    } else {
      bar.classList.remove('single-page');
    }

    prevBtn.disabled = (navIndex <= 0);
    nextBtn.disabled = (navIndex >= navTotal - 1);
    indicator.textContent = (navIndex + 1) + ' / ' + navTotal;

    // Show "Latest" button when not following newest
    if (!navAutoFollow && navIndex < navTotal - 1) {
      followBtn.classList.remove('hidden');
    } else {
      followBtn.classList.add('hidden');
    }
  }

  // Capture clicks on choice elements
  document.addEventListener('click', (e) => {
    // Ignore clicks on nav bar
    if (e.target.closest('#brainstorm-nav-bar')) return;

    const target = e.target.closest('[data-choice]');
    if (!target) return;

    sendEvent({
      type: 'click',
      text: target.textContent.trim(),
      choice: target.dataset.choice,
      id: target.id || null
    });

    // Update indicator bar (defer so toggleSelect runs first)
    setTimeout(() => {
      const indicator = document.getElementById('indicator-text');
      if (!indicator) return;
      const container = target.closest('.options') || target.closest('.cards');
      const selected = container ? container.querySelectorAll('.selected') : [];
      if (selected.length === 0) {
        indicator.textContent = 'Click an option above, then return to the terminal';
      } else if (selected.length === 1) {
        const label = selected[0].querySelector('h3, .content h3, .card-body h3')?.textContent?.trim() || selected[0].dataset.choice;
        indicator.innerHTML = '<span class="selected-text">' + label + ' selected</span> — return to terminal to continue';
      } else {
        indicator.innerHTML = '<span class="selected-text">' + selected.length + ' selected</span> — return to terminal to continue';
      }
    }, 0);
  });

  // Frame UI: selection tracking
  window.selectedChoice = null;

  window.toggleSelect = function(el) {
    const container = el.closest('.options') || el.closest('.cards');
    const multi = container && container.dataset.multiselect !== undefined;
    if (container && !multi) {
      container.querySelectorAll('.option, .card').forEach(o => o.classList.remove('selected'));
    }
    if (multi) {
      el.classList.toggle('selected');
    } else {
      el.classList.add('selected');
    }
    window.selectedChoice = el.dataset.choice;
  };

  // Expose API for explicit use
  window.brainstorm = {
    send: sendEvent,
    choice: (value, metadata = {}) => sendEvent({ type: 'choice', value, ...metadata })
  };

  // Create nav UI and connect
  createNavUI();
  connect();
})();
