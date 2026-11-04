import { ensureLocationRegistrationEventsMetaColumn } from '../db/index.js';

ensureLocationRegistrationEventsMetaColumn()
  .then(() => {
    console.log('[ok] location_registration_events.meta ready; snapshots table dropped if present');
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
