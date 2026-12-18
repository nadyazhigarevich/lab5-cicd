const { Pool } = require('pg') // подключаем пул соединений PostgreSQL

module.exports = new Pool({ connectionString: process.env.DATABASE_URL }) // адрес базы берём из окружения
