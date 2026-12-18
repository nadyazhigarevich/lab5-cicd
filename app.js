const express = require('express') // подключаем Express
const authRouter = require('./routes/auth.routes') // подключаем маршруты
const opsRouter = require('./routes/ops.routes') // подключаем служебные маршруты
const { countRequests } = require('./middleware/metrics.middleware') // подключаем сбор метрик
const errorMiddleware = require('./middleware/error.middleware') // подключаем обработчик ошибок

const app = express() // создаём приложение
if (process.env.TRUST_PROXY) app.set('trust proxy', 1) // за прокси хостинга настоящий IP лежит в заголовке
app.use(countRequests) // считаем все запросы
app.use(express.json()) // разбираем JSON в теле запроса
app.use('/api', authRouter) // все маршруты начинаются с /api
app.use(opsRouter) // /health и /metrics лежат вне /api
app.use(errorMiddleware) // обработчик ошибок подключаем последним

module.exports = app // отдаём приложение без запуска, чтобы его можно было тестировать
