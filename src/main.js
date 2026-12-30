import './style.css'
import {nodes,edges} from './map.js'
import {gameConfig} from './config.js'
import {localSession} from './local.js'

const {roundLimit: limit, scoutStart, runnerStarts, initialBoosts} = gameConfig
const app = document.querySelector('#app')
const names = {runner:'השליח',scout:'הסייר',harbor:'הנמל',market:'השוק',hills:'הגבעות'}
const brand = '<small dir="ltr">◈ &nbsp; URBAN PURSUIT</small>'
let session

function card(content) {
  app.innerHTML = `<section>${brand}${content}</section>`
}
function menu() {
  session = null
  card(`<h1>מרדף עירוני</h1>
    <p>שני שחקנים · מכשיר אחד · ${limit} סיבובים</p>
    <p>השליח נע בסתר וחושף רק את הרובע שלו. הסייר מנסה לסיים תנועה בתחנה של השליח לפני שייגמר הסיבוב האחרון.</p>
    <button id="start">משחק חדש</button>
    <button id="guide">איך משחקים?</button>`)
}
function guide() {
  card(`<div class="guide">
    <h1 tabindex="-1">איך משחקים?</h1>
    <h2>מטרת המשחק</h2>
    <p>🟣 השליח צריך להישאר חופשי עד סוף הסיבוב ה־${limit}. 🔵 הסייר מנצח ברגע ששניהם באותה תחנה, גם אם השליח נכנס לתחנה שלו.</p>
    <h2>לפני שמתחילים</h2>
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
    <button id="start">משחק חדש</button>
    <button id="menu">חזרה לתפריט</button>`)
  app.querySelector('h1').focus()
}
async function start() {
  session = localSession()
  pass(await session.read())
}
function pass(state) {
  card(`<p>סיבוב ${state.round} מתוך ${limit}</p><h2>העבירו את המכשיר לשחקן בתפקיד ${names[state.active]}</h2>
    <p>פתחו את הלוח רק כשהשחקן השני אינו מסתכל.</p>
    <button id="show">המסך פרטי, הציגו את הלוח</button>
    <button id="menu">תפריט ראשי</button>`)
  document.querySelector('#show').onclick = async () => board(await session.read(state.active))
}

function map(state) {
  const lines = edges.map(([a,b]) => {
    const from = nodes[a-1], to = nodes[b-1]
    return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}"/>`
  })
  const stops = nodes.map(({id,x,y,zone}) => {
    const move = state.moves.find(m => m.id === id)
    const role = state.players.scout === id ? 'scout' : state.players.runner === id ? 'runner' : ''
    const kind = move ? (move.boost ? 'boost' : 'step') : ''
    const action = move ? `role="button" tabindex="0" data-id="${id}"` : ''
    return `<g transform="translate(${x} ${y})" class="${role} ${kind}" ${action}
      aria-label="${names[zone]} ${id} ${move?.boost ? 'זינוק' : ''}">
      <circle r="21"/><text y="6">${id}</text></g>`
  })
  return `<svg viewBox="0 0 660 410" aria-label="מפת העיר">
    <path d="M0 130 Q165 95 330 132 T660 121 V263 Q480 300 300 270 T0 264Z"/>
    ${lines.join('')}${stops.join('')}</svg>`
}

function board(state) {
  const {players,winner,active,round,boosts,history} = state
  const events = history.slice().reverse().map(e =>
    `<li>${e.round} · ${names[e.actor]} — ${e.zone ? names[e.zone] : 'תחנה '+e.id+(e.boost?' בזינוק':'')}</li>`)
  const hint = active === 'runner' ? 'בחרו שכן בירוק. כניסה לתחנת הסייר תוביל להפסד.' :
    'ירוק לתנועה רגילה, כתום לזינוק של שתי תחנות. רק היעד נבדק לתפיסה.'
  app.innerHTML = `<header>${brand}<button id="start">התחלה מחדש</button><button id="menu">תפריט</button></header>
    <article><div><h2>${winner ? names[winner]+' ניצח!' : 'תור '+names[active]} · סיבוב ${round}/${limit}</h2>
    ${map(state)}
    <p>מלמעלה למטה, שש תחנות בכל רובע — הנמל, השוק, הגבעות</p></div>
    <aside><b>🔵 הסייר בתחנה ${players.scout}</b>
    <p>🟣 השליח ${players.runner ? 'בתחנה '+players.runner : 'במיקום נסתר'}</p>
    <p>זינוקים שנותרו לסייר · ${boosts}</p>
    <strong>${winner ? 'המשחק הסתיים' : hint}</strong>
    <h3>יומן ציבורי</h3><ul>${events.join('') || '<li>המרדף התחיל</li>'}</ul></aside></article>`
  for (const target of app.querySelectorAll('[data-id]')) {
    target.onclick = async () => {
      app.replaceChildren()
      const next = await session.move(active,Number(target.dataset.id))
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
  if (event.target.id === 'guide') guide()
  if (event.target.id === 'start') start()
  if (event.target.id === 'menu') menu()
}
menu()
