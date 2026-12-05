export function fitRewardModel(THREE, model, yaw = 0) {
  const oriented = new THREE.Group();
  oriented.rotation.y = yaw;
  oriented.add(model);
  oriented.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(oriented);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) {
    throw new Error("The generated reward model has no measurable height.");
  }

  const center = bounds.getCenter(new THREE.Vector3());
  const sizeFactor = Math.min(3.55 / size.y, 3.28 / Math.max(size.x, size.z));
  oriented.scale.setScalar(sizeFactor);
  oriented.position.set(-center.x * sizeFactor, -bounds.min.y * sizeFactor, -center.z * sizeFactor);

  const pivot = new THREE.Group();
  pivot.name = "Beachhardt";
  pivot.add(oriented);
  return pivot;
}
