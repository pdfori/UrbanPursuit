import './style.css'
import { liveSession } from './solo.js'
import { rolePanel, scoutList, zoneNames } from './roles.js'
import {nodes,edges} from './map.js'
import {gameConfig} from './config.js'
import { counter, bindCounter, setup } from './setup.js'

const {roundLimit: limit, scoutStart, runnerStarts, initialBoosts} = gameConfig
const app = document.querySelector('#app')
const names = {runner:'הגנב',scout:'השוטר',...zoneNames}
const brand = '<small dir="ltr">◈ &nbsp; URBAN PURSUIT</small>'
let locals = 1
const localModel = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
let session
let matchConfig

function card(content) {
  app.innerHTML = `<section>${brand}${content}</section>`
}
function menu() {
  session?.cancel?.()
  session = null
  matchConfig = null
  card(`<h1>מרדף עירוני</h1>
    <h2>מספר שחקנים מקומיים</h2>
    <p>כמה אנשים משחקים במכשיר הזה?</p>
    ${counter('locals', 'מספר שחקנים מקומיים')}
    <button id="next">בחירת תפקידים</button>
    <button id="guide">איך משחקים?</button>`)
  bindCounter('locals', locals, () => 1, value => { locals = value })
}

function guide() {
  card(`<div class="guide">
    <h1 tabindex="-1">איך משחקים?</h1>
    <p>בחרו כמה אנשים משחקים על המכשיר, ואז כמה משתתפים יהיו במשחק כולל סוכנים. הזינו שמות ובחרו גנב אחד. אם כולם שוטרים, סוכן ישחק כגנב.</p>
    <h2>מטרת המשחק</h2>
    <p>הגנב הסגול צריך להישאר חופשי במשך ${limit} סיבובים. אסור לגנב להיכנס לתחנה של שוטר. השוטרים מנצחים בתפיסה או אם בתחילת תור הגנב אין לו יציאה פנויה.</p>
    <h2>מהלך סיבוב</h2>
    <p>הגנב מתחיל בתחנה אקראית מתוך <bdi>${runnerStarts.join(', ')}</bdi>. הוא בוחר תחנה שכנה בירוק. רק רובע היעד מופיע ביומן. כל שורה במפה היא רובע.</p>
    <p>השוטרים פועלים לפי מספרם. שוטר 1 מתחיל בתחנה ${scoutStart}. לכל שוטר ${initialBoosts} זינוקים בכתום למרחק שני קווים. רק נחיתה על הגנב תופסת אותו. אין לנחות על שוטר אחר. שוטר חסום מדלג על תורו.</p>
    <p>לחיצה מבצעת מהלך מיד. בין תורות מקומיים העבירו את המכשיר ופתחו את הלוח בפרטיות.</p>
    </div><button id="menu">חזרה לתפריט</button>`)
  app.querySelector('h1').focus()
}

async function waitForAgents(current, action) {
  app.replaceChildren()
  try {
    const state = await action()
    if (session !== current) return
    if (state.winner || matchConfig.seats.length === 1) return board(state)
    card(`<p>סיבוב ${state.round} מתוך ${limit}</p>
      <h2 tabindex="-1">התור של ${matchConfig.labels[state.seat]}</h2>
      <p>העבירו את המכשיר. פתחו את הלוח רק בפרטיות.</p>
      <button id="show">הצגת הלוח</button><button id="menu">תפריט</button>`)
    app.querySelector('h2').focus()
    app.querySelector('#show').onclick = () => board(state)
  } catch {
    if (session !== current) return
    card('<p role="alert">לא ניתן להמשיך במשחק.</p><button id="menu">חזרה לתפריט</button>')
  }
}

function start() {
  session?.cancel()
  session = liveSession(matchConfig.seats.includes(0) ? 'runner' : 'scout', matchConfig.count, {
    agent: matchConfig.agent, localSeats: matchConfig.seats, onTurn: board
  })
  return waitForAgents(session, session.start)
}

