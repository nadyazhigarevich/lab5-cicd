const BASE = process.env.STAGING_URL // адрес тестового окружения
const name = `smoke_${Date.now()}` // уникальное имя на каждый запуск
const password = 'password123' // пароль тестового пользователя

jest.setTimeout(90000) // бесплатный сервис может долго просыпаться

const post = (url, body) => fetch(`${BASE}${url}`, { // отправка POST с JSON
    method: 'POST', // метод запроса
    headers: { 'Content-Type': 'application/json' }, // формат тела
    body: JSON.stringify(body), // тело запроса
}) // конец функции

describe('staging', () => { // группа проверок развёрнутого приложения
    it('полный сценарий работает на развёрнутом сервисе', async () => { // сквозной сценарий
        expect((await post('/api/auth/register', { name, password })).status).toBe(201) // регистрация
        const login = await post('/api/auth/login', { name, password }) // вход
        expect(login.status).toBe(200) // вход успешен
        const tokens = await login.json() // пара токенов
        const refreshed = await post('/api/auth/refresh', { refreshToken: tokens.refreshToken }) // обновление
        expect(refreshed.status).toBe(200) // обновление успешно
        const { accessToken } = await refreshed.json() // новый access-токен
        const list = await fetch(`${BASE}/api/notifications`, { headers: { authorization: `Bearer ${accessToken}` } }) // уведомления
        expect((await list.json()).map((n) => n.event)).toEqual(['token_refresh', 'login']) // оба события на месте
    }) // конец теста
}) // конец группы
