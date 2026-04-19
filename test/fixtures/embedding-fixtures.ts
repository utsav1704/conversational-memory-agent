/** Pre-computed deterministic 768-dim vectors for use in specs. Never call real APIs in tests. */

function deterministicVector(seed: number): number[] {
  const vec: number[] = [];
  for (let i = 0; i < 768; i++) {
    const val = Math.sin(seed * 1000 + i) * 0.1;
    vec.push(val);
  }
  return vec;
}

export const FIXTURE_EMBEDDING_1 = deterministicVector(1);
export const FIXTURE_EMBEDDING_2 = deterministicVector(2);
export const FIXTURE_EMBEDDING_3 = deterministicVector(3);
export const FIXTURE_EMBEDDING_LILY = deterministicVector(10);
export const FIXTURE_EMBEDDING_MARCUS = deterministicVector(11);
export const FIXTURE_EMBEDDING_JAKE = deterministicVector(12);

export const EMBEDDING_DIMENSION = 768;

export function makeFixtureEmbedding(index: number): number[] {
  return deterministicVector(index);
}
