const { Router } = require('express') // подключаем маршрутизатор Express
const AuthController = require('../controller/auth.controller') // подключаем контроллер аутентификации
const NotificationController = require('../controller/notification.controller') // подключаем контроллер уведомлений
const auth = require('../middleware/auth.middleware') // подключаем проверку access-токена

const router = new Router() // создаём маршрутизатор

router.post('/auth/register', AuthController.register) // регистрация
router.post('/auth/login', AuthController.login) // вход
router.post('/auth/refresh', AuthController.refresh) // обновление токенов
router.post('/auth/logout', AuthController.logout) // выход
router.get('/users/me', auth, AuthController.me) // защищённый маршрут: профиль
router.get('/notifications', auth, NotificationController.list) // защищённый маршрут: уведомления

module.exports = router // отдаём маршрутизатор
