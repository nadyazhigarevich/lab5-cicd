// Проверяет здоровье сервиса и ключевые показатели: запросы, ошибки, CPU, память.
const { APP_URL, METRICS_TOKEN } = process.env // параметры передаёт пайплайн
const MAX_ERROR_RATE = Number(process.env.MAX_ERROR_RATE) || 0.05 // допустимая доля ошибок 5xx

const sumMetric = (text, name, filter = () => true) => text // суммируем значения метрики
    .split('\n') // делим ответ на строки
    .filter((line) => line.startsWith(name) && filter(line)) // оставляем нужные строки
    .reduce((sum, line) => sum + Number(line.split(' ').pop()), 0) // складываем числа в конце строк

const main = async () => { // основной сценарий
    const health = await fetch(`${APP_URL}/health`, { signal: AbortSignal.timeout(60000) }) // проверяем /health
    if (!health.ok) throw new Error(`health check returned ${health.status}`) // сервис нездоров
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
