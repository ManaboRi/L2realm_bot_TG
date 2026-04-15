'use strict';

const { applications } = require('../state');
const { supportKeyboard } = require('../keyboards');

/**
 * Подключает Express-роут для webhook-уведомлений от ЮKassa.
 *
 * ЮKassa присылает POST-запрос на /payment/webhook при каждом изменении
 * статуса платежа. Нас интересует событие payment.succeeded.
 *
 * Как настроить в ЮKassa:
 *   Личный кабинет → Интеграция → HTTP-уведомления → добавить URL:
 *   https://<your-app>.railway.app/payment/webhook
 *
 * @param {import('express').Application} app
 * @param {import('telegraf').Telegraf}   bot
 */
function setupPaymentWebhook(app, bot) {
  app.post('/payment/webhook', async (req, res) => {
    // Всегда отвечаем 200, чтобы ЮKassa не повторяла запрос
    res.status(200).json({ ok: true });

    try {
      const { event, object } = req.body;

      if (event !== 'payment.succeeded') return;

      const metadata = object?.metadata || {};
      const { userId, applicationId } = metadata;

      if (!userId || !applicationId) {
        console.warn('Webhook: отсутствует userId или applicationId в metadata');
        return;
      }

      const application = applications.get(applicationId);
      if (!application) {
        console.warn(`Webhook: заявка ${applicationId} не найдена`);
        return;
      }

      if (application.status === 'paid') return; // идемпотентность

      application.status = 'paid';
      console.log(`Оплата получена: заявка ${applicationId}, пользователь ${userId}`);

      await bot.telegram.sendMessage(
        Number(userId),
        `✅ <b>Оплата прошла успешно!</b>\n\n` +
        `Ваш сервер будет размещён на сайте <b>l2realm.ru</b> в течение часа.\n\n` +
        `🔗 ${application.serverLink}`,
        { parse_mode: 'HTML', ...supportKeyboard },
      );
    } catch (err) {
      console.error('Ошибка обработки webhook ЮKassa:', err.message);
    }
  });

  // Health-check для Railway
  app.get('/', (_req, res) => res.json({ status: 'ok', service: 'l2realm-bot' }));
}

module.exports = { setupPaymentWebhook };
