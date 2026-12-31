import './style.css'
import { playerCounts, liveSession } from './solo.js'
import { rolePanel, scoutList, zoneNames } from './roles.js'
import {nodes,edges} from './map.js'
import {gameConfig} from './config.js'
import {localSession} from './local.js'

const {roundLimit: limit, scoutStart, runnerStarts, initialBoosts} = gameConfig
const app = document.querySelector('#app')
const names = {runner:'השליח',scout:'הסייר',...zoneNames}
const brand = '<small dir="ltr">◈ &nbsp; URBAN PURSUIT</small>'
const titles = {runner:'השליח (הנמלט)', scout:'הסייר (הבלש)'}
const localModel = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
let session
let solo

function card(content) {
  app.innerHTML = `<section>${brand}${content}</section>`
}
function menu() {
  session?.cancel?.()
  session = null
  solo = null
  card(`<h1>מרדף עירוני</h1>
    <p>משחק יחיד או שניים במכשיר אחד · ${limit} סיבובים</p>
    <p>השליח נע בסתר וחושף רק את הרובע שלו. הסייר מנסה לסיים תנועה בתחנה של השליח לפני שייגמר הסיבוב האחרון.</p>
    <button id="solo">שחקן יחיד</button>
    <button id="start">שני שחקנים</button>
    <button id="guide">איך משחקים?</button>`)
}
function guide() {
  card(`<div class="guide">
    <h1 tabindex="-1">איך משחקים?</h1>
    <h2>מטרת המשחק</h2>
    <p>🟣 השליח צריך להישאר חופשי עד סוף הסיבוב ה־${limit}. 🔵 הסייר מנצח ברגע ששניהם באותה תחנה, גם אם השליח נכנס לתחנה שלו.</p>
    <h2>שחקן יחיד</h2>
    <p>בחרו נמלט או בלש 1 ומספר משתתפים כולל השחקן האנושי. המחשב משלים את כל התורות האחרים. המספרים מעל התחנות הכחולות מזהים את הבלשים. אין לנחות בתחנה של בלש אחר. בלש חסום מדלג על תורו. לכל בלש יתרת זינוקים משלו.</p>
    <h2>שני שחקנים במכשיר אחד</h2>
    <p>בחרו מי השליח ומי הסייר. הסייר מתחיל בתחנה ${scoutStart}. תחנת הפתיחה של השליח מוגרלת בסתר מבין התחנות <bdi dir="ltr">${runnerStarts.join(', ')}</bdi>.</p>
    <h2>מה עושים בכל סיבוב?</h2>
    <ol>
      <li><strong>השליח מתחיל.</strong> בחרו תחנה שכנה שמסומנת בירוק. הלחיצה מבצעת את המהלך מיד. אי אפשר להישאר במקום.</li>
      <li><strong>מעבירים את המכשיר.</strong> אחרי כל מהלך הלוח מוסתר. פתחו אותו רק כשהשחקן השני אינו מסתכל.</li>
      <li><strong>הסייר מחפש.</strong> ביומן מופיע רק הרובע שאליו עבר השליח. בחרו תחנה ירוקה לצעד רגיל או תחנה כתומה לזינוק.</li>
    </ol>
    <p><strong>מספר הזינוקים של הסייר למשחק הוא ${initialBoosts}.</strong> זינוק עובר שני קווים בתור אחד. רק נחיתה בתחנת השליח נחשבת לתפיסה.</p>
    <h2>איך קוראים את הרמז?</h2>
    <p>כל שורה במפה היא רובע. למעלה הנמל (1–6), באמצע השוק (7–12) ולמטה הגבעות (13–18).</p>
    <p class="example"><strong>לדוגמה,</strong> השליח נע מתחנה 1 לתחנה 2. הסייר רואה ביומן ״הנמל״, בלי מספר התחנה. אם הסייר נמצא בתחנה 3, הוא יכול לעבור לתחנה 2 בצעד רגיל ולתפוס את השליח.</p>
    </div>
    <button id="solo">שחקן יחיד</button>
    <button id="start">שני שחקנים</button>
    <button id="menu">חזרה לתפריט</button>`)
  app.querySelector('h1').focus()
}
function setup() {
  card(`<h2 tabindex="-1">משחק מול המחשב</h2>
    <p>בחרו תפקיד וסוג יריב לכל יתר המשתתפים.</p>
    <form id="setup">
      <fieldset><legend>התפקיד שלך</legend>
        <label><input type="radio" name="role" value="runner" checked> נמלט</label>
        <label><input type="radio" name="role" value="scout"> בלש 1</label>
      </fieldset>
      <fieldset><legend>מי משחק מולך?</legend>
        <label><input type="radio" name="agent" value="llm" ${localModel ? 'checked' : 'disabled'}> Qwen מקומי</label>
        <label><input type="radio" name="agent" value="baseline" ${localModel ? '' : 'checked'}> סוכן בסיס</label>
        <p>${localModel ? 'אם המודל לא זמין, מחזיר תשובה פסולה או לא עונה תוך 10 שניות, סוכן הבסיס יבחר את המהלך.' : 'Qwen זמין בשרת הפיתוח המקומי בלבד.'}</p>
      </fieldset>
      <label>מספר משתתפים כולל אותך
        <select name="count">${playerCounts.map(n =>
          `<option value="${n}">${n} · נמלט ו${n === 2 ? 'בלש אחד' : '־'+(n-1)+' בלשים'}</option>`).join('')}</select>
      </label>
      <p>הנמלט מתחיל. הבלשים פועלים לפי הסדר, עם ${initialBoosts} זינוקים לכל בלש. תפיסה של אחד מהם מנצחת לקבוצה.</p>
      <button>התחלת משחק</button>
      <button type="button" id="menu">חזרה</button>
    </form>`)
  app.querySelector('h2').focus()
  app.querySelector('form').onsubmit = event => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    solo = { agent: localModel ? data.get('agent') : 'baseline', role: data.get('role'), count: Number(data.get('count')) }
    start()
  }
}