function map(state) {
  const lines = edges.map(([a,b]) => {
    const from = nodes[a-1], to = nodes[b-1]
    return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}"/>`
  })
  const showRunner = state.players.runner != null
  const latest = state.history.at(-1)
  const stops = nodes.map(({id,x,y,zone}) => {
    const move = state.moves.find(m => m.id === id)
    const badges = state.scouts?.flatMap((s, i) => s.id === id ? [i + 1] : []) ?? []
    const role = badges.length || state.players.scout === id ? 'scout' : showRunner && state.players.runner === id ? 'runner' : ''
    const pulse = matchConfig && !latest?.skipped && latest &&
      (latest.actor === 'scout' ? latest.id === id : role === 'runner')
    const kind = move ? (move.boost ? 'boost' : 'step') : ''
    const action = move ? `role="button" tabindex="0" data-id="${id}"` : ''
    return `<g transform="translate(${x} ${y})" class="${role} ${kind}${pulse ? ' arrived' : ''}" ${action}
      aria-label="${names[zone]} ${id} ${badges.length ? 'שוטר '+badges.join(', ') : names[role] || ''} ${move?.boost ? 'זינוק' : ''}">
      <circle r="21"/><text y="6">${id}</text>
      ${badges.length ? `<text class="badge" y="-26">${badges.join('·')}</text>` : ''}</g>`
  })
  return `<svg viewBox="0 0 660 410" aria-label="מפת העיר">
    <path d="M0 130 Q165 95 330 132 T660 121 V263 Q480 300 300 270 T0 264Z"/>
    ${lines.join('')}${stops.join('')}</svg>`
}

function board(state) {
  const {players,winner,active,round,history} = state
  const events = history.slice().reverse().map(e =>
    `<li>${e.round} · ${matchConfig.labels[e.scoutIndex == null ? 0 : e.scoutIndex+1]} — ${e.actor === 'runner' ? names[e.zone] : e.skipped ? 'אין יעד פנוי · דילוג' : 'תחנה '+e.id+(e.boost?' בזינוק':'')}</li>`)
  const fallbacks = state.decisions?.filter(d => d.source === 'baseline') ?? []
  const status = matchConfig?.agent !== 'llm' || !state.decisions ? '' : fallbacks.length
    ? `<p role="status">סוכן בסיס החליף את המודל ב־${fallbacks.length} מהלכים עקב ${fallbacks.map(d =>
      d.reason === 'timeout' ? 'חריגה בזמן' : d.reason === 'unavailable' ? 'חוסר זמינות' : 'תשובה לא תקינה'
    ).filter((v, i, a) => a.indexOf(v) === i).join(' / ')}.</p>`
    : '<p>סוכנים · Qwen מקומי</p>'
  const thinking = state.thinking
  const seat = thinking ? (thinking === 'runner' ? 0 : thinking) : state.seat ?? matchConfig.seats[0]
  const turn = matchConfig.labels[seat]
  state = { ...state, labels: matchConfig.labels, seat }
  const panel = thinking
    ? `<div class="role-panel"><h3 role="status">תור ${turn}</h3>
      <p>${players.runner ? 'התחנה שלך · '+players.runner : 'תור אוטומטי'}</p>
      ${scoutList(state)}</div>`
    : winner
    ? `<div class="role-panel"><h3>המשחק הסתיים</h3>
      <p>הגנב בתחנה ${players.runner}</p>${scoutList(state)}</div>`
    : rolePanel(state)
  const result = winner === 'scout' ? (active === 'runner' ? 'הגנב מוקף · ניצחון לשוטרים' : 'ניצחון לשוטרים') : 'ניצחון לגנב · '+matchConfig.labels[0]
  app.innerHTML = `<header>${brand}<button id="start">התחלה מחדש</button><button id="menu">תפריט</button></header>
    <article class="${winner ? 'finished' : active+'-turn'}"><div><h2 tabindex="-1">${winner ? result : 'תור '+turn} · סיבוב ${round}/${limit}</h2>
    ${map(state)}
    <p>מלמעלה למטה, שש תחנות בכל רובע — הנמל, השוק, הגבעות</p></div>
    <aside>${panel}${status}
    <h3>יומן ציבורי</h3><ul>${events.join('') || '<li>המרדף התחיל</li>'}</ul></aside></article>`
  if (!thinking) app.querySelector('h2').focus()
  for (const target of app.querySelectorAll('[data-id]')) {
    target.onclick = async () => {
      if (!target.isConnected) return
      const id = Number(target.dataset.id)
      return waitForAgents(session, () => session.move(id))
    }
    target.onkeydown = event => {
      if (['Enter',' '].includes(event.key)) {
        event.preventDefault()
        target.onclick()
      }
    }
  }
}
app.onclick = event => {
  if (event.target.id === 'next') setup(card, locals, localModel, config => {
    matchConfig = config
    start()
  })
  if (event.target.id === 'guide') guide()
  if (event.target.id === 'start') start()
  if (event.target.id === 'menu') menu()
}
menu()
