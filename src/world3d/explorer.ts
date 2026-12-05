import * as T from 'three';
import { Sculpture, pi } from './sculpt';

/** Adaptation of Ruang Workspace's split-leg CharacterModel with a field hat and school satchel. */
export function explorer(material: T.Material) {
  const root = new T.Group(),
    body = new T.Group(),
    s = new Sculpture();
  root.add(body);
  const skin = '#c98d65',
    hair = '#634b3c',
    ochre = '#e79e44',
    strap = '#56786a';
  s.ellipsoid([0, 0.83, 0], [0.28, 0.35, 0.2], '#d98b44');
  s.box([0, 0.71, 0], [0.46, 0.22, 0.31], ochre);
  s.box([0, 0.61, 0], [0.46, 0.07, 0.31], '#987650');
  s.ellipsoid([0, 1.31, 0], [0.315, 0.337, 0.29], skin);
  s.ellipsoid([0, 1.48, -0.045], [0.304, 0.225, 0.277], hair);
  for (const sign of [-1, 1]) {
    s.ellipsoid([sign * 0.27, 1.32, 0], [0.071, 0.09, 0.07], skin);
    s.ellipsoid([sign * 0.105, 1.34, 0.265], [0.036, 0.045, 0.021], '#433f39');
    s.ellipsoid([sign * 0.168, 1.27, 0.235], [0.046, 0.023, 0.024], '#cf866b');
    s.beam([sign * 0.14, 0.99, 0.115], [sign * 0.1, 0.67, 0.159], 0.038, strap);
  }
  s.ellipsoid(
    [-0.16, 1.47, 0.18],
    [0.135, 0.105, 0.1],
    hair,
    true,
    [0.1, 0, 0.45],
  );
  s.ellipsoid([0, 1.29, 0.29], [0.061, 0.055, 0.048], skin);
  s.beam([-0.045, 1.2, 0.258], [0.041, 1.2, 0.262], 0.012, '#91583e');
  s.cyl([0, 1.55, 0.009], 0.4, 0.423, 0.084, '#edbb63', 14, [0.03, 0, -0.07]);
  s.ellipsoid([0, 1.64, -0.025], [0.316, 0.225, 0.294], '#e7b054');
  s.cyl([0, 1.6, -0.018], 0.302, 0.321, 0.071, '#af7a42', 14, [0.03, 0, -0.07]);
  s.ellipsoid([0, 0.83, -0.218], [0.24, 0.29, 0.13], '#638571');
  s.box([0, 0.83, -0.317], [0.33, 0.1, 0.044], '#97a57b');
  s.box([0, 0.78, -0.346], [0.043, 0.079, 0.023], '#d4b676');
  body.add(s.mesh(material));
  const legs: T.Group[] = [],
    arms: T.Group[] = [];
  for (const sign of [-1, 1]) {
    const leg = new T.Group(),
      l = new Sculpture();
    leg.position.set(sign * 0.123, 0.56, 0);
    l.box([0, -0.18, 0], [0.201, 0.36, 0.207], '#516d70');
    l.ellipsoid([0, -0.413, 0.045], [0.114, 0.095, 0.167], '#705c49');
    l.box([0, -0.467, 0.053], [0.215, 0.053, 0.293], '#eedbb0');
    leg.add(l.mesh(material));
    legs.push(leg);
    body.add(leg);
    const arm = new T.Group(),
      a = new Sculpture();
    arm.position.set(sign * 0.262, 1.026, 0);
    a.ellipsoid([sign * 0.044, -0.135, 0.006], [0.106, 0.177, 0.11], ochre);
    a.ellipsoid([sign * 0.064, -0.309, 0.02], [0.076, 0.146, 0.075], skin);
    arm.add(a.mesh(material));
    arms.push(arm);
    body.add(arm);
  }
  root.scale.setScalar(1.22);
  for (const child of [root, ...body.children])
    child.traverse((o) => {
      o.castShadow = false;
    });
  let phase = 0,
    amplitude = 0;
  function animate(dt: number, moving: boolean, reduce: boolean) {
    amplitude = T.MathUtils.damp(amplitude, moving ? 1 : 0, 12, dt);
    phase += dt * 11.6;
    const swing = reduce ? 0 : Math.sin(phase) * amplitude;
    legs[0].rotation.x = swing * 0.67;
    legs[1].rotation.x = -swing * 0.67;
    arms[0].rotation.x = -swing * 0.54;
    arms[1].rotation.x = swing * 0.54;
    body.position.y = reduce
      ? 0
      : Math.abs(Math.cos(phase)) * amplitude * 0.052;
  }
  return { root, animate };
}
