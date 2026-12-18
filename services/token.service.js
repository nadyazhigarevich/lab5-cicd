const crypto = require('crypto') // подключаем криптографию Node.js
const jwt = require('jsonwebtoken') // подключаем библиотеку JWT

const ACCESS_TTL = '15m' // access-токен живёт 15 минут
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000 // refresh-токен живёт 7 дней
const ALGORITHM = 'HS256' // единственный разрешённый алгоритм подписи

const getSecret = () => { // читаем секрет из окружения
    const secret = process.env.JWT_SECRET // секрет подписи токенов
    if (!secret || secret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters') // короткий секрет легко подобрать
    return secret // отдаём секрет
} // конец getSecret

const createAccessToken = (user) => jwt.sign( // создаём подписанный access-токен
    { name: user.name, roles: user.roles, type: 'access' }, // имя, роли и тип токена
    getSecret(), // секрет из окружения
    { algorithm: ALGORITHM, expiresIn: ACCESS_TTL, subject: String(user.id) }, // алгоритм, срок и идентификатор пользователя в поле sub
) // конец создания токена

const verifyAccessToken = (token) => jwt.verify(token, getSecret(), { algorithms: [ALGORITHM] }) // проверяем подпись, алгоритм и срок

const createRefreshToken = () => ({ // создаём refresh-токен
    token: crypto.randomBytes(32).toString('base64url'), // случайная строка, её получит только клиент
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS), // момент истечения срока
}) // конец создания токена

const hashRefreshToken = (token) => crypto.createHash('sha256').update(token).digest('hex') // считаем SHA-256 для хранения в БД

module.exports = { createAccessToken, verifyAccessToken, createRefreshToken, hashRefreshToken } // отдаём функции сервиса
