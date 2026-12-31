export const zoneNames = { harbor: 'הנמל', market: 'השוק', hills: 'הגבעות' }

export function scoutList({ scouts, players, boosts, labels }) {
  if (!scouts) return `<p>הסייר בתחנה ${players.scout}</p><p>זינוקים שנותרו לסייר · ${boosts}</p>`
  return `<div class="scout-list">${scouts.map(({ id, boosts }, index) =>
    `<p>${labels?.[index + 1] ?? 'בלש '+(index+1)} · תחנה ${id} · זינוקים ${boosts}</p>`).join('')}</div>`
}

function runnerPanel(state) {
  const { players, boosts, scouts } = state
  const positions = scouts ? scoutList(state) : `<p>הסייר בתחנה ${players.scout} · התחנה חסומה.</p>
    <p>זינוקים שנותרו לסייר · ${boosts}</p>`
  const hint = scouts
    ? 'בחרו תחנה שכנה בירוק. תחנות השוטרים חסומות. הרמז הגלוי הוא רובע היעד בלבד.'
    : 'בחרו תחנה שכנה בירוק. הסייר יראה רק את רובע היעד.'
  return `<div class="role-panel runner-panel">
    <h3>${state.labels ? 'גנב · נמלט' : 'נמלט · השליח'}</h3>
    <strong>התחנה שלך · ${players.runner}</strong>
    ${positions}
    <p>${hint}</p>
  </div>`
}

function scoutPanel(state) {
  const { players, boosts, history, moves, scouts } = state
  const clue = history.findLast(event => event.actor === 'runner')
  const jump = moves.some(move => move.boost)
    ? ' בכתום אפשר לזנק שני קווים. רק נחיתה בתחנת הגנב תופסת אותו.'
    : ''
  return `<div class="role-panel scout-panel">
    <h3>${state.labels ? 'שוטר '+state.seat : scouts ? 'התפקיד שלך · בלש 1' : 'בלש · הסייר'}</h3>
    <strong>התחנה שלך · ${players.scout}</strong>
    <p>הרמז האחרון · ${zoneNames[clue?.zone] ?? 'אין רמז עדיין'}</p>
    ${scouts ? scoutList(state) : `<p>זינוקים שנותרו לסייר · ${boosts}</p>`}
    <p>בחרו תחנה שכנה בירוק.${jump}</p>
  </div>`
}

export function rolePanel(state) {
  if (state.winner || !state.moves?.length) return ''
  if (state.active === 'runner' && state.players.runner != null) return runnerPanel(state)
  if (state.active === 'scout') return scoutPanel(state)
  return ''
}
