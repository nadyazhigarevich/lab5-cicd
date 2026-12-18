const jwt = require('jsonwebtoken') // подключаем библиотеку JWT для типов ошибок
const { verifyAccessToken } = require('../services/token.service') // подключаем проверку токена

const deny = (res, code) => res.status(401).json({ error: code }) // единый ответ об отказе

module.exports = (req, res, next) => { // middleware защищённых маршрутов
    const [scheme, token] = (req.headers.authorization || '').split(' ') // разбираем заголовок Authorization
    if (scheme !== 'Bearer' || !token) return deny(res, 'TOKEN_MISSING') // токен не передан

    let payload // сюда попадёт содержимое токена
    try { // проверка выбрасывает исключение при отказе
        payload = verifyAccessToken(token) // проверяем подпись HS256 и срок действия
    } catch (err) { // токен не прошёл проверку
        if (err instanceof jwt.TokenExpiredError) return deny(res, 'TOKEN_EXPIRED') // срок истёк: клиенту пора обновить токены
        return deny(res, 'TOKEN_INVALID') // любая другая причина отказа
    } // конец проверки

    if (payload.type !== 'access') return deny(res, 'TOKEN_INVALID') // пускаем только токены типа access
    req.user = { id: Number(payload.sub), name: payload.name, roles: payload.roles } // сохраняем пользователя для обработчика
    next() // передаём запрос дальше
} // конец middleware
