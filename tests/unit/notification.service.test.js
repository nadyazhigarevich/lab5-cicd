jest.mock('../../db', () => ({ query: jest.fn() })) // подменяем БД заглушкой
jest.mock('nodemailer', () => { // подменяем отправку почты заглушкой
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'id' }) // отправка всегда успешна
    return { createTransport: () => ({ sendMail }), sendMail } // отдаём заглушки
}) // конец подмены

const db = require('../../db') // заглушка БД
const nodemailer = require('nodemailer') // заглушка почты
const { notify } = require('../../services/notification.service') // тестируемая функция

const CONTEXT = { ip: '1.2.3.4', userAgent: 'jest' } // данные о клиенте

beforeEach(() => { // перед каждым тестом
    jest.clearAllMocks() // сбрасываем счётчики вызовов
    jest.spyOn(console, 'error').mockImplementation(() => {}) // прячем ожидаемые ошибки из вывода
    jest.spyOn(console, 'log').mockImplementation(() => {}) // прячем письма из вывода
    process.env.SMTP_HOST = 'smtp.test' // включаем режим SMTP
}) // конец подготовки

describe('notify', () => { // группа тестов уведомлений
    it('сохраняет уведомление о входе и отправляет письмо', async () => { // успешный сценарий
        await notify({ id: 1, email: 'a@b.co' }, 'login', CONTEXT) // вызываем функцию
        expect(db.query.mock.calls[0][1]).toEqual([1, 'login', 'Выполнен вход в аккаунт', '1.2.3.4', 'jest']) // запись в БД
        expect(nodemailer.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'a@b.co', subject: 'Выполнен вход в аккаунт' })) // письмо отправлено
    }) // конец теста

    it('сохраняет уведомление об обновлении токенов', async () => { // второй тип события
        await notify({ id: 1 }, 'token_refresh', CONTEXT) // вызываем функцию
        expect(db.query.mock.calls[0][1][1]).toBe('token_refresh') // тип события в БД
    }) // конец теста

    it('не пишет письмо пользователю без почты', async () => { // почта необязательна
        await notify({ id: 1 }, 'login', CONTEXT) // вызываем функцию
        expect(nodemailer.sendMail).not.toHaveBeenCalled() // письма нет
    }) // конец теста

    it('не падает при ошибке БД', async () => { // сбой не должен ломать вход
        db.query.mockRejectedValueOnce(new Error('db down')) // БД возвращает ошибку
        await expect(notify({ id: 1 }, 'login', CONTEXT)).resolves.toBeUndefined() // функция завершается без исключения
    }) // конец теста

    it('не падает при ошибке почты', async () => { // сбой почты не должен ломать вход
        nodemailer.sendMail.mockRejectedValueOnce(new Error('smtp down')) // отправка завершается ошибкой
        await expect(notify({ id: 1, email: 'a@b.co' }, 'login', CONTEXT)).resolves.toBeUndefined() // функция завершается без исключения
    }) // конец теста
}) // конец группы
