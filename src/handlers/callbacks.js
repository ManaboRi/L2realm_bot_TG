'use strict';

const { TARIFFS, STEPS } = require('../config');
const { applications, countVipSlots } = require('../state');
const { skipKeyboard, supportKeyboard, tariffKeyboard } = require('../keyboards');
const { submitApplication } = require('./messages');
const { createPayment } = require('../utils/yukassa');

/**
 * Главный обработчик всех callback_query
 */
async function handleCallback(ctx) {
  const data = ctx.callbackQuery.data;

  // --- Выбор тарифа ---
  if (data.startsWith('tariff_')) {
    return handleTariffSelect(ctx, data.replace('tariff_', ''));
  }

  // --- Пропустить описание ---
  if (data === 'skip_description') {
    return handleSkipDescription(ctx);
  }

  // --- Действия администратора ---
  if (data.startsWith('accept_')) {
    return handleAdminAccept(ctx, data.replace('accept_', ''));
  }
  if (data.startsWith('reject_')) {
    return handleAdminReject(ctx, data.replace('reject_', ''));
  }

  await ctx.answerCbQuery();
}

// ---------------------------------------------------------------------------

async function handleTariffSelect(ctx, tariffId) {
  const tariff = TARIFFS[tariffId];
  if (!tariff) return ctx.answerCbQuery('Неизвестный тариф');

  // Проверяем лимит VIP мест
  if (tariffId === 'vip') {
    const used = countVipSlots();
    if (used >= tariff.maxSlots) {
      await ctx.answerCbQuery('VIP мест больше нет!', { show_alert: true });
      return ctx.editMessageText(
        `😔 <b>К сожалению, все VIP места заняты.</b>\n\n` +
        `Максимальное количество VIP серверов: ${tariff.maxSlots}.\n` +
        `Попробуйте выбрать другой тариф.`,
        { parse_mode: 'HTML', ...tariffKeyboard },
      );
    }
  }

  ctx.session.tariff = tariffId;
  ctx.session.step = STEPS.WAITING_LINK;
  ctx.session.serverLink = null;
  ctx.session.description = null;

  await ctx.answerCbQuery();
  await ctx.editMessageText(
    `${tariff.emoji} <b>Тариф: ${tariff.name}</b>${tariff.price > 0 ? ` — ${tariff.price}₽/мес` : ' — бесплатно'}\n\n` +
    `🔗 <b>Отправьте ссылку на сайт вашего сервера:</b>\n\n` +
    `Например: <code>https://myserver.ru</code>`,
    { parse_mode: 'HTML', ...skipKeyboard },
  );
}

async function handleSkipDescription(ctx) {
  if (ctx.session.step !== STEPS.WAITING_DESCRIPTION) {
    return ctx.answerCbQuery();
  }

  ctx.session.description = null;
  await ctx.answerCbQuery('Описание пропущено');
  await submitApplication(ctx);
}

// ---------------------------------------------------------------------------
// Действия администратора
// ---------------------------------------------------------------------------

