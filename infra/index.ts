import * as pulumi from '@pulumi/pulumi';
import { config } from './src/config';
import { createDatabase } from './src/database';
import { createApiDns } from './src/dns';
import { createNetwork } from './src/network';
import { createAppSecrets } from './src/secrets';
import { createService } from './src/service';
import { createStorage } from './src/storage';

// 진입점: 모듈을 순서대로 조립하고, CI·사람이 쓸 값을 output 으로 내보낸다.
//   shared(ECR, 별도 스택) → network → database / storage / secrets → service(ECS, ALB) → dns

// 공용 스택에서 ECR 주소를 읽는다. 공용 스택을 먼저 `pulumi up` 해 둬야 한다 (README 참고).
const shared = new pulumi.StackReference(config.sharedStack);
const repositoryUrl = pulumi.interpolate`${shared.requireOutput('ecrRepositoryUrl')}`;

const network = createNetwork();
const database = createDatabase(network);
const storage = createStorage();
const appSecrets = createAppSecrets();
const service = createService(network, database, storage, appSecrets, repositoryUrl);

if (config.apiDomain) {
  createApiDns(
    config.apiDomain,
    pulumi.interpolate`${shared.requireOutput('zoneId')}`,
    service.loadBalancer,
  );
}

export const apiUrl = config.apiDomain
  ? pulumi.output(`${config.certificateArn ? 'https' : 'http'}://${config.apiDomain}`)
  : pulumi.interpolate`http://${service.loadBalancer.dnsName}`;
export const ecrRepositoryUrl = repositoryUrl;
export const ecsClusterName = service.clusterName;
export const ecsServiceName = service.serviceName;
export const migrateTaskDefinitionArn = service.migrateTaskDefinitionArn;
// 관리자 값(adminEmail, adminPassword, adminName)을 넣었을 때만 나온다.
export const seedAdminTaskDefinitionArn = service.seedAdminTaskDefinitionArn;
export const ecsSubnetIds = network.publicSubnetIds;
export const ecsSecurityGroupId = network.appSg.id;
export const filesBucketName = storage.bucket.bucket;
export const dbEndpoint = database.instance.address;
export const databaseUrlSecretArn = database.urlSecret.arn;
