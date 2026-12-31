# ממשק מנוע המשחק · T12.6

הממשק מתאר את [חוקי האב־טיפוס](RULEBOOK.md) הנוכחיים. התפקידים הם שליח (`runner`) וסייר (`scout`). מזהה תחנה הוא מספר.

## [מנוע סינכרוני](../src/game.js)

| קריאה | תוצאה |
| --- | --- |
| `newGame(random = Math.random)` | מצב פרטי חדש. השליח מתחיל בסיבוב 1. להגרלה חוזרת העבירו פונקציה המחזירה מספר בין 0 ל־1, ללא 1. |
| `moves(state, actor)` | מערך יעדים `{id, boost}`. זינוק מסומן ב־`true` לסייר במרחק שני צעדים כשיש יתרה. מחוץ לתור או בסיום מתקבל `[]`. |
| `play(state, actor, id)` | מחזירה מצב פרטי חדש. המנוע מחשב את עלות המהלך. מצב הקלט נשאר ללא שינוי גם בדחייה. |
| `view(state, viewer)` | תצוגה מסוננת לפי תפקיד. השמיטו את הצופה במעבר בין שחקנים. |

בדחייה נזרקת `MoveError` עם הודעת `Invalid move`. בדקו את `error.code` לפי סדר הקדימות הבא.

1. `GAME_OVER` — המשחק הסתיים.
2. `WRONG_TURN` — התפקיד שונה מהתפקיד הפעיל.
3. `INVALID_TARGET` — המזהה אינו אחד היעדים החוקיים. גם מחרוזת כמו `'2'` נדחית.

## מצב פרטי ותצוגה

- בשניהם מופיעים `round`, התפקיד `active`, יתרת הזינוקים `boosts` ו־`winner` (תחילה `null`, בסיום התפקיד המנצח). בסיום `active` נשאר מבצע המהלך האחרון. בדקו את `winner` לזיהוי הסיום.
- `history` מתעדת לכל מהלך `round` ו־`actor`. לשליח נוסף `zone` ולסייר נוספים `id` ו־`boost`. התצוגה מקבלת עותק של ההיסטוריה.
- במצב הפרטי `players` מכיל את שתי התחנות ו־`privateRoute` כולל את תחנת הפתיחה וכל יעדי השליח.
- בתצוגה `players.scout` גלוי תמיד. `players.runner` מופיע רק לשליח בתורו ולכולם בסיום. התצוגה כוללת `moves` עבור הצופה ומשמיטה את `privateRoute`.

## [משחק מקומי](../src/local.js)

`localSession()` פותחת משחק חדש ומחזירה ממשק שחקנים. שתי פעולותיו מחזירות Promise.

- `await session.read(actor)` מחזירה תצוגה לפי תפקיד. `read()` מחזירה תצוגת מעבר.
- `await session.move(actor, id)` מעדכנת את המצב ומחזירה תצוגת מעבר ללא מהלכים. בדחייה מתקבלת אותה `MoveError` והמצב נשמר.

`localHost(snapshot)` מחזירה `{session, save}`. השמיטו את השמירה למשחק חדש. שמרו את `save()` אצל המארח בלבד. בחירת תפקיד מקומית אינה מאמתת את זהות השחקן.

## [שמירה ושחזור](../src/snapshot.js)

`saveGame(state)` ו־`host.save()` מחזירות מחרוזת JSON פרטית עם `version` (כעת 2), `rules` (מחרוזת JSON של [ההגדרות](../src/config.js)), `start` של השליח ו־`targets` של שני התפקידים בסדר התורות. אין להעביר אותה לשחקנים.

`restoreGame(json)` משחזרת מצב פרטי באמצעות הפעלה חוזרת של המהלכים. מבנה שגוי, גרסה או הגדרות לא תואמות, פתיחה אסורה או רצף לא חוקי גורמים ל־`Error('Invalid game snapshot')` גם ביצירת מארח מתוך שמירה. השחזור בודק חוקיות בלבד ואינו מאמת את מקור השמירה.

