// Запускает деплой на Render и ждёт, пока сервис начнёт отдавать нужный коммит.
const { DEPLOY_HOOK, APP_URL, DEPLOY_SHA } = process.env // параметры передаёт пайплайн
const TIMEOUT_MS = Number(process.env.DEPLOY_TIMEOUT_MS) || 15 * 60 * 1000 // сколько ждём завершения деплоя
const POLL_MS = Number(process.env.DEPLOY_POLL_MS) || 15000 // пауза между проверками

const runningVersion = async () => { // узнаём версию работающего сервиса
    try { // сервис может быть ещё недоступен
        const response = await fetch(`${APP_URL}/health`, { signal: AbortSignal.timeout(60000) }) // запрашиваем /health, бесплатный сервис просыпается долго
        return response.ok ? (await response.json()).version : null // версия только у здорового сервиса
    } catch { // сеть или таймаут
        return null // считаем, что версии пока нет
    } // конец обработки
} // конец функции

const main = async () => { // основной сценарий
    if (!DEPLOY_HOOK || !APP_URL || !DEPLOY_SHA) throw new Error('DEPLOY_HOOK, APP_URL and DEPLOY_SHA are required') // проверяем параметры
    if (!/^[0-9a-f]{40}$/.test(DEPLOY_SHA)) throw new Error('DEPLOY_SHA must be a full 40-character commit SHA') // короткий SHA никогда не совпадёт с версией из /health
    if (await runningVersion() === DEPLOY_SHA) return console.log(`${DEPLOY_SHA} is already running`) // нужная версия уже работает
    const hook = new URL(DEPLOY_HOOK) // разбираем адрес хука
    hook.searchParams.set('ref', DEPLOY_SHA) // просим Render развернуть конкретный коммит
    const response = await fetch(hook, { method: 'POST' }) // запускаем деплой
    if (!response.ok) throw new Error(`deploy hook returned ${response.status}`) // адрес хука в лог не выводим, в нём секрет
    const deadline = Date.now() + TIMEOUT_MS // момент, когда перестаём ждать
    while (Date.now() < deadline) { // опрашиваем сервис
        if (await runningVersion() === DEPLOY_SHA) return console.log(`${DEPLOY_SHA} is live on ${APP_URL}`) // дождались нужной версии
        await new Promise((resolve) => setTimeout(resolve, POLL_MS)) // ждём перед следующей проверкой
    } // конец опроса
    throw new Error(`timeout waiting for ${DEPLOY_SHA}`) // не дождались: пайплайн упадёт
} // конец сценария

main().catch((err) => { // любая ошибка роняет шаг пайплайна
    console.error(err.message) // печатаем причину
    process.exit(1) // завершаем процесс с кодом ошибки
}) // конец обработки
