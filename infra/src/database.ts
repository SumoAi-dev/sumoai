import * as aws from '@pulumi/aws';
import * as pulumi from '@pulumi/pulumi';
import * as random from '@pulumi/random';
import { config, prefix, protect } from './config';
import type { Network } from './network';

const dbName = 'sumo_ai';
const dbUser = 'sumo_ai';

// RDS PostgreSQL + 앱이 읽을 DATABASE_URL 시크릿.
// 앱(env.ts)은 DATABASE_URL 하나만 받으므로, 비밀번호를 여기서 만들어 접속 주소 전체를 Secrets Manager 에 넣는다.
// ECS 는 이 시크릿을 환경변수로 주입하고, 비밀번호는 Pulumi state 에 암호화되어 저장된다.
export function createDatabase(network: Network) {
  const password = new random.RandomPassword(`${prefix}-db-password`, {
    length: 32,
    special: false, // URL 에 그대로 넣기 위해 특수문자는 뺀다
  });

  const subnetGroup = new aws.rds.SubnetGroup(`${prefix}-db-subnets`, {
    subnetIds: network.isolatedSubnetIds,
  });

  const instance = new aws.rds.Instance(
    `${prefix}-db`,
    {
      engine: 'postgres',
      engineVersion: config.dbEngineVersion, // 메이저 버전만 주면 마이너 버전은 AWS 가 골라 자동으로 올린다
      instanceClass: config.dbInstanceClass,
      allocatedStorage: config.dbAllocatedStorage,
      maxAllocatedStorage: config.dbAllocatedStorage * 5, // 공간이 모자라면 자동으로 늘린다
      storageType: 'gp3',
      storageEncrypted: true,
      dbName,
      username: dbUser,
      password: password.result,
      dbSubnetGroupName: subnetGroup.name,
      vpcSecurityGroupIds: [network.dbSg.id],
      publiclyAccessible: false,
      multiAz: config.dbMultiAz,
      backupRetentionPeriod: config.dbBackupRetentionDays,
      autoMinorVersionUpgrade: true,
      deletionProtection: protect,
      skipFinalSnapshot: !protect,
      finalSnapshotIdentifier: protect ? `${prefix}-db-final` : undefined,
    },
    { protect },
  );

  // RDS PostgreSQL 15 이상은 SSL 접속만 받는다 (rds.force_ssl=1).
  // sslmode=no-verify 는 암호화는 하지만 서버 인증서는 검사하지 않는다.
  // 인증서까지 검사하려면 RDS CA 번들을 이미지에 넣고 sslmode=verify-full 로 바꾼다.
  const databaseUrl = pulumi.interpolate`postgresql://${dbUser}:${password.result}@${instance.address}:${instance.port}/${dbName}?sslmode=no-verify`;

  const secret = new aws.secretsmanager.Secret(`${prefix}-database-url`, {
    name: `${prefix}/database-url`,
    recoveryWindowInDays: protect ? 7 : 0, // dev 는 바로 지워서 같은 이름으로 다시 만들 수 있게
  });

  new aws.secretsmanager.SecretVersion(`${prefix}-database-url`, {
    secretId: secret.id,
    secretString: databaseUrl,
  });

  return { instance, secret };
}

export type Database = ReturnType<typeof createDatabase>;
