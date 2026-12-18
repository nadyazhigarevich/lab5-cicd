const bcrypt = require('bcryptjs') // подключаем bcrypt для паролей
const db = require('../db') // подключаем пул соединений с БД
const tokens = require('../services/token.service') // подключаем работу с токенами
const { notify } = require('../services/notification.service') // подключаем уведомления

const BCRYPT_ROUNDS = 10 // стоимость хеширования пароля
const DUMMY_HASH = bcrypt.hashSync('dummy-password', BCRYPT_ROUNDS) // хеш для одинакового времени ответа при неизвестном имени
const PUBLIC_FIELDS = 'id, name, email, roles, created_at' // поля, которые можно показывать клиенту
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/ // простая проверка формата почты

const getContext = (req) => ({ ip: req.ip, userAgent: req.get('user-agent') || 'unknown' }) // данные о клиенте для уведомления

const respondWithTokens = (res, user, refreshToken) => res.json({ // отдаём клиенту пару токенов
    accessToken: tokens.createAccessToken(user), // новый access-токен
    refreshToken, // открытая строка refresh-токена, в БД её нет
}) // конец ответа

class AuthController { // контроллер аутентификации

    async register(req, res) { // регистрация пользователя
        const { name, password, email } = req.body ?? {} // берём поля из тела запроса
        if (typeof name !== 'string' || !name.trim() || name.length > 100) return res.status(400).json({ error: 'INVALID_NAME' }) // проверяем имя
        if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) return res.status(400).json({ error: 'INVALID_PASSWORD' }) // bcrypt учитывает только первые 72 байта
        if (email !== undefined && (typeof email !== 'string' || !EMAIL_RE.test(email))) return res.status(400).json({ error: 'INVALID_EMAIL' }) // проверяем почту, если она передана
        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS) // считаем bcrypt-хеш пароля
        try { // имя может оказаться занятым
            const result = await db.query( // сохраняем пользователя
                `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING ${PUBLIC_FIELDS}`, // пароль в ответ не попадает
                [name.trim(), email, passwordHash]) // параметры запроса
            res.status(201).json(result.rows[0]) // ответ 201 с данными пользователя
        } catch (err) { // запись не удалась
            if (err.code === '23505') return res.status(409).json({ error: 'NAME_TAKEN' }) // код нарушения уникальности
            throw err // остальные ошибки уходят в общий обработчик
        } // конец обработки ошибки
    } // конец register

    async login(req, res) { // вход: выдаём пару токенов
        const { name, password } = req.body ?? {} // берём поля из тела запроса
        if (typeof name !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'INVALID_CREDENTIALS_FORMAT' }) // проверяем типы полей
        const found = await db.query('SELECT * FROM users WHERE name = $1', [name.trim()]) // ищем пользователя по имени
        const user = found.rows[0] // пользователь или undefined
        const passwordOk = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH) // сверяем пароль с хешем
        if (!user || !passwordOk) return res.status(401).json({ error: 'INVALID_CREDENTIALS' }) // ответ не выдаёт, существует ли имя
        const refresh = tokens.createRefreshToken() // создаём новый refresh-токен
        await db.query( // записываем его хеш и срок
            'UPDATE users SET refresh_token_hash = $1, refresh_token_expires_at = $2 WHERE id = $3', // новый вход заменяет предыдущий токен
            [tokens.hashRefreshToken(refresh.token), refresh.expiresAt, user.id]) // параметры запроса
        await notify(user, 'login', getContext(req)) // уведомляем пользователя о входе
        respondWithTokens(res, user, refresh.token) // отдаём пару токенов
    } // конец login

    async refresh(req, res) { // обновление пары токенов
        const { refreshToken } = req.body ?? {} // берём токен из тела запроса
        if (typeof refreshToken !== 'string' || !refreshToken) return res.status(401).json({ error: 'REFRESH_TOKEN_INVALID' }) // токен не передан
        const refresh = tokens.createRefreshToken() // готовим новый refresh-токен
        const result = await db.query( // одним запросом проверяем старый токен и заменяем его
            `UPDATE users SET refresh_token_hash = $1, refresh_token_expires_at = $2 WHERE refresh_token_hash = $3 AND refresh_token_expires_at > now() RETURNING *`, // атомарность: два одинаковых запроса не пройдут оба
            [tokens.hashRefreshToken(refresh.token), refresh.expiresAt, tokens.hashRefreshToken(refreshToken)]) // параметры запроса
        const user = result.rows[0] // пользователь или undefined
        if (!user) return res.status(401).json({ error: 'REFRESH_TOKEN_INVALID' }) // токен использован, истёк или не существует
        await notify(user, 'token_refresh', getContext(req)) // уведомляем пользователя об обновлении
        respondWithTokens(res, user, refresh.token) // отдаём новую пару
    } // конец refresh

    async logout(req, res) { // выход из аккаунта
        const { refreshToken } = req.body ?? {} // берём токен из тела запроса
        if (typeof refreshToken === 'string' && refreshToken) { // токен передан
            await db.query( // стираем сохранённый хеш и срок
                'UPDATE users SET refresh_token_hash = NULL, refresh_token_expires_at = NULL WHERE refresh_token_hash = $1', // ищем владельца токена
                [tokens.hashRefreshToken(refreshToken)]) // параметры запроса
        } // конец проверки
        res.sendStatus(204) // ответ одинаков, чтобы нельзя было проверять токены
    } // конец logout

    async me(req, res) { // защищённый маршрут: данные текущего пользователя
        const result = await db.query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1`, [req.user.id]) // читаем только открытые поля
        if (!result.rows.length) return res.status(401).json({ error: 'USER_NOT_FOUND' }) // пользователя уже нет
        res.json(result.rows[0]) // отдаём данные
    } // конец me

} // конец класса

module.exports = new AuthController() // отдаём готовый экземпляр контроллера
