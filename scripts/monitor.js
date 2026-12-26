// Проверяет здоровье сервиса и ключевые показатели: запросы, ошибки, CPU, память.
const { APP_URL, METRICS_TOKEN } = process.env // параметры передаёт пайплайн
const MAX_ERROR_RATE = Number(process.env.MAX_ERROR_RATE) || 0.05 // допустимая доля ошибок 5xx

const ATTEMPTS = Number(process.env.MONITOR_ATTEMPTS) || 6 // сколько раз пробуем разбудить сервис
const RETRY_MS = Number(process.env.MONITOR_RETRY_MS) || 15000 // пауза между попытками

const getHealth = async () => { // бесплатный Render засыпает и при пробуждении может ответить 502
    for (let attempt = 1; ; attempt++) { // повторяем до успеха или до последней попытки
        let reason // причина неудачи
        try { // запрос может оборваться
            const response = await fetch(`${APP_URL}/health`, { signal: AbortSignal.timeout(60000) }) // проверяем /health
            if (response.ok) return response // сервис здоров
            reason = `health check returned ${response.status}` // сервис ответил ошибкой
        } catch (err) { // сеть или таймаут
            reason = `health check failed: ${err.message}` // запоминаем причину
        } // конец обработки
        if (attempt >= ATTEMPTS) throw new Error(reason) // попытки кончились: это настоящая проблема
        console.log(`${reason}, retry ${attempt}/${ATTEMPTS - 1}`) // показываем повтор в логе
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS)) // ждём перед повтором
    } // конец цикла
} // конец функции

const sumMetric = (text, name, filter = () => true) => text // суммируем значения метрики
    .split('\n') // делим ответ на строки
    .filter((line) => line.startsWith(name) && filter(line)) // оставляем нужные строки
    .reduce((sum, line) => sum + Number(line.split(' ').pop()), 0) // складываем числа в конце строк

const main = async () => { // основной сценарий
    const health = await getHealth() // проверяем /health с повторами
    const response = await fetch(`${APP_URL}/metrics`, { headers: { authorization: `Bearer ${METRICS_TOKEN}` }, signal: AbortSignal.timeout(60000) }) // запрашиваем метрики
    if (!response.ok) throw new Error(`metrics returned ${response.status}`) // метрики недоступны
    const text = await response.text() // текст в формате Prometheus
    const total = sumMetric(text, 'http_requests_total{') // всего запросов
    const errors = sumMetric(text, 'http_requests_total{', (line) => /status="5\d\d"/.test(line)) // запросов с ошибкой сервера
    const unauthorized = sumMetric(text, 'http_requests_total{', (line) => line.includes('status="401"')) // отказов в доступе
    const memoryMb = sumMetric(text, 'process_resident_memory_bytes') / 1024 / 1024 // занятая память
    const cpuSeconds = sumMetric(text, 'process_cpu_seconds_total') // потраченное время CPU
    const errorRate = total ? errors / total : 0 // доля ошибок
    console.log({ version: (await health.json()).version, total, errors, unauthorized, errorRate, memoryMb: Math.round(memoryMb), cpuSeconds }) // печатаем показатели
    if (errorRate > MAX_ERROR_RATE) throw new Error(`error rate ${errorRate} exceeds ${MAX_ERROR_RATE}`) // слишком много ошибок: тревога
} // конец сценария

main().catch((err) => { // любая ошибка роняет шаг пайплайна
    console.error(err.message) // печатаем причину
    process.exit(1) // завершаем процесс с кодом ошибки
}) // конец обработки
