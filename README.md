# מרדף עירוני | Urban Pursuit

משחק מרדף לשניים על מחשב אחד. השליח מסתתר, הסייר מקבל רמז בכל סיבוב. החוקים [בטיוטה](docs/RULEBOOK.md).

## הרצה ב־PowerShell מתוך תיקיית הפרויקט

נבדק עם Node.js 26.15 ו־npm 11.21. התקינו תלויות פעם אחת ואחרי שינוי בקובץ הנעילה.

```powershell
npm.cmd ci
npm.cmd run dev
```

פתחו את כתובת Local שמודפסת במסוף. בחרו משחק חדש והעבירו לשליח. לחצו על תחנה מסומנת כדי לבצע מהלך מיד. בסיום עצרו את השרת עם Ctrl+C.

- `npm.cmd test` מריץ את בדיקות המנוע פעם אחת.
- `npm.cmd run build` מייצר את האתר בתיקיית dist.
- `npm.cmd run preview` מציג מקומית את הבנייה האחרונה.

## מדריך לצוות

קראו תחילה את [המחקר](docs/RESEARCH.md), [הדרישות](docs/REQUIREMENTS.md) ו[הארכיטקטורה](docs/ARCHITECTURE.md).
לשילוב המנוע ראו את [ממשק המנוע ודוגמת הרצה](docs/ENGINE_API.md).
לתכנון ראו [החלטות](docs/DECISIONS.md), [מפת דרכים](docs/ROADMAP.md) ו[משימות](docs/TASKS.md).
לפני שינוי עברו על [הוראות העבודה](AGENTS.md), [תוכנית הבדיקות](docs/TEST_PLAN.md) ו[יומן השינויים](docs/CHANGELOG.md).
