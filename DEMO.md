# Демонстрация лабораторной 5

Вся работа идёт на GitHub: https://github.com/nadyazhigarevich/lab5-cicd/actions

## Что у тебя уже настроено и зачем
| Где | Что | Для чего |
|---|---|---|
| GitHub → Secrets | `RENDER_STAGING_DEPLOY_HOOK`, `RENDER_PRODUCTION_DEPLOY_HOOK` | секретные адреса: запрос на них запускает деплой на Render |
| GitHub → Secrets | `METRICS_TOKEN` | пароль к `/metrics`, такой же записан в Render |
| GitHub → Variables | `STAGING_URL`, `PRODUCTION_URL` | адреса двух копий приложения |
| Render | `lab5-staging`, `lab5-production` | тестовая и боевая копии |
| Neon | две базы PostgreSQL | у каждой копии своя база |

Ссылки: [staging](https://lab5-staging-6aok.onrender.com/health), [production](https://lab5-production-vtei.onrender.com/health).

В `/health` поле `release` — номер релиза из кода, `version` — SHA запущенного коммита. По ним видно и деплой, и откат.

## Шаг 0. Подготовка (один раз, заранее, минут за 15 до показа)
Для отката нужны **два успешных коммита**: текущий и тот, на который возвращаемся. Сейчас успешный один. Отправь исправления, они станут вторым:
```bash
cd /Users/nadezhda/Downloads/web/lab5-cicd
git rm -r --cached .idea
git add .
git commit -m "Fix rollback and monitoring"
git push
```
Дождись, пока запуск CI-CD в Actions станет зелёным. В `/health` production появится `"release":"1.1"`.

Перед показом открой обе ссылки `/health`: бесплатный Render засыпает и просыпается около минуты.

## Шаг 1. Push запускает пайплайн
В файле `routes/ops.routes.js` поменяй `RELEASE = '1.1'` на `'1.2'`, затем:
```bash
git add . && git commit -m "Release 1.2" && git push
```
Actions → верхний запуск **CI-CD**. Показывай этапы по порядку:

| Этап | Что сказать |
|---|---|
| `build` | система увидела коммит, поставила зависимости, собрала Docker-образ |
| `unit-tests` | 17 юнит-тестов отдельных компонентов |
| `deploy-staging` | Render собрал коммит; скрипт ждёт, пока `/health` вернёт его SHA |
| `integration-tests` | 15 тестов с настоящим PostgreSQL и сквозной тест на живом staging |
| `deploy-production` | запускается только после всех тестов; в конце мониторинг |
| `rollback` | пропущен (skipped), потому что проблем нет |

Открой production `/health`: там `"release":"1.2"`.

## Шаг 2. Упавшие тесты не пускают код в продакшн (по желанию)
В `services/token.service.js` поменяй `'15m'` на `'16m'`, сделай commit и push. Тест «живёт 15 минут» упадёт, `unit-tests` станет красным, а деплои не запустятся. Верни `'15m'` и снова сделай push.

## Шаг 3. Мониторинг
Actions → **Monitoring** → Run workflow → открой запуск → шаг `node scripts/monitor.js`. В логе:
- `total` — число запросов (нагрузка), `errors` и `errorRate` — ошибки 5xx;
- `unauthorized` — отказы 401;
- `memoryMb`, `cpuSeconds` — нагрузка на сервер.

Скажи: проверка идёт каждые 6 часов и падает, если ошибок больше 5% или сервис недоступен. Счётчики живут в памяти, поэтому после сна или деплоя начинаются с нуля.

## Шаг 4. Автоматический откат (главное)
1. Открой production `/health`, покажи `"release":"1.2"`.
2. Actions → **CI-CD** → Run workflow → отметь «Сломать проверку после деплоя в production» → Run workflow.
3. `deploy-production` станет красным на шаге **Simulated failure**: это имитация критической проблемы.
4. Сразу запустится `rollback`. В его логе строка `Откат: <новый SHA> -> <старый SHA>`.
5. Обнови `/health`: там снова `"release":"1.1"` и старый SHA.

Общий статус запуска останется **красным, это правильно**: релиз не удался. Зелёным должен быть этап `rollback`.

Что сказать: «Продакшн упал, пайплайн нашёл последний успешный запуск с другим коммитом и развернул его обратно без участия человека».

## Шаг 5. Вернуть новую версию
Actions → CI-CD → Run workflow **без флажка**. Production снова на 1.2.

## Шаг 6. Ручной откат
1. Полный SHA нужной версии (40 символов):
   ```bash
   git log --format='%H %s' -5
   ```
2. Actions → **Manual rollback** → Run workflow → вставь SHA → Run workflow.
3. Проверь `/health`. Потом верни новую версию шагом 5.

Выбирай коммит, который уже успешно проходил пайплайн. Коммит `2457269` тоже подходит, но в нём ещё нет поля `release`: смотри на `version`.

## Требования задания
| Требование | Где |
|---|---|
| push запускает сборку | `.github/workflows/ci-cd.yml`: `on.push`, `build` |
| юнит-тесты | `unit-tests`, `tests/unit` |
| деплой на staging | `deploy-staging`, `scripts/deploy.js` |
| интеграционные тесты | `integration-tests`, `tests/integration`, `tests/staging` |
| деплой в продакшн | `deploy-production` |
| мониторинг | `scripts/monitor.js`, `monitor.yml`, `/metrics` |
| откат | `rollback` в `ci-cd.yml`, `rollback.yml` |

## Вероятные вопросы
- **Чем CI отличается от CD?** CI собирает и тестирует каждый коммит, CD автоматически разворачивает его.
- **Зачем staging?** Проверить ту же сборку в похожих условиях, не рискуя пользователями.
- **Откуда известна версия для отката?** Из истории GitHub Actions: последний успешный запуск, коммит которого не равен сломанному.
- **База тоже откатывается?** Нет, только код. Поэтому изменения схемы должны быть совместимы со старой версией.
- **Где хранятся секреты?** В GitHub Secrets и переменных Render. `.env` в git не попадает.
- **Почему два деплоя не пойдут одновременно?** `concurrency: group: deploy` ставит их в очередь.
- **Откуда скрипт знает, что деплой закончился?** Render кладёт SHA в `RENDER_GIT_COMMIT`, `/health` его отдаёт, скрипт сравнивает.

## Если что-то пошло не так
| Что видно | Что делать |
|---|---|
| `timeout waiting for ...` | открой Render → сервис → Events/Logs, посмотри ошибку сборки |
| `metrics returned 401` | `METRICS_TOKEN` в GitHub и Render разные |
| `откатываться некуда` | нет второго успешного коммита, выполни шаг 0 |
| запуск ждёт (pending) | идёт другой деплой, дождись его |
