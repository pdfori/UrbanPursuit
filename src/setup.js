import { playerCounts } from './solo.js'

const maximum = playerCounts.at(-1)

export function counter(id, label) {
  return `<div class="counter" id="${id}" role="group" aria-label="${label}" dir="ltr">
    <button type="button" aria-label="הפחתה">−</button>
    <output aria-live="polite"></output>
    <button type="button" aria-label="הוספה">+</button>
  </div>`
}

export function bindCounter(id, initial, minimum, changed) {
  const element = document.getElementById(id)
  const [minus, plus] = element.querySelectorAll('button')
  let value = initial
  function update(delta = 0) {
    value = Math.max(minimum(), Math.min(maximum, value + delta))
    element.querySelector('output').value = value
    minus.disabled = value <= minimum()
    plus.disabled = value >= maximum
    changed(value)
  }
  minus.onclick = () => update(-1)
  plus.onclick = () => update(1)
  update()
  return update
}

export function setup(card, locals, localModel, begin) {
  const rows = Array.from({ length: locals }, (_, i) =>
    `<div class="player-row">
      <label>שחקן ${i + 1}<input name="player" maxlength="24" placeholder="שחקן ${i + 1}" dir="auto" autocomplete="off"></label>
      <label>תפקיד<select name="role">
        <option value="scout">שוטר</option>
        <option value="runner" ${i === 0 ? 'selected' : ''}>גנב</option>
      </select></label>
    </div>`).join('')
  card(`<form id="setup">
    <h2>כמה משתתפים?</h2>
    ${counter('total', 'מספר המשתתפים כולל סוכנים')}
    <p id="summary" aria-live="polite"></p>
    ${rows}
    <p id="assignment" aria-live="polite"></p>
    <fieldset><legend>מי ישחק בתפקידים הנותרים?</legend>
      <label><input type="radio" name="agent" value="llm" ${localModel ? 'checked' : 'disabled'}> Qwen מקומי</label>
      <label><input type="radio" name="agent" value="baseline" ${localModel ? '' : 'checked'}> סוכן בסיס</label>
      <p>${localModel ? 'במקרה של כשל או לאחר 10 שניות סוכן הבסיס יבחר את המהלך.' : 'Qwen זמין בשרת הפיתוח המקומי בלבד.'}</p>
    </fieldset>
    <button>התחלת משחק</button>
    <button type="button" id="menu">חזרה</button>
  </form>`)
  const form = document.querySelector('#setup')
  const roles = [...form.querySelectorAll('select')]
  const runner = () => roles.findIndex(select => select.value === 'runner')
  const minimum = () => Math.max(2, locals + Number(runner() < 0))
  let count
  const refresh = bindCounter('total', locals, minimum, value => {
    count = value
    form.querySelector('#summary').textContent = `שחקנים מקומיים · ${locals}   |   סוכנים · ${count - locals}`
    form.querySelector('fieldset').hidden = count === locals
    form.querySelector('#assignment').textContent = runner() < 0
      ? 'כל השחקנים המקומיים שוטרים. סוכן ישחק בתפקיד הגנב.'
      : locals === maximum ? 'בשישה שחקנים מקומיים אחד מהם חייב להיות הגנב. שינוי תפקידו יעביר את התפקיד לשחקן אחר.'
      : 'בחירת גנב אחר מעבירה את הגנב הקודם לתפקיד שוטר.'
  })
  for (const select of roles) {
    select.onchange = () => {
      if (select.value === 'runner') {
        for (const other of roles) if (other !== select) other.value = 'scout'
      } else if (locals === maximum && runner() < 0) {
        roles.find(other => other !== select).value = 'runner'
      }
      refresh()
    }
  }
  form.onsubmit = event => {
    event.preventDefault()
    const data = new FormData(form)
    let scout = 0
    const labels = Array.from({ length: count }, (_, i) => i ? 'שוטר '+i+' · סוכן' : 'גנב · סוכן')
    const seats = data.getAll('player').map((input, i) => {
      const seat = i === runner() ? 0 : ++scout
      const name = input.trim() || 'שחקן '+(i+1)
      const safe = document.createElement('bdi')
      safe.textContent = name
      labels[seat] = safe.outerHTML+' · '+(seat ? 'שוטר '+seat : 'גנב')
      return seat
    })
    begin({ count, seats, labels, agent: count > locals ? data.get('agent') : null })
  }
}
