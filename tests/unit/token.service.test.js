const jwt = require('jsonwebtoken') // библиотека JWT для разбора токена
const service = require('../../services/token.service') // тестируемый сервис

const SECRET = 'unit-test-secret-unit-test-secret-1234' // тестовый секрет
const USER = { id: 7, name: 'artem', roles: ['user'] } // тестовый пользователь

beforeEach(() => { process.env.JWT_SECRET = SECRET }) // перед каждым тестом задаём секрет

describe('access-токен', () => { // группа тестов access-токена
    it('содержит id, имя, роли и тип access', () => { // проверка содержимого
        const payload = jwt.decode(service.createAccessToken(USER)) // разбираем токен
        expect(payload).toMatchObject({ sub: '7', name: 'artem', roles: ['user'], type: 'access' }) // сверяем поля
    }) // конец теста

    it('живёт 15 минут и подписан HS256', () => { // проверка срока и алгоритма
        const decoded = jwt.decode(service.createAccessToken(USER), { complete: true }) // разбираем вместе с заголовком
        expect(decoded.header.alg).toBe('HS256') // алгоритм подписи
        expect(decoded.payload.exp - decoded.payload.iat).toBe(900) // срок в секундах
    }) // конец теста

    it('не создаётся с коротким секретом', () => { // проверка требований к секрету
        process.env.JWT_SECRET = 'short' // слишком короткий секрет
        expect(() => service.createAccessToken(USER)).toThrow('JWT_SECRET') // ожидаем ошибку
    }) // конец теста
}) // конец группы

describe('refresh-токен', () => { // группа тестов refresh-токена
    it('случаен и живёт 7 дней', () => { // проверка случайности и срока
        const first = service.createRefreshToken() // первый токен
        const second = service.createRefreshToken() // второй токен
        const days = (first.expiresAt - Date.now()) / 86400000 // срок в днях
        expect(first.token).not.toBe(second.token) // токены различаются
        expect(days).toBeGreaterThan(6.99) // нижняя граница срока
        expect(days).toBeLessThanOrEqual(7) // верхняя граница срока
    }) // конец теста

    it('хешируется через SHA-256', () => { // проверка хеша
        expect(service.hashRefreshToken('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad') // эталонный хеш строки abc
    }) // конец теста
}) // конец группы
