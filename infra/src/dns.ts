import * as aws from '@pulumi/aws';
import * as pulumi from '@pulumi/pulumi';
import { prefix } from './config';

// api 주소를 이 스택의 로드밸런서에 연결한다. 스택을 지웠다 만들어 로드밸런서 주소가 바뀌어도 자동으로 따라간다.
export function createApiDns(
  apiDomain: string,
  zoneId: pulumi.Input<string>,
  loadBalancer: pulumi.Output<aws.lb.LoadBalancer>,
) {
  new aws.route53.Record(`${prefix}-api`, {
    zoneId,
    name: apiDomain,
    type: 'A',
    aliases: [
      {
        name: loadBalancer.dnsName,
        zoneId: loadBalancer.zoneId,
        evaluateTargetHealth: false,
      },
    ],
  });
}
