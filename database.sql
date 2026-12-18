CREATE TABLE IF NOT EXISTS users ( -- таблица пользователей
  id SERIAL PRIMARY KEY, -- идентификатор пользователя
  name VARCHAR(100) NOT NULL UNIQUE, -- имя, оно же логин
  email VARCHAR(255), -- почта для уведомлений, необязательная
  password_hash VARCHAR(100) NOT NULL, -- bcrypt-хеш пароля
  roles TEXT[] NOT NULL DEFAULT ARRAY['user'], -- роли пользователя
  refresh_token_hash CHAR(64), -- SHA-256 хеш единственного действующего refresh-токена
  refresh_token_expires_at TIMESTAMPTZ, -- срок действия refresh-токена
  created_at TIMESTAMPTZ NOT NULL DEFAULT now() -- дата регистрации
); -- конец таблицы пользователей

CREATE INDEX IF NOT EXISTS users_refresh_hash_idx ON users (refresh_token_hash); -- индекс для быстрого поиска по хешу токена

CREATE TABLE IF NOT EXISTS notifications ( -- таблица уведомлений
  id SERIAL PRIMARY KEY, -- идентификатор уведомления
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE, -- получатель, удаляется вместе с пользователем
  event VARCHAR(20) NOT NULL CHECK (event IN ('login', 'token_refresh')), -- тип события
  message TEXT NOT NULL, -- текст уведомления
  ip VARCHAR(64), -- IP-адрес клиента
  user_agent TEXT, -- браузер или программа клиента
  created_at TIMESTAMPTZ NOT NULL DEFAULT now() -- когда произошло событие
); -- конец таблицы уведомлений

CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, id DESC); -- индекс для вывода уведомлений пользователя
