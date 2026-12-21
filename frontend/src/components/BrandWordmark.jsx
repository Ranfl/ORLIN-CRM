import React from 'react';

// Official client identity has not been delivered yet. Once supplied, place the
// approved asset in public/ and set this path, e.g. '/orlin-logo.png'.
const CLIENT_LOGO = '';

export default function BrandWordmark({ className = '' }) {
  return (
    <span className={'inline-flex items-center gap-2 min-w-0 ' + className}>
      {CLIENT_LOGO && <img src={CLIENT_LOGO} alt="" className="h-9 w-9 object-contain shrink-0" />}
      <span className="font-bold tracking-wide leading-none">ORLINA</span>
    </span>
  );
}
