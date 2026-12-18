const nodemailer = require('nodemailer') // подключаем отправку почты
const db = require('../db') // подключаем пул соединений с БД

const MESSAGES = { // тексты уведомлений по типу события
    login: 'Выполнен вход в аккаунт', // событие входа
    token_refresh: 'Токены доступа обновлены', // событие обновления токенов
} // конец текстов

const createTransport = () => { // выбираем способ доставки писем
    if (!process.env.SMTP_HOST) return nodemailer.createTransport({ jsonTransport: true }) // без SMTP письмо только формируется
    return nodemailer.createTransport({ // настраиваем SMTP-сервер
        host: process.env.SMTP_HOST, // адрес почтового сервера
        port: Number(process.env.SMTP_PORT) || 1025, // порт почтового сервера
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined, // логин нужен не всем серверам
    }) // конец настроек SMTP
} // конец выбора доставки

const sendEmail = async (user, message, context) => { // отправляем письмо пользователю
    const info = await createTransport().sendMail({ // формируем и отправляем письмо
        from: process.env.MAIL_FROM || 'no-reply@lab4.local', // отправитель
        to: user.email, // получатель
        subject: message, // тема письма
        text: `${message}\nIP: ${context.ip}\nУстройство: ${context.userAgent}\nЕсли это были не вы, смените пароль.`, // текст письма
    }) // конец отправки
    if (!process.env.SMTP_HOST) console.log(`[mail:console] ${user.email}: ${message}`, info.messageId) // без SMTP показываем письмо в консоли
} // конец sendEmail

const notify = async (user, event, context) => { // создаём уведомление о событии
    const message = MESSAGES[event] // текст по типу события
    try { // сбой уведомлений не должен ломать вход
        await db.query( // сохраняем уведомление в БД
            'INSERT INTO notifications (user_id, event, message, ip, user_agent) VALUES ($1, $2, $3, $4, $5)', // запрос на вставку
            [user.id, event, message, context.ip, context.userAgent]) // параметры запроса
    } catch (err) { // запись не удалась
        console.error('notification save failed:', err.message) // пишем причину в лог
    } // конец обработки ошибки
    if (user.email) sendEmail(user, message, context).catch((err) => console.error('email failed:', err.message)) // письмо уходит в фоне и не задерживает ответ
} // конец notify

const listForUser = async (userId) => { // читаем уведомления пользователя
    const result = await db.query( // выполняем запрос
        'SELECT id, event, message, ip, user_agent, created_at FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 50', // последние 50 записей
        [userId]) // только свои уведомления
    return result.rows // отдаём список
} // конец listForUser

module.exports = { notify, listForUser } // отдаём функции сервиса
