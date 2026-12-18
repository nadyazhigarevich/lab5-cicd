const { listForUser } = require('../services/notification.service') // подключаем чтение уведомлений

class NotificationController { // контроллер уведомлений

    async list(req, res) { // список уведомлений текущего пользователя
        res.json(await listForUser(req.user.id)) // id берём из токена, поэтому чужие записи недоступны
    } // конец list

} // конец класса

module.exports = new NotificationController() // отдаём готовый экземпляр контроллера
