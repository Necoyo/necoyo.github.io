/**
 * An articulated cargo capsule. All parts are solid geometry, including the
 * beveled ceramic shells and their recessed light channels.
 * The scene owns the returned group's placement and visibility.
 */
export function createCrate(THREE) {
  const group = new THREE.Group();
  group.name = 'Cargo capsule';
  const chassis = new THREE.Group();
  group.add(chassis);

  const material = (color, roughness, metalness) => (
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  );
  const shell = material(0xdce9ec, .42, .24);
  const shellShade = material(0x9dadb4, .45, .35);
  const metal = material(0x344653, .46, .56);
  const alloy = material(0x697f86, .4, .56);
  const edge = material(0x18202a, .53, .42);
  const rubber = material(0x111823, .88, .04);
  const bronze = material(0xd38341, .5, .42);
  const blue = new THREE.MeshStandardMaterial({
    color: 0x4ab3d0, emissive: 0x14a9ff, emissiveIntensity: .65,
    metalness: .37, roughness: .31
  });
  const core = new THREE.MeshStandardMaterial({
    color: 0x90d3e2, emissive: 0x32baff, emissiveIntensity: .55,
    metalness: .28, roughness: .27
  });

  function mesh(parent, geometry, finish, x = 0, y = 0, z = 0, shadow = true) {
    const object = new THREE.Mesh(geometry, finish);
    object.position.set(x, y, z);
    object.castShadow = shadow;
    object.receiveShadow = shadow;
    parent.add(object);
    return object;
  }

  function outline(width, height, cut) {
    const l = -width / 2, r = width / 2, b = -height / 2, t = height / 2;
    return [[l + cut, b], [r - cut, b], [r, b + cut], [r, t - cut],
      [r - cut, t], [l + cut, t], [l, t - cut], [l, b + cut]];
  }

  function extrude(points, depth, bevel) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      steps: 1
    });
    geometry.translate(0, 0, bevel);
    return geometry;
  }

  function deck(parent, width, depth, height, cut, bevel, finish, y, x = 0, z = 0) {
    const object = mesh(parent, extrude(outline(width, depth, cut), height, bevel), finish, x, y, z);
    object.rotation.x = -Math.PI / 2;
    return object;
  }

  function plate(parent, points, depth, bevel, finish, x, y, z) {
    return mesh(parent, extrude(points, depth, bevel), finish, x, y, z, false);
  }

  function drum(parent, radius, height, finish, x, y, z, sides = 48) {
    return mesh(parent, new THREE.CylinderGeometry(radius, radius, height, sides), finish, x, y, z);
  }

  const coreLight = new THREE.PointLight(0x67caff, 0.65, 3.8, 2);
  coreLight.position.set(0, 1.68, 0);
  chassis.add(coreLight);

  // The monocoque is suspended on four shock-mounted feet.
  for (const x of [-.87, .87]) {
    for (const z of [-.62, .62]) {
      deck(chassis, .34, .29, .11, .07, .018, rubber, 0, x, z);
    }
  }
  deck(chassis, 2.27, 1.69, .2, .24, .047, edge, .08);
  deck(chassis, 2.38, 1.81, .12, .23, .046, alloy, .245);
  deck(chassis, 2.41, 1.82, .79, .23, .075, metal, .32);
  deck(chassis, 2.48, 1.9, .133, .26, .046, edge, 1.075);
  deck(chassis, 2.33, 1.73, .04, .23, .012, rubber, 1.201);

  for (const facing of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const side = new THREE.Group();
    const longitudinal = Math.abs(Math.cos(facing)) === 1;
    const faceRadius = longitudinal ? .97 : 1.265;
    const panelWidth = longitudinal ? 1.96 : 1.36;
    side.rotation.y = facing;
    chassis.add(side);
    plate(side, outline(panelWidth, .63, .115), .04, .01, edge, 0, .703, faceRadius);
    for (const x of [-panelWidth * .28, panelWidth * .28]) {
      const outward = Math.sign(x);
      const armor = [
        [-.245, -.25], [.175, -.25], [.22, -.19], [.22, .165],
        [.13, .25], [-.245, .25]
      ].map(([u, v]) => [u * outward, v]);
      plate(side, armor, .055, .019, metal, x, .71, faceRadius + .04);
      const fastener = drum(side, .031, .015, alloy, x + .135 * outward, .54, faceRadius + .108, 12);
      fastener.rotation.x = Math.PI / 2;
    }
    // Narrow locking carriage with a cold glow under its copper release lever.
    plate(side, outline(.24, .53, .068), .085, .018, alloy, 0, .75, faceRadius + .055);
    plate(side, outline(.15, .41, .037), .021, .009, edge, 0, .735, faceRadius + .15);
    for (let bar = 0; bar < 3; bar++) {
      plate(side, outline(.084, .023, .009), .012, .004, blue, 0, .636 + bar * .048, faceRadius + .173);
    }
    plate(side, outline(.26, .103, .023), .064, .018, bronze, 0, .906, faceRadius + .154);
  }

  const iris = new THREE.Group();
  chassis.add(iris);
  drum(iris, .39, .095, edge, 0, 1.267, 0, 12);
  drum(iris, .337, .078, alloy, 0, 1.319, 0, 12);
  drum(iris, .276, .08, rubber, 0, 1.363, 0);
  drum(iris, .243, .071, core, 0, 1.408, 0);
  const irisRing = mesh(iris, new THREE.TorusGeometry(.23, .024, 10, 48), blue, 0, 1.447, 0, false);
  irisRing.rotation.x = -Math.PI / 2;
  // Fine spokes make the eye a mechanical shutter even at icon size.
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Group();
    spoke.rotation.y = i * Math.PI / 3;
    iris.add(spoke);
    deck(spoke, .048, .11, .022, .007, edge, 1.449, 0, .19);
  }

  // Twin lid shells hinge at their outside edges. The diagonal corners and
  // split sapphire channel are modeled into each lid rather than drawn.
  const lids = [-1, 1].map(side => {
    const hinge = new THREE.Group();
    hinge.position.set(side * 1.202, 1.21, 0);
    chassis.add(hinge);
    const localX = -side * .535;
    const profile = [
      [-.4, -.978], [.4, -.978], [.564, -.814], [.564, -.35],
      [.294, -.132], [.294, .132], [.564, .35], [.564, .814],
      [.4, .978], [-.4, .978], [-.564, .814], [-.564, -.814]
    ].map(([x, z]) => [-side * x, z]);
    const liner = mesh(hinge, extrude(profile, .17, .041), shellShade, localX, .025);
    liner.rotation.x = -Math.PI / 2;
    const cover = mesh(hinge, extrude(profile, .24, .06), shell, localX, .117);
    cover.rotation.x = -Math.PI / 2;
    deck(hinge, .82, 1.68, .055, .139, .021, shell, .336, localX + side * .06);
    const channelX = localX + side * .344;
    deck(hinge, .11, 1.56, .027, .036, .01, edge, .353, channelX);
    deck(hinge, .045, 1.32, .018, .014, .006, blue, .375, channelX);
    for (const z of [-.654, .654]) {
      deck(hinge, .214, .116, .036, .03, .012, alloy, .363, localX - side * .11, z);
      deck(hinge, .073, .082, .029, .016, .009, bronze, .398, localX - side * .151, z);
    }
    const struts = [-.61, .61].map(z => ({
      mount: new THREE.Vector3(side * 1.13, 1.15, z),
      socket: new THREE.Vector3(-side * .39, .061, z),
      housing: drum(chassis, .049, 1, edge, 0, 0, 0, 12),
      piston: drum(chassis, .027, 1, alloy, 0, 0, 0, 12)
    }));
    return { hinge, side, struts };
  });
  // Retaining blocks isolate the inner chamber from the moving lid shells.
  for (const z of [-.71, .71]) {
    deck(chassis, .34, .21, .235, .053, .024, edge, 1.184, 0, z);
    deck(chassis, .24, .135, .12, .03, .014, alloy, 1.36, 0, z);
  }

  const up = new THREE.Vector3(0, 1, 0);
  const end = new THREE.Vector3();
  const direction = new THREE.Vector3();

  function animate(seconds, progress, legendary = false) {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    const charge = THREE.MathUtils.smoothstep(t, .03, .54);
    const spread = THREE.MathUtils.smoothstep(t, .31, .75);
    const release = THREE.MathUtils.smoothstep(t, .5, .68);
    const settle = 1 - THREE.MathUtils.smoothstep(t, .7, .98);
    const wobble = Math.sin(t * 76) * charge * (1 - spread);
    chassis.rotation.z = .034 * wobble;
    chassis.rotation.x = -.019 * wobble;
    chassis.position.y = Math.abs(.048 * wobble) + Math.sin(release * Math.PI) * .055;
    for (const { hinge, side, struts } of lids) {
      hinge.rotation.z = side * (-spread * 1.22 - .17 * release * settle);
      hinge.position.x = side * (1.202 + spread * .12);
      hinge.position.y = 1.21 + spread * .075;
      hinge.updateMatrix();
      for (const { mount, socket, housing, piston } of struts) {
        end.copy(socket).applyMatrix4(hinge.matrix);
        direction.subVectors(end, mount);
        const length = direction.length();
        piston.position.copy(mount).lerp(end, .5);
        piston.quaternion.setFromUnitVectors(up, direction.normalize());
        piston.scale.y = length;
        housing.position.copy(mount).lerp(end, .23);
        housing.quaternion.copy(piston.quaternion);
        housing.scale.y = length * .56;
      }
    }
    iris.rotation.y = -seconds * (.13 + charge * .5);
    iris.position.y = release * .235;
    const pulse = .9 + .1 * Math.sin(seconds * 3);
    const color = legendary ? 0xffbb39 : 0x32baff;
    core.emissive.setHex(color);
    core.emissiveIntensity = pulse * (.72 + charge * 2.1 + release * settle * 3.4);
    blue.emissiveIntensity = .55 + charge * 1.05;
    coreLight.color.setHex(color);
    coreLight.intensity = .55 + charge * 1.7 + release * settle * 6.2;
  }

  animate(0, 0);
  return { group, animate };
}
