'use strict';

const { v4: uuidv4 } = require('uuid');
const { STEPS, TARIFFS } = require('../config');
const { applications } = require('../state');
const { skipKeyboard, supportKeyboard, adminKeyboard } = require('../keyboards');

/**
 * Отправляет заявку администратору
 */
async function sendApplicationToAdmin(ctx, application) {
  const tariff = TARIFFS[application.tariff];
  const username = application.username ? `@${application.username}` : 'скрыт';
  const description = application.description || '—';

  const now = new Date();
  const dateStr = now.toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
    timeZone: 'Europe/Moscow',
  });

  const text =
    `📋 <b>Новая заявка на размещение сервера</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `👤 <b>Пользователь:</b> ${application.firstName} (${username})\n` +
    `🆔 <b>Telegram ID:</b> <code>${application.userId}</code>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `${tariff.emoji} <b>Тариф:</b> ${tariff.name} — ${tariff.price > 0 ? tariff.price + '₽/мес' : 'бесплатно'}\n` +
    `🔗 <b>Сайт сервера:</b> ${application.serverLink}\n` +
    `📝 <b>Описание:</b> ${description}\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `📅 <b>Дата:</b> ${dateStr} (МСК)\n` +
    `🔑 <b>ID заявки:</b> <code>${application.id}</code>`;

  const msg = await ctx.telegram.sendMessage(
    process.env.ADMIN_TELEGRAM_ID,
    text,
    { parse_mode: 'HTML', ...adminKeyboard(application.id) },
  );

  // Запоминаем, где лежит сообщение у админа (для возможного редактирования)
  application.adminChatId = Number(process.env.ADMIN_TELEGRAM_ID);
  application.adminMsgId = msg.message_id;
}

/**
 * Обработчик текстовых сообщений
 */
async function handleMessage(ctx) {
  const step = ctx.session.step;
  const text = (ctx.message.text || '').trim();

  // Ожидаем ссылку на сервер
  if (step === STEPS.WAITING_LINK) {
    // Базовая проверка — ссылка должна содержать хотя бы одну точку
    if (!text.includes('.')) {
      return ctx.reply(
        '⚠️ Пожалуйста, отправьте корректную ссылку на сайт вашего сервера.\n' +
        'Например: <code>https://myserver.ru</code>',
        { parse_mode: 'HTML', ...skipKeyboard },
      );
    }

    ctx.session.serverLink = text;
    ctx.session.step = STEPS.WAITING_DESCRIPTION;

    return ctx.reply(
      '📝 <b>Добавьте короткое описание сервера</b>\n\n' +
      'Расскажите об особенностях и отличиях вашего сервера (до 500 символов).\n' +
      'Можно пропустить, нажав кнопку ниже.',
      { parse_mode: 'HTML', ...skipKeyboard },
    );
  }

  // Ожидаем описание
  if (step === STEPS.WAITING_DESCRIPTION) {
    const desc = text.length > 500 ? text.slice(0, 500) + '…' : text;
    ctx.session.description = desc;

    await submitApplication(ctx);
    return;
  }

  // Для всех остальных состояний — подсказка
  if (step === STEPS.SUBMITTED) {
    return ctx.reply(
      'Ваша заявка уже отправлена на проверку. Ожидайте решения администратора.',
      supportKeyboard,
    );
  }

  // Нет активного диалога — предлагаем /start
  return ctx.reply(
    'Чтобы подать заявку на размещение сервера, нажмите /start',
    supportKeyboard,
  );
}

/**
 * Создаёт заявку и отправляет её администратору
 */
async function submitApplication(ctx) {
  const application = {
    id: uuidv4(),
    userId: ctx.from.id,
    username: ctx.from.username || null,
    firstName: ctx.from.first_name || 'Пользователь',
    tariff: ctx.session.tariff,
    serverLink: ctx.session.serverLink,
    description: ctx.session.description || null,
    status: 'pending',
    adminChatId: null,
    adminMsgId: null,
    createdAt: new Date(),
  };

  applications.set(application.id, application);
  ctx.session.step = STEPS.SUBMITTED;

  // Отправляем заявку администратору
  try {
    await sendApplicationToAdmin(ctx, application);
  } catch (err) {
    console.error('Ошибка отправки заявки администратору:', err.message);
  }

  const tariff = TARIFFS[application.tariff];

  await ctx.reply(
    `✅ <b>Заявка отправлена на модерацию!</b>\n\n` +
    `${tariff.emoji} <b>Тариф:</b> ${tariff.name}\n` +
    `🔗 <b>Сайт:</b> ${application.serverLink}\n\n` +
    `Администратор рассмотрит вашу заявку и сообщит о решении.\n` +
    `Обычно это занимает не более 24 часов.`,
    { parse_mode: 'HTML', ...supportKeyboard },
  );
}

module.exports = { handleMessage, submitApplication };
