// Pantalla del Quadern de Bitàcora (Fase 4). Tres misteris, tres camps per misteri
// (Ubicació / Port, Evidència observada, Causa / Explicació) amb desplegables grans que
// funcionen amb ratolí, teclat i dit. El botó «Validar trio» i el botó «Tornar» són fixos al peu.
// Només es confirma un trio quan els tres camps són correctes alhora; si no, no es diu quin falla.

import { MYSTERIES, FIELDS, CLUES, LOCATIONS } from '../data/logbook.js';
import { optionsFor } from '../core/logbook.js';
import { PORTRAITS, MYSTERY_ART, img } from './art.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Diàlegs de reconeixement de cada port quan el quadern és complet. */
export const FINAL_LINES = {
  masnou: 'Al Masnou ja cantem la teva història a la subhasta: el patró que va saber llegir el mar!',
  premia: 'Has entès com es feien les barques d\'abans. Aquesta drassana serà sempre casa teva.',
  mataro: 'Gràcies a tu, la praderia tindrà més boies d\'amarratge i menys àncores. La posidònia t\'ho agraeix.',
  balis: 'El club nàutic ha posat el teu nom a una regata: el Trofeu del Quadern de Bitàcora!',
  arenys: 'Avui la Llotja d\'Arenys obre amb un aplaudiment per a tu i per al teu gos.',
};

