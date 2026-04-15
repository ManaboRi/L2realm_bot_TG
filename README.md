# L2Realm Bot

Telegram-бот для приёма заявок на размещение серверов Lineage 2 на сайте [l2realm.ru](https://l2realm.ru).

## Возможности

- Выбор тарифа: Бесплатный / Стандарт / Премиум / VIP (максимум 3 места)
- Приём ссылки на сайт сервера и описания
- Уведомление администратора с кнопками «Принять» / «Отказать»
- Автоматическая генерация ссылки на оплату через **ЮKassa** для платных тарифов
- Webhook-уведомление пользователя после успешной оплаты

---

## Запуск локально

### 1. Клонировать репозиторий

```bash
git clone <url-репозитория>
cd l2realm-bot
```

### 2. Установить зависимости

```bash
npm install
```

### 3. Создать файл `.env`

```bash
cp .env.example .env
```

Заполнить все значения в `.env`:

| Переменная            | Где взять                                                                 |
|-----------------------|---------------------------------------------------------------------------|
| `BOT_TOKEN`           | Создать бота у [@BotFather](https://t.me/BotFather), команда `/newbot`   |
| `ADMIN_TELEGRAM_ID`   | Узнать свой ID у [@userinfobot](https://t.me/userinfobot)                |
| `YUKASSA_SHOP_ID`     | [Личный кабинет ЮKassa](https://yookassa.ru/my) → Интеграция             |
| `YUKASSA_SECRET_KEY`  | [Личный кабинет ЮKassa](https://yookassa.ru/my) → Интеграция → Ключи    |
| `APP_URL`             | URL публичного сервера (нужен для webhook и ссылки возврата после оплаты)|

### 4. Запустить

```bash
# Production
npm start

# Разработка (авто-перезапуск при изменениях)
npm run dev
```

### 5. Настроить webhook ЮKassa (для приёма уведомлений об оплате)

В [личном кабинете ЮKassa](https://yookassa.ru/my) → **Интеграция** → **HTTP-уведомления**:

- Добавьте URL: `https://<ваш-домен>/payment/webhook`
- Выберите событие: `payment.succeeded`

> При локальной разработке используйте [ngrok](https://ngrok.com) или аналог для туннелирования:
> ```bash
> ngrok http 3000
> ```
> Используйте выданный ngrok-URL как `APP_URL` и для webhook ЮKassa.

---

## Деплой на Railway

### Быстрый старт

1. Зарегистрируйтесь на [railway.app](https://railway.app)
2. Создайте новый проект: **New Project → Deploy from GitHub repo**
3. Выберите ваш репозиторий

### Переменные окружения

В Railway перейдите в **Variables** и добавьте все переменные из `.env.example`:

```
BOT_TOKEN=...
ADMIN_TELEGRAM_ID=...
YUKASSA_SHOP_ID=...
YUKASSA_SECRET_KEY=...
APP_URL=https://<your-project>.up.railway.app
```

> `PORT` Railway подставляет автоматически — не нужно указывать вручную.

### Публичный домен

В Railway → **Settings** → **Networking** → **Generate Domain** — получите публичный URL вида `https://xxx.up.railway.app`.

Укажите его в:
- Переменная `APP_URL`
- Webhook ЮKassa: `https://xxx.up.railway.app/payment/webhook`

### Проверка деплоя

После деплоя откройте в браузере:
```
https://xxx.up.railway.app/
```
Должно вернуть: `{"status":"ok","service":"l2realm-bot"}`

---

## Структура проекта

```
l2realm-bot/
├── src/
│   ├── bot.js              # Точка входа: инициализация бота и сервера
│   ├── config.js           # Конфигурация тарифов и констант
│   ├── state.js            # In-memory хранилище заявок
│   ├── keyboards.js        # Клавиатуры Telegram
│   ├── handlers/
│   │   ├── commands.js     # Команда /start
│   │   ├── messages.js     # Обработка текстовых сообщений
│   │   ├── callbacks.js    # Обработка нажатий кнопок (тариф, пропустить, accept/reject)
│   │   └── webhook.js      # Express webhook для ЮKassa
│   └── utils/
│       └── yukassa.js      # Создание платежей через API ЮKassa
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Сценарий работы

```
Пользователь → /start
  └─→ Выбор тарифа (Free / Стандарт / Премиум / VIP)
        └─→ Ввод ссылки на сайт сервера
              └─→ Ввод описания (или «Пропустить»)
                    └─→ Заявка уходит администратору

Администратор → [✅ Принять] или [❌ Отказать]
  ├── Отказать  → пользователю: «Ваш сервер не прошёл модерацию»
  ├── Принять (Free) → пользователю: «Сервер размещён на l2realm.ru»
  └── Принять (платный) → ЮKassa: создание платежа
                            └─→ пользователю: ссылка на оплату
                                  └─→ ЮKassa webhook → пользователю: «Оплата прошла успешно!»
```

---

## Примечания

- **Хранилище заявок** (`state.js`) — in-memory, данные сбрасываются при перезапуске.  
  Для production рекомендуется подключить PostgreSQL или Redis (Railway предоставляет оба).
- **Сессии** бота также in-memory. Для масштабирования используйте `telegraf-session-redis` или аналог.
