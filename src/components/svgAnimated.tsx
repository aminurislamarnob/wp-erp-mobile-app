import React, { useEffect, useState } from 'react';
import { Animated } from 'react-native';

/**
 * Animated SVG element whose `transform` may be an animated string such as
 * `anim.interpolate({ outputRange: ['rotate(0 9 9)', 'rotate(360 9 9)'] })`.
 *
 * Animated pushes JS-driven prop updates straight to the native view, skipping
 * react-native-svg's JS step that parses transform strings. On the web that is
 * harmless, but on Android (Fabric) the view gets a string where it expects a
 * list, and the whole app crashes to a blank screen. So the transform is
 * resolved here and re-rendered as a plain string, which react-native-svg
 * parses normally. All other props stay animated as before.
 */

type AnimatedNodeLike = {
  __getValue: () => unknown;
  __attach?: () => void;
  __detach?: () => void;
  addListener: (cb: (e: { value: unknown }) => void) => string;
  removeListener: (id: string) => void;
};

function isAnimatedNode(v: unknown): v is AnimatedNodeLike {
  return (
    !!v &&
    typeof v === 'object' &&
    typeof (v as AnimatedNodeLike).addListener === 'function' &&
    typeof (v as AnimatedNodeLike).__getValue === 'function'
  );
}

export function svgAnimated<P extends object>(Component: React.ComponentType<P>) {
  const Base: any = Animated.createAnimatedComponent(Component as any);

  function SvgAnimated({ transform, ...rest }: any) {
    const live = isAnimatedNode(transform);
    const [resolved, setResolved] = useState(() => (live ? transform.__getValue() : transform));

    useEffect(() => {
      if (!isAnimatedNode(transform)) {
        setResolved(transform);
        return;
      }
      // An interpolation only hears its source value's updates while attached.
      transform.__attach?.();
      setResolved(transform.__getValue());
      const id = transform.addListener(() => setResolved(transform.__getValue()));
      return () => {
        transform.removeListener(id);
        transform.__detach?.();
      };
    }, [transform]);

    return <Base {...rest} transform={live ? resolved : transform} />;
  }

  return SvgAnimated as unknown as React.ComponentType<any>;
}
