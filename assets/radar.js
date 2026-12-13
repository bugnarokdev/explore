/* All editorial panels are readable without JavaScript. */
(() => {
  const desk = document.querySelector('[data-radar]');
  if (!desk) return;
  const tablist = desk.querySelector('.radar-tabs');
  const tabs = [...tablist.querySelectorAll('[data-tab]')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  if (!panels.length || panels.some(panel => !panel)) return;

  function filter(panel, key) {
    const buttons = [...panel.querySelectorAll('[data-filter]')];
    const entries = [...panel.querySelectorAll('[data-category]')];
    if (!buttons.some(button => button.dataset.filter === key)) return;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === key)));
    entries.forEach(entry => { entry.hidden = key !== 'all' && entry.dataset.category !== key; });
    const empty = panel.querySelector('[data-empty]');
    if (empty) empty.hidden = entries.some(entry => !entry.hidden);
  }
  function select(index, focus = false) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    if (focus) tabs[index].focus();
  }
  function activate(index, focus = false) {
    select(index, focus);
    if (location.hash !== tabs[index].hash) history.pushState(null, '', tabs[index].hash);
  }
  function syncHash(scrollIfHidden = false) {
    let target;
    try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); }
    catch { return; }
    if (!location.hash || target?.id === 'the-radar') { select(0); return; }
    const index = panels.findIndex(panel => panel === target || (target && panel.contains(target)));
    if (index < 0) return; // Leave non-Radar anchors (including the manifesto) to the browser.
    const wasHidden = panels[index].hidden || !!target.closest('[hidden]');
    if (target.closest('[data-category]')?.hidden) filter(panels[index], 'all');
    select(index);
    if (scrollIfHidden && wasHidden) target.scrollIntoView();
  }

  tablist.setAttribute('role', 'tablist');
  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[i].id);
    panels[i].setAttribute('role', 'tabpanel');
    panels[i].setAttribute('aria-labelledby', tab.id);
    panels[i].tabIndex = 0;
    tab.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activate(i, true);
    });
    tab.addEventListener('keydown', event => {
      let next;
      switch (event.key) {
        case 'ArrowRight': next = (i + 1) % tabs.length; break;
        case 'ArrowLeft': next = (i + tabs.length - 1) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        case ' ': event.preventDefault(); activate(i, true); return;
        default: return;
      }
      event.preventDefault();
      activate(next, true);
    });
    const filters = panels[i].querySelector('[data-filters]');
    if (filters) {
      filters.hidden = false;
      filters.querySelectorAll('[data-filter]').forEach(button => {
        button.addEventListener('click', () => filter(panels[i], button.dataset.filter));
      });
    }
  });
  document.documentElement.classList.add('radar-enhanced');
  select(0);
  syncHash(true);
  window.addEventListener('hashchange', () => syncHash(true));
})();
