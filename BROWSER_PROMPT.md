# Промт для расширения Claude в Chrome

Перед запуском:
1. Выполни шаг 0 из `DEMO.md` (commit и push): расширение не видит файлы на компьютере.
2. Войди в Chrome в GitHub и Render (и Neon, если понадобится).
3. Открой https://github.com/nadyazhigarevich/lab5-cicd, запусти расширение и вставь текст ниже целиком.

Основные настройки у тебя уже сделаны, поэтому расширение сначала проверяет их и создаёт только недостающее. Значения секретов вводишь ты сама, в чат их не вставляй.

---

```text
Помоги проверить и донастроить CI/CD учебного проекта. Отвечай по-русски, простыми словами, после каждого этапа коротко объясняй, что это и зачем.

ПРОЕКТ
- Репозиторий: https://github.com/nadyazhigarevich/lab5-cicd (ветка main).
- GitHub Actions: workflows "CI-CD", "Monitoring", "Manual rollback".
- Render: сервисы lab5-staging и lab5-production (Docker, бесплатный тариф).
- Neon: PostgreSQL, отдельные базы для staging и production.
- Staging: https://lab5-staging-6aok.onrender.com
- Production: https://lab5-production-vtei.onrender.com
Настройка уже делалась раньше. Не создавай дубликаты: сначала смотри, что есть.

ПРАВИЛА
- Работай только на github.com в этом репозитории, на render.com, neon.tech и двух адресах приложения.
- Не читай вслух, не копируй в чат и не показывай значения секретов, токенов, строк подключения и Deploy Hook. Не нажимай кнопки показа секрета. Если значение нужно ввести, открой нужное поле, остановись и попроси меня вставить его самой.
- Ничего не удаляй, не пересоздавай Deploy Hook, не меняй существующие секреты, видимость репозитория и не подключай платные тарифы или карту.
- Перед каждым созданием, изменением настройки и запуском workflow скажи, что собираешься сделать, и дождись моего «да».
- Если нужен вход или код подтверждения, остановись и попроси меня.

ЭТАП 1. ПРОВЕРКА GITHUB
Открой Settings -> Secrets and variables -> Actions.
1. Secrets, должны быть имена: RENDER_STAGING_DEPLOY_HOOK, RENDER_PRODUCTION_DEPLOY_HOOK, METRICS_TOKEN.
2. Variables: STAGING_URL = https://lab5-staging-6aok.onrender.com, PRODUCTION_URL = https://lab5-production-vtei.onrender.com, без "/" в конце.
3. Settings -> Actions -> General: Actions разрешены. Права GITHUB_TOKEN "Read" достаточно, не меняй.

ЭТАП 2. ПРОВЕРКА RENDER
Для lab5-staging и lab5-production проверь:
1. Сервис подключён к репозиторию lab5-cicd, ветка main, последний деплой успешен.
2. Settings: Auto-Deploy выключен (деплоем управляет GitHub Actions), Health Check Path = /health.
3. Environment: есть ИМЕНА DATABASE_URL, JWT_SECRET, METRICS_TOKEN, TRUST_PROXY. Значения не открывай.

ЭТАП 3. ИСПРАВЛЕНИЕ
Покажи таблицу «что проверено / в порядке / что исправить». Если чего-то нет, предложи исправление и жди моего «да»:
- нет Deploy Hook в GitHub: открой в Render Settings -> Deploy Hook, а я сама скопирую адрес в поле секрета GitHub;
- нет METRICS_TOKEN: я сама создам значение и вставлю одинаковое в GitHub и в оба сервиса Render;
- нет DATABASE_URL: открой Neon, я сама скопирую строку подключения в Render.
Если всё в порядке, ничего не меняй.

ЭТАП 4. ПРОВЕРКА РАБОТЫ
1. Открой /health у staging и production. Первый ответ может идти около минуты. Ожидается status "ok".
2. В Actions найди последний запуск CI-CD. Нужны минимум ДВА успешных запуска с РАЗНЫМИ коммитами, иначе откатываться некуда. Если их меньше, остановись и скажи мне сделать commit и push.
3. После моего «да» запусти Monitoring (Run workflow, ветка main) и объясни цифры из лога.

ЭТАП 5. РЕПЕТИЦИЯ ОТКАТА (только после моего отдельного «да»: production временно вернётся на старую версию)
1. Запомни version и release из production /health.
2. Actions -> CI-CD -> Run workflow -> main -> отметь "Сломать проверку после деплоя в production" -> запусти.
3. Дождись конца. Правильно: deploy-production красный на шаге Simulated failure, rollback зелёный. Весь запуск красный, это нормально.
4. Открой production /health: version должна смениться на предыдущий успешный коммит.
5. Спроси меня и запусти CI-CD ещё раз БЕЗ флажка, чтобы вернуть новую версию. Проверь /health.

ИТОГ
Напиши: что проверено, что изменено, что осталось сделать мне, и ссылки на запуски Actions для показа преподавателю. Если шаг не удался, приведи текст ошибки (без секретов) и не повторяй его больше двух раз.
```
