const shadows = Array.from({ length: 25 }, (_, index) => {
  if (index === 0) return 'none';
  const depth = Math.ceil(index / 4);
  const opacity = (0.025 + index * 0.0015).toFixed(3);
  return `0 ${depth}px ${depth * 3 + 2}px -${Math.ceil(depth / 2)}px rgba(23, 43, 40, ${opacity})`;
});

export { shadows };
