'use strict';

/**
 * applications: Map<applicationId, ApplicationObject>
 * ApplicationObject:
 *   id          — string (uuid)
 *   userId      — number  (Telegram user id)
 *   username    — string | null
 *   firstName   — string
 *   tariff      — 'free' | 'standard' | 'premium' | 'vip'
 *   serverLink  — string
 *   description — string | null
 *   status      — 'pending' | 'accepted' | 'rejected' | 'awaiting_payment' | 'paid'
 *   adminChatId — number  (chat where admin message was sent)
 *   adminMsgId  — number  (message id of admin notification)
 *   createdAt   — Date
 */
const applications = new Map();

/**
 * Return how many VIP slots are currently occupied
 * (pending + accepted + awaiting_payment + paid)
 */
function countVipSlots() {
  let count = 0;
  for (const app of applications.values()) {
    if (app.tariff === 'vip' && app.status !== 'rejected') {
      count++;
    }
  }
  return count;
}

module.exports = { applications, countVipSlots };
