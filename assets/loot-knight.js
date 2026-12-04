export function createKnight(THREE) {
  const knight = new THREE.Group();
  knight.name = "Beachhardt";

  const vec = (point) => new THREE.Vector3(...point);
  const palette = (color, roughness = 0.64, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const skin = palette(0xd89660);
  const cheek = palette(0xe4a36a);
  const blush = palette(0xbe7158);
  const noseDark = palette(0x743c30);
  const beard = palette(0xdde1d6);
  const silver = palette(0xc3c8c0);
  const silverDark = palette(0x939f9e);
  const suit = palette(0x22343a, 0.8);
  const suitPanel = palette(0x30484c, 0.72);
  const lime = palette(0xb7e51a, 0.43);
  const limeEdge = palette(0xe1f968, 0.5);
  const marine = palette(0x174858, 0.43, 0.35);
  const ceramic = palette(0x3e8495, 0.35, 0.35);
  const darkSteel = palette(0x16292e, 0.5, 0.65);
  const metal = palette(0x9fafab, 0.32, 0.62);
  const brass = palette(0xe4a24e, 0.41, 0.42);
  const rubber = palette(0x26373c, 0.86);
  const ivory = palette(0xfff2d8, 0.53);
  const ink = palette(0x142127);
  const coral = palette(0xf77043, 0.36);
  const vinyl = palette(0xffb54a, 0.3);

  function mesh(geometry, material, position = [0, 0, 0], owner = knight) {
    const piece = new THREE.Mesh(geometry, material);
    piece.position.set(...position);
    piece.castShadow = true;
    piece.receiveShadow = true;
    owner.add(piece);
    return piece;
  }

  const sphere = new THREE.SphereGeometry(1, 24, 16);
  function oval(material, position, dimensions, owner = knight) {
    const piece = mesh(sphere, material, position, owner);
    piece.scale.set(...dimensions);
    return piece;
  }

  function rod(a, b, startRadius, endRadius, material, owner = knight, sides = 20) {
    const delta = vec(b).sub(vec(a));
    const center = vec(a).addScaledVector(delta, 0.5);
    const piece = mesh(
      new THREE.CylinderGeometry(endRadius, startRadius, delta.length(), sides),
      material, center.toArray(), owner
    );
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    return piece;
  }

  function surfaced(samples, sides, layout, material, owner) {
    const points = [];
    const faces = [];
    for (let ring = 0; ring < samples; ring++) {
      for (let side = 0; side < sides; side++) {
        points.push(...layout(ring, side * Math.PI * 2 / sides));
        if (ring < samples - 1) {
          const a = ring * sides + side;
          const b = ring * sides + ((side + 1) % sides);
          faces.push(a, a + sides, b, b, a + sides, b + sides);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    return mesh(geometry, material, [0, 0, 0], owner);
  }

  function loft(shape, material) {
    const profile = new THREE.SplineCurve(shape.map(([y, width]) => new THREE.Vector2(y, width)));
    const depth = new THREE.SplineCurve(shape.map(([y, , radius]) => new THREE.Vector2(y, radius)));
    const centers = new THREE.CatmullRomCurve3(shape.map(([y, , , z = 0, x = 0]) => new THREE.Vector3(x, y, z)));
    return surfaced(40, 40, (ring, angle) => {
      const t = ring / 39;
      const c = centers.getPoint(t);
      return [
        c.x + Math.cos(angle) * Math.max(0.001, profile.getPoint(t).y),
        c.y,
        c.z + Math.sin(angle) * Math.max(0.001, depth.getPoint(t).y)
      ];
    }, material);
  }

  function strand(points, radii, material, owner = knight, depth = 1) {
    const curve = new THREE.CatmullRomCurve3(points.map(vec));
    const steps = points.length * 5;
    return surfaced(steps, 12, (ring, angle) => {
      const t = ring / (steps - 1);
      const center = curve.getPoint(t);
      const tangent = curve.getTangent(t);
      const across = new THREE.Vector3(0, 0, 1).cross(tangent);
      if (across.lengthSq() < 0.001) across.set(1, 0, 0);
      across.normalize();
      const normal = new THREE.Vector3().crossVectors(across, tangent).normalize();
      const p = t * (radii.length - 1);
      const i = Math.floor(p);
      const radius = THREE.MathUtils.lerp(radii[i], radii[Math.min(i + 1, radii.length - 1)], p - i);
      return center.addScaledVector(across, Math.cos(angle) * radius)
        .addScaledVector(normal, Math.sin(angle) * radius * depth).toArray();
    }, material, owner);
  }

  // The body and head use shaped cross-sections, with separately modeled expression and clothing.
  loft([
    [1.38, .08, .11], [1.49, .43, .30], [1.69, .44, .29], [1.91, .48, .30],
    [2.15, .55, .35], [2.38, .67, .39], [2.57, .70, .36],
    [2.68, .54, .29], [2.76, .25, .20], [2.8, .13, .13]
  ], skin);
  loft([
    [1.27, .07, .10], [1.35, .39, .243], [1.47, .48, .314],
    [1.59, .468, .323], [1.73, .452, .314], [1.78, .451, .313]
  ], suit);
  loft([
    [1.755, .447, .308], [1.766, .456, .318], [1.815, .461, .320],
    [1.833, .456, .318], [1.835, .434, .296]
  ], suitPanel);
  oval(skin, [0, 2.73, .015], [.27, .25, .24]);
  for (const sign of [-1, 1]) {
    const chest = oval(skin, [sign * .264, 2.442, .286], [.303, .149, .120]);
    chest.rotation.z = sign * .085;
    const shoulder = oval(skin, [sign * .655, 2.51, .013], [.233, .26, .225]);
    shoulder.rotation.z = sign * .2;
  }
  oval(blush, [0, 2.083, .365], [.025, .02, .007]);

  // Neon sling straps curve over both shoulders and rejoin at the hips.
  for (const sign of [-1, 1]) {
    const front = [
      [.09, 1.64, .323], [.165, 1.87, .319], [.213, 2.07, .338], [.291, 2.31, .384],
      [.39, 2.49, .386], [.425, 2.62, .283], [.41, 2.717, .155]
    ];
    const rear = [
      [.41, 2.717, .155], [.39, 2.725, -.065], [.389, 2.67, -.205], [.369, 2.48, -.35],
      [.2, 2.21, -.354], [.103, 1.94, -.325], [.095, 1.64, -.325]
    ];
    const strap = front.concat(rear.slice(1)).map(([x, y, z]) => [sign * x, y, z]);
    strand(strap, [.052, .044, .044, .052, .06, .048, .038], lime, knight, .26);
    strand(front.map(([x, y, z]) => [sign * (x + .027), y, z + .009]),
      [.004, .004, .006, .005, .002], limeEdge);
    strand(rear.map(([x, y, z]) => [sign * (x + .024), y, z - .007]),
      [.005, .004, .004, .004, .002], limeEdge);
  }
  strand([[0, 1.32, .21], [0, 1.43, .282], [0, 1.63, .326], [0, 1.77, .329]],
    [.013, .108, .153, .088], lime, knight, .25);
  strand([[0, 1.35, -.229], [0, 1.47, -.296], [0, 1.65, -.328], [0, 1.75, -.337]],
    [.02, .12, .158, .098], lime, knight, .26);
  oval(marine, [0, 1.72, -.353], [.082, .047, .017]);
  oval(brass, [0, 1.72, -.372], [.037, .025, .009]);

  for (const sign of [-1, 1]) {
    loft([
      [.155, .088, .09, sign * .10, sign * .45],
      [.32, .109, .11, sign * .105, sign * .447],
      [.51, .141, .15, sign * .09, sign * .434],
      [.69, .147, .155, sign * .082, sign * .418],
      [.85, .142, .146, sign * .099, sign * .401],
      [.99, .161, .157, sign * .071, sign * .376],
      [1.17, .208, .209, sign * .042, sign * .333],
      [1.38, .214, .216, 0, sign * .276],
      [1.51, .169, .182, 0, sign * .268]
    ], skin);
    loft([
      [1.315, .213, .214, sign * .017, sign * .293],
      [1.34, .228, .229, sign * .018, sign * .288],
      [1.455, .237, .252, 0, sign * .266],
      [1.56, .223, .225, 0, sign * .253],
      [1.62, .13, .153, 0, sign * .242]
    ], suitPanel);
    const ankle = [sign * .452, .218, sign * .132];
    const foot = oval(skin, [ankle[0], .121, ankle[2] + .115], [.153, .086, .265]);
    foot.rotation.y = sign * .174;
    const sole = oval(rubber, [ankle[0], .027, ankle[2] + .118], [.169, .027, .278]);
    sole.rotation.y = sign * .174;
    const footbed = oval(marine, [ankle[0], .068, ankle[2] + .116], [.166, .028, .275]);
    footbed.rotation.y = sign * .174;
    const sandal = oval(ceramic, [ankle[0], .144, ankle[2] + .206], [.154, .065, .087]);
    sandal.rotation.y = sign * .17;
    oval(brass, [ankle[0] + sign * .102, .166, ankle[2] + .235], [.031, .025, .041]);
    const shin = oval(marine, [ankle[0], .4, ankle[2] + .128], [.122, .174, .058]);
    shin.rotation.z = sign * .08;
    oval(ceramic, [ankle[0], .418, ankle[2] + .165], [.088, .131, .043]);
    oval(metal, [ankle[0], .508, ankle[2] + .169], [.042, .027, .018]);
  }

  function gauntlet(a, b) {
    const holder = new THREE.Group();
    holder.position.set(...a);
    holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec(b).sub(vec(a)).normalize());
    knight.add(holder);
    const length = vec(a).distanceTo(vec(b));
    oval(marine, [0, length * .50, .022], [.212, length * .63, .198], holder);
    oval(ceramic, [0, length * .50, .132], [.172, length * .54, .124], holder);
    for (const y of [length * .25, length * .73]) {
      const ring = mesh(new THREE.TorusGeometry(.164, .034, 9, 24), darkSteel, [0, y, 0], holder);
      ring.rotation.x = Math.PI / 2;
    }
    oval(metal, [0, length * .51, .245], [.105, .094, .032], holder);
    oval(brass, [0, length * .51, .277], [.062, .055, .019], holder);
    for (const side of [-1, 1]) {
      oval(rubber, [side * .176, length * .47, .143], [.035, .118, .047], holder);
    }
  }

  // One arm rests against the hip. The other grips the oversized rescue mallet.
  const leftElbow = [-.91, 2.075, .027];
  const leftWrist = [-.723, 1.746, .236];
  strand([[-.62, 2.58, .015], [-.81, 2.39, .024], leftElbow],
    [.154, .209, .108], skin);
  strand([leftElbow, [-.88, 1.92, .128], leftWrist], [.146, .161, .111], skin);
  gauntlet(leftElbow, leftWrist);
  oval(skin, [-.684, 1.688, .254], [.121, .139, .11]).rotation.z = .38;
  for (let i = 0; i < 4; i++) {
    oval(skin, [-.748 + i * .041, 1.607 + i * .014, .297], [.033, .075, .036]).rotation.z = .43;
  }

  const rightElbow = [.933, 2.125, .026];
  const rightWrist = [1.075, 2.282, .32];
  strand([[.625, 2.56, .015], [.796, 2.37, .023], rightElbow],
    [.155, .205, .108], skin);
  strand([rightElbow, [1.015, 2.19, .17], rightWrist], [.139, .161, .106], skin);
  gauntlet(rightElbow, rightWrist);
  oval(skin, [1.104, 2.321, .374], [.139, .153, .11]);
  for (let i = 0; i < 4; i++) {
    oval(cheek, [1.176, 2.259 + i * .041, .462], [.077, .031, .054]);
  }
  oval(skin, [1.076, 2.402, .461], [.059, .081, .046]).rotation.z = -.38;

  const shaftFoot = [1.023, 1.43, .51];
  const shaftTop = [1.291, 3.155, .37];
  rod(shaftFoot, shaftTop, .052, .061, darkSteel);
  rod([1.019, 1.43, .51], [1.058, 1.676, .488], .071, .072, marine);
  rod([1.206, 2.704, .406], shaftTop, .069, .074, marine);
  for (const y of [1.45, 1.6, 2.76, 2.85, 2.94]) {
    const p = THREE.MathUtils.inverseLerp(shaftFoot[1], shaftTop[1], y);
    const x = THREE.MathUtils.lerp(shaftFoot[0], shaftTop[0], p);
    const z = THREE.MathUtils.lerp(shaftFoot[2], shaftTop[2], p);
    rod([x, y, z], [x + .003, y + .021, z], .077, .077, brass);
  }
  const mallet = new THREE.Group();
  mallet.position.set(...shaftTop);
  mallet.rotation.z = .16;
  mallet.rotation.y = -.20;
  knight.add(mallet);
  const hammerProfile = [[0, -.54], [.17, -.538], [.24, -.503], [.282, -.43], [.29, -.34],
    [.279, -.27], [.268, -.19], [.264, .19], [.278, .27], [.288, .35], [.284, .425],
    [.26, .49], [.189, .53], [0, .54]].map(([r, y]) => new THREE.Vector2(r, y));
  const hammer = mesh(new THREE.LatheGeometry(hammerProfile, 32), vinyl, [0, 0, 0], mallet);
  hammer.rotation.z = Math.PI / 2;
  for (const x of [-.392, .39]) {
    const seam = mesh(new THREE.TorusGeometry(.279, .022, 10, 28), coral, [x, 0, 0], mallet);
    seam.rotation.y = Math.PI / 2;
    const stitch = mesh(new THREE.TorusGeometry(.278, .009, 8, 28), ivory,
      [x + Math.sign(x) * .043, 0, 0], mallet);
    stitch.rotation.y = Math.PI / 2;
  }
  oval(coral, [0, .074, .251], [.139, .119, .025], mallet);
  oval(ivory, [0, .077, .275], [.092, .066, .007], mallet);
  oval(vinyl, [0, .075, .281], [.052, .042, .009], mallet);
  oval(ivory, [.532, 0, 0], [.014, .115, .115], mallet);
  oval(coral, [.545, 0, 0], [.009, .055, .055], mallet);

  loft([
    [2.833, .071, .12, .058], [2.899, .166, .185, .038], [3.001, .228, .24, .038],
    [3.146, .286, .246, .027], [3.299, .283, .239, .015], [3.414, .23, .208, .006],
    [3.485, .15, .146, -.006], [3.516, .001, .001, -.017]
  ], skin);
  oval(beard, [0, 2.992, .178], [.258, .183, .157]);
  oval(silverDark, [0, 3.367, -.11], [.247, .149, .14]);
  for (const sign of [-1, 1]) {
    oval(blush, [sign * .263, 3.139, .034], [.057, .082, .051]);
    oval(skin, [sign * .275, 3.139, .075], [.037, .056, .025]);
    oval(cheek, [sign * .149, 3.132, .204], [.101, .082, .073]);
    const eye = oval(ivory, [sign * .11, 3.221, .237], [.067, .038, .034]);
    eye.rotation.z = sign * .11;
    oval(marine, [sign * .098, 3.221, .267], [.023, .026, .009]);
    oval(ink, [sign * .096, 3.222, .275], [.012, .018, .004]);
    oval(ivory, [sign * .09, 3.232, .279], [.006, .006, .003]);
    strand([[sign * .046, 3.262, .254], [sign * .113, 3.273, .264], [sign * .177, 3.278, .231]],
      [.017, .024, .003], silverDark);
    strand([[sign * .236, 3.233, .124], [sign * .233, 3.125, .182], [sign * .19, 2.999, .244],
      [sign * .149, 2.923, .23], [sign * .085, 2.875, .185]],
    [.046, .075, .083, .07, .002], silver);
    strand([[sign * .02, 3.101, .329], [sign * .097, 3.09, .345], [sign * .166, 3.125, .302],
      [sign * .17, 3.157, .255]], [.027, .04, .035, .002], beard);
    strand([[sign * .234, 3.227, .101], [sign * .246, 3.33, .005],
      [sign * .172, 3.443, -.042], [sign * .093, 3.485, -.148]],
    [.009, .05, .058, .004], silverDark);
  }
  oval(skin, [0, 3.194, .249], [.046, .071, .071]);
  oval(cheek, [0, 3.147, .296], [.064, .051, .067]);
  for (const sign of [-1, 1]) {
    oval(blush, [sign * .047, 3.135, .298], [.031, .023, .033]);
    oval(noseDark, [sign * .044, 3.121, .309], [.014, .009, .014]);
  }
  const smile = [[-.098, 3.071, .307], [-.042, 3.046, .336], [.033, 3.047, .338], [.104, 3.076, .312]];
  strand(smile, [.002, .022, .021, .002], noseDark);
  strand(smile.map(([x, y, z]) => [x * .80, y + .007, z + .008]), [.001, .012, .013, .001], ivory);
  for (let i = -2; i <= 2; i++) {
    strand([[i * .034, 3.021, .308], [i * .048, 2.95, .309],
      [i * .043 + .023, 2.908, .274], [i * .03 + .03, 2.846 + Math.abs(i) * .019, .219]],
    [.021, .049, .041, .001], i % 2 ? silver : beard);
  }
  for (let i = 0; i < 6; i++) {
    const x = -.16 + i * .052;
    strand([[x, 3.409, .137], [x + .054, 3.495, .093], [x + .068, 3.544, -.022],
      [x + .037, 3.533, -.172], [x - .019, 3.355, -.244]],
    [.013, .045, .048, .042, .001], i % 2 ? silver : beard);
  }
  const earring = mesh(new THREE.TorusGeometry(.048, .01, 7, 18), brass, [-.29, 3.083, .079]);
  earring.rotation.y = -.57;
  return knight;
}
