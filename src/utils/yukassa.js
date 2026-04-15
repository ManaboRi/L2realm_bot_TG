'use strict';

const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const YUKASSA_API = 'https://api.yookassa.ru/v3/payments';

/**
 * Создаёт платёж через ЮKassa
 *
 * @param {number} amount        - Сумма в рублях
 * @param {string} description   - Описание платежа
 * @param {number} userId        - Telegram ID пользователя
 * @param {string} applicationId - ID заявки
 * @param {string} returnUrl     - URL для редиректа после оплаты
 * @returns {Promise<object>}    - Объект платежа ЮKassa
 */
async function createPayment(amount, description, userId, applicationId, returnUrl) {
  const response = await axios.post(
    YUKASSA_API,
    {
      amount: {
        value: amount.toFixed(2),
        currency: 'RUB',
      },
      confirmation: {
        type: 'redirect',
        return_url: returnUrl,
      },
      capture: true,
      description,
      metadata: {
        userId: String(userId),
        applicationId,
      },
    },
    {
      auth: {
        username: process.env.YUKASSA_SHOP_ID,
        password: process.env.YUKASSA_SECRET_KEY,
      },
      headers: {
        'Idempotence-Key': uuidv4(),
        'Content-Type': 'application/json',
      },
    },
  );

  return response.data;
}

module.exports = { createPayment };