async function waitForAgents(current, action) {
  try {
    const state = await action()
    if (session === current) board(state)
  } catch {
    if (session !== current) return
    card('<p role="alert">לא ניתן להמשיך במשחק.</p><button id="menu">חזרה לתפריט</button>')
  }
}

async function start() {
  session?.cancel?.()
  if (solo) {
    session = liveSession(solo.role, solo.count, { agent: solo.agent, onTurn: board })
    return waitForAgents(session, session.start)
  }
  session = localSession()
  pass(await session.read())
}
function pass(state) {
  card(`<p>סיבוב ${state.round} מתוך ${limit}</p><h2 tabindex="-1">העבירו את המכשיר לשחקן בתפקיד ${titles[state.active]}</h2>
    <p>פתחו את הלוח רק כשהשחקן השני אינו מסתכל.</p>
    <button id="show">המסך פרטי, הציגו את הלוח</button>
    <button id="menu">תפריט ראשי</button>`)
  app.querySelector('h2').focus()
  document.querySelector('#show').onclick = async () => board(await session.read(state.active))
}

function map(state) {
  const lines = edges.map(([a,b]) => {
    const from = nodes[a-1], to = nodes[b-1]
    return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}"/>`
  })
  const showRunner = state.winner || state.active === 'runner' || solo?.role === 'runner'
  const latest = state.history.at(-1)
  const stops = nodes.map(({id,x,y,zone}) => {
    const move = state.moves.find(m => m.id === id)
    const badges = state.scouts?.flatMap((s, i) => s.id === id ? [i + 1] : []) ?? []
    const role = badges.length || state.players.scout === id ? 'scout' : showRunner && state.players.runner === id ? 'runner' : ''
    const pulse = solo && !latest?.skipped && latest &&
      (latest.actor === 'scout' ? latest.id === id : role === 'runner')
    const kind = move ? (move.boost ? 'boost' : 'step') : ''
    const action = move ? `role="button" tabindex="0" data-id="${id}"` : ''
    return `<g transform="translate(${x} ${y})" class="${role} ${kind}${pulse ? ' arrived' : ''}" ${action}
      aria-label="${names[zone]} ${id} ${badges.length ? 'בלש '+badges.join(', ') : names[role] || ''} ${move?.boost ? 'זינוק' : ''}">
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
    `<li>${e.round} · ${e.scoutIndex == null ? names[e.actor] : 'בלש '+(e.scoutIndex+1)} — ${e.actor === 'runner' ? names[e.zone] : e.skipped ? 'אין יעד פנוי · דילוג' : 'תחנה '+e.id+(e.boost?' בזינוק':'')}</li>`)
  const fallbacks = state.decisions?.filter(d => d.source === 'baseline') ?? []
  const status = solo?.agent !== 'llm' || !state.decisions ? '' : fallbacks.length
    ? `<p role="status">סוכן בסיס החליף את המודל ב־${fallbacks.length} מהלכים עקב ${fallbacks.map(d =>
      d.reason === 'timeout' ? 'חריגה בזמן' : d.reason === 'unavailable' ? 'חוסר זמינות' : 'תשובה לא תקינה'
    ).filter((v, i, a) => a.indexOf(v) === i).join(' / ')}.</p>`
    : '<p>סוכנים · Qwen מקומי</p>'
  const thinking = state.thinking
  const turn = thinking ? (thinking === 'runner' ? 'הנמלט' : 'בלש '+thinking) : titles[active]
  const panel = thinking
    ? `<div class="role-panel"><h3 role="status">תור ${turn}</h3>
      <p>${solo.role === 'runner' ? 'התחנה שלך · '+players.runner : 'התפקיד שלך · בלש 1'}</p>
      ${scoutList(state)}</div>`
    : winner
    ? `<div class="role-panel"><h3>המשחק הסתיים</h3>
      <p>השליח בתחנה ${players.runner}</p>${scoutList(state)}</div>`
    : rolePanel(state)
  const result = solo && winner === 'scout' ? 'ניצחון לצד הבלשים' : names[winner]+' ניצח!'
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
      if (solo) return waitForAgents(session, () => session.move(id))
      app.replaceChildren()
      const next = await session.move(active, id)
      if (next.winner) board(next)
      else pass(next)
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
  if (event.target.id === 'solo') setup()
  if (event.target.id === 'guide') guide()
  if (event.target.id === 'start') start()
  if (event.target.id === 'menu') menu()
}
menu()
