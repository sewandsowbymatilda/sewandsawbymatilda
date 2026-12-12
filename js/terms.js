// Sew & Sow terms and conditions.
// The numbers (deposit, rush fee, collection deadline) come from Matilda's Studio details.
// If you change the wording, change TERMS_VERSION too. Customers will be asked to accept again.
import { STUDIO } from './config.js';
import { rushFeeText } from './ui.js';

export const TERMS_VERSION = '2026-11-24';

export function terms(S = STUDIO) {
  const collectDays = Number(S.collectDays) || 90;
  const months = Math.round(collectDays / 30);
  const rushDays = Number(S.rushDays) || 14;
  const deposit = Number(S.depositPct) || 50;
  return [
    ['Quotes', `Prices on the price list are starting prices. Matilda agrees the final price with you before any work begins.`],
    ['Deposit', `A ${deposit}% deposit is paid before any fabric is bought or cut. The balance is paid when you collect your garment.`],
    ['Fabric', `Bring your own fabric, pay for fabric upfront, or book a Fabric shopping appointment so we can buy it together. Matilda does not buy fabric on credit.`],
    ['Rush jobs', `If there are less than ${rushDays} days between your consultation and your pickup date, it is a rush job and ${rushFeeText()} is added to the price.`],
    ['Fittings', `Please come to your fittings, or give at least 24 hours' notice to move one. Missed fittings can delay your garment.`],
    ['Changes', `Changes to the design after the fabric has been cut may cost extra and take longer.`],
    ['Cancellations', `If you cancel after fabric has been bought or cut, the deposit is not refunded.`],
    ['Collection', `You'll be told when your garment is ready. Garments not collected within ${months} months (${collectDays} days) of the pickup date may be sold to cover costs, and any deposit is kept. You'll get reminders before this happens.`],
    ['Your fabric', `Matilda takes great care with fabric you bring, but she can't be responsible for flaws, shrinking or colour running that were already in the fabric.`],
    ['Your details', `Your name, contact details and measurements are kept only to make your clothes and to remind you about appointments. They are never shared. You can ask Matilda to delete them at any time.`]
  ];
}

export const termsHtml = (S = STUDIO) =>
  `<ol class="terms-list">${terms(S).map(([h, t]) => `<li><b>${h}</b><span>${t}</span></li>`).join('')}</ol>`;
