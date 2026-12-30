export const zoneNames = { harbor: 'הנמל', market: 'השוק', hills: 'הגבעות' }

function runnerPanel({ players, boosts }) {
  return `<div class="role-panel runner-panel">
    <h3>נמלט · השליח</h3>
    <strong>התחנה שלך · ${players.runner}</strong>
    <p>הסייר בתחנה ${players.scout} · כניסה אליה תסתיים בתפיסה.</p>
    <p>זינוקים שנותרו לסייר · ${boosts}</p>
    <p>בחרו תחנה שכנה בירוק. הסייר יראה רק את רובע היעד.</p>
  </div>`
}

function scoutPanel({ players, boosts, history, moves }) {
  const clue = history.findLast(event => event.actor === 'runner')
  const jump = moves.some(move => move.boost)
    ? ' בכתום אפשר לזנק שני קווים. רק נחיתה בתחנת השליח תופסת אותו.'
    : ''
  return `<div class="role-panel scout-panel">
    <h3>בלש · הסייר</h3>
    <strong>התחנה שלך · ${players.scout}</strong>
    <p>הרמז האחרון · ${zoneNames[clue?.zone] ?? 'אין רמז עדיין'}</p>
    <p>זינוקים שנותרו לסייר · ${boosts}</p>
    <p>בחרו תחנה שכנה בירוק.${jump}</p>
  </div>`
}

export function rolePanel(state) {
  if (state.winner || !state.moves?.length) return ''
  if (state.active === 'runner' && state.players.runner != null) return runnerPanel(state)
  if (state.active === 'scout') return scoutPanel(state)
  return ''
}
