export type Vec3 = readonly [number, number, number];

const ITERATIONS = 320;
const LINK_DISTANCE = 0.34;
const REPULSION = 0.012;
const LINK_PULL = 0.06;
const CENTER_PULL = 0.012;
/** 1보다 작으면 가운데 뭉친 점을 바깥으로 편다(멀리 튄 몇 개가 전체를 작게 만드는 것을 막는다) */
const SPREAD = 0.62;

/** 구 위에 고르게 흩은 시작점(피보나치 구) — 난수를 쓰지 않아 빌드마다 같은 그림이 나온다 */
function startPoint(i: number, n: number): [number, number, number] {
  const y = 1 - (2 * (i + 0.5)) / n;
  const r = Math.sqrt(1 - y * y);
  const angle = i * Math.PI * (3 - Math.sqrt(5));
  return [r * Math.cos(angle), y, r * Math.sin(angle)];
}

/**
 * 빌드 때 한 번 도는 3D 힘 기반 배치. 서로 밀고, 이어진 것끼리 당기고, 중심으로 모은다.
 * 결과는 반지름 1 안으로 맞춘다. 브라우저는 계산하지 않고 좌표만 받는다.
 */
export function layout3d(n: number, links: readonly (readonly [number, number])[], mass: readonly number[]): Vec3[] {
  const p = Array.from({ length: n }, (_, i) => startPoint(i, n));
  const degree = new Array<number>(n).fill(0);
  for (const [a, b] of links) {
    degree[a]++;
    degree[b]++;
  }

  for (let step = 0; step < ITERATIONS; step++) {
    const cooling = 1 - step / ITERATIONS;
    const move = p.map(([x, y, z]) => [-x * CENTER_PULL, -y * CENTER_PULL, -z * CENTER_PULL]);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const d = [0, 1, 2].map((k) => p[i][k] - p[j][k]);
        const dist2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 + 0.002;
        const push = (REPULSION * mass[i] * mass[j]) / (dist2 * n * 0.12);
        for (let k = 0; k < 3; k++) {
          move[i][k] += (d[k] * push) / mass[i];
          move[j][k] -= (d[k] * push) / mass[j];
        }
      }
    }
    for (const [a, b] of links) {
      const d = [0, 1, 2].map((k) => p[b][k] - p[a][k]);
      const dist = Math.hypot(d[0], d[1], d[2]) || 1e-6;
      const pull = ((dist - LINK_DISTANCE) / dist) * LINK_PULL;
      for (let k = 0; k < 3; k++) {
        move[a][k] += (d[k] * pull) / Math.sqrt(degree[a]);
        move[b][k] -= (d[k] * pull) / Math.sqrt(degree[b]);
      }
    }
    for (let i = 0; i < n; i++) {
      const len = Math.hypot(move[i][0], move[i][1], move[i][2]);
      const cap = len > 0.12 ? 0.12 / len : 1;
      for (let k = 0; k < 3; k++) p[i][k] += move[i][k] * cap * cooling;
    }
  }

  const mean = [0, 1, 2].map((k) => p.reduce((s, v) => s + v[k], 0) / Math.max(n, 1));
  const radius = Math.max(...p.map((v) => Math.hypot(v[0] - mean[0], v[1] - mean[1], v[2] - mean[2])), 1e-6);
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return p.map((v) => {
    const c = [0, 1, 2].map((k) => (v[k] - mean[k]) / radius);
    const r = Math.hypot(c[0], c[1], c[2]);
    const stretch = r > 0 ? r ** SPREAD / r : 0;
    return [round(c[0] * stretch), round(c[1] * stretch), round(c[2] * stretch)];
  });
}
