/* Tide 2 — shared wallet, transactions & admin settings (localStorage) */
const TideStore = (() => {
  const KEYS = {
    balance: 'tide2_balance',
    transactions: 'tide2_transactions',
    settings: 'tide2_settings',
    playerId: 'tide2_player_id',
    hasDeposited: 'tide2_has_deposited',
    rounds: 'tide2_rounds',
  };

  const DEFAULT_SETTINGS = {
    adminPassword: 'tideadmin2026',
    paypalEmail: 'payments@tide-game.com',
    cryptoAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
    cryptoNetwork: 'Ethereum (ERC-20)',
    minDeposit: 10,
    minWithdraw: 20,
    easy: { winEvery: 3, capMult: 2.2, capLevel: 8, label: '1 in 3 wins · small profits' },
    medium: { winEvery: 5, capMult: 3.4, capLevel: 6, label: '1 in 5 wins · moderate profits' },
    hard: { winEvery: 7, capMult: 5.2, capLevel: 5, label: '1 in 7 wins · higher profits' },
    storm: {
      easy: { sbase: 1.2, sramp: 0.16, burn: 0.25 },
      medium: { sbase: 1.9, sramp: 0.26, burn: 0.33 },
      hard: { sbase: 2.8, sramp: 0.4, burn: 0.42 },
    },
  };

  function uid() {
    return crypto.randomUUID?.() || `tx-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function getPlayerId() {
    let id = localStorage.getItem(KEYS.playerId);
    if (!id) {
      id = `player-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(KEYS.playerId, id);
    }
    return id;
  }

  function getSettings() {
    try {
      const raw = localStorage.getItem(KEYS.settings);
      if (!raw) return structuredClone(DEFAULT_SETTINGS);
      return { ...structuredClone(DEFAULT_SETTINGS), ...JSON.parse(raw) };
    } catch {
      return structuredClone(DEFAULT_SETTINGS);
    }
  }

  function saveSettings(partial) {
    const next = { ...getSettings(), ...partial };
    localStorage.setItem(KEYS.settings, JSON.stringify(next));
    return next;
  }

  function getBalance() {
    return Number(localStorage.getItem(KEYS.balance) || 0);
  }

  function setBalance(amount) {
    const v = Math.max(0, Math.round(amount * 100) / 100);
    localStorage.setItem(KEYS.balance, String(v));
    return v;
  }

  function hasDeposited() {
    return localStorage.getItem(KEYS.hasDeposited) === '1';
  }

  function markDeposited() {
    localStorage.setItem(KEYS.hasDeposited, '1');
  }

  function getTransactions() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.transactions) || '[]');
    } catch {
      return [];
    }
  }

  function saveTransactions(list) {
    localStorage.setItem(KEYS.transactions, JSON.stringify(list));
  }

  function addTransaction(tx) {
    const list = getTransactions();
    const entry = {
      id: uid(),
      playerId: getPlayerId(),
      createdAt: new Date().toISOString(),
      status: 'pending',
      ...tx,
    };
    list.unshift(entry);
    saveTransactions(list);
    return entry;
  }

  function updateTransaction(id, patch) {
    const list = getTransactions();
    const i = list.findIndex((t) => t.id === id);
    if (i === -1) return null;
    list[i] = { ...list[i], ...patch, updatedAt: new Date().toISOString() };
    saveTransactions(list);
    return list[i];
  }

  function approveDeposit(id) {
    const tx = getTransactions().find((t) => t.id === id);
    if (!tx || tx.type !== 'deposit' || tx.status !== 'pending') return null;
    setBalance(getBalance() + tx.amount);
    markDeposited();
    return updateTransaction(id, { status: 'approved' });
  }

  function rejectTransaction(id, reason) {
    const tx = getTransactions().find((t) => t.id === id);
    if (!tx || tx.status !== 'pending') return null;
    if (tx.type === 'withdraw') setBalance(getBalance() + tx.amount);
    return updateTransaction(id, { status: 'rejected', rejectReason: reason || 'Rejected by admin' });
  }

  function requestWithdraw(amount, method, details) {
    const bal = getBalance();
    const settings = getSettings();
    if (amount < settings.minWithdraw) throw new Error(`Minimum withdrawal is $${settings.minWithdraw}`);
    if (amount > bal) throw new Error('Insufficient balance');
    setBalance(bal - amount);
    return addTransaction({ type: 'withdraw', amount, method, details, status: 'pending' });
  }

  function requestDeposit(amount, method, details) {
    const settings = getSettings();
    if (amount < settings.minDeposit) throw new Error(`Minimum deposit is $${settings.minDeposit}`);
    return addTransaction({ type: 'deposit', amount, method, details, status: 'pending' });
  }

  function approveWithdraw(id) {
    const tx = getTransactions().find((t) => t.id === id);
    if (!tx || tx.type !== 'withdraw' || tx.status !== 'pending') return null;
    return updateTransaction(id, { status: 'approved' });
  }

  function getRoundCounter() {
    return Number(localStorage.getItem(KEYS.rounds) || 0);
  }

  function incrementRound() {
    const n = getRoundCounter() + 1;
    localStorage.setItem(KEYS.rounds, String(n));
    return n;
  }

  function isRoundWinnable(difficulty, rndFn) {
    const settings = getSettings();
    const winEvery = settings[difficulty]?.winEvery || 5;
    return Math.floor(rndFn('win') * winEvery) === 0;
  }

  function formatMoney(n) {
    return '$' + Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  return {
    KEYS,
    DEFAULT_SETTINGS,
    getPlayerId,
    getSettings,
    saveSettings,
    getBalance,
    setBalance,
    hasDeposited,
    markDeposited,
    getTransactions,
    addTransaction,
    updateTransaction,
    approveDeposit,
    approveWithdraw,
    rejectTransaction,
    requestDeposit,
    requestWithdraw,
    getRoundCounter,
    incrementRound,
    isRoundWinnable,
    formatMoney,
  };
})();
