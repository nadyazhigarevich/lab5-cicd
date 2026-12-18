const client = require('prom-client') // подключаем библиотеку метрик Prometheus

const register = new client.Registry() // создаём реестр метрик
client.collectDefaultMetrics({ register }) // добавляем стандартные метрики: CPU, память, event loop

const requests = new client.Counter({ // счётчик HTTP-запросов
    name: 'http_requests_total', // имя метрики
    help: 'Количество HTTP-запросов', // описание метрики
    labelNames: ['method', 'route', 'status'], // разрезы метрики
    registers: [register], // регистрируем в реестре
}) // конец счётчика

const duration = new client.Histogram({ // гистограмма времени ответа
    name: 'http_request_duration_seconds', // имя метрики
    help: 'Время обработки запроса', // описание метрики
    labelNames: ['method', 'route'], // разрезы метрики
    registers: [register], // регистрируем в реестре
}) // конец гистограммы

const countRequests = (req, res, next) => { // middleware подсчёта запросов
    const stop = duration.startTimer() // запускаем таймер
    res.on('finish', () => { // ответ отправлен
        const route = req.route ? `${req.baseUrl}${req.route.path}` : 'unmatched' // шаблон маршрута, чтобы адреса-мусор не плодили метки
        if (route === '/health' || route === '/metrics') return // служебные запросы статистику не искажают
        requests.inc({ method: req.method, route, status: res.statusCode }) // увеличиваем счётчик
        stop({ method: req.method, route }) // записываем время ответа
    }) // конец обработчика
    next() // передаём запрос дальше
} // конец middleware

module.exports = { register, countRequests } // отдаём реестр и middleware
