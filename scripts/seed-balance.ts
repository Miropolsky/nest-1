import { DataSource } from 'typeorm';

type Args = {
  id?: number;
  login?: string;
  amount: string;
};

function usage(): never {
  console.error(`Usage:
  npm run seed:balance -- --id <userId> [--amount 100.00]
  npm run seed:balance -- --login <login> [--amount 100.00]

Sets user balance for local transfer / Socket.IO demos (not for production).`);
  process.exit(1);
}

function parseArgs(argv: string[]): Args {
  const args: Args = { amount: '100.00' };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];

    if (flag === '--id' && value) {
      const id = Number(value);
      if (!Number.isInteger(id) || id < 1) {
        console.error(`Invalid --id: ${value}`);
        usage();
      }
      args.id = id;
      i += 1;
      continue;
    }

    if (flag === '--login' && value) {
      args.login = value;
      i += 1;
      continue;
    }

    if (flag === '--amount' && value) {
      if (!/^(?!0+(?:\.0{1,2})?$)\d+(?:\.\d{1,2})?$/.test(value)) {
        console.error(`Invalid --amount: ${value}`);
        usage();
      }
      args.amount = value;
      i += 1;
      continue;
    }

    if (flag === '--help' || flag === '-h') {
      usage();
    }

    console.error(`Unknown argument: ${flag}`);
    usage();
  }

  if ((args.id === undefined) === (args.login === undefined)) {
    console.error('Provide exactly one of --id or --login');
    usage();
  }

  return args;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var ${name}`);
  }
  return value;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  const dataSource = new DataSource({
    type: 'postgres',
    host: requireEnv('DATABASE_HOST'),
    port: Number(process.env.DATABASE_PORT ?? 5432),
    username: requireEnv('DATABASE_USER'),
    password: requireEnv('DATABASE_PASSWORD'),
    database: requireEnv('DATABASE_NAME'),
  });

  await dataSource.initialize();

  try {
    const whereSql =
      args.id !== undefined ? `"id" = $1` : `LOWER("login") = LOWER($1)`;
    const whereValue = args.id !== undefined ? args.id : args.login!;

    const result = (await dataSource.query(
      `UPDATE "user_entity"
       SET "balance" = $2::numeric
       WHERE ${whereSql} AND "deletedAt" IS NULL
       RETURNING "id", "login", "balance"::text AS "balance"`,
      [whereValue, args.amount],
    )) as Array<{ id: number; login: string; balance: string }>;

    if (result.length === 0) {
      const target =
        args.id !== undefined ? `id=${args.id}` : `login=${args.login}`;
      console.error(`Active user not found (${target})`);
      process.exitCode = 1;
      return;
    }

    const user = result[0]!;
    console.log(
      `Balance set: id=${user.id} login=${user.login} balance=${user.balance}`,
    );
  } finally {
    await dataSource.destroy();
  }
}

await main();
