const crypto = require('crypto') // подключаем безопасное сравнение строк
const { Router } = require('express') // подключаем маршрутизатор Express
const db = require('../db') // подключаем пул соединений с БД
const { register } = require('../middleware/metrics.middleware') // подключаем реестр метрик

const RELEASE = '1.1' // номер релиза: меняем его, чтобы на демонстрации видеть деплой и откат

const router = new Router() // создаём маршрутизатор

const safeEqual = (a, b) => { // сравнение строк за постоянное время
    const left = Buffer.from(a) // первая строка в байтах
    const right = Buffer.from(b) // вторая строка в байтах
    return left.length === right.length && crypto.timingSafeEqual(left, right) // при разной длине сразу false
} // конец сравнения

router.get('/health', async (req, res) => { // проверка работоспособности
    const version = process.env.RENDER_GIT_COMMIT || 'local' // коммит, который сейчас запущен
    try { // проверяем связь с БД
        await db.query('SELECT 1') // простейший запрос
        res.json({ status: 'ok', release: RELEASE, version }) // всё работает
    } catch (err) { // БД недоступна
        res.status(503).json({ status: 'db_unavailable', version }) // ответ 503 для хостинга и мониторинга
    } // конец проверки
}) // конец маршрута

router.get('/metrics', async (req, res) => { // метрики для мониторинга
    const token = process.env.METRICS_TOKEN // токен доступа к метрикам
    if (!token || !safeEqual(req.get('authorization') || '', `Bearer ${token}`)) return res.sendStatus(401) // метрики закрыты от посторонних
    res.type(register.contentType).send(await register.metrics()) // отдаём метрики
}) // конец маршрута

module.exports = router // отдаём маршрутизатор
