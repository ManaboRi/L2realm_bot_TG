'use strict';

const { Markup } = require('telegraf');
const { SUPPORT_USERNAME } = require('./config');

// Универсальная кнопка поддержки (присутствует в каждом сообщении)
const supportBtn = Markup.button.url('📞 Написать поддержке', `https://t.me/${SUPPORT_USERNAME}`);

// Выбор тарифа
const tariffKeyboard = Markup.inlineKeyboard([
  [Markup.button.callback('🆓  Бесплатный — 0₽', 'tariff_free')],
  [Markup.button.callback('⭐  Стандарт — 500₽/мес', 'tariff_standard')],
  [Markup.button.callback('💎  Премиум — 2000₽/мес', 'tariff_premium')],
  [Markup.button.callback('👑  VIP — 5000₽/мес (макс. 3 места)', 'tariff_vip')],
  [supportBtn],
]);

// Кнопка «Пропустить» для описания
const skipKeyboard = Markup.inlineKeyboard([
  [Markup.button.callback('⏭  Пропустить', 'skip_description')],
  [supportBtn],
]);

// Только поддержка (финальные сообщения)
const supportKeyboard = Markup.inlineKeyboard([[supportBtn]]);

// Кнопки для администратора (принять / отказать)
function adminKeyboard(applicationId) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('✅ Принять', `accept_${applicationId}`),
      Markup.button.callback('❌ Отказать', `reject_${applicationId}`),
    ],
  ]);
}

module.exports = { tariffKeyboard, skipKeyboard, supportKeyboard, adminKeyboard, supportBtn };
