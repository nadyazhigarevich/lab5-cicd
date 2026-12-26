# Лабораторная 5. Развёртывание приложения с JWT, CI/CD

## Задача
Взять JWT-приложение из лабы 4, покрыть тестами и настроить автоматическую сборку, тестирование, развёртывание, мониторинг и откат.

## Что нужно сделать
После `git push` должны автоматически пройти: сборка → юнит-тесты → деплой на staging → интеграционные тесты → деплой в продакшн. Также нужны мониторинг и откат при проблемах.

## Решение
Сервисы: **GitHub Actions** (CI/CD), **Render** (хостинг, два сервиса), **Neon** (PostgreSQL).

| Этап | Где реализовано |
|---|---|
| Сборка | `build`: `npm ci` и `docker build` |
| Юнит-тесты | `unit-tests`: `tests/unit`, 17 тестов |
| Деплой на staging | `deploy-staging`: `scripts/deploy.js` запускает Render и ждёт нужный коммит на `/health` |
| Интеграционные тесты | `integration-tests`: `tests/integration` (15 тестов с PostgreSQL) и `tests/staging` (сквозной сценарий на staging) |
| Деплой в продакшн | `deploy-production` |
| Мониторинг | `scripts/monitor.js` после деплоя и каждые 6 часов (`monitor.yml`), данные из `/metrics` |
| Откат | `rollback`: автоматически на последний успешный коммит, отличный от сломанного; вручную через `rollback.yml` |

Добавлено к коду лабы 4:
- `/health` показывает состояние БД, номер релиза и запущенный коммит.
- `/metrics` отдаёт метрики Prometheus: запросы, статусы, время ответа, CPU и память. Доступ только по `METRICS_TOKEN`.
- `Dockerfile` и `render.yaml` описывают запуск на Render.

Откат возвращает только код. База при этом не меняется, поэтому схема в `database.sql` должна оставаться совместимой со старой версией.

## Как запускать
Локально. Если PostgreSQL ещё не настроен, выполни первые две команды из README лабы 2. Затем:
```bash
/opt/homebrew/opt/postgresql@16/bin/createdb -O lab jwt_test
cd lab5-cicd
npm install
npm run test:unit
DATABASE_URL=postgres://lab:lab@localhost:5432/jwt_test npm run test:integration
npm start
```
Файл `.env` уже готов. `npm start` использует базу `jwt_db` из лабы 4.

### Настройка CI/CD (делается руками один раз)
1. Создай на GitHub пустой репозиторий и выполни из папки `lab5-cicd`:
   ```bash
   git init -b main
   git add .
   git commit -m "Lab 5"
   git remote add origin https://github.com/ЛОГИН/РЕПОЗИТОРИЙ.git
   git push -u origin main
   ```
   Первый запуск упадёт на `deploy-staging`: секретов ещё нет, это нормально.
2. На https://neon.tech создай проект и две базы: `staging` и `production`. Скопируй две строки подключения.
3. Получи общий токен метрик: `openssl rand -hex 32`.
4. На https://render.com: New → Blueprint → выбери репозиторий. Render прочитает `render.yaml` и попросит заполнить `DATABASE_URL` и `METRICS_TOKEN` для обоих сервисов.
5. В каждом сервисе Render открой Settings → Deploy Hook и скопируй адрес. Запиши и адрес самого сервиса (`https://....onrender.com`).
6. В GitHub открой Settings → Secrets and variables → Actions:
   - Secrets: `RENDER_STAGING_DEPLOY_HOOK`, `RENDER_PRODUCTION_DEPLOY_HOOK`, `METRICS_TOKEN`.
   - Variables: `STAGING_URL`, `PRODUCTION_URL` (без `/` в конце).

### Демонстрация
Пошаговый сценарий, включая оба отката: [DEMO.md](DEMO.md). Для проверки настроек через расширение Claude в Chrome: [BROWSER_PROMPT.md](BROWSER_PROMPT.md).

Для отката нужны минимум два успешных запуска CI-CD с разными коммитами.

На бесплатном тарифе Render сервис засыпает без запросов, поэтому первый ответ может идти около минуты. `monitor.js` повторяет проверку до 6 раз, чтобы пробуждение (ответ 502) не считалось аварией.
