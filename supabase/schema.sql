-- Elysium Index ($ELX) reward indexer schema.
-- Run once in the Supabase SQL editor (or `psql -f supabase/schema.sql`).
-- Raw token amounts are stored as text holding base-10 integers so that
-- uint256 values never pass through floating point.

create table if not exists indexer_state (
  id            int primary key default 1 check (id = 1),
  last_block    bigint not null,
  last_block_hash text not null,
  updated_at    bigint not null
);

-- Individual ERC-20 transfers from a distributor wallet to a holder.
create table if not exists payouts (
  tx_hash      text not null,
  log_index    int not null,
  block_number bigint not null,
  block_time   bigint not null,
  token        text not null,
  recipient    text not null,
  amount       text not null,
  primary key (tx_hash, log_index)
);
create index if not exists payouts_recipient_idx on payouts (recipient, block_time desc);
create index if not exists payouts_block_idx on payouts (block_number);

-- Per-transaction aggregates of payouts, grouped into rounds.
create table if not exists distribution_txs (
  tx_hash      text primary key,
  block_number bigint not null,
  block_time   bigint not null,
  round_number int,
  tokens       jsonb not null
);
create index if not exists distribution_txs_open_idx on distribution_txs (round_number) where round_number is null;
create index if not exists distribution_txs_block_idx on distribution_txs (block_number);

-- Basket purchases (tokens received by a distributor wallet).
create table if not exists purchase_txs (
  tx_hash      text primary key,
  block_number bigint not null,
  block_time   bigint not null,
  round_number int,
  spent        text,
  tokens       jsonb not null
);
create index if not exists purchase_txs_open_idx on purchase_txs (round_number) where round_number is null;
create index if not exists purchase_txs_block_idx on purchase_txs (block_number);

create table if not exists rounds (
  number      int primary key,
  started_at  bigint not null,
  ended_at    bigint not null,
  first_block bigint not null,
  last_block  bigint not null,
  recipients  int not null,
  total_usd   double precision,
  price_estimated boolean not null default false,
  spent       text,
  spent_usd   double precision,
  tokens      jsonb not null,
  txs         jsonb not null
);
create index if not exists rounds_ended_idx on rounds (ended_at);
-- Upgrade path for databases created before price_estimated existed.
alter table rounds add column if not exists price_estimated boolean not null default false;

create table if not exists recipients (
  address     text primary key,
  first_block bigint not null
);

create table if not exists price_snapshots (
  symbol text not null,
  ts     bigint not null,
  price  double precision not null,
  primary key (symbol, ts)
);

-- Reorg rollback helper: unassigns and deletes everything at or above a block.
create or replace function rollback_from(p_block bigint) returns void
language plpgsql as $$
declare dropped int[];
begin
  select coalesce(array_agg(number), '{}') into dropped from rounds where last_block >= p_block;
  update distribution_txs set round_number = null where round_number = any(dropped);
  update purchase_txs set round_number = null where round_number = any(dropped);
  delete from rounds where number = any(dropped);
  delete from payouts where block_number >= p_block;
  delete from distribution_txs where block_number >= p_block;
  delete from purchase_txs where block_number >= p_block;
  delete from recipients where first_block >= p_block;
end $$;

-- The service-role key bypasses RLS; keep tables closed to anon clients.
alter table indexer_state enable row level security;
alter table payouts enable row level security;
alter table distribution_txs enable row level security;
alter table purchase_txs enable row level security;
alter table rounds enable row level security;
alter table recipients enable row level security;
alter table price_snapshots enable row level security;
