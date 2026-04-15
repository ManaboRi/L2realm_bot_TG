'use strict';

const { tariffKeyboard } = require('../keyboards');

/**
 * /start command — приветствие и выбор тарифа
 */
async function handleStart(ctx) {
  ctx.session.step = 'idle';
  ctx.session.tariff = null;
  ctx.session.serverLink = null;
  ctx.session.description = null;

  const name = ctx.from.first_name || 'Игрок';

  await ctx.reply(
    `👋 Привет, ${name}!\n\n` +
    `Добро пожаловать в бот размещения серверов <b>L2Realm</b>.\n\n` +
    `Здесь вы можете разместить свой Lineage 2 сервер на сайте <b>l2realm.ru</b> и привлечь новых игроков.\n\n` +
    `📋 <b>Выберите тариф размещения:</b>`,
    { parse_mode: 'HTML', ...tariffKeyboard },
  );
}

module.exports = { handleStart };
