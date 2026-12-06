export const FACE_MATCH_THRESHOLD = 0.6;

export const normalizeFaceDescriptor = (value) => {
  if (
    !Array.isArray(value) ||
    value.length !== 128 ||
    value.some((number) => typeof number !== "number" || !Number.isFinite(number))
  ) {
    return null;
  }

  return value;
};

export const faceDescriptorDistance = (first, second) => {
  if (first.length !== 128 || second.length !== 128) return Infinity;

  return Math.sqrt(
    first.reduce((sum, value, index) => sum + (value - second[index]) ** 2, 0)
  );
};