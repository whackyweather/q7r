(function () {
  'use strict';
  const fail = async response => {
    const said = await response
      .json()
      .then(body => body.said ?? '')
      .catch(() => '');
    return Object.assign(new Error(said || `The board answered ${response.status}.`), {
      status: response.status,
      code: response.status === 409 ? 'conflict' : undefined,
    });
  };
  const ask = async (url, options) => {
    let response;
    try {
      response = await fetch(url, { cache: 'no-store', ...options });
    } catch {
      throw new Error('The board could not be reached. Check the connection; your edits are still here.');
    }
    if (!response.ok) throw await fail(response);
    return response.json();
  };
  const adapter = {
    boardUrl: '/',
    catalogue: [],
    loadSnapshot: () => ask('/api/broadcast/snapshot'),
    async loadOrder() {
      const loaded = await ask('/api/broadcast/order?desk=1');
      adapter.catalogue = loaded.catalogue;
      return {
        revision: loaded.revision,
        order: loaded.order,
        note: loaded.seeded
          ? 'This is the first time the running order was opened: it started from the installed broadcast list.'
          : undefined,
      };
    },
    async loadOrderStatus() {
      return (await ask('/api/broadcast/order-status')).rows;
    },
    async findPlace(text) {
      return ask('/api/broadcast/find-place', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
      });
    },
    async saveOrder({ expectedRevision, order }) {
      return ask('/api/broadcast/order', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ expectedRevision, order }),
      });
    },
  };
  window.WWBroadcastDeskAdapter = adapter;
})();
