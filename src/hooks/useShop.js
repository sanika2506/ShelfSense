import { useEffect, useRef, useState } from 'react';
import { createDemo } from '../lib/demo.js';
import { dateKey } from '../lib/dates.js';
import { validateInventoryRow, validateShopLocation, validSaleItems } from '../lib/shopInput.js';
import {
  changeDemo,
  demoKey,
  markdownDemo,
  markdownShopBatch,
  readDemo,
  readShop,
  recordDemoSale,
  recordShopSale,
  removeDemoRow,
  removeShopRow,
  reviewShopExpiry,
  saveDemoRow,
  saveShopLocation,
  saveShopRow,
  unwrap,
} from '../lib/store.js';

export default function useShop(client, userId, recovering, reviewingExpiry, notify) {
  const [demo, setDemo] = useState(readDemo);
  const [shop, setShop] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const currentUser = useRef(userId);
  currentUser.current = userId;
  const data = userId ? (shop?.ownerId === userId ? shop.data : null) : demo;
  const expiryReviewed = data?.onboarding?.expiry_reviewed;
  const reload = () => setRevision((value) => value + 1);

  useEffect(() => {
    function sync(event) {
      if (event.key === demoKey || event.key === null) setDemo(readDemo());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    if (!userId || recovering) return;
    let active = true;
    setError('');
    readShop(client)
      .then((latest) => {
        if (active) setShop({ ownerId: userId, data: latest });
      })
      .catch(() => {
        if (active) setError('Could not load your shop. Check your connection and try again.');
      });
    return () => {
      active = false;
    };
  }, [client, userId, recovering, revision]);

  useEffect(() => {
    if (!userId || recovering || !reviewingExpiry || expiryReviewed !== false) return;
    let active = true;
    reviewShopExpiry(client)
      .then((onboarding) => {
        if (active)
          setShop((current) =>
            current?.ownerId === userId ? { ...current, data: { ...current.data, onboarding } } : current,
          );
      })
      .catch(() => {
        if (active) notify('Could not save checklist progress. Reopen the expiry watchlist to retry.');
      });
    return () => {
      active = false;
    };
  }, [client, userId, reviewingExpiry, expiryReviewed, recovering, notify]);

  async function mutate(live, local, success = '') {
    if (userId) {
      try {
        unwrap(await live());
      } catch (failure) {
        reload();
        throw failure;
      }
      if (currentUser.current !== userId) return;
      try {
        const latest = await readShop(client);
        if (currentUser.current !== userId) return;
        setError('');
        setShop({ ownerId: userId, data: latest });
      } catch {
        if (currentUser.current === userId) notify('Saved. Refresh the page to reload your inventory.');
        return;
      }
    } else {
      setDemo(await changeDemo(local));
    }
    if (success) notify(success);
  }

  function save(table, row, expectedQty) {
    const fields = validateInventoryRow(table, row);
    return mutate(
      () => saveShopRow(client, table, fields, expectedQty),
      (draft) => saveDemoRow(draft, table, fields, expectedQty),
      'Changes saved.',
    );
  }

  function remove(table, id) {
    return mutate(
      () => removeShopRow(client, table, id),
      (draft) => removeDemoRow(draft, table, id),
      'Record deleted.',
    );
  }

  function record(items, source, requestId) {
    if (!validSaleItems(items)) throw new Error('Choose a product and enter a valid quantity for each item.');
    const today = dateKey();
    return mutate(
      () => recordShopSale(client, items, source, requestId),
      (draft) => recordDemoSale(draft, items, source, requestId, today),
    );
  }

  function applyDiscount(id, discount, expected) {
    return mutate(
      () => markdownShopBatch(client, id, discount, expected),
      (draft) => markdownDemo(draft, id, discount, expected),
      'Batch price updated.',
    );
  }

  function saveSettings(settings) {
    validateShopLocation(settings);
    return mutate(
      () => saveShopLocation(client, userId, settings),
      (draft) => {
        draft.settings = settings;
      },
      'Shop location saved.',
    );
  }

  async function shopAction(action) {
    if (!userId) {
      if (action === 'reset_samples')
        setDemo(await changeDemo((draft) => Object.assign(draft, createDemo())));
    } else {
      const latest = await readShop(client, action);
      if (currentUser.current !== userId) return;
      setShop({ ownerId: userId, data: latest });
    }
    if (action === 'reset_samples') notify('Sample data refreshed.');
    if (action === 'start_fresh') notify('Sample data removed.');
  }

  return {
    data,
    error,
    reload,
    clearShop: () => setShop(null),
    save,
    remove,
    record,
    applyDiscount,
    saveSettings,
    shopAction,
  };
}
