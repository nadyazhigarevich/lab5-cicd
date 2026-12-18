require('dotenv').config() // загружаем настройки из файла .env
const fs = require('fs') // подключаем чтение файлов
const path = require('path') // подключаем работу с путями
const app = require('./app') // подключаем приложение
const db = require('./db') // подключаем пул соединений с БД

const PORT = process.env.PORT || 8080 // порт из окружения, иначе 8080

const start = async () => { // запуск приложения
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters') // без секрета не стартуем
    await db.query(fs.readFileSync(path.join(__dirname, 'database.sql'), 'utf8')) // создаём таблицы, если их ещё нет
    app.listen(PORT, () => console.log(`Server started on port ${PORT}`)) // начинаем принимать запросы
} // конец запуска

start().catch((err) => { // старт не удался
    console.error('Cannot start:', err.message) // печатаем причину
    process.exit(1) // завершаем процесс с кодом ошибки
}) // конец обработки