export function createLogbookView({ el, game, toast, sfx = () => {} }) {
  const slot = el.querySelector('[data-slot="logbook"]');
  const validateBtn = el.querySelector('[data-act="validate"]');
  let active = null;

  function firstOpen() {
    const s = game.state.logbook;
    return (MYSTERIES.find((m) => !s.solved.includes(m.id)) || MYSTERIES[0]).id;
  }

  function optionLabel(field, id) {
    if (!id) return '';
    if (field === 'loc') return (LOCATIONS.find((l) => l.id === id) || {}).name || id;
    return CLUES[id] ? CLUES[id].text : id;
  }

  function render() {
    const st = game.state;
    const lb = st.logbook;
    if (!active || (lb.solved.includes(active) && !lb.complete)) active = firstOpen();
    const solvedN = lb.solved.length;
    let html = '';
    if (lb.complete) {
      html += `<div class="lb-final"><h3>Quadern complet!</h3>
        <p>Has resolt els tres grans misteris del Maresme: la praderia que protegeix la platja, la ruta romana del vi i la xarxa de senyals del nord. Els ports t'esperen per donar-te les gràcies.</p>
        <p class="empty">Pots continuar navegant, pescant i bussejant tant com vulguis: el progrés es continua desant.</p></div>`;
    }
    html += `<div class="lb-head">${img(PORTRAITS.capita, 'lb-captain', 'El capità')}<span class="enc-progress">Trios confirmats: ${solvedN} de ${MYSTERIES.length}</span>
      <span class="empty">Omple els tres camps i valida el trio. Només es confirma si les tres deduccions són correctes alhora.</span></div>`;
    html += '<div class="lb-list">';
    for (const m of MYSTERIES) {
      const solved = lb.solved.includes(m.id);
      const picks = lb.picks[m.id] || {};
      const isActive = m.id === active && !solved;
      html += `<section class="lb-card ${solved ? 'solved' : ''} ${isActive ? 'active' : ''}" data-m="${m.id}">
        <button class="lb-title" data-pick-m="${m.id}" ${solved ? 'disabled' : ''} aria-pressed="${isActive}">
          <span class="lb-num">${MYSTERIES.indexOf(m) + 1}</span>${MYSTERY_ART[m.id] ? img(MYSTERY_ART[m.id], 'lb-art') : ''}<span><b>${esc(m.title)}</b><i>${esc(m.question)}</i></span>
          ${solved ? '<span class="lb-seal">Confirmat ✓</span>' : ''}
        </button>`;
      if (solved) {
        html += `<ul class="lb-answers">${FIELDS.map((f) => `<li><span>${f.label}</span><b>${esc(optionLabel(f.id, m.answer[f.id]))}</b></li>`).join('')}</ul>
          <p class="lb-solved">${esc(m.solvedText)}</p>`;
      } else {
        html += '<div class="lb-fields">';
        for (const f of FIELDS) {
          const opts = optionsFor(f.id, st);
          const cur = picks[f.id] || '';
          html += `<label class="lb-field"><span>${f.label}</span>
            <select data-m="${m.id}" data-f="${f.id}" ${opts.length ? '' : 'disabled'}>
              <option value="">${opts.length ? '— Tria —' : 'Encara no tens pistes'}</option>
              ${opts.map((o) => `<option value="${o.id}" ${o.id === cur ? 'selected' : ''}>${esc(o.text)}</option>`).join('')}
            </select><small class="lb-chosen">${cur ? esc(optionLabel(f.id, cur)) : ''}</small></label>`;
        }
        html += '</div>';
      }
      html += '</section>';
    }
    html += '</div>';
    // Diari de pistes
    const notes = lb.clues.map((id) => CLUES[id]).filter(Boolean);
    html += `<h3 class="lb-diary-title">Diari de pistes</h3>`;
    html += notes.length
      ? `<ul class="lb-diary">${notes.map((c) => `<li>${esc(c.source)}</li>`).join('')}</ul>`
      : '<p class="empty">Encara no has apuntat cap pista. Busseja, parla amb la gent dels ports i observa la costa.</p>';
    slot.innerHTML = html;

    for (const b of slot.querySelectorAll('[data-pick-m]')) {
      b.onclick = () => { active = b.dataset.pickM; render(); };
    }
    for (const sel of slot.querySelectorAll('select')) {
      sel.onfocus = () => {
        if (active !== sel.dataset.m) {
          active = sel.dataset.m;
          for (const c of slot.querySelectorAll('.lb-card')) c.classList.toggle('active', c.dataset.m === active);
          updateFooter();
        }
      };
      sel.onchange = () => {
        active = sel.dataset.m;
        const r = game.setPick(sel.dataset.m, sel.dataset.f, sel.value);
        if (!r.ok) toast(r.reason, 'warn');
        // Text sencer sota el desplegable (al mòbil, el desplegable el retalla)
        const small = sel.parentElement.querySelector('.lb-chosen');
        if (small) small.textContent = sel.value ? optionLabel(sel.dataset.f, sel.value) : '';
        updateFooter();
      };
    }
    updateFooter();
  }

  function updateFooter() {
    const lb = game.state.logbook;
    const m = MYSTERIES.find((x) => x.id === active);
    const done = lb.complete || !m || lb.solved.includes(m.id);
    const picks = (m && lb.picks[m.id]) || {};
    const full = picks.loc && picks.ev && picks.cause;
    validateBtn.disabled = done || !full;
    const label = done ? 'Validar trio' : `Validar trio<span class="lb-vname"> · ${esc(m.title)}</span>`;
    if (validateBtn.innerHTML !== label) validateBtn.innerHTML = label;
  }

  validateBtn.onclick = () => {
    if (!active) return;
    const r = game.validateTrio(active);
    if (!r.ok) { toast(r.reason, 'warn'); return; }
    if (!r.correct) {
      toast('El trio encara no quadra: almenys una deducció no és correcta. Revisa les pistes del diari.', 'warn');
      const card = slot.querySelector(`.lb-card[data-m="${active}"]`);
      if (card) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
      return;
    }
    sfx('fanfare');
    const m = MYSTERIES.find((x) => x.id === active);
    toast(`Trio confirmat: ${m.title}! +${r.reward} monedes`, 'good');
    if (r.complete) setTimeout(() => toast('Quadern complet! Visita els ports: tothom en parla.', 'good'), 1600);
    active = null;
    render();
  };

  return { render };
}
