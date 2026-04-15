'use strict';

const TARIFFS = {
  free: {
    id: 'free',
    name: 'Бесплатный',
    price: 0,
    emoji: '🆓',
    label: 'Бесплатный — 0₽',
  },
  standard: {
    id: 'standard',
    name: 'Стандарт',
    price: 500,
    emoji: '⭐',
    label: 'Стандарт — 500₽/мес',
  },
  premium: {
    id: 'premium',
    name: 'Премиум',
    price: 2000,
    emoji: '💎',
    label: 'Премиум — 2000₽/мес',
  },
  vip: {
    id: 'vip',
    name: 'VIP',
    price: 5000,
    emoji: '👑',
    label: 'VIP — 5000₽/мес',
    maxSlots: 3,
  },
};

const STEPS = {
  IDLE: 'idle',
  WAITING_LINK: 'waiting_link',
  WAITING_DESCRIPTION: 'waiting_description',
  SUBMITTED: 'submitted',
};

const SUPPORT_USERNAME = 'ManaboRi';

module.exports = { TARIFFS, STEPS, SUPPORT_USERNAME };
