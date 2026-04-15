'use strict';

require('dotenv').config();

const { Telegraf, session } = require('telegraf');
const express = require('express');

const { handleStart } = require('./handlers/commands');
const { handleMessage } = require('./handlers/messages');
const { handleCallback } = require('./handlers/callbacks');
const { setupPaymentWebhook } = require('./handlers/webhook');

// ---------------------------------------------------------------------------
// Проверка обязательных переменных окружения
// ---------------------------------------------------------------------------
const required = ['BOT_TOKEN', 'ADMIN_TELEGRAM_ID'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`❌ Отсутствует переменная окружения: ${key}`);
    process.exit(1);
  }
}

if (!process.env.YUKASSA_SHOP_ID || !process.env.YUKASSA_SECRET_KEY) {
  console.warn('⚠️  ЮKassa не настроена — платные тарифы будут недоступны до добавления YUKASSA_SHOP_ID и YUKASSA_SECRET_KEY');
}

// ---------------------------------------------------------------------------
// Инициализация бота
// ---------------------------------------------------------------------------
const bot = new Telegraf(process.env.BOT_TOKEN);

// Сессии (in-memory; для production замените на Redis-сессии)
bot.use(session({ defaultSession: () => ({ step: 'idle', tariff: null, serverLink: null, description: null }) }));

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------
bot.start(handleStart);
bot.on('text', handleMessage);
bot.on('callback_query', handleCallback);

// Глобальный обработчик ошибок
bot.catch((err, ctx) => {
  console.error(`Ошибка у пользователя ${ctx.from?.id}:`, err.message);
});

// ---------------------------------------------------------------------------
// Express-сервер для webhook ЮKassa и health-check
// ---------------------------------------------------------------------------
const app = express();
app.use(express.json());
setupPaymentWebhook(app, bot);

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
  console.log(`🌐 HTTP-сервер запущен на порту ${PORT}`);
});
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.warn(`⚠️  Порт ${PORT} занят — HTTP-сервер не запущен (webhook ЮKassa недоступен). Освободите порт или смените PORT в .env`);
  } else {
    console.error('Ошибка HTTP-сервера:', err.message);
  }
});

// ---------------------------------------------------------------------------
// Запуск бота в режиме long-polling
// ---------------------------------------------------------------------------
bot
  .launch()
  .then(() => console.log('🤖 Бот запущен'))
  .catch((err) => {
    console.error('Ошибка запуска бота:', err.message);
    process.exit(1);
  });

// Корректная остановка
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