## דוגמה משורש המאגר

הריצו ב־PowerShell עם הגדרות ברירת המחדל. הצלחה מסתיימת ללא פלט.

```powershell
@'
import assert from 'node:assert/strict'
import { newGame, play, view } from './src/game.js'
import { saveGame } from './src/snapshot.js'
import { localHost } from './src/local.js'

const start = newGame(() => 0)
const next = play(start, 'runner', 2)
const host = localHost(saveGame(next))
const scout = await host.session.read('scout')
assert.deepEqual(scout, view(next, 'scout'))
assert.deepEqual(scout.players, { scout: 10 })
await assert.rejects(host.session.move('runner', 3), { code: 'WRONG_TURN' })
assert.equal(host.save(), saveGame(next))
const handoff = await host.session.move('scout', 3)
assert.deepEqual(handoff.moves, [])
assert.equal(handoff.round, 2)
assert.equal(handoff.boosts, 1)
'@ | node --input-type=module
```
### הרשאות תצוגה · T13

| צופה | מיקומים גלויים | יעדים חוקיים |
| --- | --- | --- |
| שליח פעיל | שתי התחנות | של השליח |
| סייר פעיל | הסייר בלבד | של הסייר |
| מעבר, תפקיד שאינו בתור או צופה לא מוכר | הסייר בלבד | אין |
| כל צופה בסיום | שתי התחנות האחרונות | אין |

המנוע בונה כל תצוגה מחדש מתוך שדות מורשים בלבד. גם בסיום, היומן מציג רק רובע לכל מהלך של השליח. שדות פרטיים שיתווספו לאירועים לא יועתקו אוטומטית. שינוי תצוגה שהוחזרה אינו משנה את מצב המנוע.

## סוכני בסיס · T15

העבירו ל־[chooseMove](../src/baseline.js) רק תצוגה מסוננת באמצעות `const id = chooseMove(await session.read(actor))`. מתקבל מספר תחנה מתוך `moves` או `null` אם אין פעולה, התפקיד לא מוכר או המשחק הסתיים. אם `id !== null`, שלחו `await session.move(actor, id)` לאימות במנוע. אין להעביר מצב פרטי או שמירה לסוכן.

## משחק יחיד · T15a

[soloSession(role, count, random)](../src/solo.js) מקבלת `runner` או `scout`, מספר שלם 2–6 ומחולל אקראי אופציונלי. `read()` ו־`move(id)` סינכרוניות ומחזירות תצוגה מסוננת לאדם אחרי תורות המחשב. מערך `scouts` מכיל תחנה ויתרת זינוקים לכל בלש. `scoutIndex` ביומן מתחיל באפס. שמירת משחק לשני אנשים אינה תומכת במצב זה.

## החלטות מודל · T17

ב־`llmSession(role, count)` ממתינים ל־`start()` פעם אחת ולאחר מכן ל־`move(id)`. התוצאה כוללת תצוגת אדם ומערך `decisions` עם מקור וסיבת גיבוי לכל תור אוטומטי מאז הפעולה. `cancel()` מבטלת את המשחק. [המתאם](../src/agent.js) מקבל תצוגה מסוננת. [שירות הפיתוח](../scripts/llm-plugin.js) מקבל POST מקומי ב־`/api/decision`, בונה קלט לפי תפקיד ומחזיר `{text}`. המתאם בודק מבנה וחברות ברשימת היעדים והמנוע מאמת שוב. בכשל הגיבוי חל על מהלך אחד בלבד.

ממשק המשחק מפעיל `liveSession(role, count, { agent, onTurn })` לשתי השיטות. בזמן ההמתנה מתקבלת תצוגה ללא פעולות עם `thinking` המציין נמלט או מספר בלש. הפונקציות לסימולציה ללא ממשק אינן מחכות שנייה. אירוע `skipped` מציין בלש חסום.
