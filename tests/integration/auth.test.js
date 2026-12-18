const fs = require('fs') // чтение файла схемы
const path = require('path') // работа с путями
const request = require('supertest') // HTTP-клиент для тестов

process.env.JWT_SECRET = 'integration-secret-integration-secret-1' // секрет для тестов
process.env.METRICS_TOKEN = 'metrics-test-token' // токен метрик для тестов

const app = require('../../app') // тестируемое приложение
const db = require('../../db') // настоящая БД из DATABASE_URL

const USER = { name: 'artem', password: 'password123' } // тестовый пользователь
const login = () => request(app).post('/api/auth/login').send(USER) // запрос входа
const refresh = (refreshToken) => request(app).post('/api/auth/refresh').send({ refreshToken }) // запрос обновления
const stored = async () => (await db.query('SELECT * FROM users WHERE name = $1', [USER.name])).rows[0] // строка пользователя в БД

beforeAll(() => db.query(fs.readFileSync(path.join(__dirname, '../../database.sql'), 'utf8'))) // создаём таблицы
beforeEach(async () => { // перед каждым тестом
    await db.query('TRUNCATE users, notifications RESTART IDENTITY CASCADE') // очищаем таблицы
    await request(app).post('/api/auth/register').send(USER).expect(201) // регистрируем пользователя
}) // конец подготовки
afterAll(() => db.end()) // закрываем соединения с БД

describe('регистрация', () => { // группа тестов регистрации
    it('хранит bcrypt-хеш и не возвращает пароль', async () => { // проверка пароля
        const response = await request(app).post('/api/auth/register').send({ name: 'second', password: 'password123' }) // новый пользователь
        expect(response.status).toBe(201) // пользователь создан
        expect(JSON.stringify(response.body)).not.toMatch(/password/) // пароля нет в ответе
        expect((await stored()).password_hash).toMatch(/^\$2[aby]\$/) // в БД bcrypt-хеш
    }) // конец теста

    it('не даёт занять имя повторно', () => request(app).post('/api/auth/register').send(USER).expect(409)) // имя занято

    it('игнорирует переданные клиентом роли', async () => { // защита от повышения прав
        await request(app).post('/api/auth/register').send({ name: 'hacker', password: 'password123', roles: ['admin'] }).expect(201) // пробуем стать админом
        const row = (await db.query("SELECT roles FROM users WHERE name = 'hacker'")).rows[0] // читаем роли
        expect(row.roles).toEqual(['user']) // роль обычная
    }) // конец теста
}) // конец группы

describe('вход', () => { // группа тестов входа
    it('выдаёт пару токенов и хранит только хеш', async () => { // успешный вход
        const { body } = await login().expect(200) // входим
        const row = await stored() // читаем строку из БД
        expect(row.refresh_token_hash).toMatch(/^[0-9a-f]{64}$/) // это SHA-256
        expect(row.refresh_token_hash).not.toBe(body.refreshToken) // сама строка не хранится
    }) // конец теста

    it('отклоняет неверный пароль', () => request(app).post('/api/auth/login').send({ ...USER, password: 'wrong-password' }).expect(401)) // пароль неверный

    it('новый вход заменяет предыдущий refresh-токен', async () => { // действует один токен
        const first = await login() // первый вход
        await login() // второй вход
        await refresh(first.body.refreshToken).expect(401) // первый токен больше не работает
    }) // конец теста
}) // конец группы

describe('обновление токенов', () => { // группа тестов обновления
    it('выдаёт новую пару, а старый токен отклоняет', async () => { // ротация
        const { body } = await login() // входим
        const next = await refresh(body.refreshToken).expect(200) // обновляем
        expect(next.body.refreshToken).not.toBe(body.refreshToken) // токен новый
        await refresh(body.refreshToken).expect(401) // повтор запрещён
        await refresh(next.body.refreshToken).expect(200) // новый работает
    }) // конец теста

    it('отклоняет истёкший токен', async () => { // проверка срока
        const { body } = await login() // входим
        await db.query("UPDATE users SET refresh_token_expires_at = now() - interval '1 second'") // делаем токен истёкшим
        await refresh(body.refreshToken).expect(401) // отказ
    }) // конец теста

    it('при одновременных запросах проходит только один', async () => { // проверка атомарности
        const { body } = await login() // входим
        const results = await Promise.all([refresh(body.refreshToken), refresh(body.refreshToken), refresh(body.refreshToken)]) // три запроса сразу
        expect(results.map((r) => r.status).sort()).toEqual([200, 401, 401]) // успешен один
    }) // конец теста
}) // конец группы

describe('выход', () => { // группа тестов выхода
    it('удаляет хеш refresh-токена', async () => { // проверка выхода
        const { body } = await login() // входим
        await request(app).post('/api/auth/logout').send({ refreshToken: body.refreshToken }).expect(204) // выходим
        expect((await stored()).refresh_token_hash).toBeNull() // хеша больше нет
        await refresh(body.refreshToken).expect(401) // токен не работает
    }) // конец теста
}) // конец группы

describe('защищённые маршруты и уведомления', () => { // группа тестов доступа
    it('профиль доступен только с токеном', async () => { // проверка middleware
        await request(app).get('/api/users/me').expect(401) // без токена отказ
        const { body } = await login() // входим
        const me = await request(app).get('/api/users/me').set('Authorization', `Bearer ${body.accessToken}`).expect(200) // с токеном доступ есть
        expect(me.body.password_hash).toBeUndefined() // хеша пароля в ответе нет
    }) // конец теста

    it('вход и обновление создают уведомления', async () => { // проверка варианта 4
        const { body } = await login() // вход
        const next = await refresh(body.refreshToken) // обновление
        const list = await request(app).get('/api/notifications').set('Authorization', `Bearer ${next.body.accessToken}`).expect(200) // читаем уведомления
        expect(list.body.map((n) => n.event)).toEqual(['token_refresh', 'login']) // оба события на месте
    }) // конец теста

    it('чужие уведомления не видны', async () => { // изоляция пользователей
        await login() // первый пользователь создал уведомление
        await request(app).post('/api/auth/register').send({ name: 'other', password: 'password123' }) // второй пользователь
        const other = await request(app).post('/api/auth/login').send({ name: 'other', password: 'password123' }) // его вход
        const list = await request(app).get('/api/notifications').set('Authorization', `Bearer ${other.body.accessToken}`) // его уведомления
        expect(list.body).toHaveLength(1) // только своё
    }) // конец теста
}) // конец группы

describe('служебные маршруты', () => { // группа тестов мониторинга
    it('/health сообщает о состоянии', async () => { // проверка здоровья
        const response = await request(app).get('/health').expect(200) // запрос
        expect(response.body.status).toBe('ok') // сервис здоров
    }) // конец теста

    it('/metrics закрыт токеном', async () => { // проверка доступа к метрикам
        await request(app).get('/metrics').expect(401) // без токена отказ
        const response = await request(app).get('/metrics').set('Authorization', 'Bearer metrics-test-token').expect(200) // с токеном доступ есть
        expect(response.text).toContain('http_requests_total') // счётчик запросов на месте
    }) // конец теста
}) // конец группы
