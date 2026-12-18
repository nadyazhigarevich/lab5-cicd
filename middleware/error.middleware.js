module.exports = (err, req, res, next) => { // обработчик ошибок Express (обязательно 4 аргумента)
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'INVALID_JSON' }) // в теле запроса сломанный JSON
    console.error(err) // неожиданную ошибку пишем в лог
    res.status(500).json({ error: 'INTERNAL_ERROR' }) // клиенту детали не раскрываем
} // конец обработчика
