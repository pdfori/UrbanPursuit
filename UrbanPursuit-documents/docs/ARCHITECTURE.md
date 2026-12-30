# ארכיטקטורה מוצעת – החלטות טכנולוגיות
סטטוס: הצעה לצוות, לא אישור המנחה ל-React/TypeScript.

## מה נאמר בפגישה
Web/JavaScript/Node.js נתמכים במפורש (T2 40–52; T3 74–89). אפשר לעבוד מקומית ולהעלות מאוחר יותר. Firebase או ענן אחר הוצעו. מודל קטן, מקום ריצה מקומי או מרוחק לבחירה (T2 27,48; T3 90–92). נדרש להבין sessions. לא הוזכרו React, TypeScript, Vite, framework backend, פרוטוקול תקשורת או ספק ענן מחייב.

## החלטות מוצעות
| רכיב | בחירה ראשונית | נימוק |
|---|---|---|
| שפה | TypeScript | אותו אקוסיסטם JS; טיפוסים מועילים למצב משחק ופעולות |
| תצוגה | React + Vite | נוח ל-UI מבוסס תורות; להתחיל קטן |
| מנוע | TypeScript ללא תלות ב-UI | בדיקות, שימוש חוזר בשרת ובאב-טיפוס |
| בדיקות | Vitest או כלי שקול | בדיקת לוגיקה עצמאית |
| שרת | Node.js בהמשך | סמכות על מצב, אימות שחקנים ופעולות |
| סנכרון | לבדוק HTTP + WebSocket או שירות סנכרון מנוהל | החלטה רק אחרי אבטיפוס |
| אחסון | תחילה בזיכרון; Firebase או חלופה לאחר spike | למנוע השקעת תשתית לפני משחק עובד |
| סוכן | AgentAdapter עצמאי; תחילה Fake/RandomAgent, אחר כך LLM | בידוד תלות, עלות וזמן תגובה |

## מבנה לוגי
```text
Browser (React): UI + role-specific view
         | action request / public state
Game service (local in MVP, server-authoritative later)
         | validate -> transition -> emit view (per role)
Game engine (pure TS): rules + graph + turn + win condition
         | select valid action
AgentAdapter (fake baseline / LLM runtime)
         |
SessionStore (memory -> cloud persistence)
```

## מודל ראשוני מקורי
- BoardGraph: nodes, edges, neighborhoods/labels, allowed movement types כפי שיאושרו.
- GameState: players, roles, turn, phase, positions, game resources (רק אם נבחרו), reveal rules, win condition.
- Action: type, actor, target, session ID and expected revision (רק לפי הצורך).
- ViewState: מידע מותר לפי תפקיד, לא העתק של GameState.
- GameSession: ID, players, current state, version, timestamps לפי צורך.
- Player role and permissions; public events vs private events.

## זרימת תור (הצעה)
טעינת מצב -> יצירת פעולות מותרות -> בחירת פעולה ע"י אדם/Agent -> אימות -> מעבר מצב -> חישוב ניצחון -> הפצת ViewState נפרד. אם מודל נכשל/חורג בזמן, לבצע fallback לפי מדיניות מוסכמת; לא לתת לו לשנות מצב ישירות.

## מידע סודי וסשנים
במוצר מרובה משתתפים המצב המלא נשמר בשרת/שירות מורשה; לא שולחים מיקום סודי ללקוח שוטר ומסתירים רק ב-CSS. מזהה חדר אינו תחליף להרשאה. בדוק הצטרפות, ניתוק, פעולות כפולות, גרסה לא עדכנית ובידוד בין חדרים. בהתחלה מודל מקומי מספיק לבדיקה, לא טענה לאבטחה של מוצר מקוון.

## Web לעומת Unity
Web מתאים לממשק דו-ממדי, נגישות במכשירים שונים ופיתוח קטן. Unity מתאים כאשר גרפיקה/אנימציה ומנוע משחק מתקדם מרכזיים. ביצועים וזמן טעינה נמדדים, לא נקבעים רק לפי השפה. PWA אפשרות עתידית, לא חובה. בחרו ב-Web כעת בהתאם לדברי המנחה; אשרו React/TS ופורמט הגשה ספציפי.

## תיקיות מוצעות
src/game, src/agent, src/ui, src/session (MVP); server/ כשנדרש; tests/; docs/. הימנעו מ-overengineering, מגישה חיצונית ל-LLM לפני צורך, וממפה מסחרית או נכסים מועתקים.

להבחנה בין המימוש המקומי להצעה הקבוצתית ראו [תרשימי T05 וחוזה הנתונים](../../docs/T05_ARCHITECTURE.md).
