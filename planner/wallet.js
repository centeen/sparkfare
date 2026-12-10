// Apple Wallet and Google Wallet buttons (owner request 2026-12-10, as in prototype v13). Real passes are not built yet: they need an Apple
// Pass Type ID certificate and a Google Wallet issuer account. Until then each button says so and saves nothing, so nothing claims a pass was added.
export const WALLET_SOON = {
  apple: 'Apple Wallet passes are coming soon. Nothing was added.',
  google: 'Google Wallet passes are coming soon. Nothing was added.',
};

export function walletButtonsHTML(cls = 'k3w') {
  return '<div class="' + cls + '">'
    + '<button class="wbtn sm" type="button" data-action="wallet-soon" data-wallet="apple" aria-label="Apple Wallet, coming soon"><span class="wl">Coming soon</span>Apple Wallet</button>'
    + '<button class="wbtn sm" type="button" data-action="wallet-soon" data-wallet="google" aria-label="Google Wallet, coming soon"><span class="wl">Coming soon</span>Google Wallet</button>'
    + '</div>';
}
