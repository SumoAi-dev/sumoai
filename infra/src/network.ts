import * as aws from '@pulumi/aws';
import * as awsx from '@pulumi/awsx';
import { apiPort, prefix } from './config';

// VPC: AZ 2개에 public / isolated 서브넷.
//   public   — ALB, ECS 태스크 (public IP 로 ECR·Secrets Manager 에 나간다)
//   isolated — RDS (인터넷으로 나가는 길이 없다)
// NAT Gateway 는 만들지 않는다 (AZ 하나당 월 $30 이상). 트래픽이 늘거나 ECS 를 private 에 두고 싶으면
// natGateways 를 켜고 Private 서브넷을 추가한 뒤 service.ts 의 서브넷을 바꾼다.
export function createNetwork() {
  const vpc = new awsx.ec2.Vpc(`${prefix}-vpc`, {
    cidrBlock: '10.0.0.0/16',
    numberOfAvailabilityZones: 2,
    natGateways: { strategy: awsx.ec2.NatGatewayStrategy.None },
    subnetSpecs: [
      { type: awsx.ec2.SubnetType.Public, cidrMask: 24 },
      { type: awsx.ec2.SubnetType.Isolated, cidrMask: 24 },
    ],
    subnetStrategy: awsx.ec2.SubnetAllocationStrategy.Auto,
  });

  // 인터넷 → ALB (80, 443)
  const albSg = new aws.ec2.SecurityGroup(`${prefix}-alb-sg`, {
    vpcId: vpc.vpcId,
    description: 'ALB: HTTP/HTTPS from internet',
    ingress: [
      { protocol: 'tcp', fromPort: 80, toPort: 80, cidrBlocks: ['0.0.0.0/0'] },
      { protocol: 'tcp', fromPort: 443, toPort: 443, cidrBlocks: ['0.0.0.0/0'] },
    ],
    egress: [{ protocol: '-1', fromPort: 0, toPort: 0, cidrBlocks: ['0.0.0.0/0'] }],
  });

  // ALB → api 컨테이너. public 서브넷에 있어도 ALB 가 아닌 곳에서는 들어올 수 없다.
  const appSg = new aws.ec2.SecurityGroup(`${prefix}-app-sg`, {
    vpcId: vpc.vpcId,
    description: 'ECS api: traffic from ALB only',
    ingress: [{ protocol: 'tcp', fromPort: apiPort, toPort: apiPort, securityGroups: [albSg.id] }],
    egress: [{ protocol: '-1', fromPort: 0, toPort: 0, cidrBlocks: ['0.0.0.0/0'] }],
  });

  // api 컨테이너(와 마이그레이션 태스크) → RDS
  const dbSg = new aws.ec2.SecurityGroup(`${prefix}-db-sg`, {
    vpcId: vpc.vpcId,
    description: 'RDS: postgres from ECS tasks only',
    ingress: [{ protocol: 'tcp', fromPort: 5432, toPort: 5432, securityGroups: [appSg.id] }],
  });

  return {
    vpcId: vpc.vpcId,
    publicSubnetIds: vpc.publicSubnetIds,
    isolatedSubnetIds: vpc.isolatedSubnetIds,
    albSg,
    appSg,
    dbSg,
  };
}

export type Network = ReturnType<typeof createNetwork>;
