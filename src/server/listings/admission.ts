// Each Node process has a ten-connection Prisma pool. Listing writes may hold
// at most four connections, reserving capacity for M1 revocation and reads.
const capacity = 4;
const maxQueued = 24;
const queueWaitMs = 4000;
let active = 0;
const waiting: Array<(admitted: boolean) => void> = [];

async function acquire() {
  if (active < capacity) {
    active++;
    return true;
  }
  if (waiting.length >= maxQueued) return false;
  return new Promise<boolean>((resolve) => {
    const finish = (admitted: boolean) => {
      clearTimeout(timer);
      resolve(admitted);
    };
    const timer = setTimeout(() => {
      const index = waiting.indexOf(finish);
      if (index !== -1) waiting.splice(index, 1);
      finish(false);
    }, queueWaitMs);
    waiting.push(finish);
  });
}

export async function admitListing(action: () => Promise<Response>) {
  if (!await acquire()) return Response.json({ error: "Service unavailable" }, {
    status: 503, headers: { "cache-control": "no-store" },
  });
  try {
    return await action();
  } finally {
    const next = waiting.shift();
    if (next) next(true);
    else active--;
  }
}
