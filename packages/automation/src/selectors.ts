export const SELECTORS = {
  login: {
    emailInput: 'input[type="email"]',
    passwordInput: 'input[type="password"]',
    nextButton: '#identifierNext',
    passwordNext: '#passwordNext',
  },
  redeem: {
    codeInput: 'input[id="code"], input[aria-label*="code"], input[aria-label*="Code"]',
    redeemButton: 'button:has-text("Redeem"), button[data-id="redeem"]',
    confirmButton: 'button:has-text("Confirm"), button:has-text("OK")',
    successMessage: '[data-id="success"], .success-message, :text("added to your Google Play balance")',
  },
  purchase: {
    searchResult: 'a[href*="/store/apps/details"], div[role="listitem"] a',
    buyButton: 'button:has-text("Buy"), button[aria-label*="Buy"], button:has-text("$")',
    balancePayment: ':text("Google Play balance"), [data-payment-method="balance"]',
    confirmButton: 'button:has-text("Buy"), button:has-text("Complete purchase"), button:has-text("1-tap buy")',
    successMessage: ':text("Payment successful"), :text("You bought"), [data-id="purchase-success"]',
    appTitle: 'h1[itemprop="name"], h1',
  },
} as const;