async function handleAdminAccept(ctx, applicationId) {
  // Только администратор может нажать кнопку
  if (String(ctx.from.id) !== String(process.env.ADMIN_TELEGRAM_ID)) {
    return ctx.answerCbQuery('❌ Только администратор может выполнять это действие', { show_alert: true });
  }

  const application = applications.get(applicationId);
  if (!application) {
    return ctx.answerCbQuery('Заявка не найдена', { show_alert: true });
  }
  if (application.status !== 'pending') {
    return ctx.answerCbQuery('Заявка уже обработана', { show_alert: true });
  }

  const tariff = TARIFFS[application.tariff];

  // Бесплатный тариф — сразу размещаем
  if (tariff.price === 0) {
    application.status = 'accepted';

    await ctx.answerCbQuery('✅ Заявка принята');
    await editAdminMessage(ctx, application, '✅ Принята (бесплатно)');

    await ctx.telegram.sendMessage(
      application.userId,
      `🎉 <b>Поздравляем!</b>\n\n` +
      `Ваш сервер прошёл модерацию и <b>размещён на сайте l2realm.ru</b>.\n\n` +
      `🔗 ${application.serverLink}`,
      { parse_mode: 'HTML', ...supportKeyboard },
    );
    return;
  }

  // Платный тариф — проверяем наличие ЮKassa
  if (!process.env.YUKASSA_SHOP_ID || !process.env.YUKASSA_SECRET_KEY) {
    return ctx.answerCbQuery('⚠️ ЮKassa не настроена. Добавьте YUKASSA_SHOP_ID и YUKASSA_SECRET_KEY в .env', { show_alert: true });
  }

  application.status = 'awaiting_payment';

  let paymentUrl;
  try {
    const returnUrl = `${process.env.APP_URL || 'https://l2realm.ru'}`;
    const payment = await createPayment(
      tariff.price,
      `Размещение сервера на l2realm.ru — тариф ${tariff.name}`,
      application.userId,
      applicationId,
      returnUrl,
    );
    paymentUrl = payment.confirmation.confirmation_url;
  } catch (err) {
    console.error('Ошибка создания платежа ЮKassa:', err.message);
    await ctx.answerCbQuery('Ошибка создания платежа. Попробуйте позже.', { show_alert: true });
    application.status = 'pending'; // откатываем
    return;
  }

  await ctx.answerCbQuery('✅ Платёж создан');
  await editAdminMessage(ctx, application, '⏳ Ожидание оплаты');

  await ctx.telegram.sendMessage(
    application.userId,
    `✅ <b>Ваша заявка одобрена!</b>\n\n` +
    `${tariff.emoji} <b>Тариф:</b> ${tariff.name} — ${tariff.price}₽/мес\n\n` +
    `Для завершения размещения необходимо оплатить подписку.\n` +
    `Нажмите на кнопку ниже для перехода к оплате:`,
    {
      parse_mode: 'HTML',
      ...require('telegraf').Markup.inlineKeyboard([
        [require('telegraf').Markup.button.url('💳 Оплатить', paymentUrl)],
        [require('telegraf').Markup.button.url('📞 Написать поддержке', `https://t.me/${require('../config').SUPPORT_USERNAME}`)],
      ]),
    },
  );
}

async function handleAdminReject(ctx, applicationId) {
  if (String(ctx.from.id) !== String(process.env.ADMIN_TELEGRAM_ID)) {
    return ctx.answerCbQuery('❌ Только администратор может выполнять это действие', { show_alert: true });
  }

  const application = applications.get(applicationId);
  if (!application) {
    return ctx.answerCbQuery('Заявка не найдена', { show_alert: true });
  }
  if (application.status !== 'pending') {
    return ctx.answerCbQuery('Заявка уже обработана', { show_alert: true });
  }

  application.status = 'rejected';

  await ctx.answerCbQuery('❌ Заявка отклонена');
  await editAdminMessage(ctx, application, '❌ Отказано');

  await ctx.telegram.sendMessage(
    application.userId,
    `😔 <b>К сожалению, ваш сервер не прошёл модерацию.</b>\n\n` +
    `Если у вас есть вопросы — обратитесь в поддержку.`,
    { parse_mode: 'HTML', ...supportKeyboard },
  );
}

/**
 * Обновляет сообщение у администратора, добавляя статус заявки
 */
async function editAdminMessage(ctx, application, statusLabel) {
  if (!application.adminMsgId) return;
  try {
    const currentText = ctx.callbackQuery.message.text || '';
    await ctx.editMessageText(
      currentText + `\n\n<b>Статус:</b> ${statusLabel}`,
      { parse_mode: 'HTML' },
    );
  } catch (_) {
    // Сообщение могло устареть — не критично
  }
}

module.exports = { handleCallback };
