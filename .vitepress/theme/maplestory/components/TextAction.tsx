import React from 'react';

// Inline actions inherit their surrounding text. The shared glass CSS and
// pointer controller both respect data-no-glass, including on touch devices.
export const TextAction = React.forwardRef<HTMLButtonElement, React.ComponentPropsWithoutRef<'button'>>(
  function TextAction(props, ref) {
    return <button {...props} ref={ref} type="button" data-no-glass="" />;
  },
);
