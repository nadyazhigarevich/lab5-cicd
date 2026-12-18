const jwt = require('jsonwebtoken') // библиотека JWT для создания токенов
const auth = require('../../middleware/auth.middleware') // тестируемый middleware

const SECRET = 'unit-test-secret-unit-test-secret-1234' // тестовый секрет
const CLAIMS = { sub: '7', name: 'artem', roles: ['user'], type: 'access' } // корректное содержимое токена

const run = (authorization) => { // запускает middleware с заданным заголовком
    const req = { headers: { authorization } } // поддельный запрос
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } // поддельный ответ
    const next = jest.fn() // поддельная функция next
    auth(req, res, next) // вызываем middleware
    return { req, res, next } // отдаём всё для проверок
} // конец функции

const expectDenied = ({ res, next }, code) => { // проверка отказа
    expect(next).not.toHaveBeenCalled() // запрос не пропущен
    expect(res.status).toHaveBeenCalledWith(401) // статус 401
    expect(res.json).toHaveBeenCalledWith({ error: code }) // нужный код ошибки
} // конец проверки

beforeAll(() => { process.env.JWT_SECRET = SECRET }) // задаём секрет один раз

describe('auth middleware', () => { // группа тестов middleware
    it('пропускает действующий токен', () => { // успешный сценарий
        const result = run(`Bearer ${jwt.sign(CLAIMS, SECRET, { expiresIn: '15m' })}`) // токен корректен
        expect(result.next).toHaveBeenCalled() // запрос пропущен
        expect(result.req.user).toEqual({ id: 7, name: 'artem', roles: ['user'] }) // пользователь сохранён
    }) // конец теста

    it('отказывает без токена', () => expectDenied(run(undefined), 'TOKEN_MISSING')) // заголовка нет

    it('отличает истёкший токен', () => expectDenied(run(`Bearer ${jwt.sign(CLAIMS, SECRET, { expiresIn: -1 })}`), 'TOKEN_EXPIRED')) // срок истёк

    it('отклоняет чужую подпись', () => expectDenied(run(`Bearer ${jwt.sign(CLAIMS, 'x'.repeat(40))}`), 'TOKEN_INVALID')) // другой секрет

    it('отклоняет алгоритм HS512', () => expectDenied(run(`Bearer ${jwt.sign(CLAIMS, SECRET, { algorithm: 'HS512' })}`), 'TOKEN_INVALID')) // разрешён только HS256

    it('отклоняет алгоритм none', () => expectDenied(run(`Bearer ${jwt.sign(CLAIMS, '', { algorithm: 'none' })}`), 'TOKEN_INVALID')) // токен без подписи

    it('отклоняет токен другого типа', () => expectDenied(run(`Bearer ${jwt.sign({ ...CLAIMS, type: 'refresh' }, SECRET)}`), 'TOKEN_INVALID')) // тип не access
}) // конец группы
